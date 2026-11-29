// main.js — game loop, states, combat resolution and screens.
// States: title → intro ("ROUND 1" → "FIGHT!") → fight → roundEnd (K.O. slow-mo)
// → next round, or matchEnd (winner screen + rematch). Best of 3, 60 s rounds.
// ?shot=title|fight|clash|ko stages a fixed frame for screenshots.

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
Input.bindCanvas(canvas);

const W = 1280, H = 720;
const ROUND_TIME = 60;
const params = new URLSearchParams(location.search);
const shot = params.get('shot'); // null in normal play

let fighters = makeFighters();
let p1 = fighters[0], p2 = fighters[1];
let state = 'title'; // title | intro | fight | roundEnd | matchEnd
let stateT = 0;
let round = 1;
let timer = ROUND_TIME;
let hitstop = 0;
let slowmo = 1;
let banner = null; // {text, sub, t}
let sparks = []; // {x,y,vx,vy,life,max,color,size}
let flashes = []; // expanding ring flashes on heavy hits
let winner = null;
let koByTimeout = false;
let mutedNote = false;

const START_BTN = { x: 490, y: 560, w: 300, h: 64 };
const REMATCH_BTN = { x: 490, y: 560, w: 300, h: 64 };

function spawnSparks(x, y, n, color, power) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = (Math.random() * 0.7 + 0.3) * (power || 260);
    sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, life: 22, max: 22, color: color || '#ffd23e', size: 3 + Math.random() * 4 });
  }
  flashes.push({ x, y, r: 6, max: 90, life: 14 });
}

function resetPositions() {
  p1.reset(420, 1);
  p2.reset(860, -1);
}

function startMatch() {
  fighters = makeFighters();
  p1 = fighters[0]; p2 = fighters[1];
  round = 1;
  startRound();
}

function startRound() {
  resetPositions();
  timer = ROUND_TIME;
  hitstop = 0; slowmo = 1;
  sparks = []; flashes = [];
  banner = null; winner = null; koByTimeout = false;
  state = 'intro'; stateT = 0;
  Sfx.bell();
}

function endRound(loser, byTimeout) {
  winner = loser === p1 ? p2 : p1;
  winner.wins += 1;
  koByTimeout = byTimeout;
  loser.state = 'ko'; loser.stateT = 0; loser.attack = null;
  state = 'roundEnd'; stateT = 0;
  slowmo = 0.25; // KO slow-mo
  banner = { text: byTimeout ? 'TIME UP' : 'K.O.', sub: `${winner.name} takes round ${round}`, t: 0 };
  if (byTimeout) Sfx.bell(); else Sfx.ko();
  spawnSparks(loser.x, loser.y - 90, 26, '#ff5a3c', 320);
}

function endMatch() {
  state = 'matchEnd'; stateT = 0;
  banner = { text: `${winner.name} WINS!`, sub: `${winner.name} ${winner.title} — champion of the Ember Arena`, t: 0 };
  Sfx.win();
}

// ---- per-fighter control ----
function control(f, keys, foe) {
  if (state !== 'fight') return;
  if (f.state === 'ko' || f.state === 'hit') return;
  f.blocking = false;
  const onGround = f.y >= Arena.FLOOR;

  if (f.state === 'attack') return; // attacks lock you in until they finish

  // Blocking (hold, on the ground, facing the foe).
  if (onGround && Input.down(keys.block)) {
    f.blocking = true;
    f.state = 'block'; f.vx = 0;
    return;
  }
  // Crouch is folded into block (S / ↓) for this game; no separate crouch pose.
  if (onGround && Input.wasPressed(keys.jump)) {
    f.vy = f.jumpV;
    f.state = 'jump';
    Sfx.jump();
    return;
  }
  // Attacks.
  if (Input.wasPressed(keys.punch)) { f.startAttack('jab'); return; }
  if (Input.wasPressed(keys.kick)) { f.startAttack('kick'); return; }
  if (Input.wasPressed(keys.special)) { f.startAttack('special'); return; }

  // Movement.
  let mv = 0;
  if (Input.down(keys.left)) mv -= 1;
  if (Input.down(keys.right)) mv += 1;
  if (mv !== 0) {
    f.vx = mv * f.speed;
    f.facing = mv > 0 ? 1 : -1;
    if (onGround) f.state = 'walk';
  } else {
    f.vx = 0;
    if (onGround && f.state !== 'block') f.state = 'idle';
  }
}

