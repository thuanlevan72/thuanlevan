const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export interface MqttConnectOptions {
  clientId: string;
  keepAliveSec?: number;
  cleanSession?: boolean;
  will?: {
    topic: string;
    payload: string;
    retain?: boolean;
  };
}

export interface MqttIncomingPublish {
  topic: string;
  payload: string;
  retain: boolean;
}

export type MqttPacket =
  | { type: 'connack'; sessionPresent: boolean; returnCode: number }
  | { type: 'publish'; topic: string; payload: string; retain: boolean }
  | { type: 'suback'; packetId: number; returnCodes: number[] }
  | { type: 'pingresp' }
  | { type: 'other'; packetType: number };

export function encodeRemainingLength(length: number): Uint8Array<ArrayBuffer> {
  const bytes: number[] = [];
  let x = Math.max(0, Math.floor(length));
  do {
    let encodedByte = x % 128;
    x = Math.floor(x / 128);
    if (x > 0) {
      encodedByte |= 0x80;
    }
    bytes.push(encodedByte);
  } while (x > 0);
  return new Uint8Array(bytes);
}

export function decodeRemainingLength(
  buf: Uint8Array,
  startOffset: number
): { value: number; bytesUsed: number } | null {
  let multiplier = 1;
  let value = 0;
  let offset = startOffset;
  let count = 0;

  while (offset < buf.length) {
    const encodedByte = buf[offset];
    value += (encodedByte & 0x7f) * multiplier;
    count += 1;
    offset += 1;
    if ((encodedByte & 0x80) === 0) {
      return { value, bytesUsed: count };
    }
    if (count >= 4) {
      throw new Error('Malformed MQTT remaining length');
    }
    multiplier *= 128;
  }
  return null;
}

function encodeUtf8Field(str: string): Uint8Array<ArrayBuffer> {
  const utf8 = textEncoder.encode(str);
  const out = new Uint8Array(2 + utf8.length);
  out[0] = (utf8.length >> 8) & 0xff;
  out[1] = utf8.length & 0xff;
  out.set(utf8, 2);
  return out;
}

