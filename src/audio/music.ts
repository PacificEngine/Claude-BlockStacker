import { musicParams, type MusicParams, type TuneId } from './music-params';
import { trackAt } from './playlist';
import { midiToFrequency, type Synth, type Wave } from './synth';
import { HOLD, STEPS_PER_BAR, TUNES, barOf, type BarPlan, type Step, type Tune } from './tunes';

export interface Cursor {
  bar: number;
  step: number;
  time: number;
  params: MusicParams;
}

export interface DueStep {
  bar: number;
  step: number;
  time: number;
  stepSeconds: number;
  params: MusicParams;
}

const SCHEDULE_INTERVAL_MS = 25;
const LOOKAHEAD_SECONDS = 0.1;
const START_DELAY_SECONDS = 0.1;
const PHRASE_BARS = 4;
const SECONDS_PER_MINUTE = 60;
const STEPS_PER_BEAT = 4;
const SEMITONES_PER_OCTAVE = 12;
const SWING_SHAPE = [0, 0.5, 1, 0.5];

const LAYER_DRUMS = 2;
const LAYER_LEAD = 3;
const LAYER_ARP = 4;
const LAYER_PAD = 5;

interface MelodicVoice {
  wave: Wave;
  octave: number;
  volume: number;
  gate: number;
}

const BASS: MelodicVoice = { wave: 'triangle', octave: -2, volume: 0.38, gate: 0.85 };
const LEAD_OCTAVE = 0;
const LEAD_VOLUME = 0.09;
const LEAD_GATE = 0.9;
const ARP: MelodicVoice = { wave: 'pulse12', octave: 0, volume: 0.04, gate: 0.5 };
const PAD: MelodicVoice = { wave: 'pulse25', octave: -1, volume: 0.025, gate: 0.95 };

const KICK = { startHz: 150, endHz: 42, seconds: 0.11, volume: 0.55 };
const HAT = { filterHz: 7500, seconds: 0.025, volume: 0.06 };
const OFF_HAT = { filterHz: 6000, seconds: 0.05, volume: 0.04 };
const SNARE_NOISE = { filterHz: 1900, q: 0.9, seconds: 0.1, volume: 0.2 };
const SNARE_BODY = { startHz: 190, endHz: 130, seconds: 0.06, volume: 0.12 };

function paramsAtBar(bar: number, current: MusicParams, target: MusicParams): MusicParams {
  const transpose = bar % PHRASE_BARS === 0 ? target.transpose : current.transpose;
  return { bpm: target.bpm, layers: target.layers, transpose };
}

export function dueSteps(cursor: Cursor, horizon: number, target: MusicParams): { due: DueStep[]; next: Cursor } {
  const due: DueStep[] = [];
  let next = cursor;
  while (next.time < horizon) {
    const params = next.step === 0 ? paramsAtBar(next.bar, next.params, target) : next.params;
    const stepSeconds = SECONDS_PER_MINUTE / params.bpm / STEPS_PER_BEAT;
    due.push({ bar: next.bar, step: next.step, time: next.time, stepSeconds, params });
    const step = (next.step + 1) % STEPS_PER_BAR;
    next = { bar: step === 0 ? next.bar + 1 : next.bar, step, time: next.time + stepSeconds, params };
  }
  return { due, next };
}

function nextBar(cursor: Cursor, time: number): Cursor {
  return { bar: cursor.step === 0 ? cursor.bar : cursor.bar + 1, step: 0, time, params: cursor.params };
}

function degreeSemitones(scale: readonly number[], degree: number): number {
  const octave = Math.floor(degree / scale.length);
  return scale[degree - octave * scale.length] + SEMITONES_PER_OCTAVE * octave;
}

function heldSteps(pattern: Step[], index: number): number {
  let length = 1;
  while (index + length < pattern.length && pattern[index + length] === HOLD) length++;
  return length;
}

function swingOffset(tune: Tune, due: DueStep): number {
  return tune.swing * due.stepSeconds * SWING_SHAPE[due.step % SWING_SHAPE.length];
}