function resolveHits() {
  for (const [atk, def] of [[p1, p2], [p2, p1]]) {
    if (!atk.attack || atk.attack.didHit) continue;
    const box = atk.attackBox();
    if (!box) continue;
    const d = atk.attack.def;
    // Defender body box.
    const db = { x: def.x - def.width / 2, y: def.y - def.height, w: def.width, h: def.height };
    const overlap = box.x < db.x + db.w && box.x + box.w > db.x && box.y < db.y + db.h && box.y + box.h > db.y;
    if (!overlap) continue;
    atk.attack.didHit = true;
    const dealt = def.takeHit(d.damage, d.knock, atk);
    const hx = def.x - def.facing * 20;
    const hy = def.y - 110;
    if (dealt > 1) {
      spawnSparks(hx, hy, atk.attack.move === 'special' ? 22 : 12, atk.attack.move === 'special' ? '#ff8a3c' : '#ffd23e', atk.attack.move === 'special' ? 340 : 240);
      hitstop = d.hitstop;
      if (atk.attack.move === 'jab') Sfx.jab();
      else if (atk.attack.move === 'kick') Sfx.kick();
      else Sfx.special();
    } else {
      spawnSparks(hx, hy, 6, '#9cdcff', 140);
    }
    if (!def.alive) endRound(def, false);
  }
}

function pushApart() {
  const min = (p1.width + p2.width) / 2 - 6;
  const dx = p2.x - p1.x;
  if (Math.abs(dx) < min && p1.y >= Arena.FLOOR - 1 && p2.y >= Arena.FLOOR - 1) {
    const push = (min - Math.abs(dx)) / 2;
    const dir = dx >= 0 ? 1 : -1;
    p1.x -= push * dir;
    p2.x += push * dir;
    p1.x = Math.max(70, Math.min(1210, p1.x));
    p2.x = Math.max(70, Math.min(1210, p2.x));
  }
}

function update(dt) {
  stateT += dt;

  if (state === 'title') {
    if (Input.wasPressed('Enter') || Input.wasPressed('Space')) startMatch();
    const c = Input.takeClick();
    if (c && c.x >= START_BTN.x && c.x <= START_BTN.x + START_BTN.w && c.y >= START_BTN.y && c.y <= START_BTN.y + START_BTN.h) startMatch();
    if (Input.wasPressed('KeyM')) mutedNote = Sfx.toggleMute();
    return;
  }
  if (state === 'matchEnd') {
    if (Input.wasPressed('KeyR') || Input.wasPressed('Enter')) startMatch();
    const c = Input.takeClick();
    if (c && c.x >= REMATCH_BTN.x && c.x <= REMATCH_BTN.x + REMATCH_BTN.w && c.y >= REMATCH_BTN.y && c.y <= REMATCH_BTN.y + REMATCH_BTN.h) startMatch();
    return;
  }
  if (state === 'intro') {
    if (stateT > 110) { state = 'fight'; stateT = 0; banner = { text: 'FIGHT!', sub: '', t: 0 }; }
    return;
  }
  if (state === 'roundEnd') {
    // Slow-mo eases back, then advance.
    slowmo += (1 - slowmo) * 0.02;
    if (stateT > 170) {
      if (winner.wins >= 2) endMatch();
      else { round += 1; startRound(); }
    }
    p1.update(dt); p2.update(dt);
    return;
  }

  // state === 'fight'
  if (hitstop > 0) { hitstop -= dt; return; } // freeze frames on a landed hit
  const sdt = dt * slowmo;
  timer -= sdt / 60;
  if (timer <= 0) {
    timer = 0;
    const loser = p1.hp === p2.hp ? (p1.x < p2.x ? p2 : p1) : (p1.hp < p2.hp ? p1 : p2);
    endRound(loser, true);
    return;
  }
  control(p1, Input.P1, p2);
  control(p2, Input.P2, p1);
  // Face each other when idle on the ground.
  for (const f of [p1, p2]) {
    const foe = f === p1 ? p2 : p1;
    if (f.state === 'idle' && f.y >= Arena.FLOOR) f.facing = foe.x > f.x ? 1 : -1;
  }
  p1.update(sdt); p2.update(sdt);
  pushApart();
  resolveHits();
  // Sparks physics.
  for (const s of sparks) { s.x += s.vx * sdt / 60; s.y += s.vy * sdt / 60; s.vy += 14 * sdt / 60; s.life -= sdt / 60 * 2; }
  sparks = sparks.filter((s) => s.life > 0);
  for (const f of flashes) { f.r += 6; f.life -= 1; }
  flashes = flashes.filter((f) => f.life > 0);
  if (banner) banner.t += dt;
}

