export type Wave = 'square' | 'triangle' | 'pulse25' | 'pulse12';
export type Bus = 'music' | 'sfx';

export interface ToneOptions {
  wave: Wave;
  frequency: number;
  start: number;
  duration: number;
  volume: number;
  bus: Bus;
  endFrequency?: number;
}

export interface NoiseOptions {
  start: number;
  duration: number;
  volume: number;
  bus: Bus;
  filter: BiquadFilterType;
  frequency: number;
  q?: number;
  endFrequency?: number;
}

type AudioScope = typeof globalThis & { webkitAudioContext?: typeof AudioContext };
type PulseWave = Exclude<Wave, 'square' | 'triangle'>;

const MASTER_VOLUME = 0.6;
const VOLUME_TIME_CONSTANT = 0.05;
const MUSIC_FADE_OUT_TIME_CONSTANT = 0.015;
const MUSIC_FADE_IN_TIME_CONSTANT = 0.01;
const MUSIC_CUT_DELAY = 0.08;
const ATTACK_SECONDS = 0.004;
const RELEASE_TIME_CONSTANT = 0.015;
const RELEASE_TAIL_FACTOR = 8;
const NOISE_BUFFER_SECONDS = 1;
const PULSE_HARMONICS = 48;
const PULSE_DUTY: Record<PulseWave, number> = { pulse25: 0.25, pulse12: 0.125 };
const A4_MIDI = 69;
const A4_FREQUENCY = 440;
const SEMITONES_PER_OCTAVE = 12;
const MIN_FREQUENCY = 20;

export function midiToFrequency(midi: number): number {
  return A4_FREQUENCY * Math.pow(2, (midi - A4_MIDI) / SEMITONES_PER_OCTAVE);
}

function audioContextConstructor(): typeof AudioContext | undefined {
  const scope = globalThis as AudioScope;
  return scope.AudioContext ?? scope.webkitAudioContext;
}

function pulseWave(ctx: AudioContext, duty: number): PeriodicWave {
  const real = new Float32Array(PULSE_HARMONICS + 1);
  const imag = new Float32Array(PULSE_HARMONICS + 1);
  for (let n = 1; n <= PULSE_HARMONICS; n++) {
    real[n] = Math.sin(2 * Math.PI * n * duty) / (n * Math.PI);
    imag[n] = (1 - Math.cos(2 * Math.PI * n * duty)) / (n * Math.PI);
  }
  return ctx.createPeriodicWave(real, imag);
}

function whiteNoise(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * NOISE_BUFFER_SECONDS), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

interface Graph {
  ctx: AudioContext;
  master: GainNode;
  music: GainNode;
  musicFader: GainNode;
  sfx: GainNode;
  pulses: Record<PulseWave, PeriodicWave>;
  noise: AudioBuffer;
}

function buildGraph(ctx: AudioContext): Graph {
  const master = ctx.createGain();
  master.gain.value = MASTER_VOLUME;
  master.connect(ctx.destination);
  const musicFader = ctx.createGain();
  musicFader.connect(master);
  const music = ctx.createGain();
  music.connect(musicFader);
  const sfx = ctx.createGain();
  sfx.connect(master);
  return {
    ctx,
    master,
    music,
    musicFader,
    sfx,
    pulses: { pulse25: pulseWave(ctx, PULSE_DUTY.pulse25), pulse12: pulseWave(ctx, PULSE_DUTY.pulse12) },
    noise: whiteNoise(ctx),
  };
}

export class Synth {
  private graph: Graph | null = null;
  private musicVolume = 1;
  private sfxVolume = 1;
  private muted = false;
  private readonly musicSources = new Set<AudioScheduledSourceNode>();

