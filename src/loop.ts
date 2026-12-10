export const FIXED_STEP_MS = 1000 / 120;
export const MAX_FRAME_MS = 100;

export function stepsFor(accumulatorMs: number, frameMs: number): { steps: number; remainder: number } {
  const totalMs = accumulatorMs + Math.min(Math.max(0, frameMs), MAX_FRAME_MS);
  const steps = Math.floor(totalMs / FIXED_STEP_MS);
  return { steps, remainder: totalMs - steps * FIXED_STEP_MS };
}
