// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { Action, InputEvent } from '../core/types';
import { attachKeyboard } from './keyboard';

const bindings = (): Record<Action, string[]> => ({
  left: ['ArrowLeft'], right: ['ArrowRight'], softDrop: ['ArrowDown'], hardDrop: ['Space'],
  rotateCW: ['ArrowUp'], rotateCCW: ['KeyZ'], hold: ['KeyC'], pause: ['Escape'],
});

describe('keyboard input', () => {
  it('turns a bound key into a press and release', () => {
    const events: InputEvent[] = [];
    attachKeyboard(window, bindings, (e) => events.push(e));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowLeft' }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowLeft' }));
    expect(events).toEqual([{ action: 'left', pressed: true }, { action: 'left', pressed: false }]);
  });

  it('releases held keys when the window loses focus', () => {
    const events: InputEvent[] = [];
    attachKeyboard(window, bindings, (e) => events.push(e));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowDown' }));
    window.dispatchEvent(new Event('blur'));
    expect(events.at(-1)).toEqual({ action: 'softDrop', pressed: false });
  });
});
