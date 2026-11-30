// engine.js — the fight itself: movement, attacks, blocking, projectiles,
// hitstop, particles, round flow, and a simple AI that drives demo mode.

import { ARENA } from './fighters.js';
import { sfx } from './audio.js';

export const ROUND_TIME = 60;
export const GRAVITY = 0.85;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function newMatch(p1def, p2def) {
  return {
    p1: null, p2: null,
    defs: [p1def, p2def],
    round: 1,
    phase: 'intro',       // intro | fight | roundEnd | matchEnd
    phaseT: 0,
    timer: ROUND_TIME,
    timerTick: 0,
    hitstop: 0,
    shake: 0,
    slowmo: 0,
    projectiles: [],
    particles: [],
    sparks: [],
    winner: null,
    loser: null,
    banner: '',
    subBanner: '',
    seed: 1,
  };
}

export function resetRound(match, spawnFighter) {
  match.p1 = spawnFighter(match.defs[0], 380, true);
  match.p2 = spawnFighter(match.defs[1], 900, false);
  match.p1.roundsWon = match._w1 ?? 0;
  match.p2.roundsWon = match._w2 ?? 0;
  match.projectiles = [];
  match.particles = [];
  match.sparks = [];
  match.timer = ROUND_TIME;
  match.timerTick = 0;
  match.hitstop = 0;
  match.shake = 0;
  match.slowmo = 0;
  match.winner = null;
  match.loser = null;
  match.phase = 'intro';
  match.phaseT = 0;
  match.banner = `ROUND ${match.round}`;
  match.subBanner = `${match.defs[0].name}  vs  ${match.defs[1].name}`;
}

function startAttack(f, move) {
  f.attack = move;
  f.attackPhase = 'startup';
  f.state = 'attack';
  f.stateT = 0;
  f.attackHasHit = false;
  if (move.projectile) sfx.special();
  else sfx.whiff();
}

function burst(match, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.4 + Math.random() * 0.6) * speed;
    match.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.5,
      life: 14 + Math.random() * 14, maxLife: 28, color,
      size: 2 + Math.random() * 4,
    });
  }
  match.sparks.push({ x, y, life: 6, maxLife: 6, color });
}

function applyHit(match, attacker, defender, move) {
  const blocked = defender.state === 'block' || (defender.blocking && defender.state !== 'hit');
  let dmg = move.damage;
  if (blocked) {
    dmg = Math.max(1, Math.floor(move.damage * 0.15));
    defender.state = 'block';
    defender.stateT = 0;
    defender.meter = Math.min(100, defender.meter + 6);
    burst(match, defender.x + defender.facing * -30, defender.y - 100, '#9fd8ff', 8, 4);
    sfx.block();
  } else {
    defender.health = Math.max(0, defender.health - dmg);
    defender.state = 'hit';
    defender.stateT = 0;
    defender.flash = 6;
    defender.vx = attacker.facing * move.knockback;
    if (move.launches) defender.vy = -9;
    burst(match, defender.x, defender.y - 105, attacker.def.glow, 16, 7);
    burst(match, defender.x, defender.y - 105, '#ffffff', 6, 5);
    if (move.damage >= 10) sfx.heavy(); else sfx.jab();
    match.hitstop = move.damage >= 10 ? 6 : 4;
    match.shake = move.damage >= 10 ? 9 : 5;
  }
  attacker.meter = Math.min(100, attacker.meter + (blocked ? 4 : 9));
  defender.meter = Math.min(100, defender.meter + (blocked ? 6 : 4));
}

function attackHitBox(f) {
  const reach = f.attack.range;
  const front = f.x + f.facing * (f.def.width / 2);
  return {
    x1: f.facing > 0 ? front : front - reach,
    x2: f.facing > 0 ? front + reach : front,
    y1: f.y - f.def.height - 10,
    y2: f.y - 20,
  };
}

function bodiesOverlap(a, b) {
  const ax1 = a.x - a.def.width / 2, ax2 = a.x + a.def.width / 2;
  const bx1 = b.x - b.def.width / 2, bx2 = b.x + b.def.width / 2;
  return ax2 > bx1 && ax1 < bx2;
}

