import { PitchDetector } from 'pitchy';
import * as Tone from 'tone';
import { Note } from 'tonal';
import {
  ensurePianoSamplesDecoded,
  getDecodedPianoSampleCount,
  getDecodedPianoSampleSnapshot,
  GrandPianoEngine,
  preloadPianoSampleBytes,
} from './grandPianoEngine.ts';
import {
  AcousticGuitarEngine,
  buildGuitarChordVoicing,
  ensureGuitarSamplesDecoded,
  getDecodedGuitarSampleCount,
  getDecodedGuitarSampleSnapshot,
  GUITAR_SAMPLE_MANIFEST,
  preloadGuitarSampleBytes,
} from './acousticGuitarEngine.ts';
import {
  type BackingInstrumentId,
  type BackingPatternId,
  buildChordTimeline,
  computeMusicalHumanizeOffsetSec,
  computeSectionDynamicProfile,
  type ConcreteArpeggioPatternId,
  DEFAULT_STUDIO_CHANNEL_VOLUMES,
  type DrumPatternId,
  encodePcmToWav,
  isSectionMelodyMuted,
  type MelodyInstrumentId,
  type MelodyNote,
  type MelodyPlaybackMode,
  midiToNoteName,
  type MoodStyleId,
  type PianistVoicing,
  pickMonotonicVoiceSlot,
  type PitchFrame,
  resolveBeatsPerBar,
  resolveConcreteArpPattern,
  resolveMelodyPlaybackMode,
  resolvePianistVoicing,
  type RhythmStyle20Id,
  sanitizePartSchedule,
  type SketchpadDraft,
  type SongSection,
  type StudioChannelVolumes,
  type TimeSignatureId,
  type VoiceSlotState,
} from './lyricGrooveEngine.ts';

interface PitchedSlot<T extends Tone.MembraneSynth | Tone.MonoSynth> extends VoiceSlotState {
  synth: T;
}

class SafePitchedVoicePool<T extends Tone.MembraneSynth | Tone.MonoSynth> {
  private slots: Array<PitchedSlot<T>> = [];
  private readonly context: Tone.BaseContext;
  private readonly maxVoices: number;
  private readonly factory: () => T;

  constructor(context: Tone.BaseContext, maxVoices: number, factory: () => T) {
    this.context = context;
    this.maxVoices = maxVoices;
    this.factory = factory;
    this.slots.push({ synth: this.factory(), lastEndTime: -1 });
  }

  trigger(
    note: Tone.Unit.Frequency,
    duration: Tone.Unit.Time,
    time: number,
    velocity?: number
  ): void {
    const ctxNow = this.context.currentTime;
    const requestedTime = Number.isFinite(time) ? time : ctxNow;
    const safeTime = Math.max(ctxNow, requestedTime);
    const effectiveMax = this.context.isOffline ? Math.max(this.maxVoices, 16) : this.maxVoices;
    const choice = pickMonotonicVoiceSlot(this.slots, safeTime, effectiveMax);

    let slot: PitchedSlot<T>;
    if (choice.action === 'grow') {
      slot = { synth: this.factory(), lastEndTime: -1 };
      this.slots.push(slot);
    } else if (choice.action === 'replace' && !this.context.isOffline) {
      try {
        this.slots[choice.index].synth.dispose();
      } catch {
        // Ignore disposal edge case
      }
      slot = { synth: this.factory(), lastEndTime: -1 };
      this.slots[choice.index] = slot;
    } else {
      slot = this.slots[choice.index];
    }

    const durSec = Math.max(0.015, slot.synth.toSeconds(duration));
    const attDecSec =
      slot.synth.toSeconds(slot.synth.envelope.attack) +
      slot.synth.toSeconds(slot.synth.envelope.decay);
    const relSec = slot.synth.toSeconds(slot.synth.envelope.release);
    const finalTime =
      slot.lastEndTime >= 0 ? Math.max(safeTime, slot.lastEndTime + 0.003) : safeTime;
    slot.lastEndTime = finalTime + Math.max(attDecSec, durSec + relSec) + 0.02;

    try {
      slot.synth.triggerAttackRelease(note, durSec, finalTime, velocity);
    } catch {
      // Never allow an edge WebAudio timing drift to crash playback
    }
  }

  resetFuture(): void {
    if (this.context.isOffline) return;
    const now = this.context.currentTime;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].lastEndTime > now - 0.01) {
        try {
          this.slots[i].synth.dispose();
        } catch {
          // Ignore disposal edge case
        }
        this.slots[i] = { synth: this.factory(), lastEndTime: -1 };
      }
    }
  }

  dispose(): void {
    this.slots.forEach((s) => {
      try {
        s.synth.dispose();
      } catch {
        // Ignore disposal edge case
      }
    });
    this.slots = [];
  }
}

interface NoiseSlot extends VoiceSlotState {
  synth: Tone.NoiseSynth;
}

class SafeNoiseVoicePool {
  private slots: NoiseSlot[] = [];
  private readonly context: Tone.BaseContext;
  private readonly maxVoices: number;
  private readonly factory: () => Tone.NoiseSynth;

  constructor(
    context: Tone.BaseContext,
    maxVoices: number,
    factory: () => Tone.NoiseSynth
  ) {
    this.context = context;
    this.maxVoices = maxVoices;
    this.factory = factory;
    this.slots.push({ synth: this.factory(), lastEndTime: -1 });
  }

  trigger(duration: Tone.Unit.Time, time: number, velocity?: number): void {
    const ctxNow = this.context.currentTime;
    const requestedTime = Number.isFinite(time) ? time : ctxNow;
    const safeTime = Math.max(ctxNow, requestedTime);
    const effectiveMax = this.context.isOffline ? Math.max(this.maxVoices, 16) : this.maxVoices;
    const choice = pickMonotonicVoiceSlot(this.slots, safeTime, effectiveMax);

    let slot: NoiseSlot;
    if (choice.action === 'grow') {
      slot = { synth: this.factory(), lastEndTime: -1 };
      this.slots.push(slot);
    } else if (choice.action === 'replace' && !this.context.isOffline) {
      try {
        this.slots[choice.index].synth.dispose();
      } catch {
        // Ignore disposal edge case
      }
      slot = { synth: this.factory(), lastEndTime: -1 };
      this.slots[choice.index] = slot;
    } else {
      slot = this.slots[choice.index];
    }

    const durSec = Math.max(0.015, slot.synth.toSeconds(duration));
    const attDecSec =
      slot.synth.toSeconds(slot.synth.envelope.attack) +
      slot.synth.toSeconds(slot.synth.envelope.decay);
    const relSec = slot.synth.toSeconds(slot.synth.envelope.release);
    const finalTime =
      slot.lastEndTime >= 0 ? Math.max(safeTime, slot.lastEndTime + 0.003) : safeTime;
    slot.lastEndTime = finalTime + Math.max(attDecSec, durSec + relSec) + 0.02;

    try {
      slot.synth.triggerAttackRelease(durSec, finalTime, velocity);
    } catch {
      // Never allow an edge WebAudio timing drift to crash playback
    }
  }

  resetFuture(): void {
    if (this.context.isOffline) return;
    const now = this.context.currentTime;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].lastEndTime > now - 0.01) {
        try {
          this.slots[i].synth.dispose();
        } catch {
          // Ignore disposal edge case
        }
        this.slots[i] = { synth: this.factory(), lastEndTime: -1 };
      }
    }
  }

  dispose(): void {
    this.slots.forEach((s) => {
      try {
        s.synth.dispose();
      } catch {
        // Ignore disposal edge case
      }
    });
    this.slots = [];
  }
}

interface SynthRig {
  grandPiano: GrandPianoEngine;
  melodyPiano: GrandPianoEngine;
  acousticGuitar: AcousticGuitarEngine;
  rhodes: Tone.PolySynth;
  bass: SafePitchedVoicePool<Tone.MonoSynth>;
  kick: SafePitchedVoicePool<Tone.MembraneSynth>;
  snare: SafeNoiseVoicePool;
  hat: SafeNoiseVoicePool;
  slap: SafeNoiseVoicePool;
  bodyThump: SafePitchedVoicePool<Tone.MembraneSynth>;
  bodySlap: SafeNoiseVoicePool;
  metronome: SafePitchedVoicePool<Tone.MembraneSynth>;
  stringsPad: Tone.PolySynth;
  melodySynth: Tone.PolySynth;
  masterGain: Tone.Gain;
  backingBus: Tone.Gain;
  drumBus: Tone.Gain;
  melodyBus: Tone.Gain;
  metronomeBus: Tone.Gain;
  backingWetBus: Tone.Gain | null;
  drumWetBus: Tone.Gain | null;
  melodyWetBus: Tone.Gain | null;
  fftAnalyser: Tone.Analyser | null;
  waveAnalyser: Tone.Analyser | null;
  resetFutureVoices: () => void;
  dispose: () => void;
}

function createSynthRig(
  destination: Tone.InputNode,
  enableAnalyser = false,
  predecodedPianoBuffers?: Map<string, AudioBuffer>,
  predecodedGuitarBuffers?: Map<string, AudioBuffer>,
  offlineFast = false
): SynthRig {
  const masterGain = new Tone.Gain(0.88);
  masterGain.connect(destination);
  let fftAnalyser: Tone.Analyser | null = null;
  let waveAnalyser: Tone.Analyser | null = null;
  if (enableAnalyser) {
    try {
      fftAnalyser = new Tone.Analyser('fft', 128);
      fftAnalyser.smoothing = 0.78;
      waveAnalyser = new Tone.Analyser('waveform', 128);
      masterGain.connect(fftAnalyser);
      masterGain.connect(waveAnalyser);
    } catch {
      fftAnalyser = null;
      waveAnalyser = null;
    }
  }
  // Skip Tone.Reverb convolution IR generation inside OfflineAudioContext to avoid stalls/hangs
  const reverb = offlineFast ? null : new Tone.Reverb({ decay: 1.8, wet: 0.22 }).connect(masterGain);
  const wetBus: Tone.InputNode = reverb ?? masterGain;

  const backingBus = new Tone.Gain(channelVolumes.backing).connect(masterGain);
  const drumBus = new Tone.Gain(channelVolumes.drums).connect(masterGain);
  const melodyBus = new Tone.Gain(channelVolumes.melody).connect(masterGain);
  const metronomeBus = new Tone.Gain(channelVolumes.metronome).connect(masterGain);
  const backingWetGain = reverb ? new Tone.Gain(channelVolumes.backing).connect(wetBus) : null;
  const drumWetGain = reverb ? new Tone.Gain(channelVolumes.drums).connect(wetBus) : null;
  const melodyWetGain = reverb ? new Tone.Gain(channelVolumes.melody).connect(wetBus) : null;
  const backingWetBus: Tone.InputNode = backingWetGain ?? backingBus;
  const drumWetBus: Tone.InputNode = drumWetGain ?? drumBus;
  const melodyWetBus: Tone.InputNode = melodyWetGain ?? melodyBus;

  // Concert Grand Piano studio sample + acoustic engine (separate backing & melody buses)
  const grandPiano = new GrandPianoEngine(
    masterGain.context,
    backingBus.input,
    predecodedPianoBuffers
  );
  const melodyPiano = new GrandPianoEngine(
    masterGain.context,
    melodyBus.input,
    predecodedPianoBuffers
  );

  const rhodesFilter = new Tone.Filter(3400, 'lowpass').connect(backingWetBus);
  const rhodes = new Tone.PolySynth(Tone.FMSynth, {
    harmonicity: 2,
    modulationIndex: 1.45,
    oscillator: { type: 'sine' },
    modulation: { type: 'triangle' },
    envelope: { attack: 0.012, decay: 0.55, sustain: 0.34, release: 0.95 },
    modulationEnvelope: { attack: 0.008, decay: 0.24, sustain: 0.08, release: 0.38 },
    volume: -7,
  }).connect(rhodesFilter);

  // Studio-sampled Acoustic Guitar routed directly through its own calibrated studio room bus
  const acousticGuitar = new AcousticGuitarEngine(
    masterGain.context,
    backingBus.input,
    predecodedGuitarBuffers
  );

  const bass = new SafePitchedVoicePool(masterGain.context, 4, () =>
    new Tone.MonoSynth({
      context: masterGain.context,
      oscillator: { type: 'triangle' },
      filter: { Q: 1.2, type: 'lowpass', rolloff: -12 },
      envelope: { attack: 0.025, decay: 0.34, sustain: 0.45, release: 0.38 },
      filterEnvelope: {
        attack: 0.014,
        decay: 0.22,
        sustain: 0.28,
        release: 0.3,
        baseFrequency: 68,
        octaves: 1.4,
      },
      volume: -12,
    }).connect(backingBus)
  );

  const kick = new SafePitchedVoicePool(masterGain.context, 4, () =>
    new Tone.MembraneSynth({
      context: masterGain.context,
      pitchDecay: 0.04,
      octaves: 4.5,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.002, decay: 0.28, sustain: 0.01, release: 0.25 },
      volume: -6,
    }).connect(drumBus)
  );

  const snareFilter = new Tone.Filter(1800, 'bandpass').connect(drumWetBus);
  const snare = new SafeNoiseVoicePool(masterGain.context, 4, () =>
    new Tone.NoiseSynth({
      context: masterGain.context,
      noise: { type: 'pink' },
      envelope: { attack: 0.003, decay: 0.14, sustain: 0, release: 0.05 },
      volume: -14,
    }).connect(snareFilter)
  );

  const hatFilter = new Tone.Filter(6800, 'highpass').connect(drumBus);
  const hat = new SafeNoiseVoicePool(masterGain.context, 4, () =>
    new Tone.NoiseSynth({
      context: masterGain.context,
      noise: { type: 'white' },
      envelope: { attack: 0.001, decay: 0.045, sustain: 0, release: 0.03 },
      volume: -20,
    }).connect(hatFilter)
  );

  const slapFilter = new Tone.Filter(980, 'bandpass').connect(drumBus);
  slapFilter.Q.value = 1.6;
  const slap = new SafeNoiseVoicePool(masterGain.context, 4, () =>
    new Tone.NoiseSynth({
      context: masterGain.context,
      noise: { type: 'brown' },
      envelope: { attack: 0.001, decay: 0.055, sustain: 0, release: 0.04 },
      volume: -10,
    }).connect(slapFilter)
  );

  const bodyThump = new SafePitchedVoicePool(masterGain.context, 3, () =>
    new Tone.MembraneSynth({
      context: masterGain.context,
      pitchDecay: 0.04,
      octaves: 4.5,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.002, decay: 0.24, sustain: 0.01, release: 0.18 },
      volume: -6,
    }).connect(drumBus)
  );

  const bodySlap = new SafeNoiseVoicePool(masterGain.context, 3, () =>
    new Tone.NoiseSynth({
      context: masterGain.context,
      noise: { type: 'brown' },
      envelope: { attack: 0.001, decay: 0.055, sustain: 0, release: 0.04 },
      volume: -10,
    }).connect(slapFilter)
  );

  const metronome = new SafePitchedVoicePool(masterGain.context, 3, () =>
    new Tone.MembraneSynth({
      context: masterGain.context,
      pitchDecay: 0.012,
      octaves: 2.0,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.001, decay: 0.055, sustain: 0, release: 0.025 },
      volume: -12,
    }).connect(metronomeBus)
  );

  const stringsFilter = new Tone.Filter(1450, 'lowpass').connect(backingWetBus);
  const stringsPad = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'sawtooth4' },
    envelope: { attack: 0.62, decay: 0.42, sustain: 0.72, release: 1.85 },
    volume: -16.5,
  }).connect(stringsFilter);

  const synthFilter = new Tone.Filter(2300, 'lowpass').connect(melodyWetBus);
  const melodySynth = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'sawtooth4' },
    envelope: { attack: 0.025, decay: 0.25, sustain: 0.52, release: 0.45 },
    volume: -8,
  }).connect(synthFilter);

  const resetFutureVoices = () => {
    bass.resetFuture();
    kick.resetFuture();
    snare.resetFuture();
    hat.resetFuture();
    slap.resetFuture();
    bodyThump.resetFuture();
    bodySlap.resetFuture();
    metronome.resetFuture();
  };

  return {
    grandPiano,
    melodyPiano,
    acousticGuitar,
    rhodes,
    bass,
    kick,
    snare,
    hat,
    slap,
    bodyThump,
    bodySlap,
    metronome,
    stringsPad,
    melodySynth,
    masterGain,
    backingBus,
    drumBus,
    melodyBus,
    metronomeBus,
    backingWetBus: backingWetGain,
    drumWetBus: drumWetGain,
    melodyWetBus: melodyWetGain,
    fftAnalyser,
    waveAnalyser,
    resetFutureVoices,
    dispose: () => {
      grandPiano.dispose();
      melodyPiano.dispose();
      acousticGuitar.dispose();
      rhodes.dispose();
      rhodesFilter.dispose();
      bass.dispose();
      kick.dispose();
      snare.dispose();
      snareFilter.dispose();
      hat.dispose();
      hatFilter.dispose();
      slap.dispose();
      bodyThump.dispose();
      bodySlap.dispose();
      slapFilter.dispose();
      metronome.dispose();
      stringsPad.dispose();
      stringsFilter.dispose();
      melodySynth.dispose();
      synthFilter.dispose();
      backingWetGain?.dispose();
      drumWetGain?.dispose();
      melodyWetGain?.dispose();
      backingBus.dispose();
      drumBus.dispose();
      melodyBus.dispose();
      metronomeBus.dispose();
      reverb?.dispose();
      fftAnalyser?.dispose();
      waveAnalyser?.dispose();
      masterGain.dispose();
    },
  };
}

