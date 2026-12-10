import type { Action, InputEvent } from '../core/types';

type Bindings = Record<Action, string[]>;

function actionsForCode(bindings: Bindings, code: string): Action[] {
  return (Object.keys(bindings) as Action[]).filter((action) => bindings[action].includes(code));
}

export function attachKeyboard(
  target: Window,
  bindings: () => Bindings,
  emit: (e: InputEvent) => void,
): () => void {
  const held = new Set<Action>();

  const onKeyDown = (event: KeyboardEvent): void => {
    const actions = actionsForCode(bindings(), event.code);
    if (actions.length === 0) return;
    event.preventDefault();
    if (event.repeat) return;
    for (const action of actions) {
      held.add(action);
      emit({ action, pressed: true });
    }
  };

  const onKeyUp = (event: KeyboardEvent): void => {
    const actions = actionsForCode(bindings(), event.code);
    if (actions.length === 0) return;
    event.preventDefault();
    for (const action of actions) {
      if (!held.delete(action)) continue;
      emit({ action, pressed: false });
    }
  };

  const onBlur = (): void => {
    for (const action of held) emit({ action, pressed: false });
    held.clear();
  };

  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);
  target.addEventListener('blur', onBlur);
  return () => {
    target.removeEventListener('keydown', onKeyDown);
    target.removeEventListener('keyup', onKeyUp);
    target.removeEventListener('blur', onBlur);
  };
}