  unlock(): void {
    if (!this.graph) this.graph = this.createGraph();
    const ctx = this.graph?.ctx;
    if (ctx && ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  }

  currentTime(): number | null {
    return this.graph ? this.graph.ctx.currentTime : null;
  }

  setVolumes(music: number, sfx: number, muted: boolean): void {
    this.musicVolume = music;
    this.sfxVolume = sfx;
    this.muted = muted;
    if (!this.graph) return;
    const now = this.graph.ctx.currentTime;
    this.graph.music.gain.setTargetAtTime(this.audible(music), now, VOLUME_TIME_CONSTANT);
    this.graph.sfx.gain.setTargetAtTime(this.audible(sfx), now, VOLUME_TIME_CONSTANT);
  }

  fadeMusicIn(at: number): void {
    if (!this.graph) return;
    this.graph.musicFader.gain.setTargetAtTime(1, at, MUSIC_FADE_IN_TIME_CONSTANT);
  }

  fadeMusicOut(): void {
    if (!this.graph) return;
    const now = this.graph.ctx.currentTime;
    const fader = this.graph.musicFader.gain;
    fader.cancelScheduledValues(now);
    fader.setValueAtTime(fader.value, now);
    fader.setTargetAtTime(0, now, MUSIC_FADE_OUT_TIME_CONSTANT);
    for (const source of this.musicSources) source.stop(now + MUSIC_CUT_DELAY);
    this.musicSources.clear();
  }

  tone(options: ToneOptions): void {
    if (!this.graph) return;
    const { ctx, pulses } = this.graph;
    const oscillator = ctx.createOscillator();
    if (options.wave === 'square' || options.wave === 'triangle') oscillator.type = options.wave;
    else oscillator.setPeriodicWave(pulses[options.wave]);
    oscillator.frequency.setValueAtTime(options.frequency, options.start);
    if (options.endFrequency !== undefined) {
      oscillator.frequency.exponentialRampToValueAtTime(
        Math.max(MIN_FREQUENCY, options.endFrequency),
        options.start + options.duration,
      );
    }
    this.play(oscillator, options);
  }

  noise(options: NoiseOptions): void {
    if (!this.graph) return;
    const { ctx, noise } = this.graph;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = options.filter;
    filter.frequency.setValueAtTime(options.frequency, options.start);
    if (options.q !== undefined) filter.Q.value = options.q;
    if (options.endFrequency !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(MIN_FREQUENCY, options.endFrequency),
        options.start + options.duration,
      );
    }
    source.connect(filter);
    const offset = Math.random() * (NOISE_BUFFER_SECONDS - Math.min(options.duration, NOISE_BUFFER_SECONDS));
    this.play(source, options, filter, offset);
  }

  private play(
    source: AudioScheduledSourceNode,
    options: { start: number; duration: number; volume: number; bus: Bus },
    output: AudioNode = source,
    offset = 0,
  ): void {
    if (!this.graph) return;
    const envelope = this.graph.ctx.createGain();
    const end = options.start + Math.max(options.duration, ATTACK_SECONDS);
    envelope.gain.setValueAtTime(0, options.start);
    envelope.gain.linearRampToValueAtTime(options.volume, options.start + ATTACK_SECONDS);
    envelope.gain.setTargetAtTime(0, end, RELEASE_TIME_CONSTANT);
    output.connect(envelope);
    envelope.connect(options.bus === 'music' ? this.graph.music : this.graph.sfx);
    if (source instanceof AudioBufferSourceNode) source.start(options.start, offset);
    else source.start(options.start);
    source.stop(end + RELEASE_TIME_CONSTANT * RELEASE_TAIL_FACTOR);
    if (options.bus === 'music') this.trackMusicSource(source);
  }

  private trackMusicSource(source: AudioScheduledSourceNode): void {
    this.musicSources.add(source);
    source.onended = () => this.musicSources.delete(source);
  }

  private audible(volume: number): number {
    return this.muted ? 0 : volume;
  }

  private createGraph(): Graph | null {
    const Constructor = audioContextConstructor();
    if (!Constructor) return null;
    try {
      const graph = buildGraph(new Constructor());
      graph.music.gain.value = this.audible(this.musicVolume);
      graph.sfx.gain.value = this.audible(this.sfxVolume);
      return graph;
    } catch {
      return null;
    }
  }
}
