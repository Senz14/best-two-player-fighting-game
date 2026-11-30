// render.js — everything the player sees: the mountain stage, the two
// fighters (drawn as distinct vector silhouettes), hit sparks, and the HUD.

import { ARENA } from './fighters.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStage(ctx, t) {
  // dusk sky
  const sky = ctx.createLinearGradient(0, 0, 0, ARENA.height);
  sky.addColorStop(0, '#1a1033');
  sky.addColorStop(0.45, '#57204a');
  sky.addColorStop(0.72, '#c65a2e');
  sky.addColorStop(1, '#2b1220');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);

  // low sun
  const sun = ctx.createRadialGradient(640, 470, 10, 640, 470, 190);
  sun.addColorStop(0, 'rgba(255, 214, 130, 0.95)');
  sun.addColorStop(0.35, 'rgba(255, 140, 60, 0.55)');
  sun.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(380, 220, 520, 500);
  ctx.fillStyle = '#ffd682';
  ctx.beginPath();
  ctx.arc(640, 470, 52, 0, Math.PI * 2);
  ctx.fill();

  // far mountains
  ctx.fillStyle = '#241534';
  ctx.beginPath();
  ctx.moveTo(0, 600); ctx.lineTo(180, 380); ctx.lineTo(330, 540); ctx.lineTo(470, 330);
  ctx.lineTo(640, 560); ctx.lineTo(820, 350); ctx.lineTo(980, 540); ctx.lineTo(1120, 400);
  ctx.lineTo(1280, 560); ctx.lineTo(1280, 600); ctx.closePath(); ctx.fill();

  // near ridge
  ctx.fillStyle = '#160d24';
  ctx.beginPath();
  ctx.moveTo(0, 600); ctx.lineTo(240, 470); ctx.lineTo(520, 580); ctx.lineTo(780, 460);
  ctx.lineTo(1040, 580); ctx.lineTo(1280, 480); ctx.lineTo(1280, 600); ctx.closePath(); ctx.fill();

  // torches on the bridge posts
  for (const tx of [120, 1160]) {
    ctx.fillStyle = '#3a2a1c';
    ctx.fillRect(tx - 4, 480, 8, 120);
    const fl = 10 + Math.sin(t / 9 + tx) * 4;
    const fg = ctx.createRadialGradient(tx, 470, 2, tx, 470, 34);
    fg.addColorStop(0, 'rgba(255, 220, 120, 0.9)');
    fg.addColorStop(1, 'rgba(255, 120, 30, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(tx, 470, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff9a2f';
    ctx.beginPath();
    ctx.moveTo(tx - 7, 478); ctx.quadraticCurveTo(tx - fl, 452, tx, 446);
    ctx.quadraticCurveTo(tx + fl, 452, tx + 7, 478); ctx.closePath(); ctx.fill();
  }

  // bridge floor
  const floor = ctx.createLinearGradient(0, ARENA.floorY, 0, ARENA.height);
  floor.addColorStop(0, '#4a3220');
  floor.addColorStop(0.25, '#33241a');
  floor.addColorStop(1, '#1c130e');
  ctx.fillStyle = floor;
  ctx.fillRect(0, ARENA.floorY, ARENA.width, ARENA.height - ARENA.floorY);
  ctx.fillStyle = 'rgba(255, 190, 90, 0.16)';
  ctx.fillRect(0, ARENA.floorY, ARENA.width, 4);
  // planks
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (let x = 40; x < ARENA.width; x += 90) {
    ctx.beginPath(); ctx.moveTo(x, ARENA.floorY + 4); ctx.lineTo(x - 14, ARENA.height); ctx.stroke();
  }
}