function fighterStep(match, f, foe, input, dt) {
  if (f.state === 'ko' || f.state === 'win') return;
  f.stateT += dt;
  if (f.flash > 0) f.flash -= dt;

  // --- attack timeline ---
  if (f.state === 'attack' && f.attack) {
    const m = f.attack;
    const t = f.stateT;
    f.attackPhase = t <= m.startup ? 'startup' : t <= m.startup + m.active ? 'active' : 'recovery';
    if (f.attackPhase === 'active' && !f.attackHasHit) {
      if (m.projectile) {
        if (!f.attackHasHit) {
          f.attackHasHit = true;
          match.projectiles.push({
            x: f.x + f.facing * (f.def.width / 2 + 12),
            y: f.y - 105,
            vx: f.facing * 9,
            owner: f, move: m, color: f.def.glow, life: 90,
          });
        }
      } else {
        const hb = attackHitBox(f);
        const inX = foe.x + foe.def.width / 2 > hb.x1 && foe.x - foe.def.width / 2 < hb.x2;
        const inY = foe.y > hb.y1 && foe.y - foe.def.height < hb.y2;
        if (inX && inY) {
          f.attackHasHit = true;
          applyHit(match, f, foe, m);
        }
      }
    }
    if (t >= m.startup + m.active + m.recovery) {
      f.state = 'idle'; f.stateT = 0; f.attack = null;
    }
    return; // no movement while attacking
  }

  // --- hitstun / blockstun ---
  if (f.state === 'hit' || f.state === 'block') {
    const stun = f.state === 'hit' ? 14 : 9;
    f.x += f.vx * 0.4;
    f.vx *= 0.8;
    if (f.stateT >= stun) { f.state = 'idle'; f.stateT = 0; }
    return;
  }

  // --- facing ---
  f.facing = foe.x >= f.x ? 1 : -1;

  // --- movement ---
  let move = 0;
  if (input.left) move -= 1;
  if (input.right) move += 1;
  f.blocking = !!input.block && !f.airborne;
  if (f.blocking) {
    f.state = 'block'; f.stateT = 0;
    move = 0;
  } else if (f.state === 'block') {
    f.state = 'idle'; f.stateT = 0;
  }
  if (input.jump && !f.airborne && f.state !== 'block') {
    f.vy = -f.def.jumpPower;
    f.airborne = true;
    f.state = 'jump';
    sfx.jump();
  }
  f.vx = move * f.def.walkSpeed * (f.airborne ? 0.7 : 1);
  if (!f.blocking) f.state = f.airborne ? 'jump' : move !== 0 ? 'walk' : 'idle';

  // --- attacks ---
  if (input.jab) startAttack(f, f.def.jab);
  else if (input.heavy) startAttack(f, f.def.heavy);
  else if (input.upper) startAttack(f, f.def.upper);
  else if (input.special && f.meter >= f.def.special.meterCost) {
    f.meter -= f.def.special.meterCost;
    startAttack(f, f.def.special);
  }

  // --- physics ---
  f.x += f.vx;
  f.vy += GRAVITY;
  f.y += f.vy;
  if (f.y >= ARENA.floorY) { f.y = ARENA.floorY; f.vy = 0; f.airborne = false; }
  f.x = Math.max(ARENA.leftWall, Math.min(ARENA.rightWall, f.x));

  // body push-apart
  if (bodiesOverlap(f, foe)) {
    const push = (f.def.width / 2 + foe.def.width / 2 - Math.abs(f.x - foe.x)) / 2 + 0.5;
    const dir = f.x < foe.x ? -1 : 1;
    f.x += dir * push;
    foe.x -= dir * push;
  }
}

function projectileStep(match, pr) {
  pr.x += pr.vx;
  pr.life -= 1;
  const foe = pr.owner === match.p1 ? match.p2 : match.p1;
  const hit = Math.abs(pr.x - foe.x) < foe.def.width / 2 + 10 && pr.y > foe.y - foe.def.height - 10 && pr.y < foe.y;
  if (hit) {
    applyHit(match, pr.owner, foe, pr.move);
    burst(match, pr.x, pr.y, pr.color, 14, 6);
    return false;
  }
  return pr.life > 0 && pr.x > ARENA.leftWall - 40 && pr.x < ARENA.rightWall + 40;
}

// --- demo AI: approaches, strikes in range, blocks sometimes, jumps rarely ---
export function aiInput(match, me, foe, rng) {
  const dist = Math.abs(foe.x - me.x);
  const input = { left: false, right: false, jump: false, block: false, jab: false, heavy: false, upper: false, special: false };
  const toward = foe.x > me.x ? 'right' : 'left';
  const r = rng();
  if (me.state === 'hit' || me.state === 'block') return input;
  if (r < 0.08) { input.block = true; return input; }
  if (dist > 130) {
    input[toward] = true;
    if (r < 0.05) input.jump = true;
  } else if (dist > 95) {
    input[toward] = true;
    if (r < 0.3) input.jab = true;
  } else {
    const pick = rng();
    if (pick < 0.34) input.jab = true;
    else if (pick < 0.55) input.heavy = true;
    else if (pick < 0.68) input.upper = true;
    else if (pick < 0.8 && me.meter >= 50) input.special = true;
    else if (pick < 0.88) input.block = true;
    else input[toward === 'right' ? 'left' : 'right'] = true;
  }
  return input;
}

