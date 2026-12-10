export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text = '',
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

export function button(label: string, onClick: () => void, className = 'button'): HTMLButtonElement {
  const element = el('button', className, label);
  element.type = 'button';
  element.addEventListener('click', onClick);
  return element;
}

export function heading(text: string): HTMLHeadingElement {
  return el('h2', 'panel-title', text);
}

export function buttonRow(...buttons: HTMLButtonElement[]): HTMLDivElement {
  const row = el('div', 'button-row');
  row.append(...buttons);
  return row;
}
