// main.js — wires it together: keyboard input, the game loop, the title /
// fight / rematch state machine, demo mode, and the ?shot= hooks the maker
// uses to capture deterministic screenshots of each phase.

import { ARENA, makeFighterDef, spawnFighter } from './fighters.js';
import { newMatch, resetRound, stepMatch, advanceAfterRound, aiInput, mulberry32 } from './engine.js';
import { renderTitle, renderMatch } from './render.js';
import { ensureAudio, toggleMute, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = ARENA.width * dpr;
  canvas.height = ARENA.height * dpr;
  canvas.style.width = '100vw';
  canvas.style.height = '100vh';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const params = new URLSearchParams(location.search);
const shot = params.get('shot');           // start | play | clash | end
const seed = Number(params.get('seed') || '7');

const keys = new Set();
const pressed = new Set(); // edge-triggered keys, consumed each frame

const P1_KEYS = { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', jab: 'KeyF', heavy: 'KeyG', upper: 'KeyT', special: 'KeyH' };
const P2_KEYS = { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', jab: 'Comma', heavy: 'Period', upper: 'Slash', special: 'ShiftRight' };

function readInput(map) {
  return {
    left: keys.has(map.left),
    right: keys.has(map.right),
    jump: pressed.has(map.jump),
    block: keys.has(map.block),
    jab: pressed.has(map.jab),
    heavy: pressed.has(map.heavy),
    upper: pressed.has(map.upper),
    special: pressed.has(map.special),
  };
}

window.addEventListener('keydown', (e) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
  if (!e.repeat) {
    keys.add(e.code);
    pressed.add(e.code);
  }
  ensureAudio();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('mousedown', () => ensureAudio());

const match = newMatch(makeFighterDef('pyra'), makeFighterDef('rok'));
let screen = 'title'; // title | fight
let rng = mulberry32(seed);
let frame = 0;
let demo = false;
let demoTimer = 0;

function startFight() {
  match.round = 1;
  match._w1 = 0;
  match._w2 = 0;
  resetRound(match, spawnFighter);
  screen = 'fight';
  sfx.select();
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

// --- screenshot hooks: deterministic setups for each phase ---
function applyShot() {
  if (!shot) return;
  startFight();
  demo = true;
  if (shot === 'start') {
    screen = 'title';
    demo = false;
  } else if (shot === 'play') {
    // jump into a mid-fight: run 7 seconds of AI vs AI, then chip both bars.
    // Only stop early if a round actually ended; the intro phase is expected.
    for (let i = 0; i < 420; i++) {
      stepMatch(match, aiInput(match, match.p1, match.p2, rng), aiInput(match, match.p2, match.p1, rng), spawnFighter);
      if (match.phase === 'roundEnd' || match.phase === 'matchEnd') break;
    }
    if (match.phase === 'roundEnd' || match.phase === 'matchEnd') {
      match.round = 1;
      resetRound(match, spawnFighter);
      for (let i = 0; i < 320; i++) {
        stepMatch(match, aiInput(match, match.p1, match.p2, rng), aiInput(match, match.p2, match.p1, rng), spawnFighter);
        if (match.phase === 'roundEnd' || match.phase === 'matchEnd') break;
      }
    }
    match.p1.health = 64;
    match.p2.health = 71;
    match.p1.meter = 80;
    match.p2.meter = 55;
  } else if (shot === 'clash') {
    for (let i = 0; i < 300; i++) {
      stepMatch(match, aiInput(match, match.p1, match.p2, rng), aiInput(match, match.p2, match.p1, rng), spawnFighter);
      if (match.phase === 'roundEnd' || match.phase === 'matchEnd') break;
    }
    if (match.phase === 'roundEnd' || match.phase === 'matchEnd') {
      match.round = 1;
      resetRound(match, spawnFighter);
      for (let i = 0; i < 260; i++) {
        stepMatch(match, aiInput(match, match.p1, match.p2, rng), aiInput(match, match.p2, match.p1, rng), spawnFighter);
        if (match.phase === 'roundEnd' || match.phase === 'matchEnd') break;
      }
    }
    // freeze the moment both fighters throw a heavy at close range
    match.p2.x = match.p1.x + 130;
    match.p2.facing = -1;
    match.p1.health = 58;
    match.p2.health = 66;
  } else if (shot === 'end') {
    match.p1.health = 0;
    match.p2.health = 23;
    match.p1.roundsWon = 1;
    match.p2.roundsWon = 1;
    match.round = 3;
    match.phase = 'matchEnd';
    match.phaseT = 40;
    match.banner = 'ROK WINS!';
    match.subBanner = 'Stone does not hurry. Stone wins.';
    match.winner = match.p2;
    match.p2.state = 'win';
    match.p1.state = 'ko';
  }
}

applyShot();

// Debug handle: lets a play-test read the live match state (phase, timer, health)
// and fast-forward AI rounds without waiting in real time.
window.__match = match;
window.__screen = () => screen;
window.__debug = { stepMatch, aiInput, resetRound, spawnFighter, mulberry32 };

function loop() {
  frame += 1;
  const t = frame;

  if (screen === 'title') {
    renderTitle(ctx, t, demo);
    demoTimer += 1;
    if (pressed.has('Enter') || pressed.has('Space')) startFight();
    if (demoTimer > 600 && !shot) { demo = true; startFight(); demoTimer = 0; }
  } else {
    // demo mode: both fighters driven by the AI
    let in1 = readInput(P1_KEYS);
    let in2 = readInput(P2_KEYS);
    if (demo || shot === 'play' || shot === 'clash') {
      in1 = aiInput(match, match.p1, match.p2, rng);
      in2 = aiInput(match, match.p2, match.p1, rng);
    }
    const prevPhase = match.phase;
    stepMatch(match, in1, in2, spawnFighter);
    if (match.phase === 'roundEnd' && match.phaseT > 110) {
      advanceAfterRound(match, spawnFighter);
    }
    if (match.phase === 'intro' && prevPhase !== 'intro') announce(`Round ${match.round}. Fight!`);
    if (match.phase === 'matchEnd' && prevPhase !== 'matchEnd') {
      announce(`${match.winner ? match.winner.def.name : 'Nobody'} wins the match. Press R for a rematch.`);
    }
    renderMatch(ctx, match, t);

    if (pressed.has('KeyR')) {
      match.round = 1;
      match._w1 = 0;
      match._w2 = 0;
      resetRound(match, spawnFighter);
      sfx.select();
    }
    if (pressed.has('Enter') && match.phase === 'matchEnd') {
      match.round = 1;
      match._w1 = 0;
      match._w2 = 0;
      resetRound(match, spawnFighter);
    }
  }

  if (pressed.has('KeyM')) {
    const m = toggleMute();
    announce(m ? 'Sound muted.' : 'Sound on.');
  }
  pressed.clear();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