export function stepMatch(match, input1, input2, spawnFighter) {
  if (match.phase === 'intro') {
    match.phaseT += 1;
    if (match.phaseT === 30) sfx.bell();
    if (match.phaseT > 95) { match.phase = 'fight'; match.phaseT = 0; match.banner = 'FIGHT!'; sfx.round(); }
    return;
  }
  if (match.phase === 'roundEnd' || match.phase === 'matchEnd') {
    match.phaseT += 1;
    for (const p of match.particles) { p.x += p.vx; p.y += p.vy; p.vy += 0.2; p.life -= 1; }
    match.particles = match.particles.filter((p) => p.life > 0);
    return;
  }
  if (match.hitstop > 0) { match.hitstop -= 1; return; }
  if (match.shake > 0) match.shake -= 0.5;
  match.phaseT += 1;

  // round timer
  match.timerTick += 1;
  if (match.timerTick >= 60) { match.timerTick = 0; match.timer = Math.max(0, match.timer - 1); }

  fighterStep(match, match.p1, match.p2, input1, 1);
  fighterStep(match, match.p2, match.p1, input2, 1);

  // keep fighters inside after push-apart
  for (const f of [match.p1, match.p2]) {
    f.x = Math.max(ARENA.leftWall, Math.min(ARENA.rightWall, f.x));
  }

  match.projectiles = match.projectiles.filter((pr) => projectileStep(match, pr));

  for (const p of match.particles) { p.x += p.vx; p.y += p.vy; p.vy += 0.25; p.life -= 1; }
  match.particles = match.particles.filter((p) => p.life > 0);
  for (const s of match.sparks) s.life -= 1;
  match.sparks = match.sparks.filter((s) => s.life > 0);

  // round end?
  const p1dead = match.p1.health <= 0;
  const p2dead = match.p2.health <= 0;
  const timeUp = match.timer <= 0;
  if (p1dead || p2dead || timeUp) {
    let roundWinner = null;
    if (p1dead && p2dead) roundWinner = match.p1.health >= match.p2.health ? match.p1 : match.p2;
    else if (p1dead) roundWinner = match.p2;
    else if (p2dead) roundWinner = match.p1;
    else roundWinner = match.p1.health === match.p2.health ? null : match.p1.health > match.p2.health ? match.p1 : match.p2;
    endRound(match, roundWinner, p1dead || p2dead, spawnFighter);
  }
}

function endRound(match, roundWinner, byKo, spawnFighter) {
  match._w1 = match.p1.roundsWon;
  match._w2 = match.p2.roundsWon;
  if (roundWinner) {
    roundWinner.roundsWon += 1;
    roundWinner.state = 'win';
    const loser = roundWinner === match.p1 ? match.p2 : match.p1;
    loser.state = 'ko';
    loser.vx = roundWinner.facing * 4;
    match.winner = roundWinner;
    match.loser = loser;
    match.banner = byKo ? 'K.O.!' : 'TIME UP';
    match.subBanner = `${roundWinner.def.name} takes Round ${match.round}`;
    if (byKo) { sfx.ko(); match.shake = 14; match.slowmo = 30; }
    burst(match, loser.x, loser.y - 100, '#ffffff', 24, 9);
    burst(match, loser.x, loser.y - 100, roundWinner.def.glow, 18, 8);
  } else {
    match.banner = 'DRAW';
    match.subBanner = 'Nobody takes this round';
  }
  match.phase = 'roundEnd';
  match.phaseT = 0;
  const decided = (match.p1.roundsWon >= 2 || match.p2.roundsWon >= 2);
  match._decided = decided;
}

export function advanceAfterRound(match, spawnFighter) {
  if (match._decided) {
    match.phase = 'matchEnd';
    match.phaseT = 0;
    const w = match.p1.roundsWon >= 2 ? match.p1 : match.p2;
    match.banner = `${w.def.name} WINS!`;
    match.subBanner = w.def.taunt;
    match.winner = w;
    return;
  }
  match.round += 1;
  match._w1 = match.p1.roundsWon;
  match._w2 = match.p2.roundsWon;
  resetRound(match, spawnFighter);
}