let channelVolumes: StudioChannelVolumes = { ...DEFAULT_STUDIO_CHANNEL_VOLUMES };

export function getStudioChannelVolumes(): StudioChannelVolumes {
  return { ...channelVolumes };
}

export function setStudioChannelVolumes(partial: Partial<StudioChannelVolumes>): StudioChannelVolumes {
  const clamp = (v: number) => Math.max(0, Math.min(1.25, Number.isFinite(v) ? v : 1));
  channelVolumes = {
    backing: partial.backing !== undefined ? clamp(partial.backing) : channelVolumes.backing,
    drums: partial.drums !== undefined ? clamp(partial.drums) : channelVolumes.drums,
    melody: partial.melody !== undefined ? clamp(partial.melody) : channelVolumes.melody,
    metronome: partial.metronome !== undefined ? clamp(partial.metronome) : channelVolumes.metronome,
  };
  if (liveRig) {
    const now = Tone.now();
    liveRig.backingBus.gain.rampTo(channelVolumes.backing, 0.04, now);
    liveRig.drumBus.gain.rampTo(channelVolumes.drums, 0.04, now);
    liveRig.melodyBus.gain.rampTo(channelVolumes.melody, 0.04, now);
    liveRig.metronomeBus.gain.rampTo(channelVolumes.metronome, 0.04, now);
    liveRig.backingWetBus?.gain.rampTo(channelVolumes.backing, 0.04, now);
    liveRig.drumWetBus?.gain.rampTo(channelVolumes.drums, 0.04, now);
    liveRig.melodyWetBus?.gain.rampTo(channelVolumes.melody, 0.04, now);
  }
  return { ...channelVolumes };
}

let liveRig: SynthRig | null = null;
let activeLoopParts: Tone.Part[] = [];
let playheadRafId = 0;
let progressionTimers: number[] = [];
let activePlaybackSessionId = 0;
let activeEndTimerId = 0;
let analyserTimeBuf: Float32Array<ArrayBuffer> | null = null;
let analyserFreqBuf: Uint8Array<ArrayBuffer> | null = null;

function ensureLiveRig(): SynthRig {
  if (!liveRig) {
    liveRig = createSynthRig(Tone.getDestination(), true);
  }
  return liveRig;
}

export function warmConcertGrandSamples(): Promise<void> {
  return preloadPianoSampleBytes();
}

export function warmAcousticGuitarSamples(): Promise<void> {
  return preloadGuitarSampleBytes();
}

export function getLoadedPianoSampleCount(): number {
  return getDecodedPianoSampleCount();
}

async function ensureLivePianoSamplesReady(rig: SynthRig, maxWaitMs = 2500): Promise<void> {
  if (
    rig.grandPiano.hasDecodedSamples() &&
    rig.melodyPiano.hasDecodedSamples() &&
    getDecodedPianoSampleCount() >= 30
  ) {
    return;
  }
  await Promise.race([
    Promise.all([
      rig.grandPiano.ensureLoaded(),
      rig.melodyPiano.ensureLoaded(),
    ]).then(() => undefined),
    new Promise<void>((resolve) => window.setTimeout(resolve, maxWaitMs)),
  ]);
}

async function ensureLiveGuitarSamplesReady(rig: SynthRig, maxWaitMs = 3000): Promise<void> {
  if (
    rig.acousticGuitar.hasDecodedSamples() &&
    getDecodedGuitarSampleCount() >= GUITAR_SAMPLE_MANIFEST.length
  ) {
    return;
  }
  await Promise.race([
    rig.acousticGuitar.ensureLoaded().then(() => undefined),
    new Promise<void>((resolve) => window.setTimeout(resolve, maxWaitMs)),
  ]);
}

export interface LiveAudioFrame {
  waveform: Float32Array;
  spectrum: Uint8Array;
  rms: number;
}

export function getLiveAudioFrame(): LiveAudioFrame | null {
  const fft = liveRig?.fftAnalyser;
  const wave = liveRig?.waveAnalyser;
  if (!fft || !wave) return null;

  const waveVals = wave.getValue();
  const fftVals = fft.getValue();
  const waveArr = waveVals instanceof Float32Array ? waveVals : waveVals[0];
  const fftArr = fftVals instanceof Float32Array ? fftVals : fftVals[0];
  if (!waveArr || !fftArr) return null;

  if (!analyserTimeBuf || analyserTimeBuf.length !== waveArr.length) {
    analyserTimeBuf = new Float32Array(new ArrayBuffer(waveArr.length * 4));
  }
  if (!analyserFreqBuf || analyserFreqBuf.length !== fftArr.length) {
    analyserFreqBuf = new Uint8Array(new ArrayBuffer(fftArr.length));
  }

  let sumSq = 0;
  for (let i = 0; i < waveArr.length; i++) {
    const sample = Number.isFinite(waveArr[i]) ? waveArr[i] : 0;
    analyserTimeBuf[i] = sample;
    sumSq += sample * sample;
  }
  for (let i = 0; i < fftArr.length; i++) {
    const db = Number.isFinite(fftArr[i]) ? fftArr[i] : -100;
    analyserFreqBuf[i] = Math.max(0, Math.min(255, Math.round(((db + 92) / 68) * 255)));
  }

  const rms = Math.sqrt(sumSq / Math.max(1, waveArr.length));
  return {
    waveform: analyserTimeBuf,
    spectrum: analyserFreqBuf,
    rms,
  };
}

export function setMasterVolume(gain: number): void {
  const clamped = Math.max(0, Math.min(1, gain));
  if (liveRig) {
    try {
      liveRig.masterGain.gain.rampTo(clamped, 0.08);
    } catch {
      liveRig.masterGain.gain.value = clamped;
    }
  }
}

function resolveMidisFromNoteNames(notes: string[]): number[] {
  return notes
    .map((n) => Note.midi(n))
    .filter((m): m is number => typeof m === 'number');
}

type CoreVoiceToken = 'B1' | 'B2' | '3' | '2' | '1' | 'SLAP';

interface CoreArpStep {
  beat: number;
  voices: CoreVoiceToken[];
  vel: number;
  durBeats?: number;
  staccato?: boolean;
}

function isCoreArpPattern(
  pattern: ConcreteArpeggioPatternId
): pattern is Exclude<ConcreteArpeggioPatternId, 'ballad-wave' | 'lofi-broken' | 'rising-arp' | 'falling-arp' | 'pinch-plucked' | 'rich-block' | 'pop-comp'> {
  return pattern.startsWith('arp-');
}

