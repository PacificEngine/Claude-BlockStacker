import type { Action, InputEvent } from '../core/types';
import { el } from '../ui/dom';

export const TOUCH_RESERVE = { top: 56, bottom: 176, sides: 176 };

interface PadButton {
  action: Action;
  label: string;
  name: string;
  wide?: boolean;
}

const LEFT_PAD: PadButton[] = [
  { action: 'left', label: '◀', name: 'Move left' },
  { action: 'right', label: '▶', name: 'Move right' },
  { action: 'softDrop', label: '▼', name: 'Soft drop', wide: true },
];

const RIGHT_PAD: PadButton[] = [
  { action: 'rotateCCW', label: '↺', name: 'Rotate left' },
  { action: 'rotateCW', label: '↻', name: 'Rotate right' },
  { action: 'hold', label: 'Hold', name: 'Hold' },
  { action: 'hardDrop', label: 'Drop', name: 'Hard drop' },
];

export interface TouchPads {
  root: HTMLElement;
  releaseAll(): void;
}

export function createTouchPads(emit: (event: InputEvent) => void): TouchPads {
  const root = el('div', 'touch-pads');
  const fingers = new Map<number, { action: Action; button: HTMLElement }>();

  const holders = (action: Action): number => [...fingers.values()].filter((finger) => finger.action === action).length;

  const lift = (pointerId: number): void => {
    const finger = fingers.get(pointerId);
    if (!finger) return;
    fingers.delete(pointerId);
    if (holders(finger.action) > 0) return;
    finger.button.classList.remove('is-pressed');
    emit({ action: finger.action, pressed: false });
  };

  const padOf = (buttons: PadButton[], side: string): HTMLElement => {
    const pad = el('div', `touch-pad touch-pad-${side}`);
    for (const spec of buttons) {
      const button = el('button', spec.wide ? 'touch-button touch-button-wide' : 'touch-button', spec.label);
      button.type = 'button';
      button.dataset.action = spec.action;
      button.setAttribute('aria-label', spec.name);
      button.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        const alreadyHeld = holders(spec.action) > 0;
        fingers.set(event.pointerId, { action: spec.action, button });
        if (alreadyHeld) return;
        button.classList.add('is-pressed');
        emit({ action: spec.action, pressed: true });
      });
      button.addEventListener('contextmenu', (event) => event.preventDefault());
      pad.append(button);
    }
    return pad;
  };

  root.append(padOf(LEFT_PAD, 'left'), padOf(RIGHT_PAD, 'right'));
  for (const type of ['pointerup', 'pointercancel'] as const) {
    window.addEventListener(type, (event) => lift(event.pointerId));
  }
  return {
    root,
    releaseAll: () => {
      for (const pointerId of [...fingers.keys()]) lift(pointerId);
    },
  };
}
