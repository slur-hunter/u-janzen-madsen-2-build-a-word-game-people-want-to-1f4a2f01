// EMBERLEX input: mouse/touch taps on tiles and buttons, plus keyboard.
// Typing a letter picks the first unselected tile holding it; Enter
// submits, Backspace clears the word, U undoes the last word, H hints.
import { PHASE_PLAY } from './words.js';

export function createInput(ui, state, onMove) {
  for (const tile of ui.tiles) {
    tile.addEventListener('click', () => {
      if (state.phase !== PHASE_PLAY) return;
      onMove({ type: 'select', index: Number(tile.dataset.index) });
    });
  }
  ui.btnSubmit.addEventListener('click', () => onMove({ type: 'submit' }));
  ui.btnClear.addEventListener('click', () => onMove({ type: 'clear' }));
  ui.btnUndo.addEventListener('click', () => onMove({ type: 'undo' }));
  ui.btnHint.addEventListener('click', () => onMove({ type: 'hint' }));
  ui.btnStart.addEventListener('click', () => onMove({ type: 'start' }));
  ui.btnAgain.addEventListener('click', () => onMove({ type: 'restart' }));

  document.addEventListener('keydown', (ev) => {
    if (state.phase !== PHASE_PLAY) {
      if ((ev.key === 'Enter' || ev.key === ' ') && state.phase === 'title') onMove({ type: 'start' });
      return;
    }
    if (ev.key === 'Enter') {
      onMove({ type: 'submit' });
    } else if (ev.key === 'Backspace' || ev.key === 'Escape') {
      ev.preventDefault();
      onMove({ type: 'clear' });
    } else if (ev.key === 'u' || ev.key === 'U') {
      onMove({ type: 'undo' });
    } else if (ev.key === 'h' || ev.key === 'H') {
      onMove({ type: 'hint' });
    } else if (/^[a-zA-Z]$/.test(ev.key)) {
      const letter = ev.key.toUpperCase();
      const i = state.letters.findIndex((l, idx) => l === letter && !state.selection.includes(idx));
      if (i >= 0) onMove({ type: 'select', index: i });
    }
  });
}