function buildCoreArpSteps(
  pattern: ConcreteArpeggioPatternId,
  durationBeats: number
): CoreArpStep[] {
  const steps: CoreArpStep[] = [];
  switch (pattern) {
    case 'arp-ballad-1': {
      // B - 3 - 2 - 1
      if (durationBeats <= 2.2) {
        steps.push(
          { beat: 0, voices: ['B1'], vel: 0.48, durBeats: 1.45 },
          { beat: 0.5, voices: ['3'], vel: 0.31, durBeats: 0.9 },
          { beat: 1.0, voices: ['2'], vel: 0.34, durBeats: 0.85 },
          { beat: 1.5, voices: ['1'], vel: 0.38, durBeats: 0.75 }
        );
      } else {
        steps.push(
          { beat: 0, voices: ['B1'], vel: 0.48, durBeats: 1.8 },
          { beat: 1, voices: ['3'], vel: 0.34, durBeats: 1.4 },
          { beat: 2, voices: ['2'], vel: 0.32, durBeats: 1.2 },
          { beat: 3, voices: ['1'], vel: 0.38, durBeats: 1.1 }
        );
      }
      break;
    }
    case 'arp-ballad-2': {
      // B - 3 - 2 - 3 - 1 - 3 - 2 - 3 (nhịp 2/4 nén gọn đủ B - 3 - 2 - 1)
      if (durationBeats <= 2.2) {
        steps.push(
          { beat: 0, voices: ['B1'], vel: 0.48, durBeats: 1.55 },
          { beat: 0.5, voices: ['3'], vel: 0.29, durBeats: 0.8 },
          { beat: 1.0, voices: ['2'], vel: 0.34, durBeats: 0.85 },
          { beat: 1.5, voices: ['1'], vel: 0.39, durBeats: 0.85 }
        );
      } else {
        steps.push(
          { beat: 0, voices: ['B1'], vel: 0.48, durBeats: 1.85 },
          { beat: 0.5, voices: ['3'], vel: 0.28, durBeats: 0.9 },
          { beat: 1.0, voices: ['2'], vel: 0.33, durBeats: 0.95 },
          { beat: 1.5, voices: ['3'], vel: 0.25, durBeats: 0.75 },
          { beat: 2.0, voices: ['1'], vel: 0.40, durBeats: 1.15 },
          { beat: 2.5, voices: ['3'], vel: 0.25, durBeats: 0.75 },
          { beat: 3.0, voices: ['2'], vel: 0.32, durBeats: 0.85 },
          { beat: 3.5, voices: ['3'], vel: 0.24, durBeats: 0.65 }
        );
      }
      break;
    }
    case 'arp-ballad-3': {
      // B - 3 - (2+1) - 3 - (2+1) - 3
      steps.push(
        { beat: 0, voices: ['B1'], vel: 0.48, durBeats: 1.8 },
        { beat: 0.5, voices: ['3'], vel: 0.29, durBeats: 0.7 },
        { beat: 1.0, voices: ['2', '1'], vel: 0.39, durBeats: 0.9 },
        { beat: 1.5, voices: ['3'], vel: 0.27, durBeats: 0.7 },
        { beat: 2.0, voices: ['2', '1'], vel: 0.38, durBeats: 0.9 },
        { beat: 2.5, voices: ['3'], vel: 0.27, durBeats: 0.7 },
        { beat: 3.0, voices: ['2', '1'], vel: 0.36, durBeats: 0.85 },
        { beat: 3.5, voices: ['3'], vel: 0.25, durBeats: 0.65 }
      );
      break;
    }
    case 'arp-country-folk': {
      // B1 - (3+2+1) - B2 - (3+2+1)
      if (durationBeats <= 2.2) {
        steps.push(
          { beat: 0, voices: ['B1'], vel: 0.49, durBeats: 0.7 },
          { beat: 0.5, voices: ['3', '2', '1'], vel: 0.40, durBeats: 0.48 },
          { beat: 1.0, voices: ['B2'], vel: 0.44, durBeats: 0.7 },
          { beat: 1.5, voices: ['3', '2', '1'], vel: 0.40, durBeats: 0.48 }
        );
      } else {
        steps.push(
          { beat: 0, voices: ['B1'], vel: 0.50, durBeats: 0.95 },
          { beat: 1.0, voices: ['3', '2', '1'], vel: 0.41, durBeats: 0.65 },
          { beat: 2.0, voices: ['B2'], vel: 0.45, durBeats: 0.95 },
          { beat: 3.0, voices: ['3', '2', '1'], vel: 0.41, durBeats: 0.65 }
        );
      }
      break;
    }
    case 'arp-ballad-drive': {
      // B - 3 - 2 - 1 - 2 - 3 - 2 - 1 (cao trào dồn)
      steps.push(
        { beat: 0, voices: ['B1'], vel: 0.50, durBeats: 1.75 },
        { beat: 0.5, voices: ['3'], vel: 0.33, durBeats: 0.7 },
        { beat: 1.0, voices: ['2'], vel: 0.36, durBeats: 0.75 },
        { beat: 1.5, voices: ['1'], vel: 0.42, durBeats: 0.8 },
        { beat: 2.0, voices: ['2'], vel: 0.37, durBeats: 0.75 },
        { beat: 2.5, voices: ['3'], vel: 0.34, durBeats: 0.7 },
        { beat: 3.0, voices: ['2'], vel: 0.38, durBeats: 0.7 },
        { beat: 3.5, voices: ['1'], vel: 0.44, durBeats: 0.75 }
      );
      break;
    }
    case 'arp-percussive-slap': {
      // B - 3 - 2 - [Đập] - 3 - 2 - 1 - [Đập]
      steps.push(
        { beat: 0, voices: ['B1'], vel: 0.50, durBeats: 1.4 },
        { beat: 0.5, voices: ['3'], vel: 0.33, durBeats: 0.6 },
        { beat: 0.75, voices: ['2'], vel: 0.32, durBeats: 0.5 },
        { beat: 1.0, voices: ['SLAP'], vel: 0.68, durBeats: 0.25 },
        { beat: 1.5, voices: ['3'], vel: 0.32, durBeats: 0.6 },
        { beat: 2.0, voices: ['2'], vel: 0.36, durBeats: 0.7 },
        { beat: 2.5, voices: ['1'], vel: 0.41, durBeats: 0.7 },
        { beat: 3.0, voices: ['SLAP'], vel: 0.72, durBeats: 0.25 },
        { beat: 3.5, voices: ['3', '2'], vel: 0.28, durBeats: 0.45 }
      );
      break;
    }
    case 'arp-valse-even': {
      // B - 3 - 2 - 1 - 2 - 3 (6 nốt móc đơn đều cho nhịp 3/4)
      steps.push(
        { beat: 0, voices: ['B1'], vel: 0.48, durBeats: 1.6 },
        { beat: 0.5, voices: ['3'], vel: 0.30, durBeats: 0.85 },
        { beat: 1.0, voices: ['2'], vel: 0.34, durBeats: 0.85 },
        { beat: 1.5, voices: ['1'], vel: 0.39, durBeats: 0.9 },
        { beat: 2.0, voices: ['2'], vel: 0.32, durBeats: 0.8 },
        { beat: 2.5, voices: ['3'], vel: 0.29, durBeats: 0.7 },
        { beat: 3.0, voices: ['2'], vel: 0.31, durBeats: 0.7 },
        { beat: 3.5, voices: ['3'], vel: 0.27, durBeats: 0.6 }
      );
      break;
    }
    case 'arp-valse-boom-chat': {
      // B - (3+2+1) - (3+2+1) (Bùm - Chát - Chát)
      steps.push(
        { beat: 0, voices: ['B1'], vel: 0.52, durBeats: 0.95 },
        { beat: 1.0, voices: ['3', '2', '1'], vel: 0.37, durBeats: 0.48 },
        { beat: 2.0, voices: ['3', '2', '1'], vel: 0.33, durBeats: 0.48 },
        { beat: 3.0, voices: ['3', '2', '1'], vel: 0.32, durBeats: 0.48 }
      );
      break;
    }
    case 'arp-slow-rock-68': {
      // B - 3 - 2 - 1 - 2 - 3 (6/8 nhấn mạnh phách 1 & phách 4)
      const scale = durationBeats >= 3.6 && durationBeats <= 4.3 ? 4 / 3 : 1;
      steps.push(
        { beat: 0 * scale, voices: ['B1'], vel: 0.50, durBeats: 1.7 },
        { beat: 0.5 * scale, voices: ['3'], vel: 0.29, durBeats: 0.75 },
        { beat: 1.0 * scale, voices: ['2'], vel: 0.31, durBeats: 0.75 },
        { beat: 1.5 * scale, voices: ['1'], vel: 0.44, durBeats: 1.15 },
        { beat: 2.0 * scale, voices: ['2'], vel: 0.30, durBeats: 0.75 },
        { beat: 2.5 * scale, voices: ['3'], vel: 0.28, durBeats: 0.7 }
      );
      break;
    }
    case 'arp-bossa-funky': {
      // Đảo phách / ngắt tiếng (staccato / mute)
      steps.push(
        { beat: 0, voices: ['B1'], vel: 0.49, durBeats: 0.58, staccato: true },
        { beat: 0.75, voices: ['3', '2'], vel: 0.38, durBeats: 0.28, staccato: true },
        { beat: 1.5, voices: ['B2'], vel: 0.41, durBeats: 0.36, staccato: true },
        { beat: 1.75, voices: ['2', '1'], vel: 0.43, durBeats: 0.24, staccato: true },
        { beat: 2.5, voices: ['3', '2', '1'], vel: 0.37, durBeats: 0.26, staccato: true },
        { beat: 3.25, voices: ['2', '1'], vel: 0.35, durBeats: 0.24, staccato: true }
      );
      break;
    }
    default:
      break;
  }

  return steps.filter((s) => s.beat < Math.max(0.5, durationBeats - 0.08));
}

function resolveVoiceMidisForStep(
  tokens: CoreVoiceToken[],
  rootMidi: number,
  fifthMidi: number,
  rightHandMidis: number[]
): { midis: number[]; hasSlap: boolean } {
  const s3 = rightHandMidis[0] ?? rootMidi + 12;
  const s2 =
    rightHandMidis.length >= 3
      ? rightHandMidis[1]
      : rightHandMidis[Math.min(1, rightHandMidis.length - 1)] ?? rootMidi + 16;
  const s1 = rightHandMidis[rightHandMidis.length - 1] ?? rootMidi + 19;

  const midis: number[] = [];
  let hasSlap = false;
  tokens.forEach((tok) => {
    if (tok === 'SLAP') {
      hasSlap = true;
    } else if (tok === 'B1') {
      midis.push(rootMidi);
    } else if (tok === 'B2') {
      midis.push(fifthMidi);
    } else if (tok === '3') {
      midis.push(s3);
    } else if (tok === '2') {
      midis.push(s2);
    } else if (tok === '1') {
      midis.push(s1);
    }
  });
  return {
    midis: Array.from(new Set(midis)),
    hasSlap,
  };
}

