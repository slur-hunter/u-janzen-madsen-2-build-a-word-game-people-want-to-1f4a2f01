// EMBERLEX renderer: builds the DOM once, then repaints it from the state.
// The board is plain buttons; every number the player needs is on screen:
// score, timer, combo, current word, preview points, best word, heat legend.
import { BOARD_SIZE, HEAT_LABEL, LETTER_VALUE, MIN_WORD_LEN } from './config.js';
import { previewPoints, selectedWord } from './words.js';

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export function buildUI() {
  const app = document.getElementById('app');

  const header = el('header', 'hud');
  const title = el('div', 'hud-title');
  title.innerHTML = '<span class="logo">EMBERLEX</span><span class="tagline">words that burn brighter</span>';
  const timerWrap = el('div', 'hud-stat');
  timerWrap.innerHTML = '<span class="hud-label">TIME</span><span class="hud-num" id="timer">90</span>';
  const timerBar = el('div', 'timer-bar');
  timerBar.appendChild(el('div', 'timer-fill'));
  timerWrap.appendChild(timerBar);
  const scoreWrap = el('div', 'hud-stat');
  scoreWrap.innerHTML = '<span class="hud-label">SCORE</span><span class="hud-num" id="score">0</span>';
  const bestWrap = el('div', 'hud-stat');
  bestWrap.innerHTML = '<span class="hud-label">BEST</span><span class="hud-num" id="best">0</span>';
  header.append(title, timerWrap, scoreWrap, bestWrap);

  const main = el('main', 'layout');

  const boardSec = el('section', 'board-sec');
  const boardHead = el('div', 'board-head');
  boardHead.innerHTML = '<span class="board-title">LETTER BOARD</span><span class="board-hint">tap tiles to spell — each tile once</span>';
  const board = el('div', 'board');
  board.id = 'board';
  const tiles = [];
  for (let i = 0; i < BOARD_SIZE; i++) {
    const t = el('button', 'tile h0');
    t.type = 'button';
    t.dataset.index = String(i);
    t.appendChild(el('span', 'tile-letter', '?'));
    t.appendChild(el('span', 'tile-value', '1'));
    t.appendChild(el('span', 'tile-heat', ''));
    t.appendChild(el('span', 'tile-order', ''));
    board.appendChild(t);
    tiles.push(t);
  }
  boardSec.append(boardHead, board);

  const panel = el('aside', 'panel');
  const wordBox = el('div', 'word-box');
  wordBox.innerHTML = '<span class="panel-label">YOUR WORD</span><span class="current-word" id="currentWord">—</span><span class="preview" id="preview"></span>';
  const comboBox = el('div', 'combo-box');
  comboBox.innerHTML = '<span class="panel-label">COMBO</span><span class="combo-num" id="combo">×1</span><span class="combo-bar"><span class="combo-fill" id="comboFill"></span></span><span class="combo-note" id="comboNote">play words in a row to raise the multiplier</span>';
  const statsBox = el('div', 'stats-box');
  statsBox.innerHTML = '<span class="stat"><span class="stat-label">WORDS</span><span class="stat-num" id="wordCount">0</span></span><span class="stat"><span class="stat-label">BEST WORD</span><span class="stat-num" id="bestWord">—</span></span><span class="stat"><span class="stat-label">MAX COMBO</span><span class="stat-num" id="maxCombo">×1</span></span>';
  const legend = el('div', 'legend');
  legend.innerHTML = '<span class="panel-label">HEAT — hot tiles pay more</span>' +
    '<span class="legend-row"><i class="sw h0"></i>COLD ×1</span>' +
    '<span class="legend-row"><i class="sw h1"></i>WARM ×2</span>' +
    '<span class="legend-row"><i class="sw h2"></i>HOT ×3</span>' +
    '<span class="legend-row"><i class="sw h3"></i>BURNING ×4</span>' +
    '<span class="legend-note">neighbours of a played word heat +1, the rest cool −1</span>';
  const buttons = el('div', 'buttons');
  const btnSubmit = el('button', 'btn primary', 'SUBMIT ✓');
  btnSubmit.id = 'btnSubmit';
  const btnClear = el('button', 'btn', 'CLEAR');
  btnClear.id = 'btnClear';
  const btnUndo = el('button', 'btn', 'UNDO');
  btnUndo.id = 'btnUndo';
  const btnHint = el('button', 'btn', 'HINT ?');
  btnHint.id = 'btnHint';
  buttons.append(btnSubmit, btnClear, btnUndo, btnHint);
  const wordsBox = el('div', 'words-box');
  wordsBox.innerHTML = '<span class="panel-label">WORDS PLAYED</span>';
  const wordsList = el('ol', 'words-list');
  wordsList.id = 'wordsList';
  wordsBox.appendChild(wordsList);
  const feedback = el('div', 'feedback info');
  feedback.id = 'feedback';
  feedback.textContent = 'Tap tiles to spell a word.';
  panel.append(wordBox, comboBox, statsBox, legend, buttons, wordsBox, feedback);

  main.append(boardSec, panel);

  const banner = el('div', 'banner');
  banner.id = 'banner';

  const titleOverlay = el('div', 'overlay');
  titleOverlay.id = 'titleOverlay';
  titleOverlay.innerHTML =
    '<div class="card">' +
    '<div class="game-title">EMBER<span>LEX</span></div>' +
    '<div class="game-tag">words that burn brighter</div>' +
    '<div class="heat-strip"><span class="hs h0">COLD ×1</span><span class="hs h1">WARM ×2</span><span class="hs h2">HOT ×3</span><span class="hs h3">BURNING ×4</span></div>' +
    '<div class="rules">' +
    '<p><b>1. TAP TILES</b> to spell a word — each tile once, at least ' + MIN_WORD_LEN + ' letters.</p>' +
    '<p><b>2. SUBMIT</b> to score it. Letters pay their value × their heat.</p>' +
    '<p><b>3. THE TWIST — HEAT:</b> tiles next to a played word heat up (+1, up to BURNING ×4). Every other tile cools down. The best move keeps changing — chase the heat.</p>' +
    '<p><b>4. COMBO:</b> valid words in a row multiply your points. A wrong word breaks the combo.</p>' +
    '<p><b>5.</b> 90 seconds on the clock. Clear tiles cascade down and new letters drop in. UNDO takes back your last word.</p>' +
    '</div>' +
    '<button class="btn primary big" id="btnStart">START — 90 SECONDS</button>' +
    '<div class="controls-note">mouse / touch: tap tiles · keyboard: type letters, Enter to submit, Backspace to clear, U undo, H hint</div>' +
    '<div class="best-line" id="titleBest"></div>' +
    '</div>';

  const endOverlay = el('div', 'overlay hidden');
  endOverlay.id = 'endOverlay';
  endOverlay.innerHTML =
    '<div class="card">' +
    '<div class="end-title">ROUND OVER</div>' +
    '<div class="end-score"><span class="hud-label">FINAL SCORE</span><span class="end-num" id="finalScore">0</span></div>' +
    '<div class="end-stats"><span class="stat"><span class="stat-label">WORDS</span><span class="stat-num" id="finalWords">0</span></span>' +
    '<span class="stat"><span class="stat-label">BEST WORD</span><span class="stat-num" id="finalBest">—</span></span>' +
    '<span class="stat"><span class="stat-label">MAX COMBO</span><span class="stat-num" id="finalCombo">×1</span></span></div>' +
    '<ol class="words-list end-list" id="finalList"></ol>' +
    '<button class="btn primary big" id="btnAgain">PLAY AGAIN</button>' +
    '<div class="best-line" id="endBest"></div>' +
    '</div>';

  app.append(header, main, banner, titleOverlay, endOverlay);

  return {
    tiles,
    timer: document.getElementById('timer'),
    timerFill: timerBar.firstChild,
    score: document.getElementById('score'),
    best: document.getElementById('best'),
    currentWord: document.getElementById('currentWord'),
    preview: document.getElementById('preview'),
    combo: document.getElementById('combo'),
    comboFill: document.getElementById('comboFill'),
    comboNote: document.getElementById('comboNote'),
    wordCount: document.getElementById('wordCount'),
    bestWord: document.getElementById('bestWord'),
    maxCombo: document.getElementById('maxCombo'),
    wordsList,
    feedback,
    banner,
    titleOverlay,
    endOverlay,
    titleBest: document.getElementById('titleBest'),
    endBest: document.getElementById('endBest'),
    finalScore: document.getElementById('finalScore'),
    finalWords: document.getElementById('finalWords'),
    finalBest: document.getElementById('finalBest'),
    finalCombo: document.getElementById('finalCombo'),
    finalList: document.getElementById('finalList'),
    btnSubmit, btnClear, btnUndo, btnHint,
    btnStart: document.getElementById('btnStart'),
    btnAgain: document.getElementById('btnAgain'),
  };
}

