// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { InputEvent } from '../core/types';
import { createTouchPads } from './touch';

const pointer = (type: string, pointerId: number): Event => Object.assign(new MouseEvent(type, { bubbles: true }), { pointerId });

describe('touch pads', () => {
  it('presses a button on touch and releases it when the finger lifts', () => {
    const events: InputEvent[] = [];
    const pads = createTouchPads((e) => events.push(e));
    document.body.append(pads.root);
    const left = pads.root.querySelector('[data-action="left"]') as HTMLElement;
    const rotate = pads.root.querySelector('[data-action="rotateCW"]') as HTMLElement;
    left.dispatchEvent(pointer('pointerdown', 1));
    rotate.dispatchEvent(pointer('pointerdown', 2));
    left.dispatchEvent(pointer('pointerup', 1));
    expect(events).toEqual([
      { action: 'left', pressed: true },
      { action: 'rotateCW', pressed: true },
      { action: 'left', pressed: false },
    ]);
  });
});