function triggerGrandPianoBacking(
  rig: SynthRig,
  bassMidis: number[],
  rightHandMidis: number[],
  durationBeats: number,
  secPerBeat: number,
  time: number,
  pattern: BackingPatternId,
  sustainPedal: boolean,
  dynamicScale = 1
) {
  if (rightHandMidis.length === 0 && bassMidis.length === 0) return;
  const totalDurSec = Math.max(0.28, durationBeats * secPerBeat);
  const concretePattern: ConcreteArpeggioPatternId =
    resolveConcreteArpPattern(pattern) ?? 'ballad-wave';
  const lastRhIdx = Math.max(0, rightHandMidis.length - 1);
  const rootMidi = bassMidis[0] ?? (rightHandMidis[0] ? rightHandMidis[0] - 12 : 48);
  const fifthMidi = bassMidis[1] ?? rootMidi + 7;
  const scaleVel = (v: number) => Math.max(0.16, Math.min(0.76, v * dynamicScale));

  if (isCoreArpPattern(concretePattern)) {
    const steps = buildCoreArpSteps(concretePattern, durationBeats);
    steps.forEach((step) => {
      const when = time + step.beat * secPerBeat;
      const { midis, hasSlap } = resolveVoiceMidisForStep(
        step.voices,
        rootMidi,
        fifthMidi,
        rightHandMidis
      );
      if (hasSlap) {
        rig.bodySlap.trigger('32n', when, scaleVel(step.vel));
        rig.bodyThump.trigger('G1', '32n', when, scaleVel(step.vel * 0.26));
      }
      const noteDurSec = Math.max(
        0.16,
        Math.min(totalDurSec, (step.durBeats ?? 0.85) * secPerBeat)
      );
      midis.forEach((midi, idx) => {
        rig.grandPiano.triggerNote(
          midi,
          noteDurSec,
          when + idx * 0.01,
          scaleVel(step.vel),
          step.staccato ? false : sustainPedal
        );
      });
    });
    return;
  }

  if (concretePattern === 'ballad-wave') {
    // Bass root beat 0, gentle fifth at 0.5 beat, warm octave color at 1.0 beat
    rig.grandPiano.triggerNote(
      rootMidi,
      Math.min(totalDurSec * 0.96, 2.9),
      time,
      scaleVel(0.43),
      sustainPedal
    );
    if (durationBeats >= 1.25) {
      rig.grandPiano.triggerNote(
        fifthMidi,
        Math.min(totalDurSec * 0.8, 2.1),
        time + secPerBeat * 0.5,
        scaleVel(0.29),
        sustainPedal
      );
    }
    if (durationBeats >= 1.75 && rootMidi + 12 <= 58) {
      rig.grandPiano.triggerNote(
        rootMidi + 12,
        Math.min(totalDurSec * 0.7, 1.8),
        time + secPerBeat,
        scaleVel(0.26),
        sustainPedal
      );
    }

    // Soft rolled RH pad on beat 0 with natural finger roll
    rightHandMidis.forEach((midi, idx) => {
      const isTop = idx === lastRhIdx;
      rig.grandPiano.triggerNote(
        midi,
        Math.min(totalDurSec * 0.88, 2.2),
        time + idx * 0.016,
        scaleVel(isTop ? 0.39 : 0.25 + (idx % 2) * 0.025),
        sustainPedal
      );
    });

    // Gentle 8th-note ballad ripple (velvet touch) from beat 1.5 onward
    if (rightHandMidis.length >= 2 && durationBeats >= 2) {
      const steps = Math.floor((durationBeats - 0.35) / 0.5);
      for (let s = 3; s <= steps; s++) {
        const noteIdx = (s - 2) % rightHandMidis.length;
        const targetMidi = rightHandMidis[noteIdx];
        const vel = noteIdx === lastRhIdx ? 0.29 : 0.21;
        rig.grandPiano.triggerNote(
          targetMidi,
          Math.max(0.48, secPerBeat * 1.0),
          time + s * 0.5 * secPerBeat + (s % 2 === 1 ? 0.004 : 0),
          scaleVel(vel),
          sustainPedal
        );
      }
    }
    return;
  }

  if (concretePattern === 'lofi-broken') {
    // Dusty, breathing Lofi Piano voicing with subtle pocket swing & airy spaces
    rig.grandPiano.triggerNote(
      rootMidi,
      Math.min(totalDurSec * 0.95, 2.6),
      time,
      scaleVel(0.44),
      sustainPedal
    );
    if (durationBeats >= 1.75) {
      rig.grandPiano.triggerNote(
        fifthMidi,
        Math.min(totalDurSec * 0.72, 1.8),
        time + secPerBeat * 1.52,
        scaleVel(0.32),
        sustainPedal
      );
    }
    const brokenOffsets = [0.18, 0.78, 1.78, 2.75, 3.52].filter(
      (b) => b < durationBeats - 0.2
    );
    brokenOffsets.forEach((beatOff, stepIdx) => {
      const midi = rightHandMidis[stepIdx % rightHandMidis.length];
      if (midi === undefined) return;
      const isColor = stepIdx === brokenOffsets.length - 1 || stepIdx === 0;
      rig.grandPiano.triggerNote(
        midi,
        Math.max(0.48, secPerBeat * 1.15),
        time + beatOff * secPerBeat,
        scaleVel(isColor ? 0.38 : 0.26),
        sustainPedal
      );
    });
    return;
  }

  if (concretePattern === 'rising-arp') {
    // Ascending harp-like arpeggio from bass up through upper chord extensions
    const allNotes = [rootMidi, fifthMidi, ...rightHandMidis];
    const uniqueAsc = allNotes.filter((m, idx) => idx === 0 || m !== allNotes[idx - 1]);
    const stepBeats =
      durationBeats >= 3.5 ? 0.5 : Math.max(0.25, (durationBeats * 0.72) / Math.max(2, uniqueAsc.length));
    uniqueAsc.forEach((midi, idx) => {
      const beatPos = idx * stepBeats;
      if (beatPos >= durationBeats - 0.15) return;
      const progress = idx / Math.max(1, uniqueAsc.length - 1);
      rig.grandPiano.triggerNote(
        midi,
        Math.max(0.55, (durationBeats - beatPos) * secPerBeat * 0.92),
        time + beatPos * secPerBeat,
        scaleVel(0.32 + progress * 0.12),
        sustainPedal
      );
    });
    // Gentle echo of upper two notes at tail if 4-beat bar
    if (durationBeats >= 3.5 && rightHandMidis.length >= 2) {
      rig.grandPiano.triggerNote(
        rightHandMidis[lastRhIdx - 1],
        secPerBeat * 0.9,
        time + 3.0 * secPerBeat,
        scaleVel(0.27),
        sustainPedal
      );
      rig.grandPiano.triggerNote(
        rightHandMidis[lastRhIdx],
        secPerBeat * 0.85,
        time + 3.5 * secPerBeat,
        scaleVel(0.31),
        sustainPedal
      );
    }
    return;
  }

  if (concretePattern === 'falling-arp') {
    // Luminous top note + bass pinch on beat 0, then cascading downward
    rig.grandPiano.triggerNote(
      rootMidi,
      Math.min(totalDurSec * 0.95, 2.7),
      time,
      scaleVel(0.46),
      sustainPedal
    );
    const descNotes = [...rightHandMidis].reverse();
    if (descNotes[0] !== undefined) {
      rig.grandPiano.triggerNote(
        descNotes[0],
        Math.min(totalDurSec * 0.88, 2.2),
        time + 0.012,
        scaleVel(0.44),
        sustainPedal
      );
    }
    const stepBeats = durationBeats >= 3 ? 0.5 : Math.max(0.25, (durationBeats * 0.65) / Math.max(2, descNotes.length));
    descNotes.slice(1).forEach((midi, idx) => {
      const beatPos = (idx + 1) * stepBeats;
      if (beatPos >= durationBeats - 0.15) return;
      rig.grandPiano.triggerNote(
        midi,
        Math.max(0.45, (durationBeats - beatPos) * secPerBeat * 0.85),
        time + beatPos * secPerBeat,
        scaleVel(Math.max(0.25, 0.36 - idx * 0.03)),
        sustainPedal
      );
    });
    if (durationBeats >= 3 && fifthMidi) {
      rig.grandPiano.triggerNote(
        fifthMidi,
        secPerBeat * 1.1,
        time + (durationBeats - 1) * secPerBeat,
        scaleVel(0.31),
        sustainPedal
      );
    }
    return;
  }

  if (concretePattern === 'pinch-plucked') {
    // Acoustic fingerstyle pinch: bass + top note together, alternating thumb & inner strings
    const topMidi = rightHandMidis[lastRhIdx] ?? rootMidi + 12;
    rig.grandPiano.triggerNote(
      rootMidi,
      Math.min(totalDurSec * 0.92, 2.3),
      time,
      scaleVel(0.46),
      sustainPedal
    );
    rig.grandPiano.triggerNote(
      topMidi,
      Math.min(totalDurSec * 0.82, 1.8),
      time + 0.008,
      scaleVel(0.42),
      sustainPedal
    );
    const innerPool =
      rightHandMidis.length > 1 ? rightHandMidis.slice(0, lastRhIdx) : rightHandMidis;
    const pluckBeats = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5].filter(
      (b) => b < durationBeats - 0.15
    );
    pluckBeats.forEach((beatOff, pIdx) => {
      if (pIdx === 3 && durationBeats >= 2.5) {
        // Thumb alternates to fifth on beat 2
        rig.grandPiano.triggerNote(
          fifthMidi,
          secPerBeat * 0.9,
          time + beatOff * secPerBeat,
          scaleVel(0.34),
          sustainPedal
        );
      } else {
        const midi =
          pIdx % 2 === 1 && rightHandMidis.length >= 2
            ? topMidi
            : innerPool[pIdx % Math.max(1, innerPool.length)] ?? topMidi;
        rig.grandPiano.triggerNote(
          midi,
          Math.max(0.35, secPerBeat * 0.8),
          time + beatOff * secPerBeat,
          scaleVel(0.27 + (pIdx % 2) * 0.05),
          sustainPedal
        );
      }
    });
    return;
  }

  if (concretePattern === 'pop-comp') {
    const hitBeats = [0, 1.5, 3].filter((b) => b < durationBeats - 0.2);
    hitBeats.forEach((beatOff, hitIdx) => {
      const hitTime = time + beatOff * secPerBeat;
      const isDownbeat = hitIdx === 0;
      const durSec = isDownbeat
        ? Math.min(totalDurSec * 0.72, secPerBeat * 1.35)
        : Math.max(0.28, secPerBeat * 0.65);

      if (isDownbeat || beatOff >= 2.5) {
        bassMidis.forEach((bm, bi) => {
          rig.grandPiano.triggerNote(
            bm,
            Math.max(0.4, secPerBeat * 1.3),
            hitTime + bi * 0.01,
            scaleVel(isDownbeat ? (bi === 0 ? 0.5 : 0.36) : 0.38),
            sustainPedal
          );
        });
      }

      rightHandMidis.forEach((midi, idx) => {
        const isTop = idx === lastRhIdx;
        rig.grandPiano.triggerNote(
          midi,
          durSec,
          hitTime + idx * 0.008,
          scaleVel(isDownbeat ? (isTop ? 0.44 : 0.35) : isTop ? 0.36 : 0.28),
          sustainPedal
        );
      });
    });
    return;
  }

  // 'rich-block': Concert Grand full two-hand chord with micro-roll + midpoint breathe
  bassMidis.forEach((bm, bi) => {
    rig.grandPiano.triggerNote(
      bm,
      Math.min(totalDurSec * 0.96, 2.8),
      time + bi * 0.012,
      scaleVel(bi === 0 ? 0.52 : 0.38),
      sustainPedal
    );
  });

  rightHandMidis.forEach((midi, idx) => {
    const isTop = idx === lastRhIdx;
    rig.grandPiano.triggerNote(
      midi,
      Math.min(totalDurSec * 0.94, 2.5),
      time + 0.008 + idx * 0.013,
      scaleVel(isTop ? 0.46 : 0.34 + (idx % 2) * 0.03),
      sustainPedal
    );
  });

  if (durationBeats >= 3 && rightHandMidis.length >= 2) {
    const midTime = time + durationBeats * 0.5 * secPerBeat;
    rightHandMidis.slice(1).forEach((midi, idx) => {
      rig.grandPiano.triggerNote(
        midi,
        Math.min(totalDurSec * 0.45, 1.35),
        midTime + idx * 0.012,
        scaleVel(0.29),
        sustainPedal
      );
    });
  }
}

function triggerChordWithStyle(
  rig: SynthRig,
  instrument: BackingInstrumentId,
  notes: string[],
  bassNote: string,
  durationBeats: number,
  secPerBeat: number,
  time: number,
  options?: {
    rightHandMidis?: number[];
    bassMidis?: number[];
    backingPattern?: BackingPatternId;
    sustainPedal?: boolean;
    addSoftBass?: boolean;
    dynamicScale?: number;
    softBassVel?: number;
  }
) {
  if (notes.length === 0) return;
  const durationSec = Math.max(0.25, durationBeats * secPerBeat);
  const pattern = options?.backingPattern ?? 'ballad-wave';
  const concretePattern: ConcreteArpeggioPatternId =
    resolveConcreteArpPattern(pattern) ?? 'ballad-wave';
  const sustainPedal = options?.sustainPedal ?? true;
  const dynamicScale = options?.dynamicScale ?? 1;
  const clampBackingVel = (v: number) => Math.max(0.16, Math.min(0.92, v * dynamicScale));

  const rightMidis =
    options?.rightHandMidis && options.rightHandMidis.length > 0
      ? options.rightHandMidis
      : resolveMidisFromNoteNames(notes);
  const bassRootFallback = Note.midi(bassNote) ?? 48;
  const bassMidis =
    options?.bassMidis && options.bassMidis.length > 0
      ? options.bassMidis
      : [bassRootFallback];

  if (instrument === 'piano-ballad') {
    triggerGrandPianoBacking(
      rig,
      bassMidis,
      rightMidis,
      durationBeats,
      secPerBeat,
      time,
      concretePattern,
      sustainPedal,
      dynamicScale
    );
    if (options?.addSoftBass) {
      const baseBassVel = options.softBassVel ?? 0.34;
      rig.bass.trigger(
        bassNote,
        Math.min(durationSec * 0.72, 1.9),
        time,
        baseBassVel
      );
      if (durationBeats >= 3.25) {
        rig.bass.trigger(
          bassNote,
          Math.max(0.35, secPerBeat * 1.1),
          time + secPerBeat * 2.5,
          Math.max(0.18, baseBassVel * 0.76)
        );
      }
    }
    return;
  }

  // All 10 core arpeggio patterns rendered authentically on Guitar Acoustic & Rhodes EP
  const guitarChordMidis =
    instrument === 'guitar-strum'
      ? buildGuitarChordVoicing(bassMidis, rightMidis, bassRootFallback)
      : [];
  const guitarBassMidi = guitarChordMidis[0] ?? bassMidis[0] ?? bassRootFallback;
  const guitarTrebleMidis =
    guitarChordMidis.length > 1 ? guitarChordMidis.slice(1) : rightMidis;

  if (isCoreArpPattern(concretePattern)) {
    const activeBassRoot = instrument === 'guitar-strum' ? guitarBassMidi : (bassMidis[0] ?? bassRootFallback);
    const activeFifthMidi =
      instrument === 'guitar-strum'
        ? (guitarTrebleMidis[0] ?? activeBassRoot + 7)
        : (bassMidis[1] ?? activeBassRoot + 7);
    const activeTreble = instrument === 'guitar-strum' ? guitarTrebleMidis : rightMidis;
    const steps = buildCoreArpSteps(concretePattern, durationBeats);

    steps.forEach((step) => {
      const when = time + step.beat * secPerBeat;
      const { midis, hasSlap } = resolveVoiceMidisForStep(
        step.voices,
        activeBassRoot,
        activeFifthMidi,
        activeTreble
      );
      if (hasSlap) {
        rig.bodySlap.trigger('32n', when, step.vel);
        rig.bodyThump.trigger('G1', '32n', when, step.vel * 0.3);
      }
      const noteDurSec = Math.max(
        0.14,
        Math.min(durationSec, (step.durBeats ?? 0.85) * secPerBeat)
      );
      const isBassOnly = step.voices.every((v) => v === 'B1' || v === 'B2');
      const noteNames = midis.map((m) => midiToNoteName(m));
      if (noteNames.length === 0) return;

      if (instrument === 'guitar-strum') {
        midis.forEach((m, idx) => {
          rig.acousticGuitar.triggerNote(
            m,
            step.staccato ? Math.min(0.24, noteDurSec) : noteDurSec,
            when + idx * 0.016,
            isBassOnly ? Math.min(0.92, step.vel * 1.1) : Math.max(0.32, step.vel * (0.94 - idx * 0.04)),
            !step.staccato && sustainPedal,
            'backing'
          );
        });
      } else {
        if (isBassOnly) {
          rig.bass.trigger(
            noteNames[0],
            step.staccato ? Math.min(0.28, noteDurSec) : Math.min(noteDurSec, 1.4),
            when,
            step.vel * 1.05
          );
        } else {
          rig.rhodes.triggerAttackRelease(
            noteNames,
            step.staccato ? Math.min(0.25, noteDurSec) : noteDurSec,
            when,
            step.vel * 0.96
          );
        }
      }
    });
    return;
  }

  if (instrument === 'guitar-strum') {
    const allGuitarMidis =
      guitarChordMidis.length > 0 ? guitarChordMidis : [guitarBassMidi, ...guitarTrebleMidis];
    if (concretePattern === 'rising-arp' || concretePattern === 'pinch-plucked') {
      const order =
        concretePattern === 'rising-arp'
          ? allGuitarMidis
          : [guitarBassMidi, ...guitarTrebleMidis.slice(1), guitarTrebleMidis[0]].filter(
              (m): m is number => typeof m === 'number'
            );
      order.forEach((m, idx) => {
        const beatOff = idx * Math.min(0.45, (durationBeats * 0.65) / Math.max(2, order.length));
        rig.acousticGuitar.triggerNote(
          m,
          Math.min(durationSec * 0.96, 1.95),
          time + beatOff * secPerBeat,
          idx === 0 ? 0.64 : idx === order.length - 1 ? 0.56 : 0.46,
          sustainPedal,
          'backing'
        );
      });
    } else if (concretePattern === 'falling-arp') {
      rig.acousticGuitar.triggerNote(
        guitarBassMidi,
        Math.min(durationSec * 0.98, 2.1),
        time,
        0.62,
        sustainPedal,
        'backing'
      );
      const desc = [...guitarTrebleMidis].reverse();
      desc.forEach((m, idx) => {
        const beatOff = idx * Math.min(0.42, (durationBeats * 0.65) / Math.max(2, desc.length));
        rig.acousticGuitar.triggerNote(
          m,
          Math.min(durationSec * 0.9, 1.65),
          time + beatOff * secPerBeat,
          idx === 0 ? 0.54 : 0.42,
          sustainPedal,
          'backing'
        );
      });
    } else if (concretePattern === 'pop-comp' && durationBeats >= 2) {
      [0, 1.5, 3]
        .filter((b) => b < durationBeats - 0.2)
        .forEach((beatOff, hIdx) => {
          allGuitarMidis.forEach((m, idx) => {
            rig.acousticGuitar.triggerNote(
              m,
              hIdx === 0 ? Math.min(durationSec * 0.72, 1.25) : 0.48,
              time + beatOff * secPerBeat + idx * 0.018,
              hIdx === 0 ? Math.max(0.4, 0.62 - idx * 0.03) : Math.max(0.32, 0.45 - idx * 0.025),
              sustainPedal,
              'backing'
            );
          });
        });
    } else {
      const strumSpacing =
        concretePattern === 'lofi-broken'
          ? 0.068
          : concretePattern === 'ballad-wave'
          ? 0.048
          : 0.022;
      allGuitarMidis.forEach((m, idx) => {
        rig.acousticGuitar.triggerNote(
          m,
          Math.min(durationSec * 0.98, 1.95),
          time + idx * strumSpacing,
          idx === 0 ? 0.64 : Math.max(0.42, 0.54 - idx * 0.02),
          sustainPedal,
          'backing'
        );
      });
      if (durationSec > 0.85 && guitarTrebleMidis.length >= 2) {
        rig.acousticGuitar.triggerNote(
          guitarTrebleMidis[guitarTrebleMidis.length - 1],
          0.62,
          time + durationSec * 0.48,
          0.42,
          sustainPedal,
          'backing'
        );
        rig.acousticGuitar.triggerNote(
          guitarTrebleMidis[0],
          0.52,
          time + durationSec * 0.74,
          0.38,
          sustainPedal,
          'backing'
        );
      }
    }
    return;
  } else {
    // Rhodes EP warm backing across studio styles
    if (concretePattern === 'pop-comp' && durationBeats >= 2.2) {
      rig.rhodes.triggerAttackRelease(
        notes,
        Math.min(secPerBeat * 1.25, 1.15),
        time,
        clampBackingVel(0.52)
      );
      rig.rhodes.triggerAttackRelease(
        notes,
        Math.min(secPerBeat * 1.0, 0.95),
        time + secPerBeat * 1.5,
        clampBackingVel(0.4)
      );
    } else if (concretePattern === 'rising-arp' || concretePattern === 'falling-arp') {
      const seq = concretePattern === 'falling-arp' ? [...notes].reverse() : notes;
      seq.forEach((n, idx) => {
        rig.rhodes.triggerAttackRelease(
          n,
          Math.min(durationSec * 0.85, 1.6),
          time + idx * Math.min(0.28, secPerBeat * 0.4),
          clampBackingVel(0.42)
        );
      });
    } else if (concretePattern === 'lofi-broken') {
      const baseChord = notes.slice(0, Math.max(2, notes.length - 1));
      const colorTop = notes[notes.length - 1];
      rig.rhodes.triggerAttackRelease(
        baseChord,
        Math.min(durationSec * 0.9, 2.2),
        time + 0.012,
        clampBackingVel(0.46)
      );
      if (colorTop && durationBeats >= 1.5) {
        rig.rhodes.triggerAttackRelease(
          colorTop,
          Math.min(durationSec * 0.6, 1.3),
          time + secPerBeat * 0.75,
          clampBackingVel(0.38)
        );
      }
    } else {
      rig.rhodes.triggerAttackRelease(
        notes,
        Math.min(durationSec * 0.92, 2.3),
        time,
        clampBackingVel(0.48)
      );
    }
  }

  rig.bass.trigger(
    bassNote,
    Math.min(durationSec * 0.72, 1.6),
    time,
    options?.softBassVel ?? clampBackingVel(0.5)
  );
}

