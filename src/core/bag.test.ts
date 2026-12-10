import { describe, expect, it } from 'vitest';
import { Bag } from './bag';
import { createRng } from './rng';

describe('Bag', () => {
  it('deals every shape exactly once per bag so no shape can go missing for long', () => {
    const bag = new Bag(createRng(7));
    for (let n = 0; n < 3; n++) expect(new Set(Array.from({ length: 7 }, () => bag.next())).size).toBe(7);
  });
});