// ---- drawing ----
function drawTitle() {
  ctx.fillStyle = 'rgba(10,6,18,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 84px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('EMBER CLASH', 640, 150);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('KIRA the Ember Fox  vs  BRAM the Stone Bear', 640, 205);
  ctx.font = '20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText('Best of 3 rounds · 60 seconds each · First to 2 round wins takes the arena', 640, 245);

  // Controls table.
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(220, 290, 840, 230);
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2;
  ctx.strokeRect(220, 290, 840, 230);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('PLAYER 1 — KIRA (orange fox)', 270, 325);
  ctx.fillText('PLAYER 2 — BRAM (brown bear)', 700, 325);
  ctx.font = '19px "Trebuchet MS", Verdana, sans-serif';
  const p1rows = ['A / D — move', 'W — jump', 'S — block', 'F — punch', 'G — kick', 'H — special'];
  const p2rows = ['← / → — move', '↑ — jump', '↓ — block', 'K — punch', 'L — kick', '; — special'];
  p1rows.forEach((r, i) => ctx.fillText(r, 270, 355 + i * 26));
  p2rows.forEach((r, i) => ctx.fillText(r, 700, 355 + i * 26));
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9cdcff';
  ctx.font = '17px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Jab is fast and short · Kick reaches further · Special reaches furthest but leaves you open · Block stops all but 1 chip damage', 640, 540);

  // Start button.
  ctx.fillStyle = '#ff5a3c';
  ctx.fillRect(START_BTN.x, START_BTN.y, START_BTN.w, START_BTN.h);
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3;
  ctx.strokeRect(START_BTN.x, START_BTN.y, START_BTN.w, START_BTN.h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('START FIGHT', 640, START_BTN.y + 42);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('or press Enter · M mutes', 640, 650);
}

function drawBanner() {
  if (!banner) return;
  const t = banner.t;
  if (t > 130) return;
  const scale = t < 12 ? 0.6 + t / 12 * 0.5 : 1.1 - Math.min(0.1, (t - 12) * 0.002);
  ctx.save();
  ctx.translate(640, 330);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.font = 'bold 110px "Trebuchet MS", Verdana, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.strokeText(banner.text, 0, 0);
  ctx.fillStyle = banner.text === 'K.O.' || banner.text.includes('WINS') ? '#ff3b2d' : '#ffd23e';
  ctx.fillText(banner.text, 0, 0);
  if (banner.sub) {
    ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeText(banner.sub, 0, 56);
    ctx.fillStyle = '#fff';
    ctx.fillText(banner.sub, 0, 56);
  }
  ctx.restore();
}