// Repaint everything from the state. Called after every move and on ticks.
export function updateUI(ui, state, best) {
  for (let i = 0; i < BOARD_SIZE; i++) {
    const t = ui.tiles[i];
    const letter = state.letters[i];
    const heat = state.heat[i];
    t.querySelector('.tile-letter').textContent = letter === '' ? '' : letter;
    t.querySelector('.tile-value').textContent = letter === '' ? '' : String(LETTER_VALUE[letter] ?? 1);
    const heatEl = t.querySelector('.tile-heat');
    heatEl.textContent = heat > 0 ? `×${heat + 1}` : '';
    t.className = `tile h${heat}` +
      (state.selection.includes(i) ? ' selected' : '') +
      (state.hintTiles.includes(i) ? ' hint' : '') +
      (letter === '' ? ' empty' : '');
    // Hint tiles carry their tap order, so the player can follow the
    // hinted word left to right instead of guessing the order.
    const hintPos = state.hintTiles.indexOf(i);
    t.querySelector('.tile-order').textContent = hintPos >= 0 ? String(hintPos + 1) : '';
    t.disabled = state.phase !== 'play' || letter === '';
  }
  ui.timer.textContent = String(Math.max(0, Math.ceil(state.timeLeft)));
  ui.timerFill.style.width = `${Math.max(0, Math.min(100, (state.timeLeft / 90) * 100))}%`;
  ui.timerFill.className = 'timer-fill' + (state.timeLeft <= 10 ? ' low' : '');
  ui.score.textContent = String(state.score);
  ui.best.textContent = String(Math.max(best, state.score));
  const word = selectedWord(state);
  ui.currentWord.textContent = word === '' ? '—' : word;
  const pts = previewPoints(state);
  ui.preview.textContent = pts > 0 ? `worth ${pts} pts` : (word.length >= MIN_WORD_LEN ? 'not a word' : '');
  ui.combo.textContent = `×${Math.max(1, state.combo)}`;
  ui.comboFill.style.width = `${Math.min(100, state.combo * 20)}%`;
  ui.comboNote.textContent = state.combo >= 2
    ? `${state.combo} in a row — keep it burning!`
    : 'play words in a row to raise the multiplier';
  ui.wordCount.textContent = String(state.words.length);
  ui.bestWord.textContent = state.bestWord === '' ? '—' : `${state.bestWord} +${state.bestPoints}`;
  ui.maxCombo.textContent = `×${Math.max(1, state.maxCombo)}`;
  ui.wordsList.innerHTML = '';
  for (const w of state.words.slice(-6).reverse()) {
    const li = document.createElement('li');
    li.innerHTML = `<span>${w.word}</span><b>+${w.points}</b>`;
    ui.wordsList.appendChild(li);
  }
  if (state.words.length === 0) {
    const li = document.createElement('li');
    li.className = 'empty-note';
    li.textContent = 'no words yet — spell one!';
    ui.wordsList.appendChild(li);
  }
  ui.feedback.textContent = state.message || 'Tap tiles to spell a word.';
  ui.feedback.className = `feedback ${state.messageKind || 'info'}`;
  ui.titleOverlay.classList.toggle('hidden', state.phase !== 'title');
  ui.endOverlay.classList.toggle('hidden', state.phase !== 'over');
  if (state.phase === 'over') {
    ui.finalScore.textContent = String(state.score);
    ui.finalWords.textContent = String(state.words.length);
    ui.finalBest.textContent = state.bestWord === '' ? '—' : `${state.bestWord} +${state.bestPoints}`;
    ui.finalCombo.textContent = `×${Math.max(1, state.maxCombo)}`;
    ui.finalList.innerHTML = '';
    const sorted = [...state.words].sort((a, b) => b.points - a.points);
    for (const w of sorted.slice(0, 8)) {
      const li = document.createElement('li');
      li.innerHTML = `<span>${w.word}</span><b>+${w.points}</b>`;
      ui.finalList.appendChild(li);
    }
    ui.endBest.textContent = state.score > best ? 'NEW BEST SCORE!' : `best score: ${best}`;
  }
  if (state.phase === 'title') {
    ui.titleBest.textContent = best > 0 ? `your best score: ${best}` : '';
  }
  ui.banner.textContent = state.banner || '';
  ui.banner.classList.toggle('show', state.banner !== '');
}
