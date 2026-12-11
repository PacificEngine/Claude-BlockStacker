import type { ModeId } from '../core/types';
import { TUNE_IDS, type TuneId } from './music-params';
import { TUNES, songBars } from './tunes';

const TUNE_BY_MODE: Record<ModeId, TuneId> = {
  marathon: 'classic',
  sprint: 'classic',
  ultra: 'classic',
  bomb: 'bomb',
  sand: 'sand',
  color: 'color',
};

export function playlistFor(mode: ModeId, enabled: readonly TuneId[]): TuneId[] {
  const ordered = TUNE_IDS.filter((id) => enabled.includes(id));
  const startAt = TUNE_IDS.indexOf(TUNE_BY_MODE[mode]);
  const first = ordered.findIndex((id) => TUNE_IDS.indexOf(id) >= startAt);
  const split = first === -1 ? 0 : first;
  return [...ordered.slice(split), ...ordered.slice(0, split)];
}

export function trackAt(playlist: readonly TuneId[], bar: number): { id: TuneId; bar: number } {
  const loopBars = playlist.reduce((bars, id) => bars + songBars(TUNES[id]), 0);
  let remaining = bar % loopBars;
  for (const id of playlist) {
    const bars = songBars(TUNES[id]);
    if (remaining < bars) return { id, bar: remaining };
    remaining -= bars;
  }
  throw new Error(`Bar ${bar} is outside the playlist`);
}