function triggerMelodyNote(
  rig: SynthRig,
  instrument: MelodyInstrumentId,
  midi: number,
  durationSec: number,
  velocity: number,
  time: number,
  sustainPedal = true
) {
  if (instrument === 'piano') {
    rig.melodyPiano.triggerNote(
      midi,
      Math.max(0.16, durationSec),
      time,
      Math.min(0.96, velocity * 1.04),
      sustainPedal,
      true
    );
    return;
  }
  if (instrument === 'guitar') {
    const melodyScale = channelVolumes.melody;
    if (melodyScale <= 0.005) return;
    rig.acousticGuitar.triggerNote(
      midi,
      Math.max(0.16, durationSec),
      time,
      Math.min(0.98, velocity * 1.02 * melodyScale),
      sustainPedal,
      'melody'
    );
    return;
  }
  const noteName = midiToNoteName(midi);
  rig.melodySynth.triggerAttackRelease(noteName, Math.max(0.12, durationSec), time, Math.min(1, velocity * 1.08));
}

export async function auditionChord(
  symbol: string,
  instrument: BackingInstrumentId,
  voicingShift = 0,
  sustainPedal = true,
  backingPattern: BackingPatternId = 'rich-block'
): Promise<PianistVoicing | null> {
  await Tone.start();
  const voicing = resolvePianistVoicing(symbol, voicingShift);
  if (!voicing.valid) return null;
  const rig = ensureLiveRig();
  if (instrument === 'piano-ballad') {
    await ensureLivePianoSamplesReady(rig);
  } else if (instrument === 'guitar-strum') {
    await ensureLiveGuitarSamplesReady(rig);
  }
  triggerChordWithStyle(
    rig,
    instrument,
    voicing.notes,
    voicing.bassNote,
    2.4,
    0.72,
    Tone.now() + 0.015,
    {
      rightHandMidis: voicing.rightHandMidis,
      bassMidis: voicing.bassMidis,
      backingPattern,
      sustainPedal,
    }
  );
  return voicing;
}

export function stopProgressionAudition(): void {
  progressionTimers.forEach((id) => window.clearTimeout(id));
  progressionTimers = [];
  if (liveRig && activeLoopParts.length === 0) {
    liveRig.resetFutureVoices();
  }
}

export async function auditionProgression(
  symbols: string[],
  instrument: BackingInstrumentId,
  backingPattern: BackingPatternId,
  bpm: number,
  sustainPedal = true,
  onStepChord?: (step: { symbol: string; voicing: PianistVoicing; index: number } | null) => void
): Promise<void> {
  stopProgressionAudition();
  if (symbols.length === 0) return;

  await Tone.start();
  const rig = ensureLiveRig();
  if (instrument === 'piano-ballad') {
    await ensureLivePianoSamplesReady(rig);
  } else if (instrument === 'guitar-strum') {
    await ensureLiveGuitarSamplesReady(rig);
  }
  const secPerBeat = 60 / Math.max(55, Math.min(165, bpm));
  const chordBeats = 2;
  const stepSec = Math.max(0.75, Math.min(1.85, chordBeats * secPerBeat));
  const baseTime = Tone.now() + 0.03;

  const autoAuditionCycle: ConcreteArpeggioPatternId[] = [
    'rising-arp',
    'lofi-broken',
    'ballad-wave',
    'falling-arp',
  ];
  let prevRh: number[] | undefined;
  symbols.forEach((sym, idx) => {
    const voicing = resolvePianistVoicing(sym, 0, prevRh);
    if (!voicing.valid) return;
    prevRh = voicing.rightHandMidis;
    const when = baseTime + idx * stepSec;
    const stepPattern =
      backingPattern === 'auto-song'
        ? autoAuditionCycle[idx % autoAuditionCycle.length]
        : backingPattern;
    triggerChordWithStyle(
      rig,
      instrument,
      voicing.notes,
      voicing.bassNote,
      chordBeats,
      stepSec / chordBeats,
      when,
      {
        rightHandMidis: voicing.rightHandMidis,
        bassMidis: voicing.bassMidis,
        backingPattern: stepPattern,
        sustainPedal,
      }
    );

    if (onStepChord) {
      const tid = window.setTimeout(() => {
        onStepChord({ symbol: sym, voicing, index: idx });
      }, Math.round(idx * stepSec * 1000));
      progressionTimers.push(tid);
    }
  });

  if (onStepChord) {
    const endTid = window.setTimeout(() => {
      onStepChord(null);
    }, Math.round(symbols.length * stepSec * 1000 + 350));
    progressionTimers.push(endTid);
  }
}

export async function auditionMidiNote(
  midi: number,
  instrument: MelodyInstrumentId,
  sustainPedal = true
): Promise<void> {
  await Tone.start();
  const rig = ensureLiveRig();
  if (instrument === 'piano') {
    await ensureLivePianoSamplesReady(rig);
  } else if (instrument === 'guitar') {
    await ensureLiveGuitarSamplesReady(rig);
  }
  triggerMelodyNote(
    rig,
    instrument,
    midi,
    instrument === 'piano' ? 0.55 : 0.35,
    0.84,
    Tone.now() + 0.01,
    sustainPedal
  );
}

export interface PlaybackProgressDetail {
  beatInSection: number;
  sectionStartBeat: number;
  sectionTotalBeats: number;
  activeChordSymbol: string | null;
  nextChordSymbol: string | null;
}

export interface ChordTriggerEvent {
  symbol: string;
  nextSymbol: string | null;
  sectionId: string;
  bassMidis: number[];
  rightHandMidis: number[];
  durationBeats: number;
  startBeat: number;
  arpPattern?: ConcreteArpeggioPatternId;
}

export interface MelodyTriggerEvent {
  midi: number;
  noteName: string;
  sectionId: string;
  durationBeats: number;
  startBeat: number;
}

export interface LoopPlaybackOptions {
  sections: SongSection[];
  melodyNotes: MelodyNote[];
  bpm: number;
  timeSignature?: TimeSignatureId;
  beatsPerBar?: number;
  backingInstrument: BackingInstrumentId;
  backingPattern?: BackingPatternId;
  chordArpStyles?: Record<string, ConcreteArpeggioPatternId>;
  songMood?: MoodStyleId;
  sustainPedal?: boolean;
  metronomeEnabled?: boolean;
  drumPattern: DrumPatternId;
  melodyInstrument: MelodyInstrumentId;
  melodyMuted?: boolean;
  melodyPlaybackMode?: MelodyPlaybackMode;
  mutedMelodySectionIds?: string[];
  repeatLoop?: boolean;
  startBeatOffset?: number;
  volumeGain?: number;
  onChordTrigger?: (event: ChordTriggerEvent | null) => void;
  onMelodyTrigger?: (event: MelodyTriggerEvent | null) => void;
  onPlaybackEnded?: () => void;
  onProgressBeat?: (
    beatInLoop: number,
    totalLoopBeats: number,
    currentSectionId: string,
    detail?: PlaybackProgressDetail
  ) => void;
}

export function stopGrooveLoop(): void {
  activePlaybackSessionId += 1;
  if (activeEndTimerId) {
    window.clearTimeout(activeEndTimerId);
    activeEndTimerId = 0;
  }
  stopProgressionAudition();
  if (playheadRafId) {
    cancelAnimationFrame(playheadRafId);
    playheadRafId = 0;
  }
  const partsToDispose = activeLoopParts;
  activeLoopParts = [];
  partsToDispose.forEach((p) => {
    try {
      p.clear();
      p.dispose();
    } catch {
      // Ignore cleanup errors on already-disposed parts
    }
  });
  try {
    const transport = Tone.getTransport();
    transport.stop();
    transport.cancel(0);
  } catch {
    // Ignore transport reset edge cases
  }
  if (liveRig) {
    liveRig.resetFutureVoices();
    try {
      const now = liveRig.masterGain.context.currentTime;
      liveRig.rhodes.releaseAll(now);
      liveRig.stringsPad.releaseAll(now);
      liveRig.melodySynth.releaseAll(now);
    } catch {
      // Ignore release edge cases
    }
  }
}

export function seekGroovePlayback(beat: number, bpm: number): void {
  const secPerBeat = 60 / Math.max(45, Math.min(180, bpm));
  const targetSec = Math.max(0, beat) * secPerBeat;
  try {
    const transport = Tone.getTransport();
    const wasStarted = transport.state === 'started';
    if (wasStarted) {
      transport.pause();
    }
    liveRig?.resetFutureVoices();
    transport.seconds = targetSec;
    if (wasStarted) {
      transport.start('+0.03', targetSec);
    }
  } catch {
    // Ignore seek edge case
  }
}

