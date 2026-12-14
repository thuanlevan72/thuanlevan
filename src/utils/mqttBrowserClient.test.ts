import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeRemainingLength,
  encodeMqttConnect,
  encodeMqttPublish,
  encodeMqttSubscribe,
  encodeRemainingLength,
  MqttPacketReader,
} from './mqttBrowserClient.ts';

test('MQTT remaining length encodes and decodes across single and multi-byte sizes', () => {
  for (const len of [0, 12, 127, 128, 16383, 16384, 65535]) {
    const encoded = encodeRemainingLength(len);
    const decoded = decodeRemainingLength(encoded, 0);
    assert.ok(decoded, `Failed to decode ${len}`);
    assert.equal(decoded.value, len);
    assert.equal(decoded.bytesUsed, encoded.length);
  }
});

test('MQTT PUBLISH encodes Vietnamese UTF-8 payload and MqttPacketReader parses fragmented + coalesced chunks', () => {
  const pub1 = encodeMqttPublish(
    'lumina-board/v1/room/K7M9P2/state',
    JSON.stringify({ msg: 'Cờ Tướng Trực Tuyến', turn: 1 }),
    { retain: true }
  );
  const pub2 = encodeMqttPublish('lumina-board/v1/lobby/xiangqi/K7M9P2', '', { retain: true });
  const connack = new Uint8Array([0x20, 0x02, 0x00, 0x00]);
  const suback = new Uint8Array([0x90, 0x03, 0x00, 0x01, 0x00]);
  const pingresp = new Uint8Array([0xd0, 0x00]);

  const combined = new Uint8Array(
    connack.length + suback.length + pub1.length + pingresp.length + pub2.length
  );
  let pos = 0;
  for (const part of [connack, suback, pub1, pingresp, pub2]) {
    combined.set(part, pos);
    pos += part.length;
  }

  // Feed 5 bytes at a time to simulate arbitrary TCP/WebSocket frame boundaries
  const reader = new MqttPacketReader();
  const parsed = [];
  for (let i = 0; i < combined.length; i += 5) {
    parsed.push(...reader.push(combined.subarray(i, i + 5)));
  }

  assert.equal(parsed.length, 5);
  assert.deepEqual(parsed[0], { type: 'connack', sessionPresent: false, returnCode: 0 });
  assert.deepEqual(parsed[1], { type: 'suback', packetId: 1, returnCodes: [0] });
  assert.equal(parsed[2].type, 'publish');
  if (parsed[2].type === 'publish') {
    assert.equal(parsed[2].retain, true);
    assert.equal(parsed[2].topic, 'lumina-board/v1/room/K7M9P2/state');
    assert.deepEqual(JSON.parse(parsed[2].payload), { msg: 'Cờ Tướng Trực Tuyến', turn: 1 });
  }
  assert.deepEqual(parsed[3], { type: 'pingresp' });
  assert.equal(parsed[4].type, 'publish');
  if (parsed[4].type === 'publish') {
    assert.equal(parsed[4].payload, '');
  }
});

test('encodeMqttConnect and encodeMqttSubscribe produce valid fixed headers', () => {
  const connectPkt = encodeMqttConnect({
    clientId: 'lbg-test-123',
    keepAliveSec: 25,
    will: { topic: 'lumina-board/v1/will', payload: '', retain: true },
  });
  assert.equal(connectPkt[0], 0x10);

  const subPkt = encodeMqttSubscribe(42, ['lumina-board/v1/lobby/chess/+']);
  assert.equal(subPkt[0], 0x82);
});
