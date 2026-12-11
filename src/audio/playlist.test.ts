import { describe, expect, it } from 'vitest';
import { playlistFor, trackAt } from './playlist';
import { TUNES, songBars } from './tunes';

describe('playlist', () => {
  it('starts on the mode track and moves to the next enabled track when each song ends', () => {
    const playlist = playlistFor('sand', ['classic', 'sand', 'lantern']);
    expect(playlist).toEqual(['sand', 'lantern', 'classic']);
    const sandBars = songBars(TUNES.sand);
    const loopBars = sandBars + songBars(TUNES.lantern) + songBars(TUNES.classic);
    expect(trackAt(playlist, sandBars - 1)).toEqual({ id: 'sand', bar: sandBars - 1 });
    expect(trackAt(playlist, sandBars)).toEqual({ id: 'lantern', bar: 0 });
    expect(trackAt(playlist, loopBars)).toEqual({ id: 'sand', bar: 0 });
    expect(playlistFor('sand', ['bomb', 'lantern'])).toEqual(['lantern', 'bomb']);
  });
});