function drawFighter(ctx, f, t) {
  const d = f.def;
  const x = f.x, ground = f.y;
  const h = d.height;
  const w = d.width;
  const bob = f.state === 'idle' ? Math.sin(t / 18 + (f.facing > 0 ? 0 : 2)) * 2 : 0;
  const crouch = f.state === 'block' || f.state === 'crouch' ? 14 : 0;
  const top = ground - h - bob + crouch;
  const flash = f.flash > 0;

  ctx.save();
  ctx.translate(x, 0);
  ctx.scale(f.facing, 1);

  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, ground + 6, w * 0.62, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  const body = flash ? '#ffffff' : d.color;
  const dark = flash ? '#eeeeee' : d.dark;

  if (f.id === 'pyra') {
    // slim ember dancer: flowing scarf, flame hair, sash
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.moveTo(-w / 2, top + 34); ctx.lineTo(-w / 2 - 26, top + 66 + Math.sin(t / 7) * 6);
    ctx.lineTo(-w / 2 - 6, top + 78); ctx.lineTo(-w / 2 + 6, top + 60); ctx.closePath(); ctx.fill(); // scarf
    // legs
    ctx.fillStyle = '#3a1f16';
    const step = f.state === 'walk' ? Math.sin(t / 4) * 10 : 0;
    ctx.fillRect(-w / 2 + 6 + step, ground - 52, 14, 52);
    ctx.fillRect(w / 2 - 20 - step, ground - 52, 14, 52);
    // torso
    ctx.fillStyle = body;
    roundRect(ctx, -w / 2, top + 34, w, h - 86, 12); ctx.fill();
    // sash
    ctx.fillStyle = d.glow;
    ctx.fillRect(-w / 2, top + 78, w, 8);
    // arms
    ctx.fillStyle = dark;
    const reach = attackReach(f);
    ctx.fillRect(2, top + 44, 34 + reach, 12); // front arm
    ctx.fillRect(-w / 2 - 8, top + 48, 16, 12); // back arm
    // head + flame hair
    ctx.fillStyle = d.skin;
    ctx.beginPath(); ctx.arc(4, top + 18, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = d.hair;
    ctx.beginPath();
    ctx.moveTo(-12, top + 16);
    ctx.quadraticCurveTo(-16 - Math.sin(t / 5) * 4, top - 14, -2, top - 6);
    ctx.quadraticCurveTo(6, top - 22, 14, top - 4);
    ctx.quadraticCurveTo(20, top + 8, 16, top + 16);
    ctx.closePath(); ctx.fill();
    // headband
    ctx.fillStyle = d.glow;
    ctx.fillRect(-11, top + 10, 30, 4);
  } else {
    // bulky stone brawler: wide shoulders, stone plates, topknot
    ctx.fillStyle = '#3a1f16';
    const step = f.state === 'walk' ? Math.sin(t / 4) * 8 : 0;
    ctx.fillRect(-w / 2 + 4 + step, ground - 56, 20, 56);
    ctx.fillRect(w / 2 - 24 - step, ground - 56, 20, 56);
    // torso
    ctx.fillStyle = body;
    roundRect(ctx, -w / 2 - 6, top + 40, w + 12, h - 96, 14); ctx.fill();
    // stone shoulder plates
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.arc(-w / 2 - 2, top + 48, 16, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(w / 2 + 2, top + 48, 16, 0, Math.PI * 2); ctx.fill();
    // belt
    ctx.fillStyle = '#241a12';
    ctx.fillRect(-w / 2 - 6, top + 96, w + 12, 10);
    // arms
    ctx.fillStyle = dark;
    const reach = attackReach(f);
    ctx.fillRect(4, top + 52, 40 + reach, 16);
    ctx.fillRect(-w / 2 - 12, top + 56, 18, 16);
    // fists
    ctx.fillStyle = d.skin;
    ctx.beginPath(); ctx.arc(44 + reach, top + 60, 11, 0, Math.PI * 2); ctx.fill();
    // head + topknot
    ctx.fillStyle = d.skin;
    ctx.beginPath(); ctx.arc(2, top + 20, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = d.hair;
    ctx.beginPath(); ctx.arc(2, top + 2, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-2, top - 12, 8, 12);
  }

  // block shimmer
  if (f.state === 'block') {
    ctx.strokeStyle = 'rgba(159, 216, 255, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(10, top + h / 2, 52, -1.2, 1.2); ctx.stroke();
  }
  // attack arc
  if (f.state === 'attack' && f.attackPhase === 'active') {
    ctx.strokeStyle = d.glow;
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(20, top + 60, f.attack.range * 0.7, -0.9, 0.9); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function attackReach(f) {
  if (f.state !== 'attack' || !f.attack) return 0;
  if (f.attackPhase === 'active') return 22;
  if (f.attackPhase === 'startup') return 8;
  return 4;
}

function drawBar(ctx, x, y, w, h, frac, color, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 5); ctx.fill();
  ctx.fillStyle = '#2a2a2a';
  roundRect(ctx, x, y, w, h, 4); ctx.fill();
  const bw = Math.max(0, w * Math.min(1, frac));
  ctx.fillStyle = color;
  if (flip) { roundRect(ctx, x + w - bw, y, bw, h, 4); ctx.fill(); }
  else { roundRect(ctx, x, y, bw, h, 4); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(x, y, w, 3);
}

function drawHud(ctx, match, t) {
  const { p1, p2 } = match;
  // name plates
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = p1.def.color;
  ctx.fillText(p1.def.name, 48, 52);
  ctx.textAlign = 'right';
  ctx.fillStyle = p2.def.color;
  ctx.fillText(p2.def.name, 1232, 52);
  ctx.textAlign = 'center';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = '#e8dcc8';
  ctx.fillText(p1.def.title, 48, 72);
  ctx.fillText(p2.def.title, 1232, 72);

  drawBar(ctx, 48, 82, 480, 20, p1.health / 100, p1.health > 30 ? '#ffcf3d' : '#ff3d2e', false);
  drawBar(ctx, 752, 82, 480, 20, p2.health / 100, p2.health > 30 ? '#ffcf3d' : '#ff3d2e', true);
  // meter bars
  drawBar(ctx, 48, 108, 480, 8, p1.meter / 100, p1.def.glow, false);
  drawBar(ctx, 752, 108, 480, 8, p2.meter / 100, p2.def.glow, true);

  // timer
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, 600, 66, 80, 56, 8); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(String(Math.max(0, match.timer)), 640, 106);

  // round pips
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < p1.roundsWon ? '#ffcf3d' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(66 + i * 26, 136, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = i < p2.roundsWon ? '#ffcf3d' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(1214 - i * 26, 136, 8, 0, Math.PI * 2); ctx.fill();
  }

  // controls hint
  ctx.font = '500 13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(232, 220, 200, 0.75)';
  ctx.textAlign = 'left';
  ctx.fillText('P1: A/D move · W jump · S block · F jab · G heavy · H special', 48, 700);
  ctx.textAlign = 'right';
  ctx.fillText('P2: ←/→ move · ↑ jump · ↓ block · , jab · . heavy · / upper · RShift special', 1232, 700);
}

function drawParticles(ctx, match) {
  for (const p of match.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  for (const s of match.sparks) {
    const a = s.life / s.maxLife;
    ctx.strokeStyle = s.color;
    ctx.globalAlpha = a;
    ctx.lineWidth = 3;
    const r = 12 + (1 - a) * 26;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      ctx.moveTo(s.x + Math.cos(ang) * r * 0.4, s.y + Math.sin(ang) * r * 0.4);
      ctx.lineTo(s.x + Math.cos(ang) * r, s.y + Math.sin(ang) * r);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const pr of match.projectiles) {
    const g = ctx.createRadialGradient(pr.x, pr.y, 2, pr.x, pr.y, 26);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.4, pr.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(pr.x, pr.y, 26, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBanner(ctx, text, sub, t, big) {
  const pulse = 1 + Math.sin(t / 6) * 0.02;
  ctx.save();
  ctx.translate(640, 300);
  ctx.scale(pulse, pulse);
  ctx.textAlign = 'center';
  ctx.font = `900 ${big ? 92 : 64}px system-ui, sans-serif`;
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.strokeText(text, 0, 0);
  const grad = ctx.createLinearGradient(0, -60, 0, 10);
  grad.addColorStop(0, '#ffe9a8');
  grad.addColorStop(1, '#ff7a2f');
  ctx.fillStyle = grad;
  ctx.fillText(text, 0, 0);
  if (sub) {
    ctx.font = '600 24px system-ui, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.strokeText(sub, 0, 44);
    ctx.fillStyle = '#fff';
    ctx.fillText(sub, 0, 44);
  }
  ctx.restore();
}

export function renderTitle(ctx, t, demo) {
  drawStage(ctx, t);
  ctx.fillStyle = 'rgba(10, 6, 18, 0.45)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  ctx.textAlign = 'center';
  ctx.font = '900 96px system-ui, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.strokeText('CINDER CLASH', 640, 210);
  const grad = ctx.createLinearGradient(0, 130, 0, 220);
  grad.addColorStop(0, '#ffe9a8');
  grad.addColorStop(0.55, '#ff7a2f');
  grad.addColorStop(1, '#ff3d00');
  ctx.fillStyle = grad;
  ctx.fillText('CINDER CLASH', 640, 210);
  ctx.font = '600 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText('Two fighters. One bridge. No mercy.', 640, 258);
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillStyle = '#ff7a2f';
  ctx.fillText('PYRA — Ember Dancer', 400, 340);
  ctx.fillStyle = '#3fae9c';
  ctx.fillText('ROK — Stone Brawler', 880, 340);
  ctx.font = '500 20px system-ui, sans-serif';
  ctx.fillStyle = '#e8dcc8';
  const blink = Math.sin(t / 12) > 0 ? 1 : 0.35;
  ctx.globalAlpha = blink;
  ctx.fillText('Press ENTER or click to start — best of 3 rounds', 640, 430);
  ctx.globalAlpha = 1;
  ctx.font = '500 17px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(232, 220, 200, 0.8)';
  ctx.fillText('P1  A/D move · W jump · S block · F jab · G heavy · H special', 640, 500);
  ctx.fillText('P2  ←/→ move · ↑ jump · ↓ block · , jab · . heavy · / upper · RShift special', 640, 530);
  ctx.fillText('M mute · R rematch', 640, 560);
  if (demo) {
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillText('DEMO — the fighters play themselves', 640, 640);
  }
}

export function renderMatch(ctx, match, t) {
  const shakeX = match.shake > 0 ? (Math.random() - 0.5) * match.shake : 0;
  const shakeY = match.shake > 0 ? (Math.random() - 0.5) * match.shake : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawStage(ctx, t);
  drawFighter(ctx, match.p2, t);
  drawFighter(ctx, match.p1, t);
  drawParticles(ctx, match);
  ctx.restore();
  drawHud(ctx, match, t);
  if (match.phase === 'intro') drawBanner(ctx, match.banner, match.subBanner, t, false);
  else if (match.phase === 'fight' && match.phaseT < 40) drawBanner(ctx, 'FIGHT!', '', t, true);
  else if (match.phase === 'roundEnd') drawBanner(ctx, match.banner, match.subBanner, t, true);
  else if (match.phase === 'matchEnd') {
    drawBanner(ctx, match.banner, match.subBanner, t, true);
    ctx.textAlign = 'center';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    const blink = Math.sin(t / 12) > 0 ? 1 : 0.4;
    ctx.globalAlpha = blink;
    ctx.fillText('Press R for a rematch', 640, 420);
    ctx.globalAlpha = 1;
  }
}
