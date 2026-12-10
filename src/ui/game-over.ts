import type { GameState } from '../core/game';
import { formatTime } from '../render/renderer';
import type { ScoreEntry } from '../storage/highscores';
import { button, buttonRow, el, heading } from './dom';
import { scoreTable } from './highscores-screen';
import type { Screen } from './screens';

const MAX_NAME_LENGTH = 8;

export interface SavedScores {
  entries: ScoreEntry[];
  highlight: ScoreEntry;
}

export type SaveScore = (name: string) => SavedScores;

export interface GameOverActions {
  playAgain(): void;
  menu(): void;
}

const isSprintTime = (state: GameState): boolean => state.mode === 'sprint' && state.finishReason === 'goal';

function headline(state: GameState): HTMLElement {
  const sprintTime = isSprintTime(state);
  const result = el('div', 'result');
  result.append(
    el('span', 'result-label', sprintTime ? 'Time' : 'Score'),
    el('span', 'result-value', sprintTime ? formatTime(state.elapsedMs) : `${state.score}`),
  );
  return result;
}

function stats(state: GameState): HTMLElement {
  const list = el('dl', 'stats');
  const pairs: [string, string][] = [
    ['Lines', `${state.lines}`],
    ['Level', `${state.level}`],
    ['Time played', formatTime(state.elapsedMs)],
  ];
  if (isSprintTime(state)) pairs.unshift(['Score', `${state.score}`]);
  for (const [label, value] of pairs) list.append(el('dt', '', label), el('dd', '', value));
  return list;
}

function nameForm(state: GameState, save: SaveScore, done: () => void): { form: HTMLFormElement; input: HTMLInputElement } {
  const form = el('form', 'name-form');
  const label = el('label', '', 'New high score. Enter your name');
  const input = el('input', 'name-input');
  input.type = 'text';
  input.required = true;
  input.maxLength = MAX_NAME_LENGTH;
  input.autocomplete = 'off';
  input.spellcheck = false;
  label.append(input);
  const submit = el('button', 'button', 'Save');
  submit.type = 'submit';
  form.append(label, submit);
  input.addEventListener('input', () => input.setCustomValidity(''));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = input.value.trim();
    if (name.length === 0) {
      input.setCustomValidity(`Enter 1 to ${MAX_NAME_LENGTH} characters`);
      input.reportValidity();
      return;
    }
    const saved = save(name);
    form.replaceWith(scoreTable(state.mode, saved.entries, saved.highlight));
    done();
  });
  return { form, input };
}

export function gameOverScreen(state: GameState, save: SaveScore | null, actions: GameOverActions): Screen {
  const panel = el('div', 'panel');
  const playAgain = button('Play again', actions.playAgain);
  panel.append(heading(state.finishReason === 'goal' ? 'Finished' : 'Game over'), headline(state), stats(state));
  const controls = buttonRow(playAgain, button('Menu', actions.menu));
  if (!save) {
    panel.append(controls);
    return { panel, focus: playAgain };
  }
  const { form, input } = nameForm(state, save, () => playAgain.focus());
  panel.append(form, controls);
  return { panel, focus: input };
}
