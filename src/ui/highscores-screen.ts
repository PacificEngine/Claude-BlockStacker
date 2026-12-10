import type { ModeId } from '../core/types';
import { formatTime } from '../render/renderer';
import type { HighScores, ScoreEntry } from '../storage/highscores';
import { button, buttonRow, el, heading } from './dom';
import { MODE_NAMES, MODE_ORDER } from './screens';
import type { Screen } from './screens';

function cellRow(tag: 'th' | 'td', values: string[]): HTMLTableRowElement {
  const row = el('tr');
  row.append(...values.map((value) => el(tag, '', value)));
  return row;
}

const resultLabel = (mode: ModeId): string => (mode === 'sprint' ? 'Time' : 'Score');

const resultOf = (mode: ModeId, entry: ScoreEntry): string =>
  mode === 'sprint' ? formatTime(entry.timeMs) : `${entry.score}`;

export function scoreTable(mode: ModeId, entries: ScoreEntry[], highlight: ScoreEntry | null): HTMLElement {
  if (entries.length === 0) return el('p', 'muted', 'No scores yet.');
  const table = el('table', 'score-table');
  const head = el('thead');
  head.append(cellRow('th', ['#', 'Name', resultLabel(mode), 'Lines', 'Level']));
  const body = el('tbody');
  entries.forEach((entry, index) => {
    const row = cellRow('td', [`${index + 1}`, entry.name, resultOf(mode, entry), `${entry.lines}`, `${entry.level}`]);
    if (entry === highlight) row.className = 'highlight';
    body.append(row);
  });
  table.append(head, body);
  return table;
}

export function highScoresScreen(scores: HighScores, back: () => void): Screen {
  const panel = el('div', 'panel');
  const tabs = el('div', 'tabs');
  tabs.setAttribute('role', 'tablist');
  const content = el('div', 'tab-content');
  const tabButtons = MODE_ORDER.map((mode) => {
    const tab = button(MODE_NAMES[mode], () => select(mode), 'tab');
    tab.setAttribute('role', 'tab');
    return tab;
  });
  const select = (mode: ModeId): void => {
    MODE_ORDER.forEach((tabMode, index) => tabButtons[index].setAttribute('aria-selected', `${tabMode === mode}`));
    content.replaceChildren(scoreTable(mode, scores[mode], null));
  };
  tabs.append(...tabButtons);
  select(MODE_ORDER[0]);
  const backButton = button('Back', back);
  panel.append(heading('High scores'), tabs, content, buttonRow(backButton));
  return { panel, focus: tabButtons[0] };
}