function buildRhythmStepHit(
  style: RhythmStyle20Id,
  stepInBar: number,
  stepsPerBar: number,
  stepSec: number
): {
  kick?: boolean;
  snare?: boolean;
  hat?: boolean;
  slap?: boolean;
  kickVel: number;
  snareVel: number;
  hatVel: number;
  slapVel: number;
  offsetSec: number;
} | null {
  // Normalize 16-step pattern mapping when user plays a 4/4 rhythm in 3/4 or 2/4, and vice versa
  const s16 = stepsPerBar === 16 ? stepInBar : Math.round((stepInBar / Math.max(1, stepsPerBar)) * 16) % 16;

  switch (style) {
    case 'pop-ballad-44': {
      const kick = s16 === 0 || s16 === 6 || s16 === 10;
      const snare = s16 === 4 || s16 === 12;
      const hat = stepInBar % 2 === 0;
      return kick || snare || hat
        ? { kick, snare, hat, kickVel: 0.46, snareVel: 0.34, hatVel: stepInBar % 4 === 0 ? 0.24 : 0.15, slapVel: 0, offsetSec: 0 }
        : null;
    }
    case 'ballad-24': {
      // Ballad 2/4 êm ái: Bùm ở phách 1, rải hi-hat móc đơn, Chát nhẹ ở phách 2, lơi ghost-kick ở 2&
      const s8 = stepsPerBar === 8 ? stepInBar : stepInBar % 8;
      const kick = s8 === 0 || s8 === 6;
      const snare = s8 === 4;
      const hat = s8 % 2 === 0;
      return kick || snare || hat
        ? {
            kick,
            snare,
            hat,
            kickVel: s8 === 0 ? 0.46 : 0.26,
            snareVel: 0.28,
            hatVel: s8 === 0 || s8 === 4 ? 0.22 : 0.14,
            slapVel: 0,
            offsetSec: 0,
          }
        : null;
    }
    case 'slow-ballad-44': {
      const kick = s16 === 0 || s16 === 10;
      const snare = s16 === 4 || s16 === 12;
      const hat = s16 === 0 || s16 === 4 || s16 === 8 || s16 === 12 || s16 === 14;
      return kick || snare || hat
        ? { kick, snare, hat, kickVel: 0.38, snareVel: 0.26, hatVel: s16 === 14 ? 0.12 : 0.18, slapVel: 0, offsetSec: 0 }
        : null;
    }
    case 'slow-surf-44': {
      const kick = s16 === 0 || s16 === 8;
      const snare = s16 === 4 || s16 === 12;
      const hat = stepInBar % 2 === 0;
      return kick || snare || hat
        ? { kick, snare, hat, kickVel: 0.42, snareVel: 0.28, hatVel: stepInBar % 4 === 0 ? 0.26 : 0.2, slapVel: 0, offsetSec: 0 }
        : null;
    }
    case 'blue-44': {
      const swingOffset = stepInBar % 2 === 1 ? stepSec * 0.24 : 0;
      const kick = s16 === 0 || s16 === 6 || s16 === 8 || s16 === 14;
      const snare = s16 === 4 || s16 === 12;
      const hat = stepInBar % 2 === 0 || s16 === 7 || s16 === 15;
      return kick || snare || hat
        ? { kick, snare, hat, kickVel: 0.48, snareVel: 0.42, hatVel: 0.22, slapVel: 0, offsetSec: swingOffset }
        : null;
    }
    case 'fox-24': {
      // 2/4: Bùm - Chát
      const s8 = stepsPerBar === 8 ? stepInBar : stepInBar % 8;
      const kick = s8 === 0;
      const snare = s8 === 4;
      const hat = s8 % 2 === 0;
      return kick || snare || hat
        ? { kick, snare, hat, kickVel: 0.56, snareVel: 0.46, hatVel: s8 % 4 === 0 ? 0.28 : 0.16, slapVel: 0, offsetSec: 0 }
        : null;
    }
    case 'march-24': {
      const s8 = stepsPerBar === 8 ? stepInBar : stepInBar % 8;
      const kick = s8 === 0 || s8 === 4;
      const snare = s8 === 2 || s8 === 4 || s8 === 6 || s8 === 7;
      const hat = s8 % 2 === 0;
      return kick || snare || hat
        ? { kick, snare, hat, kickVel: 0.64, snareVel: s8 === 7 ? 0.36 : 0.52, hatVel: 0.24, slapVel: 0, offsetSec: 0 }
        : null;
    }
    case 'bolero-44': {
      // "Bùm - chát - bùm - bùm - chát" (kick 0, 6, 8; rim/slap 2, 4, 10, 12, 14)
      const kick = s16 === 0 || s16 === 6 || s16 === 8;
      const snare = s16 === 4 || s16 === 12;
      const slap = s16 === 2 || s16 === 10 || s16 === 14;
      const hat = stepInBar % 2 === 0;
      return kick || snare || slap || hat
        ? { kick, snare, hat, slap, kickVel: 0.54, snareVel: 0.34, hatVel: 0.2, slapVel: 0.46, offsetSec: 0 }
        : null;
    }
    case 'rumba-44': {
      const swingOffset = stepInBar % 2 === 1 ? stepSec * 0.1 : 0;
      const kick = s16 === 0 || s16 === 6 || s16 === 10;
      const snare = s16 === 4 || s16 === 12;
      const slap = s16 === 3 || s16 === 14;
      const hat = stepInBar % 2 === 0;
      return kick || snare || slap || hat
        ? { kick, snare, hat, slap, kickVel: 0.48, snareVel: 0.3, hatVel: 0.21, slapVel: 0.4, offsetSec: swingOffset }
        : null;
    }
    case 'habenera-44': {
      // Dotted 3+3+2 feel
      const kick = s16 === 0 || s16 === 6 || s16 === 8 || s16 === 14;
      const slap = s16 === 6 || s16 === 12;
      const hat = s16 === 0 || s16 === 3 || s16 === 6 || s16 === 8 || s16 === 12;
      return kick || slap || hat
        ? { kick, hat, slap, kickVel: 0.56, snareVel: 0, hatVel: 0.24, slapVel: 0.48, offsetSec: 0 }
        : null;
    }
    case 'tango-44': {
      const kick = s16 === 0 || s16 === 4 || s16 === 8 || s16 === 12;
      const snare = s16 === 4 || s16 === 12 || s16 === 14;
      const slap = s16 === 6 || s16 === 15;
      const hat = s16 % 4 === 0;
      return kick || snare || slap || hat
        ? { kick, snare, hat, slap, kickVel: 0.62, snareVel: 0.5, hatVel: 0.24, slapVel: 0.55, offsetSec: 0 }
        : null;
    }
    case 'bossa-nova-44': {
      // 3-2 Bossa clave + surdo pattern
      const kick = s16 === 0 || s16 === 3 || s16 === 4 || s16 === 7 || s16 === 8 || s16 === 11 || s16 === 12;
      const slap = s16 === 0 || s16 === 3 || s16 === 6 || s16 === 10 || s16 === 12;
      const hat = stepInBar % 2 === 0;
      return kick || slap || hat
        ? { kick, hat, slap, kickVel: 0.44, snareVel: 0, hatVel: 0.18, slapVel: 0.48, offsetSec: 0 }
        : null;
    }
    case 'disco-44': {
      const kick = s16 === 0 || s16 === 4 || s16 === 8 || s16 === 12;
      const snare = s16 === 4 || s16 === 12;
      const hat = stepInBar % 2 === 0;
      const isOffbeat = s16 === 2 || s16 === 6 || s16 === 10 || s16 === 14;
      return kick || snare || hat
        ? { kick, snare, hat, kickVel: 0.64, snareVel: 0.5, hatVel: isOffbeat ? 0.42 : 0.18, slapVel: 0, offsetSec: 0 }
        : null;
    }
    case 'pop-rock-44': {
      const kick = s16 === 0 || s16 === 3 || s16 === 6 || s16 === 8 || s16 === 10;
      const snare = s16 === 4 || s16 === 12;
      const hat = stepInBar % 2 === 0;
      return kick || snare || hat
        ? { kick, snare, hat, kickVel: 0.65, snareVel: 0.58, hatVel: stepInBar % 4 === 0 ? 0.34 : 0.24, slapVel: 0, offsetSec: 0 }
        : null;
    }
    case 'funk-44': {
      const kick = s16 === 0 || s16 === 2 || s16 === 7 || s16 === 10;
      const snare = s16 === 4 || s16 === 9 || s16 === 12 || s16 === 15;
      const hat = true;
      const isGhost = s16 === 9 || s16 === 15;
      return {
        kick,
        snare,
        hat,
        kickVel: 0.62,
        snareVel: isGhost ? 0.24 : 0.54,
        hatVel: stepInBar % 2 === 0 ? 0.3 : 0.14,
        slapVel: 0,
        offsetSec: 0,
      };
    }
    case 'reggae-44': {
      // One-drop on beat 3 (s16 === 8), skank offbeat slap/hat
      const kick = s16 === 8;
      const snare = s16 === 8;
      const slap = s16 === 2 || s16 === 6 || s16 === 10 || s16 === 14;
      const hat = stepInBar % 2 === 0;
      return kick || snare || slap || hat
        ? { kick, snare, hat, slap, kickVel: 0.62, snareVel: 0.48, hatVel: 0.2, slapVel: 0.42, offsetSec: 0 }
        : null;
    }
    case 'chachacha-44': {
      // 1 - 2 - 3 - cha-cha-1
      const kick = s16 === 0 || s16 === 8 || s16 === 12;
      const snare = s16 === 4 || s16 === 12 || s16 === 14;
      const slap = s16 === 0 || s16 === 4 || s16 === 8 || s16 === 12 || s16 === 14;
      const hat = stepInBar % 2 === 0;
      return kick || snare || slap || hat
        ? { kick, snare, hat, slap, kickVel: 0.56, snareVel: 0.42, hatVel: 0.24, slapVel: 0.5, offsetSec: 0 }
        : null;
    }
    case 'twist-44': {
      const kick = s16 === 0 || s16 === 6 || s16 === 8 || s16 === 14;
      const snare = s16 === 4 || s16 === 12;
      const hat = stepInBar % 2 === 0;
      return kick || snare || hat
        ? { kick, snare, hat, kickVel: 0.62, snareVel: 0.56, hatVel: 0.3, slapVel: 0, offsetSec: 0 }
        : null;
    }
    case 'valse-34': {
      // Bùm - Chát - Chát (stepsPerBar = 12 in 3/4, or adapted on 4/4)
      const b1 = 0;
      const b2 = Math.round(stepsPerBar / 3);
      const b3 = Math.round((stepsPerBar * 2) / 3);
      const kick = stepInBar === b1;
      const snare = stepInBar === b2 || stepInBar === b3;
      const hat = stepInBar === b1 || stepInBar === b2 || stepInBar === b3;
      return kick || snare || hat
        ? { kick, snare, hat, kickVel: 0.54, snareVel: 0.34, hatVel: 0.22, slapVel: 0, offsetSec: 0 }
        : null;
    }
    case 'boston-34': {
      const b1 = 0;
      const b2 = Math.round(stepsPerBar / 3);
      const b3 = Math.round((stepsPerBar * 2) / 3);
      const kick = stepInBar === b1;
      const slap = stepInBar === b2 || stepInBar === b3;
      const hat = stepInBar % 2 === 0;
      return kick || slap || hat
        ? { kick, hat, slap, kickVel: 0.46, snareVel: 0, hatVel: 0.16, slapVel: 0.34, offsetSec: 0 }
        : null;
    }
    case 'slow-rock-68': {
      // 6/8 feel: strong accent at beat 1 (step 0) and beat 4 (midpoint of bar)
      const mid = Math.round(stepsPerBar / 2);
      const kick = stepInBar === 0;
      const snare = stepInBar === mid;
      const eighthInterval = Math.max(1, Math.round(stepsPerBar / 6));
      const hat = stepInBar % eighthInterval === 0;
      return kick || snare || hat
        ? {
            kick,
            snare,
            hat,
            kickVel: 0.54,
            snareVel: 0.42,
            hatVel: stepInBar === 0 || stepInBar === mid ? 0.32 : 0.19,
            slapVel: 0,
            offsetSec: 0,
          }
        : null;
    }
    default:
      return null;
  }
}

