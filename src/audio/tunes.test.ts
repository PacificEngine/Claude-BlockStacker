import { describe, expect, it } from 'vitest';
import { TUNE_IDS } from './music-params';
import { TUNES, barOf, songBars } from './tunes';

describe('tunes', () => {
  it('gives every track a song of at least 32 bars before it repeats', () => {
    expect(Object.keys(TUNES)).toEqual(TUNE_IDS);
    for (const id of TUNE_IDS) expect(songBars(TUNES[id])).toBeGreaterThanOrEqual(32);
  });

  it('moves into the next section after a drum fill', () => {
    const tune = TUNES.classic;
    const [verse, chorus] = tune.form;
    const lastVerseBar = verse.chords.length - 1;
    expect(barOf(tune, lastVerseBar).fill).toBe(true);
    expect(barOf(tune, lastVerseBar + 1)).toMatchObject({ fill: false, chord: chorus.chords[0], lead: chorus.lead[0] });
  });
});
