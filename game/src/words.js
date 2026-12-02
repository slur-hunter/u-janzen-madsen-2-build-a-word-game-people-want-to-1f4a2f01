// EMBERLEX board model. The board is plain data; the view only replays
// the events apply() returns. Pure functions: same state + same move
// always gives the same new state, so undo is a snapshot and the staged
// screenshots are reproducible from a seed.
import {
  BOARD_COLS, BOARD_ROWS, BOARD_SIZE, HEAT_MAX, LENGTH_BONUS_PER_EXTRA,
  LETTER_VALUE, MAX_WORD_LEN, MIN_WORD_LEN, ROUND_SECONDS, SPAWN_BAG,
} from './config.js';
import { createRandom } from './random.js';
import { findPlayable, formable, isWord } from './dictionary.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_OVER = 'over';

// Neighbours of a tile, 8 directions, inside the board.
export function neighbours(i) {
  const r = Math.floor(i / BOARD_COLS);
  const c = i % BOARD_COLS;
  const out = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const rr = r + dr;
      const cc = c + dc;
      if (rr >= 0 && rr < BOARD_ROWS && cc >= 0 && cc < BOARD_COLS) out.push(rr * BOARD_COLS + cc);
    }
  }
  return out;
}

export function letterPoints(letter, heat) {
  return (LETTER_VALUE[letter] ?? 1) * (1 + heat);
}

// Points for a word spelled from the given tiles: letter values times
// their heat, plus a length bonus, times the combo in force.
export function scoreWordTiles(word, tiles, combo) {
  let base = 0;
  for (let k = 0; k < word.length; k++) base += letterPoints(word[k], tiles[k].heat);
  base += (word.length - MIN_WORD_LEN) * LENGTH_BONUS_PER_EXTRA;
  return base * Math.max(1, combo);
}

function drawLetter(rng) {
  return rng.pick(SPAWN_BAG);
}

export function newBoard(rng) {
  const letters = [];
  const heat = [];
  for (let i = 0; i < BOARD_SIZE; i++) {
    letters.push(drawLetter(rng));
    heat.push(0);
  }
  return { letters, heat };
}

export function createState(seed) {
  const rng = createRandom(seed);
  const board = newBoard(rng);
  return {
    seed,
    rngState: rng.state,
    letters: board.letters,
    heat: board.heat,
    phase: PHASE_TITLE,
    selection: [],
    score: 0,
    combo: 0,
    maxCombo: 0,
    words: [],
    bestWord: '',
    bestPoints: 0,
    timeLeft: ROUND_SECONDS,
    message: '',
    messageKind: '',
    banner: '',
    hintTiles: [],
    undoStack: [],
  };
}

// Deep-enough snapshot for undo: everything a submit can change.
export function snapshot(state) {
  return {
    letters: [...state.letters],
    heat: [...state.heat],
    rngState: state.rngState,
    score: state.score,
    combo: state.combo,
    maxCombo: state.maxCombo,
    words: state.words.map((w) => ({ ...w })),
    bestWord: state.bestWord,
    bestPoints: state.bestPoints,
  };
}

export function restore(state, snap) {
  state.letters = [...snap.letters];
  state.heat = [...snap.heat];
  state.rngState = snap.rngState;
  state.score = snap.score;
  state.combo = snap.combo;
  state.maxCombo = snap.maxCombo;
  state.words = snap.words.map((w) => ({ ...w }));
  state.bestWord = snap.bestWord;
  state.bestPoints = snap.bestPoints;
  state.selection = [];
  state.hintTiles = [];
}

export function selectedWord(state) {
  return state.selection.map((i) => state.letters[i]).join('');
}

export function previewPoints(state) {
  const word = selectedWord(state);
  if (word.length < MIN_WORD_LEN || !isWord(word)) return 0;
  const tiles = state.selection.map((i) => ({ heat: state.heat[i] }));
  return scoreWordTiles(word, tiles, state.combo + 1);
}

function gravity(state, rng) {
  // Columns fall down into cleared gaps; new letters spawn at the top.
  const cleared = [];
  for (let c = 0; c < BOARD_COLS; c++) {
    const stack = [];
    for (let r = BOARD_ROWS - 1; r >= 0; r--) {
      const i = r * BOARD_COLS + c;
      if (state.letters[i] !== '') stack.push({ letter: state.letters[i], heat: state.heat[i] });
    }
    for (let r = BOARD_ROWS - 1, k = 0; r >= 0; r--, k++) {
      const i = r * BOARD_COLS + c;
      if (k < stack.length) {
        state.letters[i] = stack[k].letter;
        state.heat[i] = stack[k].heat;
      } else {
        state.letters[i] = drawLetter(rng);
        state.heat[i] = 0;
        cleared.push(i);
      }
    }
  }
  return cleared;
}

function heatAfterPlay(state, played) {
  // Neighbours of the played word heat up; every other tile cools down.
  // The played tiles themselves are gone, so only their neighbours gain.
  const hot = new Set();
  for (const i of played) for (const n of neighbours(i)) hot.add(n);
  for (let i = 0; i < BOARD_SIZE; i++) {
    if (state.letters[i] === '') continue;
    if (hot.has(i)) state.heat[i] = Math.min(HEAT_MAX, state.heat[i] + 1);
    else state.heat[i] = Math.max(0, state.heat[i] - 1);
  }
}

