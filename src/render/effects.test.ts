import { describe, expect, it } from 'vitest';
import { EFFECT_MS, Effects } from './effects';

describe('effects', () => {
  it('turns a clear and a bomb into effects that end after their time', () => {
    const effects = new Effects();
    effects.add(
      [
        { type: 'vanish', cells: [{ x: 0, y: 21, color: 1 }] },
        { type: 'bomb', size: 3, center: { x: 0, y: 21 } },
        { type: 'lock' },
      ],
      1000,
    );
    expect(effects.active(1000 + EFFECT_MS - 1).map((effect) => effect.kind)).toEqual(['blink', 'burst']);
    expect(effects.active(1000 + EFFECT_MS)).toEqual([]);
  });
});
