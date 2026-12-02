// EMBERLEX boot and loop: the board model advances on moves, the timer
// advances on wall time, the renderer paints what is there.
// ?seed=N fixes the board. ?shot=start|play|combo|end (with &seed=N)
// stages that scene instead of running the loop, paints it and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, ROUND_SECONDS } from './config.js';
import { apply, createState, endRound, PHASE_PLAY } from './words.js';
import { buildUI, updateUI } from './render.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const state = createState(seed);
const ui = buildUI();
let best = 0;
try { best = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { best = 0; }

let bannerTimer = null;
function refresh() {
  updateUI(ui, state, best);
}

function onMove(move) {
  const events = apply(state, move);
  if (move.type === 'submit' || move.type === 'undo' || move.type === 'restart') {
    if (state.banner) {
      if (bannerTimer) clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => { state.banner = ''; refresh(); }, 1100);
    }
  }
  if (move.type === 'start' || move.type === 'restart') startClock();
  refresh();
  return events;
}

createInput(ui, state, onMove);

// The clock: 90 seconds from START, measured on wall time so a slow
// frame never eats or grants seconds. Ticks repaint the timer only.
let clockStart = 0;
let clockTimer = null;
function startClock() {
  clockStart = Date.now();
  if (clockTimer) clearInterval(clockTimer);
  clockTimer = setInterval(() => {
    if (state.phase !== PHASE_PLAY) return;
    state.timeLeft = Math.max(0, ROUND_SECONDS - (Date.now() - clockStart) / 1000);
    if (state.timeLeft <= 0) {
      clearInterval(clockTimer);
      endRound(state);
      try {
        if (state.score > best) {
          best = state.score;
          window.localStorage.setItem(BEST_KEY, String(best));
        }
      } catch { /* storage can be off: best lasts this visit only */ }
    }
    refresh();
  }, 100);
}

if (shot) {
  stageShot(state, shot);
  refresh();
  requestAnimationFrame(() => requestAnimationFrame(() => { window.__shotReady = true; }));
} else {
  refresh();
  window.__shotReady = true;
}