function schedulePatternToTransport(
  rig: SynthRig,
  options: LoopPlaybackOptions,
  targetTransport: ReturnType<typeof Tone.getTransport>,
  isLoop: boolean,
  sessionId = 0
): {
  totalBeats: number;
  sectionBeatSpans: Array<{ id: string; start: number; end: number }>;
  chordEvents: ReturnType<typeof buildChordTimeline>['events'];
} {
  const beatsPerBar =
    options.beatsPerBar ?? resolveBeatsPerBar(options.timeSignature);
  const { events, totalBeats } = buildChordTimeline(options.sections, {
    backingPattern: options.backingPattern,
    chordArpStyles: options.chordArpStyles,
    songMood: options.songMood,
    melodyNotes: options.melodyNotes,
    beatsPerBar,
  });
  const secPerBeat = 60 / Math.max(45, Math.min(180, options.bpm));
  const sustainPedal = options.sustainPedal ?? true;

  const totalSections = options.sections.length;
  const totalChoruses = options.sections.filter((s) => s.kind === 'Chorus').length;
  let verseSeen = 0;
  let chorusSeen = 0;

  const sectionBeatSpans: Array<{
    id: string;
    kind: SongSection['kind'];
    start: number;
    end: number;
    sectionIndex: number;
    verseOccurrence: number;
    chorusOccurrence: number;
  }> = [];
  let beatCursor = 0;
  options.sections.forEach((sec, sectionIndex) => {
    const dur = sec.bars * beatsPerBar;
    if (sec.kind === 'Verse') verseSeen += 1;
    if (sec.kind === 'Chorus') chorusSeen += 1;
    sectionBeatSpans.push({
      id: sec.id,
      kind: sec.kind,
      start: beatCursor,
      end: beatCursor + dur,
      sectionIndex,
      verseOccurrence: sec.kind === 'Verse' ? verseSeen : 0,
      chorusOccurrence: sec.kind === 'Chorus' ? chorusSeen : 0,
    });
    beatCursor += dur;
  });

  const isBalladDrumStyle =
    options.drumPattern === 'ballad' ||
    options.drumPattern === 'slow-ballad-44' ||
    options.drumPattern === 'pop-ballad-44' ||
    options.drumPattern === 'ballad-24';
  const isAcousticPianoBallad =
    options.drumPattern === 'none' &&
    options.songMood === 'pop-ballad' &&
    options.backingInstrument === 'piano-ballad' &&
    totalChoruses > 0;
  const useStringsArrangement = isBalladDrumStyle || isAcousticPianoBallad;

  const getSpanProfile = (span: (typeof sectionBeatSpans)[number], localBeat: number) => {
    const spanDur = Math.max(1, span.end - span.start);
    return computeSectionDynamicProfile({
      kind: span.kind,
      sectionIndex: span.sectionIndex,
      totalSections,
      verseOccurrence: span.verseOccurrence,
      chorusOccurrence: span.chorusOccurrence,
      totalChoruses,
      localBeatRatio: localBeat / spanDur,
    });
  };

  // Schedule chords with smooth two-hand voicing, dynamic arc & human phrasing
  const chordSchedule: Array<
    [
      number,
      {
        ev: (typeof events)[number];
        nextSymbol: string | null;
        addSoftBass: boolean;
        softBassVel: number;
        dynamicScale: number;
      },
    ]
  > = events.map((ev, idx) => {
    const span =
      sectionBeatSpans.find((s) => s.id === ev.sectionId) ?? sectionBeatSpans[0];
    const localBeat = span ? ev.startBeat - span.start : 0;
    const profile = span
      ? getSpanProfile(span, localBeat)
      : {
          backingScale: 1,
          melodyScale: 1,
          stringsVel: 0,
          softBassVel: 0,
          drumStage: 'silent' as const,
        };
    const softBassVel = isBalladDrumStyle
      ? profile.softBassVel
      : isAcousticPianoBallad && span && (span.kind === 'Chorus' || span.kind === 'Bridge')
      ? Number((profile.softBassVel * 0.72).toFixed(3))
      : 0;
    const humanOffset = computeMusicalHumanizeOffsetSec(idx, ev.startBeat, false);

    return [
      ev.startBeat * secPerBeat + humanOffset,
      {
        ev,
        nextSymbol:
          events[idx + 1]?.symbol ?? (isLoop && events[0] ? events[0].symbol : null),
        addSoftBass: softBassVel > 0,
        softBassVel,
        dynamicScale: useStringsArrangement ? profile.backingScale : 1,
      },
    ];
  });

  const loopEndSec = Math.max(0.25, totalBeats * secPerBeat);
  const safeChordSchedule = sanitizePartSchedule(chordSchedule, loopEndSec, isLoop);

  const chordPart = new Tone.Part((time, item) => {
    const { ev, nextSymbol, addSoftBass, softBassVel, dynamicScale } = item;
    triggerChordWithStyle(
      rig,
      options.backingInstrument,
      ev.notes,
      ev.bassNote,
      ev.durationBeats,
      secPerBeat,
      time,
      {
        rightHandMidis: ev.rightHandMidis,
        bassMidis: ev.bassMidis,
        backingPattern: ev.arpPattern,
        sustainPedal,
        addSoftBass,
        softBassVel,
        dynamicScale,
      }
    );
    if (options.onChordTrigger) {
      Tone.Draw.schedule(() => {
        if (sessionId !== activePlaybackSessionId) return;
        options.onChordTrigger?.({
          symbol: ev.symbol,
          nextSymbol,
          sectionId: ev.sectionId,
          bassMidis: ev.bassMidis ?? [],
          rightHandMidis: ev.rightHandMidis ?? [],
          durationBeats: ev.durationBeats,
          startBeat: ev.startBeat,
          arpPattern: ev.arpPattern,
        });
      }, time);
    }
  }, safeChordSchedule);

  chordPart.loop = isLoop;
  chordPart.loopEnd = loopEndSec;
  chordPart.start(0);
  activeLoopParts.push(chordPart);

  // Schedule Orchestral Strings Pad Swells for Ballad & Acoustic Piano Ballad arrangements
  if (useStringsArrangement) {
    const stringsSchedule: Array<
      [number, { notes: string[]; durSec: number; vel: number }]
    > = [];
    events.forEach((ev) => {
      const span = sectionBeatSpans.find((s) => s.id === ev.sectionId);
      if (!span) return;
      const localBeat = ev.startBeat - span.start;
      const profile = getSpanProfile(span, localBeat);
      const vel = isAcousticPianoBallad
        ? Number((profile.stringsVel * 0.85).toFixed(3))
        : profile.stringsVel;
      if (vel <= 0.01) return;

      const isRichSection = span.kind === 'Chorus' || span.kind === 'Bridge';
      const upperMidis =
        ev.rightHandMidis && ev.rightHandMidis.length > 0
          ? ev.rightHandMidis.slice(0, isRichSection ? 3 : 2)
          : resolveMidisFromNoteNames(ev.notes.slice(0, isRichSection ? 3 : 2));
      const stringMidis: number[] = [...upperMidis];

      if (isRichSection && ev.bassMidis && ev.bassMidis.length > 0) {
        let celloMidi = ev.bassMidis[0];
        while (celloMidi < 48) celloMidi += 12;
        while (celloMidi > 59) celloMidi -= 12;
        if (!stringMidis.includes(celloMidi)) {
          stringMidis.unshift(celloMidi);
        }
      }

      const stringNotes = Array.from(new Set(stringMidis)).map((m) => midiToNoteName(m));
      if (stringNotes.length === 0) return;
      stringsSchedule.push([
        ev.startBeat * secPerBeat,
        {
          notes: stringNotes,
          durSec: Math.min(Math.max(0.65, ev.durationBeats * secPerBeat * 0.94), 4.0),
          vel,
        },
      ]);
    });

    if (stringsSchedule.length > 0) {
      const safeStringsSchedule = sanitizePartSchedule(stringsSchedule, loopEndSec, isLoop);
      const stringsPart = new Tone.Part((time, item) => {
        rig.stringsPad.triggerAttackRelease(item.notes, item.durSec, time, item.vel);
      }, safeStringsSchedule);
      stringsPart.loop = isLoop;
      stringsPart.loopEnd = loopEndSec;
      stringsPart.start(0);
      activeLoopParts.push(stringsPart);
    }
  }

  // Schedule melody notes with singing legato phrasing, dynamic arc & humanization
  const effectiveMelodyMode = resolveMelodyPlaybackMode(options);
  const melodySchedule: Array<
    [
      number,
      {
        midi: number;
        durSec: number;
        vel: number;
        sectionId: string;
        durationBeats: number;
        startBeat: number;
      },
    ]
  > = [];
  sectionBeatSpans.forEach((span) => {
    if (isSectionMelodyMuted(span, effectiveMelodyMode, options.mutedMelodySectionIds)) {
      return;
    }
    const notesInSec = options.melodyNotes
      .filter((n) => n.sectionId === span.id)
      .slice()
      .sort((a, b) => a.startBeat - b.startBeat);
    notesInSec.forEach((n, idx) => {
      const profile = getSpanProfile(span, n.startBeat);
      const nextNote = notesInSec[idx + 1];
      let effectiveDurBeats = n.durationBeats;
      if (nextNote) {
        const gapToNext = nextNote.startBeat - n.startBeat;
        if (gapToNext > 0.08 && gapToNext <= n.durationBeats * 1.65) {
          if (nextNote.midi !== n.midi) {
            effectiveDurBeats = Math.min(n.durationBeats * 1.12, gapToNext + 0.08);
          } else {
            effectiveDurBeats = Math.min(n.durationBeats * 0.96, gapToNext * 0.94);
          }
        }
      }
      const durSec = Math.max(0.14, effectiveDurBeats * secPerBeat);
      const scaledVel = useStringsArrangement ? n.velocity * profile.melodyScale : n.velocity;
      const vel = Math.max(0.55, Math.min(0.96, scaledVel));
      const humanOffset = computeMusicalHumanizeOffsetSec(idx, n.startBeat, true);

      melodySchedule.push([
        (span.start + n.startBeat) * secPerBeat + humanOffset,
        {
          midi: n.midi,
          durSec,
          vel,
          sectionId: span.id,
          durationBeats: n.durationBeats,
          startBeat: n.startBeat,
        },
      ]);
    });
  });

  if (melodySchedule.length > 0) {
    const safeMelodySchedule = sanitizePartSchedule(melodySchedule, loopEndSec, isLoop);
    const melodyPart = new Tone.Part((time, ev) => {
      triggerMelodyNote(
        rig,
        options.melodyInstrument,
        ev.midi,
        ev.durSec,
        ev.vel,
        time,
        sustainPedal
      );
      if (options.onMelodyTrigger) {
        Tone.Draw.schedule(() => {
          if (sessionId !== activePlaybackSessionId) return;
          options.onMelodyTrigger?.({
            midi: ev.midi,
            noteName: midiToNoteName(ev.midi),
            sectionId: ev.sectionId,
            durationBeats: ev.durationBeats,
            startBeat: ev.startBeat,
          });
        }, time);
      }
    }, safeMelodySchedule);
    melodyPart.loop = isLoop;
    melodyPart.loopEnd = loopEndSec;
    melodyPart.start(0);
    activeLoopParts.push(melodyPart);
  }

  // Schedule Optional Metronome Clicks
  if (options.metronomeEnabled) {
    const metroEvents: Array<[number, { isBarAccent: boolean }]> = [];
    for (let beat = 0; beat < totalBeats; beat++) {
      metroEvents.push([beat * secPerBeat, { isBarAccent: beat % beatsPerBar === 0 }]);
    }
    const safeMetroEvents = sanitizePartSchedule(metroEvents, loopEndSec, isLoop);
    const metroPart = new Tone.Part((time, ev) => {
      rig.metronome.trigger(
        ev.isBarAccent ? 'G5' : 'C5',
        '32n',
        time,
        ev.isBarAccent ? 0.72 : 0.42
      );
    }, safeMetroEvents);
    metroPart.loop = isLoop;
    metroPart.loopEnd = loopEndSec;
    metroPart.start(0);
    activeLoopParts.push(metroPart);
  }

  // Schedule Drums across 16th steps (4 steps per beat) — supports Legacy Kits + 20 Accompaniment Styles
  if (options.drumPattern !== 'none') {
    const totalSteps = Math.round(totalBeats * 4);
    const stepsPerBar = beatsPerBar * 4;
    const stepSec = secPerBeat / 4;
    const drumEvents: Array<
      [
        number,
        {
          kick?: boolean;
          snare?: boolean;
          hat?: boolean;
          slap?: boolean;
          kickVel: number;
          snareVel: number;
          hatVel: number;
          slapVel: number;
        },
      ]
    > = [];

    for (let step = 0; step < totalSteps; step++) {
      const stepBeat = step / 4;
      const stepInBar = step % stepsPerBar;
      const span =
        sectionBeatSpans.find((s) => stepBeat >= s.start && stepBeat < s.end) ??
        sectionBeatSpans[0];

      if (options.drumPattern === 'ballad') {
        if (!span) continue;
        const localBeat = stepBeat - span.start;
        const spanDur = span.end - span.start;
        const profile = getSpanProfile(span, localBeat);

        if (profile.drumStage === 'silent') continue;

        const isTurnaround =
          (span.kind === 'Pre-Chorus' || span.kind === 'Bridge') &&
          localBeat >= spanDur - 2;
        const baseHatAccent = step % 4 === 0 ? 1.0 : 0.72;

        if (profile.drumStage === 'pulse') {
          const isKick = stepInBar === 0;
          const isSnare = stepInBar === 12;
          const isHat = step % 2 === 0;
          if (isKick || isSnare || isHat) {
            drumEvents.push([
              step * stepSec,
              {
                kick: isKick,
                snare: isSnare,
                hat: isHat,
                kickVel: 0.34,
                snareVel: 0.18,
                hatVel: baseHatAccent * 0.19,
                slapVel: 0,
              },
            ]);
          }
          continue;
        }

        if (profile.drumStage === 'build') {
          const isKick = stepInBar === 0 || stepInBar === 10;
          const isSnare = isTurnaround
            ? stepInBar === 4 || stepInBar === 12 || stepInBar === 14
            : stepInBar === 4 || stepInBar === 12;
          const isHat = step % 2 === 0;
          if (isKick || isSnare || isHat) {
            drumEvents.push([
              step * stepSec,
              {
                kick: isKick,
                snare: isSnare,
                hat: isHat,
                kickVel: isTurnaround ? 0.48 : 0.42,
                snareVel: isTurnaround ? (stepInBar === 14 ? 0.34 : 0.32) : 0.28,
                hatVel: baseHatAccent * 0.24,
                slapVel: 0,
              },
            ]);
          }
          continue;
        }

        const isClimax = profile.drumStage === 'climax';
        const isKick = stepInBar === 0 || stepInBar === 6 || stepInBar === 8 || stepInBar === 14;
        const isSnare = isTurnaround
          ? stepInBar === 4 || stepInBar === 12 || stepInBar === 14
          : stepInBar === 4 || stepInBar === 12;
        const isHat = step % 2 === 0;

        if (isKick || isSnare || isHat) {
          drumEvents.push([
            step * stepSec,
            {
              kick: isKick,
              snare: isSnare,
              hat: isHat,
              kickVel: isClimax ? 0.62 : 0.54,
              snareVel: isClimax ? 0.5 : 0.42,
              hatVel: baseHatAccent * (isClimax ? 0.38 : 0.33),
              slapVel: 0,
            },
          ]);
        }
        continue;
      }

      if (options.drumPattern === 'lofi' || options.drumPattern === 'boombap') {
        const isLofiKit = options.drumPattern === 'lofi';
        const swingOffset = isLofiKit && step % 2 === 1 ? stepSec * 0.14 : 0;
        const isKick = isLofiKit
          ? stepInBar === 0 || stepInBar === 7 || stepInBar === 10
          : stepInBar === 0 || stepInBar === 3 || stepInBar === 10 || stepInBar === 11;
        const isSnare = stepInBar === 4 || stepInBar === 12;
        const isHat = step % 2 === 0;

        if (isKick || isSnare || isHat) {
          const hatBase = step % 4 === 0 ? 0.78 : 0.48;
          drumEvents.push([
            step * stepSec + swingOffset,
            {
              kick: isKick,
              snare: isSnare,
              hat: isHat,
              kickVel: isLofiKit ? 0.48 : 0.62,
              snareVel: isLofiKit ? 0.42 : 0.56,
              hatVel: hatBase * (isLofiKit ? 0.32 : 0.42),
              slapVel: 0,
            },
          ]);
        }
        continue;
      }

      const hit = buildRhythmStepHit(
        options.drumPattern,
        stepInBar,
        stepsPerBar,
        stepSec
      );
      if (hit) {
        drumEvents.push([
          step * stepSec + hit.offsetSec,
          {
            kick: hit.kick,
            snare: hit.snare,
            hat: hit.hat,
            slap: hit.slap,
            kickVel: hit.kickVel,
            snareVel: hit.snareVel,
            hatVel: hit.hatVel,
            slapVel: hit.slapVel,
          },
        ]);
      }
    }

    if (drumEvents.length > 0) {
      const safeDrumEvents = sanitizePartSchedule(drumEvents, loopEndSec, isLoop);
      const drumPart = new Tone.Part((time, ev) => {
        if (ev.kick) rig.kick.trigger('C1', '8n', time, ev.kickVel);
        if (ev.snare) rig.snare.trigger('16n', time, ev.snareVel);
        if (ev.hat) rig.hat.trigger('32n', time, ev.hatVel);
        if (ev.slap) rig.slap.trigger('32n', time, ev.slapVel);
      }, safeDrumEvents);
      drumPart.loop = isLoop;
      drumPart.loopEnd = loopEndSec;
      drumPart.start(0);
      activeLoopParts.push(drumPart);
    }
  }

  targetTransport.bpm.value = options.bpm;
  return { totalBeats, sectionBeatSpans, chordEvents: events };
}

