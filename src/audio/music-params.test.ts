import { describe, expect, it } from 'vitest';
import { musicIntensity, musicParams } from './music-params';

describe('music params', () => {
  it('starts sprint and ultra at mid intensity and builds with progress', () => {
    expect(musicIntensity('sprint', 1, 0, 0)).toBe(0.4);
    expect(musicIntensity('sprint', 1, 20, 0)).toBeCloseTo(0.7);
    expect(musicIntensity('ultra', 1, 0, 90000)).toBeCloseTo(0.7);
    expect(musicIntensity('ultra', 1, 0, 180000)).toBe(1);
    expect(musicIntensity('marathon', 1, 0, 0)).toBe(0);
    expect(musicIntensity('bomb', 15, 140, 0)).toBe(1);
  });

  it('adds layers, tempo and key lifts as intensity rises', () => {
    expect(musicParams(0)).toEqual({ bpm: 120, layers: 1, transpose: 0 });
    expect(musicParams(1)).toEqual({ bpm: 180, layers: 5, transpose: 6 });
  });
});
