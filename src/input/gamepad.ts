import type { Action, InputEvent } from '../core/types';

export interface PadButtonSource {
  buttons: ReadonlyArray<{ pressed: boolean }>;
}

type PadSource = () => ReadonlyArray<PadButtonSource | null>;

const BUTTON_ACTIONS: ReadonlyArray<readonly [number, Action]> = [
  [14, 'left'],
  [15, 'right'],
  [13, 'softDrop'],
  [12, 'hardDrop'],
  [0, 'rotateCW'],
  [1, 'rotateCCW'],
  [4, 'hold'],
  [5, 'hold'],
  [9, 'pause'],
];

const defaultPads: PadSource = () => navigator.getGamepads?.() ?? [];

function pressedActions(pads: ReadonlyArray<PadButtonSource | null>): Set<Action> {
  const pressed = new Set<Action>();
  for (const pad of pads) {
    if (!pad) continue;
    for (const [button, action] of BUTTON_ACTIONS) {
      if (pad.buttons[button]?.pressed) pressed.add(action);
    }
  }
  return pressed;
}

export function createGamepadPoller(
  emit: (e: InputEvent) => void,
  getPads: PadSource = defaultPads,
): { poll(): void } {
  let previous = new Set<Action>();
  return {
    poll() {
      const current = pressedActions(getPads());
      for (const action of current) if (!previous.has(action)) emit({ action, pressed: true });
      for (const action of previous) if (!current.has(action)) emit({ action, pressed: false });
      previous = current;
    },
  };
}
