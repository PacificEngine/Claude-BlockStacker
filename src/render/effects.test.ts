import { describe, expect, it } from 'vitest';
import { BURST_MS, Effects } from './effects';

describe('effects', () => {
  it('turns each bomb into a burst that ends after its time', () => {
    const effects = new Effects();
    effects.add([{ type: 'bomb', size: 3, center: { x: 0, y: 21 } }, { type: 'lock' }], 1000);
    expect(effects.active(1000 + BURST_MS - 1)).toHaveLength(1);
    expect(effects.active(1000 + BURST_MS)).toEqual([]);
  });
});
