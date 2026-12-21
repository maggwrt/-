/** Shared console for all eight games. The source and the prompt stay beside
 * the illustration, including when a screen reader is used without graphics. */
export function el(tag, text = '', className = '') {
  const part = document.createElement(tag);
  part.textContent = text;
  if (className) part.className = className;
  return part;
}

export function option(text, action, id) {
  const button = el('button', text, 'puzzle-option');
  button.type = 'button';
  if (id) button.dataset.puzzle = id;
  button.addEventListener('click', action);
  return button;
}

export function consoleUI(host, ctx, source, prompt) {
  const stage = el('div', '', 'puzzle-clue');
  const badge = el('span', source, 'puzzle-badge');
  stage.append(badge);
  const panel = el('div', '', 'puzzle-controls');
  const title = el('h3', prompt, 'puzzle-directive');
  const row = el('div', '', 'puzzle-row');
  title.id = 'puzzle-directive';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-labelledby', title.id);
  const feedback = el('p', '', 'puzzle-feedback');
  feedback.setAttribute('role', 'status');
  feedback.tabIndex = -1;
  panel.append(title, row, feedback);
  host.replaceChildren(stage, panel);

  let finished = false;
  function report(message = '', state = 'hint') {
    feedback.dataset.state = state;
    feedback.textContent = message;
    if (message) ctx.react?.(state === 'success' ? 'happy' : 'thinking');
  }
  function finish(summary, artifact, message = summary) {
    if (ctx.signal?.aborted || finished) return;
    finished = true;
    const moveFocus = host.contains(document.activeElement);
    host.querySelectorAll('button').forEach((button) => (button.disabled = true));
    report(message, 'success');
    ctx.complete({ summary, artifact });
    if (moveFocus) feedback.focus({ preventScroll: true });
  }
  return { stage, badge, panel, title, row, feedback, report, finish };
}
