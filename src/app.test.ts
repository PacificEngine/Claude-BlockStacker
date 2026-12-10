import { describe, expect, it } from 'vitest';
import { FIXED_STEP_MS, stepsFor } from './loop';

describe('game loop timing', () => {
  it('never fast-forwards more than 100 ms after a long stall', () => {
    expect(stepsFor(0, 5000).steps).toBe(Math.floor(100 / FIXED_STEP_MS));
  });
});