export class Music {
  private playlist: readonly TuneId[] | null = null;
  private cursor: Cursor | null = null;
  private target: MusicParams = musicParams(0);
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly synth: Synth) {}

  start(playlist: readonly TuneId[]): void {
    this.stop();
    const now = this.synth.currentTime();
    if (now === null || playlist.length === 0) return;
    this.playlist = playlist;
    this.cursor = { bar: 0, step: 0, time: now + START_DELAY_SECONDS, params: this.target };
    this.run();
  }

  setIntensity(intensity: number): void {
    this.target = musicParams(intensity);
  }

  pause(): void {
    if (this.timer === null) return;
    this.halt();
  }

  resume(): void {
    const now = this.synth.currentTime();
    if (this.timer !== null || !this.cursor || now === null) return;
    this.cursor = nextBar(this.cursor, now + START_DELAY_SECONDS);
    this.run();
  }

  stop(): void {
    if (this.timer !== null) this.halt();
    this.playlist = null;
    this.cursor = null;
  }

  private run(): void {
    if (!this.cursor) return;
    this.synth.fadeMusicIn(this.cursor.time);
    this.timer = setInterval(() => this.schedule(), SCHEDULE_INTERVAL_MS);
    this.schedule();
  }

  private halt(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this.synth.fadeMusicOut();
  }

  private schedule(): void {
    const now = this.synth.currentTime();
    if (!this.playlist || !this.cursor || now === null) return;
    if (this.cursor.time < now) this.cursor = nextBar(this.cursor, now + START_DELAY_SECONDS);
    const { due, next } = dueSteps(this.cursor, now + LOOKAHEAD_SECONDS, this.target);
    this.cursor = next;
    for (const step of due) this.playStep(step);
  }

  private playStep(due: DueStep): void {
    if (!this.playlist) return;
    const track = trackAt(this.playlist, due.bar);
    const tune = TUNES[track.id];
    const bar = barOf(tune, track.bar);
    const time = due.time + swingOffset(tune, due);
    const { layers } = due.params;
    this.playMelodic(tune, BASS, bar.bass, bar.chord, due, time);
    this.playBeat(tune, due.step, time);
    if (layers >= LAYER_DRUMS) this.playFullDrums(tune, bar, due.step, time);
    if (layers >= LAYER_LEAD) {
      const voice = { wave: tune.leadWave, octave: LEAD_OCTAVE, volume: LEAD_VOLUME, gate: LEAD_GATE };
      this.playMelodic(tune, voice, bar.lead, bar.chord, due, time);
    }
    if (layers >= LAYER_ARP) this.playMelodic(tune, ARP, bar.arp, bar.chord, due, time);
    if (layers >= LAYER_PAD) this.playPad(tune, bar.chord, due, time);
  }

  private pitch(tune: Tune, voice: MelodicVoice, degree: number, transpose: number): number {
    return midiToFrequency(
      tune.tonic + transpose + SEMITONES_PER_OCTAVE * voice.octave + degreeSemitones(tune.scale, degree),
    );
  }

  private playMelodic(
    tune: Tune,
    voice: MelodicVoice,
    pattern: Step[],
    chordRoot: number,
    due: DueStep,
    time: number,
  ): void {
    const degree = pattern[due.step];
    if (typeof degree !== 'number') return;
    this.synth.tone({
      wave: voice.wave,
      frequency: this.pitch(tune, voice, chordRoot + degree, due.params.transpose),
      start: time,
      duration: heldSteps(pattern, due.step) * due.stepSeconds * voice.gate,
      volume: voice.volume,
      bus: 'music',
    });
  }

  private playPad(tune: Tune, chordRoot: number, due: DueStep, time: number): void {
    const base = tune.pad[due.step];
    if (typeof base !== 'number') return;
    const duration = heldSteps(tune.pad, due.step) * due.stepSeconds * PAD.gate;
    for (const tone of tune.padVoicing) {
      this.synth.tone({
        wave: PAD.wave,
        frequency: this.pitch(tune, PAD, chordRoot + base + tone, due.params.transpose),
        start: time,
        duration,
        volume: PAD.volume,
        bus: 'music',
      });
    }
  }

  private playBeat(tune: Tune, step: number, time: number): void {
    if (tune.kick[step]) {
      this.synth.tone({
        wave: 'triangle',
        frequency: KICK.startHz,
        endFrequency: KICK.endHz,
        start: time,
        duration: KICK.seconds,
        volume: KICK.volume,
        bus: 'music',
      });
    }
    if (tune.hat[step]) {
      this.synth.noise({
        start: time,
        duration: HAT.seconds,
        volume: HAT.volume,
        bus: 'music',
        filter: 'highpass',
        frequency: HAT.filterHz,
      });
    }
  }

  private playFullDrums(tune: Tune, bar: BarPlan, step: number, time: number): void {
    if (tune.snare[step] || (bar.fill && tune.fill[step])) {
      this.synth.noise({
        start: time,
        duration: SNARE_NOISE.seconds,
        volume: SNARE_NOISE.volume,
        bus: 'music',
        filter: 'bandpass',
        frequency: SNARE_NOISE.filterHz,
        q: SNARE_NOISE.q,
      });
      this.synth.tone({
        wave: 'triangle',
        frequency: SNARE_BODY.startHz,
        endFrequency: SNARE_BODY.endHz,
        start: time,
        duration: SNARE_BODY.seconds,
        volume: SNARE_BODY.volume,
        bus: 'music',
      });
    }
    if (tune.offHat[step]) {
      this.synth.noise({
        start: time,
        duration: OFF_HAT.seconds,
        volume: OFF_HAT.volume,
        bus: 'music',
        filter: 'highpass',
        frequency: OFF_HAT.filterHz,
      });
    }
  }
}
