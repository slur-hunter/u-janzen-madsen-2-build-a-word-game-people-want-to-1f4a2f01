// EMBERLEX shot staging: ?shot=start|play|combo|end (with &seed=N) builds
// a deterministic scene for screenshots instead of running the loop, then
// sets window.__shotReady so a screenshot knows the frame is settled.
// The staged plays use the real model: words are found on the real board
// and submitted through apply(), so the shot shows genuine game states.
import { apply, endRound, scoreWordTiles } from './words.js';
import { findPlayable } from './dictionary.js';

// Tile indices that spell this word on this board, each tile once.
function spellTiles(word, letters) {
  const pool = [...letters];
  const tiles = [];
  for (const ch of word) {
    const i = pool.indexOf(ch);
    if (i < 0) return null;
    pool[i] = '';
    tiles.push(i);
  }
  return tiles;
}

function playWords(state, count) {
  for (let n = 0; n < count; n++) {
    const found = findPlayable(state.letters, (w) => {
      const tiles = w.split('').map(() => ({ heat: 0 }));
      return scoreWordTiles(w, tiles, 1);
    });
    if (!found) break;
    const tiles = spellTiles(found.word, state.letters);
    if (!tiles) break;
    for (const i of tiles) apply(state, { type: 'select', index: i });
    apply(state, { type: 'submit' });
  }
}

function selectWord(state, word) {
  const tiles = spellTiles(word, state.letters);
  if (!tiles) return false;
  for (const i of tiles) apply(state, { type: 'select', index: i });
  return true;
}

export function stageShot(state, shot) {
  apply(state, { type: 'start' });
  if (shot === 'start') {
    state.phase = 'title';
    return;
  }
  if (shot === 'play') {
    playWords(state, 3);
    // A whole word in progress, so the frame shows a real word and its
    // preview points on hot tiles mid-round.
    const found = findPlayable(state.letters, (w) => {
      const tiles = w.split('').map(() => ({ heat: 0 }));
      return scoreWordTiles(w, tiles, 1);
    });
    if (found) selectWord(state, found.word);
    state.timeLeft = 47;
    state.banner = '';
    return;
  }
  if (shot === 'combo') {
    playWords(state, 5);
    // A long word in progress on hot tiles, with the combo banner up.
    const found = findPlayable(state.letters, (w) => {
      const tiles = w.split('').map(() => ({ heat: 0 }));
      return scoreWordTiles(w, tiles, 1);
    });
    if (found) selectWord(state, found.word);
    state.timeLeft = 32;
    state.banner = `${Math.max(1, state.combo)}x COMBO!`;
    return;
  }
  if (shot === 'end') {
    playWords(state, 6);
    state.timeLeft = 0;
    endRound(state);
    return;
  }
}