function concatBytes(chunks: Uint8Array[]): Uint8Array<ArrayBuffer> {
  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

function wrapMqttPacket(firstByte: number, body: Uint8Array): Uint8Array<ArrayBuffer> {
  const remLen = encodeRemainingLength(body.length);
  const out = new Uint8Array(1 + remLen.length + body.length);
  out[0] = firstByte;
  out.set(remLen, 1);
  out.set(body, 1 + remLen.length);
  return out;
}

export function encodeMqttConnect(options: MqttConnectOptions): Uint8Array<ArrayBuffer> {
  const keepAliveSec = Math.max(5, Math.min(65535, options.keepAliveSec ?? 25));
  const cleanSession = options.cleanSession !== false;
  let connectFlags = cleanSession ? 0x02 : 0x00;
  if (options.will) {
    connectFlags |= 0x04;
    if (options.will.retain) {
      connectFlags |= 0x20;
    }
  }

  // Variable header: Protocol Name ("MQTT"), Protocol Level (4), Connect Flags, Keep Alive (2 bytes)
  const varHeader = new Uint8Array([
    0x00,
    0x04,
    0x4d,
    0x51,
    0x54,
    0x54,
    0x04,
    connectFlags,
    (keepAliveSec >> 8) & 0xff,
    keepAliveSec & 0xff,
  ]);

  const payloadParts: Uint8Array[] = [encodeUtf8Field(options.clientId)];
  if (options.will) {
    payloadParts.push(encodeUtf8Field(options.will.topic));
    payloadParts.push(encodeUtf8Field(options.will.payload));
  }

  return wrapMqttPacket(0x10, concatBytes([varHeader, ...payloadParts]));
}

export function encodeMqttSubscribe(packetId: number, topics: string[]): Uint8Array<ArrayBuffer> {
  const idBytes = new Uint8Array([(packetId >> 8) & 0xff, packetId & 0xff]);
  const parts: Uint8Array[] = [idBytes];
  for (const topic of topics) {
    parts.push(encodeUtf8Field(topic));
    parts.push(new Uint8Array([0x00])); // QoS 0
  }
  return wrapMqttPacket(0x82, concatBytes(parts));
}

export function encodeMqttPublish(
  topic: string,
  payload: string,
  options?: { retain?: boolean }
): Uint8Array<ArrayBuffer> {
  const topicBytes = encodeUtf8Field(topic);
  const payloadBytes = textEncoder.encode(payload);
  const firstByte = 0x30 | (options?.retain ? 0x01 : 0x00);
  return wrapMqttPacket(firstByte, concatBytes([topicBytes, payloadBytes]));
}

export function encodeMqttPingReq(): Uint8Array<ArrayBuffer> {
  return new Uint8Array([0xc0, 0x00]);
}

export function encodeMqttDisconnect(): Uint8Array<ArrayBuffer> {
  return new Uint8Array([0xe0, 0x00]);
}

export class MqttPacketReader {
  private buffer: Uint8Array<ArrayBuffer> = new Uint8Array(0);

  push(chunk: Uint8Array): MqttPacket[] {
    if (chunk.length === 0) return [];
    this.buffer = concatBytes([this.buffer, chunk]);
    const packets: MqttPacket[] = [];

    while (this.buffer.length >= 2) {
      const headerByte = this.buffer[0];
      const rem = decodeRemainingLength(this.buffer, 1);
      if (!rem) break;

      const totalLength = 1 + rem.bytesUsed + rem.value;
      if (this.buffer.length < totalLength) break;

      const bodyStart = 1 + rem.bytesUsed;
      const body = this.buffer.subarray(bodyStart, totalLength);
      this.buffer = this.buffer.slice(totalLength);

      const packetType = (headerByte >> 4) & 0x0f;
      if (packetType === 2 && body.length >= 2) {
        packets.push({
          type: 'connack',
          sessionPresent: (body[0] & 0x01) !== 0,
          returnCode: body[1],
        });
      } else if (packetType === 3 && body.length >= 2) {
        const qos = (headerByte >> 1) & 0x03;
        const retain = (headerByte & 0x01) !== 0;
        const topicLen = (body[0] << 8) | body[1];
        let cursor = 2 + topicLen;
        const topic = textDecoder.decode(body.subarray(2, cursor));
        if (qos > 0) {
          cursor += 2; // Skip packet ID for QoS 1/2
        }
        const payload =
          cursor <= body.length ? textDecoder.decode(body.subarray(cursor)) : '';
        packets.push({
          type: 'publish',
          topic,
          payload,
          retain,
        });
      } else if (packetType === 9 && body.length >= 2) {
        const packetId = (body[0] << 8) | body[1];
        const returnCodes = Array.from(body.subarray(2));
        packets.push({ type: 'suback', packetId, returnCodes });
      } else if (packetType === 13) {
        packets.push({ type: 'pingresp' });
      } else {
        packets.push({ type: 'other', packetType });
      }
    }

    return packets;
  }
}

export interface MqttBrowserClientCallbacks {
  onConnect: () => void;
  onMessage: (msg: MqttIncomingPublish) => void;
  onError: (err: Error) => void;
  onClose: () => void;
}

export class MqttBrowserClient {
  private brokerUrl: string;
  private connectOpts: MqttConnectOptions;
  private callbacks: MqttBrowserClientCallbacks;
  private ws: WebSocket | null = null;
  private reader = new MqttPacketReader();
  private pingTimer: number | null = null;
  private connectTimer: number | null = null;
  private nextPacketId = 1;
  private connected = false;
  private closed = false;
  private notifiedClose = false;

  constructor(
    brokerUrl: string,
    connectOpts: MqttConnectOptions,
    callbacks: MqttBrowserClientCallbacks
  ) {
    this.brokerUrl = brokerUrl;
    this.connectOpts = connectOpts;
    this.callbacks = callbacks;
  }

  private cleanupSocket(ws: WebSocket | null, sendDisconnect: boolean): void {
    if (!ws) return;
    ws.onopen = null;
    ws.onmessage = null;
    ws.onerror = null;
    ws.onclose = null;
    try {
      if (sendDisconnect && ws.readyState === WebSocket.OPEN) {
        ws.send(encodeMqttDisconnect());
      }
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        ws.close();
      }
    } catch {
      // Ignore close errors
    }
  }

  private emitUnexpectedClose(): void {
    if (this.notifiedClose) return;
    this.notifiedClose = true;
    this.callbacks.onClose();
  }

  connect(timeoutMs = 7000): void {
    if (this.closed) return;
    try {
      const ws = new WebSocket(this.brokerUrl, 'mqtt');
      ws.binaryType = 'arraybuffer';
      this.ws = ws;

      this.connectTimer = window.setTimeout(() => {
        if (!this.connected && !this.closed) {
          this.closed = true;
          this.stopTimers();
          this.ws = null;
          this.cleanupSocket(ws, false);
          this.callbacks.onError(new Error('MQTT connect timeout'));
          this.emitUnexpectedClose();
        }
      }, timeoutMs);

      ws.onopen = () => {
        if (this.closed) {
          this.cleanupSocket(ws, false);
          return;
        }
        ws.send(encodeMqttConnect(this.connectOpts));
      };

      ws.onmessage = (event) => {
        if (this.closed) return;
        let bytes: Uint8Array;
        if (event.data instanceof ArrayBuffer) {
          bytes = new Uint8Array(event.data);
        } else if (ArrayBuffer.isView(event.data)) {
          bytes = new Uint8Array(event.data.buffer, event.data.byteOffset, event.data.byteLength);
        } else {
          return;
        }

        let packets: MqttPacket[];
        try {
          packets = this.reader.push(bytes);
        } catch (err) {
          this.callbacks.onError(err instanceof Error ? err : new Error(String(err)));
          return;
        }

        for (const pkt of packets) {
          if (pkt.type === 'connack') {
            if (this.connectTimer !== null) {
              window.clearTimeout(this.connectTimer);
              this.connectTimer = null;
            }
            if (pkt.returnCode !== 0) {
              this.closed = true;
              this.stopTimers();
              this.ws = null;
              this.cleanupSocket(ws, false);
              this.callbacks.onError(new Error(`MQTT CONNACK refused (${pkt.returnCode})`));
              this.emitUnexpectedClose();
              return;
            }
            this.connected = true;
            this.startPingLoop();
            this.callbacks.onConnect();
          } else if (pkt.type === 'publish') {
            this.callbacks.onMessage({
              topic: pkt.topic,
              payload: pkt.payload,
              retain: pkt.retain,
            });
          }
        }
      };

      ws.onerror = () => {
        if (this.closed) return;
        this.callbacks.onError(new Error('MQTT WebSocket error'));
      };

      ws.onclose = () => {
        this.stopTimers();
        const wasClosed = this.closed;
        this.connected = false;
        this.ws = null;
        if (!wasClosed) {
          this.closed = true;
          this.emitUnexpectedClose();
        }
      };
    } catch (err) {
      this.callbacks.onError(err instanceof Error ? err : new Error(String(err)));
      this.closed = true;
      this.emitUnexpectedClose();
    }
  }

  private startPingLoop(): void {
    this.stopPingLoop();
    const keepAliveMs = Math.max(8000, ((this.connectOpts.keepAliveSec ?? 25) * 1000) * 0.7);
    this.pingTimer = window.setInterval(() => {
      if (this.connected && this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(encodeMqttPingReq());
      }
    }, keepAliveMs);
  }

  private stopPingLoop(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private stopTimers(): void {
    this.stopPingLoop();
    if (this.connectTimer !== null) {
      window.clearTimeout(this.connectTimer);
      this.connectTimer = null;
    }
  }

  isConnected(): boolean {
    return this.connected && !this.closed && this.ws?.readyState === WebSocket.OPEN;
  }

  subscribe(topics: string[]): void {
    if (!this.isConnected() || !this.ws || topics.length === 0) return;
    const pid = this.nextPacketId;
    this.nextPacketId = (this.nextPacketId % 65530) + 1;
    this.ws.send(encodeMqttSubscribe(pid, topics));
  }

  publish(topic: string, payload: string, retain = false): void {
    if (!this.isConnected() || !this.ws) return;
    this.ws.send(encodeMqttPublish(topic, payload, { retain }));
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.notifiedClose = true;
    this.stopTimers();
    this.cleanupSocket(this.ws, true);
    this.ws = null;
    this.connected = false;
  }
}
