import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../core/types';
import { oneMoveSoundPerFrame } from './sfx';

describe('sound effects', () => {
  it('keeps one move sound per frame so a wall slide does not stack clicks', () => {
    const frame: GameEvent[] = [{ type: 'move' }, { type: 'move' }, { type: 'rotate' }, { type: 'move' }];
    expect(oneMoveSoundPerFrame(frame)).toEqual([{ type: 'move' }, { type: 'rotate' }]);
  });
});