function ensurePlayable(state, rng) {
  // After a cascade there must be at least one word on the board, or the
  // player soft-locks. Reshuffle the letters (heat resets) until one exists.
  let tries = 0;
  while (!findPlayable(state.letters, (w) => scoreWordTiles(w, w.split('').map(() => ({ heat: 0 })), 1)) && tries < 20) {
    for (let i = 0; i < BOARD_SIZE; i++) {
      state.letters[i] = drawLetter(rng);
      state.heat[i] = 0;
    }
    tries++;
  }
  return tries > 0;
}

// apply(state, move) -> events. The one function that changes the board.
// Moves: {type:'start'} {type:'select', index} {type:'submit'}
// {type:'clear'} {type:'undo'} {type:'hint'} {type:'restart'}
export function apply(state, move) {
  const events = [];
  const rng = createRandom(state.rngState);
  const syncRng = () => { state.rngState = rng.state; };

  if (move.type === 'start') {
    state.phase = PHASE_PLAY;
    state.message = 'Spell a word — tap tiles, then SUBMIT.';
    state.messageKind = 'info';
    events.push({ kind: 'start' });
    return events;
  }

  if (move.type === 'restart') {
    const fresh = createState(state.seed + 1);
    for (const k of Object.keys(fresh)) state[k] = fresh[k];
    state.phase = PHASE_PLAY;
    events.push({ kind: 'start' });
    return events;
  }

  if (state.phase !== PHASE_PLAY) return events;

  if (move.type === 'select') {
    const i = move.index;
    if (i < 0 || i >= BOARD_SIZE || state.letters[i] === '') return events;
    const at = state.selection.indexOf(i);
    if (at >= 0) {
      // Tapping the last selected tile unselects it; tapping an earlier
      // one trims the word back to it.
      state.selection = state.selection.slice(0, at);
      events.push({ kind: 'deselect', index: i });
    } else if (state.selection.length < MAX_WORD_LEN) {
      state.selection.push(i);
      state.hintTiles = [];
      events.push({ kind: 'select', index: i });
    }
    return events;
  }

  if (move.type === 'clear') {
    state.selection = [];
    state.hintTiles = [];
    events.push({ kind: 'clear' });
    return events;
  }

  if (move.type === 'undo') {
    const snap = state.undoStack.pop();
    if (snap) {
      restore(state, snap);
      state.message = 'Undone — the last word is back on the board.';
      state.messageKind = 'info';
      events.push({ kind: 'undo' });
    }
    return events;
  }

  if (move.type === 'hint') {
    const found = findPlayable(state.letters, (w) => {
      const tiles = w.split('').map(() => ({ heat: 0 }));
      return scoreWordTiles(w, tiles, 1);
    });
    if (found) {
      // Highlight one spelling of the hint word on the board.
      const pool = [...state.letters];
      const tiles = [];
      for (const ch of found.word) {
        const i = pool.indexOf(ch);
        if (i < 0) break;
        pool[i] = '';
        tiles.push(i);
      }
      state.hintTiles = tiles;
      state.message = `HINT: ${found.word} is on the board — worth ${found.points}.`;
      state.messageKind = 'info';
      events.push({ kind: 'hint', word: found.word, tiles });
    } else {
      state.message = 'No word found — the board reshuffles.';
      state.messageKind = 'info';
      ensurePlayable(state, rng);
      syncRng();
      events.push({ kind: 'reshuffle' });
    }
    return events;
  }

  if (move.type === 'submit') {
    const word = selectedWord(state);
    if (word.length < MIN_WORD_LEN) {
      state.message = `Too short — words need at least ${MIN_WORD_LEN} letters.`;
      state.messageKind = 'bad';
      state.combo = 0;
      state.selection = [];
      events.push({ kind: 'reject', word, reason: 'short' });
      return events;
    }
    if (!isWord(word)) {
      state.message = `"${word}" is not in the word list — combo lost.`;
      state.messageKind = 'bad';
      state.combo = 0;
      state.selection = [];
      events.push({ kind: 'reject', word, reason: 'unknown' });
      return events;
    }
    // Valid word: snapshot for undo, then score, heat, clear, cascade.
    state.undoStack.push(snapshot(state));
    if (state.undoStack.length > 12) state.undoStack.shift();
    const played = [...state.selection];
    const tiles = played.map((i) => ({ heat: state.heat[i] }));
    const combo = state.combo + 1;
    const points = scoreWordTiles(word, tiles, combo);
    state.combo = combo;
    state.maxCombo = Math.max(state.maxCombo, combo);
    state.score += points;
    if (points > state.bestPoints) {
      state.bestPoints = points;
      state.bestWord = word;
    }
    state.words.push({ word, points });
    for (const i of played) state.letters[i] = '';
    heatAfterPlay(state, played);
    state.selection = [];
    state.hintTiles = [];
    const spawned = gravity(state, rng);
    syncRng();
    const reshuffled = ensurePlayable(state, rng);
    syncRng();
    state.message = `${word} +${points}${combo > 1 ? `  —  ${combo}x COMBO!` : ''}`;
    state.messageKind = 'good';
    state.banner = combo >= 3 ? `${combo}x COMBO!` : '';
    events.push({ kind: 'word', word, points, combo, played, spawned, reshuffled });
    return events;
  }

  return events;
}

export function endRound(state) {
  state.phase = PHASE_OVER;
  state.selection = [];
  state.hintTiles = [];
  state.banner = '';
  state.message = '';
}
