import type { ModeId } from '../core/types';
import { button, buttonRow, el, heading } from './dom';

export interface Screen {
  panel: HTMLElement;
  focus: HTMLElement;
}

export type Backdrop = 'dim' | 'solid';

export const MODE_ORDER: ModeId[] = ['marathon', 'sprint', 'ultra', 'bomb', 'sand', 'color'];

export const MODE_NAMES: Record<ModeId, string> = {
  marathon: 'Marathon',
  sprint: 'Sprint',
  ultra: 'Ultra',
  bomb: 'Bomb',
  sand: 'Sand',
  color: 'Color',
};

const MODE_DESCRIPTIONS: Record<ModeId, string> = {
  marathon: 'Endless. Speed rises every 10 lines.',
  sprint: 'Clear 40 lines as fast as you can.',
  ultra: 'Score as much as you can in 3 minutes.',
  bomb: 'Rows only clear with a bomb in them.',
  sand: 'Pieces crumble into sand. Connect a color wall to wall.',
  color: 'Match 4 of a color to pop them.',
};

export class Screens {
  private readonly overlay: HTMLDivElement;
  private readonly freshKeys = new Set<string>();
  private staleKeyInFlight = false;

  constructor(root: HTMLElement) {
    this.overlay = el('div', 'overlay');
    this.overlay.hidden = true;
    this.overlay.addEventListener('keydown', this.onKeyDown, true);
    this.overlay.addEventListener('keyup', this.onKeyUp, true);
    this.overlay.addEventListener('click', this.onClick, true);
    root.append(this.overlay);
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.repeat) return this.markStaleKey();
    this.freshKeys.add(event.code);
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    if (!this.freshKeys.delete(event.code)) this.markStaleKey();
  };

  private readonly onClick = (event: MouseEvent): void => {
    const fromKeyboard = event.detail === 0;
    if (!fromKeyboard || !this.staleKeyInFlight) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  private markStaleKey(): void {
    this.staleKeyInFlight = true;
    setTimeout(() => (this.staleKeyInFlight = false));
  }

  show(screen: Screen, backdrop: Backdrop = 'dim'): void {
    this.freshKeys.clear();
    this.overlay.classList.toggle('overlay-solid', backdrop === 'solid');
    this.overlay.replaceChildren(screen.panel);
    this.overlay.hidden = false;
    screen.focus.focus();
  }

  hide(): void {
    this.overlay.hidden = true;
    this.overlay.replaceChildren();
  }
}

export interface MenuActions {
  play(mode: ModeId): void;
  settings(): void;
  highScores(): void;
}

function modeButton(mode: ModeId, play: (mode: ModeId) => void): HTMLButtonElement {
  const choice = button('', () => play(mode), 'mode-button');
  choice.append(el('span', 'mode-name', MODE_NAMES[mode]), el('span', 'mode-description', MODE_DESCRIPTIONS[mode]));
  return choice;
}

export function menuScreen(actions: MenuActions): Screen {
  const panel = el('div', 'panel menu');
  const modes = el('div', 'mode-list');
  const choices = MODE_ORDER.map((mode) => modeButton(mode, actions.play));
  modes.append(...choices);
  panel.append(
    el('h1', 'title', 'Stackfall'),
    modes,
    buttonRow(button('Settings', actions.settings), button('High scores', actions.highScores)),
  );
  return { panel, focus: choices[0] };
}

export interface PauseActions {
  resume(): void;
  menu(): void;
}

export function pauseScreen(actions: PauseActions): Screen {
  const panel = el('div', 'panel');
  const resume = button('Resume', actions.resume);
  panel.append(heading('Paused'), buttonRow(resume, button('Menu', actions.menu)));
  return { panel, focus: resume };
}