export async function startGrooveLoop(options: LoopPlaybackOptions): Promise<void> {
  await Tone.start();
  stopGrooveLoop();
  const sessionId = activePlaybackSessionId;
  const rig = ensureLiveRig();
  if (
    options.backingInstrument === 'piano-ballad' ||
    options.melodyInstrument === 'piano'
  ) {
    await ensureLivePianoSamplesReady(rig);
    if (sessionId !== activePlaybackSessionId) return;
  }
  if (
    options.backingInstrument === 'guitar-strum' ||
    options.melodyInstrument === 'guitar'
  ) {
    await ensureLiveGuitarSamplesReady(rig);
    if (sessionId !== activePlaybackSessionId) return;
  }
  if (typeof options.volumeGain === 'number') {
    setMasterVolume(options.volumeGain);
  }
  const transport = Tone.getTransport();
  const repeatLoop = options.repeatLoop ?? true;

  rig.resetFutureVoices();
  const { totalBeats, sectionBeatSpans, chordEvents } = schedulePatternToTransport(
    rig,
    options,
    transport,
    repeatLoop,
    sessionId
  );
  const secPerBeat = 60 / Math.max(45, Math.min(180, options.bpm));
  const loopDurationSec = Math.max(0.5, totalBeats * secPerBeat);
  const startBeatOffset = Math.max(
    0,
    Math.min(Math.max(0, totalBeats - 0.25), options.startBeatOffset ?? 0)
  );
  const startOffsetSec = startBeatOffset * secPerBeat;
  transport.seconds = startOffsetSec;
  transport.start('+0.03', startOffsetSec);
  const startedWallMs = performance.now();
  let hasObservedStarted = transport.state === 'started';

  if (!repeatLoop) {
    const remainingMs = Math.max(
      400,
      (totalBeats - startBeatOffset) * secPerBeat * 1000 + 950
    );
    activeEndTimerId = window.setTimeout(() => {
      if (sessionId !== activePlaybackSessionId) return;
      stopGrooveLoop();
      options.onChordTrigger?.(null);
      options.onMelodyTrigger?.(null);
      options.onPlaybackEnded?.();
    }, remainingMs);
  }

  const tick = () => {
    if (sessionId !== activePlaybackSessionId) return;
    if (transport.state === 'started') {
      hasObservedStarted = true;
    } else if (hasObservedStarted) {
      return;
    }

    const rawSec =
      transport.state === 'started'
        ? Math.max(0, transport.seconds)
        : startOffsetSec + Math.max(0, (performance.now() - startedWallMs) / 1000);
    const elapsedSec = repeatLoop
      ? rawSec % loopDurationSec
      : Math.min(loopDurationSec, rawSec);
    const beatInLoop = elapsedSec / secPerBeat;
    const activeSpan =
      sectionBeatSpans.find((s) => beatInLoop >= s.start && beatInLoop < s.end) ??
      sectionBeatSpans[sectionBeatSpans.length - 1] ??
      sectionBeatSpans[0];

    let activeChordSymbol: string | null = null;
    let nextChordSymbol: string | null = null;
    for (let i = chordEvents.length - 1; i >= 0; i--) {
      if (chordEvents[i].startBeat <= beatInLoop + 0.02) {
        activeChordSymbol = chordEvents[i].symbol;
        nextChordSymbol =
          chordEvents[i + 1]?.symbol ?? (repeatLoop ? chordEvents[0]?.symbol ?? null : null);
        break;
      }
    }

    if (options.onProgressBeat && activeSpan) {
      options.onProgressBeat(beatInLoop, totalBeats, activeSpan.id, {
        beatInSection: Math.max(0, beatInLoop - activeSpan.start),
        sectionStartBeat: activeSpan.start,
        sectionTotalBeats: activeSpan.end - activeSpan.start,
        activeChordSymbol,
        nextChordSymbol,
      });
    }
    playheadRafId = requestAnimationFrame(tick);
  };
  playheadRafId = requestAnimationFrame(tick);
}

/**
 * Offline renders the complete song sketch into a downloadable 16-bit PCM .WAV file using Concert Grand Piano!
 */
export async function renderDraftToWavBytes(
  draft: SketchpadDraft
): Promise<Uint8Array> {
  const beatsPerBar = resolveBeatsPerBar(draft.timeSignature);
  const { totalBeats } = buildChordTimeline(draft.sections, {
    backingPattern: draft.backingPattern,
    chordArpStyles: draft.chordArpStyles,
    songMood: draft.mood,
    melodyNotes: draft.melodyNotes,
    beatsPerBar,
  });
  const secPerBeat = 60 / Math.max(45, Math.min(180, draft.bpm));
  const durationSec = Math.min(240, Math.max(2, totalBeats * secPerBeat + 2.0));

  const needsPiano =
    draft.backingInstrument === 'piano-ballad' || draft.melodyInstrument === 'piano';
  const needsGuitar =
    draft.backingInstrument === 'guitar-strum' || draft.melodyInstrument === 'guitar';

  // Decode only the sample banks actually used by this draft
  await Promise.all([
    needsPiano ? ensurePianoSamplesDecoded(Tone.getContext()).catch(() => 0) : Promise.resolve(0),
    needsGuitar ? ensureGuitarSamplesDecoded(Tone.getContext()).catch(() => 0) : Promise.resolve(0),
  ]);
  const predecodedPianoBuffers = needsPiano ? getDecodedPianoSampleSnapshot() : undefined;
  const predecodedGuitarBuffers = needsGuitar ? getDecodedGuitarSampleSnapshot() : undefined;

  const offlineSampleRate = 22050;
  const offlineRigHolder: { current: SynthRig | null } = { current: null };
  let offlineTimeoutId: ReturnType<typeof setTimeout> | undefined;

  const renderPromise = Tone.Offline(
    ({ transport }) => {
      const rig = createSynthRig(
        Tone.getDestination(),
        false,
        predecodedPianoBuffers,
        predecodedGuitarBuffers,
        true
      );
      offlineRigHolder.current = rig;
      const savedParts = activeLoopParts;
      activeLoopParts = [];
      try {
        schedulePatternToTransport(
          rig,
          {
            sections: draft.sections,
            melodyNotes: draft.melodyNotes,
            bpm: draft.bpm,
            timeSignature: draft.timeSignature,
            beatsPerBar,
            backingInstrument: draft.backingInstrument,
            backingPattern: draft.backingPattern ?? 'auto-song',
            chordArpStyles: draft.chordArpStyles,
            songMood: draft.mood,
            sustainPedal: draft.sustainPedal ?? true,
            metronomeEnabled: false,
            drumPattern: draft.drumPattern,
            melodyInstrument: draft.melodyInstrument,
            melodyMuted: draft.melodyMuted ?? false,
            melodyPlaybackMode: resolveMelodyPlaybackMode(draft),
            mutedMelodySectionIds: draft.mutedMelodySectionIds ?? [],
          },
          transport,
          false
        );
      } finally {
        activeLoopParts = savedParts;
      }
      transport.start(0);
    },
    durationSec,
    2,
    offlineSampleRate
  );

  const timeoutPromise = new Promise<never>((_, reject) => {
    offlineTimeoutId = setTimeout(() => {
      reject(new Error('Quá thời gian kết xuất Audio WAV (25s). Hãy thử bài ngắn hơn.'));
    }, 25000);
  });

  try {
    const buffer = await Promise.race([renderPromise, timeoutPromise]);
    const left = buffer.getChannelData(0);
    const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;
    return encodePcmToWav([left, right], buffer.sampleRate);
  } finally {
    if (offlineTimeoutId !== undefined) clearTimeout(offlineTimeoutId);
    try {
      offlineRigHolder.current?.dispose();
    } catch {
      // Ignore offline dispose cleanup errors
    }
  }
}

export interface MicPitchSession {
  stop: () => PitchFrame[];
}

/**
 * Captures real-time vocal humming via navigator.mediaDevices.getUserMedia + Pitchy autocorrelation.
 */
export async function startMicPitchCapture(callbacks: {
  onFrame: (info: {
    freqHz: number;
    clarity: number;
    rms: number;
    waveform: Float32Array;
  }) => void;
  onError?: (message: string) => void;
}): Promise<MicPitchSession> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.getUserMedia !== 'function'
  ) {
    throw new Error('Trình duyệt hiện tại không hỗ trợ truy cập Micro.');
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });

  const audioCtx = new AudioContext();
  const source = audioCtx.createMediaStreamSource(stream);
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 2048;
  source.connect(analyser);

  const detector = PitchDetector.forFloat32Array(analyser.fftSize);
  detector.clarityThreshold = 0.72;
  detector.minVolumeDecibels = -36;
  const inputBuffer = new Float32Array(analyser.fftSize);

  const capturedFrames: PitchFrame[] = [];
  const startedAt = performance.now();
  let stopped = false;
  let rafId = 0;

  const sampleLoop = () => {
    if (stopped) return;
    analyser.getFloatTimeDomainData(inputBuffer);

    let sumSq = 0;
    for (let i = 0; i < inputBuffer.length; i++) {
      sumSq += inputBuffer[i] * inputBuffer[i];
    }
    const rms = Math.sqrt(sumSq / inputBuffer.length);

    const [freqHz, clarity] = detector.findPitch(inputBuffer, audioCtx.sampleRate);
    const timeSec = (performance.now() - startedAt) / 1000;

    if (clarity >= 0.72 && freqHz >= 75 && freqHz <= 1100) {
      capturedFrames.push({ timeSec, freqHz, clarity });
    }

    callbacks.onFrame({
      freqHz: clarity >= 0.72 ? freqHz : 0,
      clarity,
      rms,
      waveform: inputBuffer.slice(0, 128),
    });

    rafId = requestAnimationFrame(sampleLoop);
  };

  rafId = requestAnimationFrame(sampleLoop);

  return {
    stop: () => {
      stopped = true;
      cancelAnimationFrame(rafId);
      stream.getTracks().forEach((t) => t.stop());
      source.disconnect();
      void audioCtx.close().catch(() => {});
      return capturedFrames;
    },
  };
}