function drawSparks() {
  for (const f of flashes) {
    ctx.strokeStyle = `rgba(255,210,62,${Math.max(0, f.life / 14) * 0.8})`;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.stroke();
  }
  for (const s of sparks) {
    ctx.globalAlpha = Math.max(0, s.life / s.max);
    ctx.fillStyle = s.color;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawMatchEnd() {
  ctx.fillStyle = 'rgba(10,6,18,0.6)';
  ctx.fillRect(0, 0, W, H);
  drawBanner();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = '24px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`Final score — KIRA ${p1.wins} : ${p2.wins} BRAM`, 640, 440);
  ctx.fillStyle = '#ff5a3c';
  ctx.fillRect(REMATCH_BTN.x, REMATCH_BTN.y, REMATCH_BTN.w, REMATCH_BTN.h);
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3;
  ctx.strokeRect(REMATCH_BTN.x, REMATCH_BTN.y, REMATCH_BTN.w, REMATCH_BTN.h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('REMATCH', 640, REMATCH_BTN.y + 42);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('or press R', 640, 650);
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  Arena.drawBackground(ctx, stateT);
  // Fighter shadows.
  for (const f of [p1, p2]) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(f.x, Arena.FLOOR + 8, 52, 10, 0, 0, Math.PI * 2); ctx.fill();
  }
  p1.draw(ctx);
  p2.draw(ctx);
  drawSparks();
  if (state !== 'title') Arena.drawHud(ctx, p1, p2, timer, round);
  if (state === 'title') drawTitle();
  if (state === 'intro') {
    ctx.textAlign = 'center';
    ctx.font = 'bold 64px "Trebuchet MS", Verdana, sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.strokeText(`ROUND ${round}`, 640, 300);
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(`ROUND ${round}`, 640, 300);
  }
  if (state === 'matchEnd') drawMatchEnd();
  else drawBanner();
  if (mutedNote) { /* mute state is silent; no on-screen noise */ }
}

// ---- screenshot staging: ?shot=title|fight|clash|ko ----
function stageShot() {
  if (!shot) return;
  if (shot === 'title') { state = 'title'; stateT = 0; return; }
  if (shot === 'fight') {
    startMatch();
    state = 'fight'; stateT = 0;
    p1.x = 560; p2.x = 720;
    p1.hp = 62; p2.hp = 74;
    p1.startAttack('kick');
    spawnSparks(660, 480, 18, '#ffd23e', 260);
    return;
  }
  if (shot === 'clash') {
    startMatch();
    state = 'fight'; stateT = 0;
    p1.x = 590; p2.x = 690;
    p1.hp = 55; p2.hp = 48;
    p1.startAttack('special');
    p2.startAttack('kick');
    spawnSparks(640, 470, 26, '#ff8a3c', 320);
    return;
  }
  if (shot === 'ko') {
    startMatch();
    state = 'roundEnd'; stateT = 60;
    p2.hp = 0; p2.state = 'ko'; p2.x = 820; p2.y = Arena.FLOOR;
    p1.hp = 41; p1.wins = 1;
    winner = p1;
    banner = { text: 'K.O.', sub: 'KIRA takes round 1', t: 30 };
    spawnSparks(820, 500, 22, '#ff5a3c', 300);
    return;
  }
}

// Test hook for automated play-testing (read-only view of live state).
window.__game = {
  get state() { return state; },
  get round() { return round; },
  get timer() { return timer; },
  get winner() { return winner ? winner.name : null; },
  get banner() { return banner ? banner.text : null; },
  get p1state() { return p1.state; },
  get p1attack() { return p1.attack ? p1.attack.move + '@' + Math.round(p1.attack.t) : null; },
  get p1specialCd() { return Math.round(p1.specialCd); },
  get p1hp() { return p1.hp; },
  get p2hp() { return p2.hp; },
  get p1x() { return p1.x; },
  get p2x() { return p2.x; },
  get p1wins() { return p1.wins; },
  get p2wins() { return p2.wins; },
};

stageShot();

// ---- main loop (fixed 60 Hz steps) ----
let last = performance.now();
let acc = 0;
function frame(now) {
  const elapsed = Math.min(100, now - last);
  last = now;
  acc += elapsed;
  while (acc >= 16.667) { update(1); acc -= 16.667; }
  draw();
  Input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
