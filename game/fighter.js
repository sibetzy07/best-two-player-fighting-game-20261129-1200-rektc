// fighter.js — the two fighters and their moves.
// Kira the fox: swift, light, fast recovery. Bram the bear: heavy, slow, hits hard.
// Every move has a distinct reach, damage and recovery, which is what makes
// spacing matter: a jab is safe up close, a kick reaches further, a special
// reaches furthest but leaves you open if it whiffs.

const MOVES = {
  jab:     { range: 78,  damage: 4,  startup: 4, active: 3, recover: 9,  knock: 90,  hitstop: 3, cooldown: 0 },
  kick:    { range: 108, damage: 7,  startup: 7, active: 4, recover: 14, knock: 170, hitstop: 5, cooldown: 0 },
  special: { range: 150, damage: 12, startup: 12, active: 5, recover: 26, knock: 320, hitstop: 8, cooldown: 150 },
};

const GRAVITY = 0.9;
const FLOOR_Y = 600; // feet rest here

class Fighter {
  constructor(def) {
    this.name = def.name;
    this.title = def.title;
    this.species = def.species; // 'fox' | 'bear'
    this.color = def.color;
    this.dark = def.dark;
    this.accent = def.accent;
    this.speed = def.speed;
    this.jumpV = def.jumpV;
    this.hpMul = def.hpMul;
    this.maxHp = 100;
    this.hp = 100;
    this.x = def.x;
    this.y = FLOOR_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = def.facing; // 1 right, -1 left
    this.wins = 0;
    this.state = 'idle'; // idle | walk | jump | crouch | block | attack | hit | ko
    this.stateT = 0;
    this.attack = null; // {move, t, didHit}
    this.specialCd = 0;
    this.flash = 0; // white hit-flash frames
    this.walkPhase = 0;
    this.blocking = false;
  }

  get width() { return this.species === 'bear' ? 86 : 66; }
  get height() { return this.species === 'bear' ? 168 : 150; }
  get alive() { return this.hp > 0; }

  reset(x, facing) {
    this.hp = this.maxHp;
    this.x = x;
    this.y = FLOOR_Y;
    this.vx = 0; this.vy = 0;
    this.facing = facing;
    this.state = 'idle'; this.stateT = 0;
    this.attack = null; this.specialCd = 0; this.flash = 0; this.blocking = false;
  }

  get busy() { return this.state === 'attack' || this.state === 'hit' || this.state === 'ko'; }

  startAttack(kind) {
    const m = MOVES[kind];
    if (kind === 'special' && this.specialCd > 0) return false;
    if (this.busy || this.y < FLOOR_Y) return false;
    this.attack = { move: kind, def: m, t: 0, didHit: false };
    this.state = 'attack';
    this.stateT = 0;
    if (kind === 'special') this.specialCd = m.cooldown;
    Sfx.swing();
    return true;
  }

  takeHit(dmg, knock, attacker) {
    if (this.state === 'ko') return 0;
    let dealt = dmg;
    if (this.blocking && this.y >= FLOOR_Y && this.facing === -attacker.facing) {
      dealt = 1; // chip damage through a good block
      this.hp = Math.max(0, this.hp - 1);
      Sfx.block();
    } else {
      this.hp = Math.max(0, this.hp - dmg);
      this.state = 'hit';
      this.stateT = 0;
      this.attack = null;
      this.flash = 6;
      this.vx = knock * attacker.facing;
    }
    return dealt;
  }

  update(dt) {
    this.stateT += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.specialCd > 0) this.specialCd -= dt;

    if (this.state === 'attack' && this.attack) {
      this.attack.t += dt;
      const total = this.attack.def.startup + this.attack.def.active + this.attack.def.recover;
      if (this.attack.t >= total) { this.attack = null; this.state = 'idle'; this.stateT = 0; }
    } else if (this.state === 'hit') {
      if (this.stateT > 14) { this.state = 'idle'; this.stateT = 0; }
    }

    // Gravity and floor.
    if (this.y < FLOOR_Y || this.vy < 0) {
      this.vy += GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y >= FLOOR_Y) { this.y = FLOOR_Y; this.vy = 0; if (this.state === 'jump') { this.state = 'idle'; this.stateT = 0; } }
    }
    // Friction on the ground.
    if (this.y >= FLOOR_Y && this.state !== 'attack') this.vx *= 0.82;
    this.x += this.vx * dt;
    this.x = Math.max(70, Math.min(1210, this.x));
    if (Math.abs(this.vx) < 4) this.vx = 0;
    if (this.state === 'walk') this.walkPhase += dt * 0.22;
  }

  // The attack's reach box this frame, or null outside its active window.
  attackBox() {
    if (!this.attack) return null;
    const d = this.attack.def;
    const t = this.attack.t;
    if (t < d.startup || t >= d.startup + d.active) return null;
    const reach = d.range;
    const front = this.x + this.facing * (this.width / 2);
    return {
      x: this.facing === 1 ? front : front - reach,
      y: this.y - (this.attack.move === 'kick' ? 95 : 130),
      w: reach,
      h: this.attack.move === 'kick' ? 60 : 46,
    };
  }

  // ---- drawing: every pixel is code, no images ----
  draw(ctx) {
    const f = this.facing;
    const crouch = this.state === 'crouch' || this.state === 'block'; // the guard is a crouched stance
    const h = crouch ? this.height * 0.72 : this.height;
    const bob = this.state === 'idle' ? Math.sin(this.stateT * 0.09) * 2 : 0;
    const top = this.y - h + bob;
    const cx = this.x;
    const ko = this.state === 'ko';
    const flash = this.flash > 0;

    ctx.save();
    ctx.translate(cx, this.y);
    if (ko) { ctx.rotate(f * 1.45); ctx.translate(0, -14); } // lying on the ground
    ctx.scale(f, 1);
    if (flash) ctx.filter = 'brightness(2.2)';

    const body = this.color, dark = this.dark, acc = this.accent;

    // Shadow under the feet (drawn unscaled by caller? keep simple: ellipse here).
    // Tail (fox: long bushy; bear: tiny nub).
    ctx.fillStyle = dark;
    if (this.species === 'fox') {
      ctx.beginPath();
      ctx.moveTo(-22, -58);
      ctx.quadraticCurveTo(-72, -70 + Math.sin(this.stateT * 0.1) * 6, -66, -18);
      ctx.quadraticCurveTo(-40, -34, -20, -30);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.ellipse(-62, -26, 12, 9, 0.5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(-24, -40, 10, 0, Math.PI * 2); ctx.fill();
    }

    // Back leg.
    const step = this.state === 'walk' ? Math.sin(this.walkPhase) * 10 : 0;
    ctx.strokeStyle = dark; ctx.lineWidth = this.species === 'bear' ? 15 : 11; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-8, -52); ctx.lineTo(-16 - step, 0); ctx.stroke();
    // Body.
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.52, this.width * 0.42, h * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    // Belly patch.
    ctx.fillStyle = acc;
    ctx.beginPath();
    ctx.ellipse(6, -h * 0.48, this.width * 0.26, h * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    // Front leg.
    ctx.strokeStyle = body;
    ctx.beginPath(); ctx.moveTo(8, -52); ctx.lineTo(16 + step, 0); ctx.stroke();
    // Back arm (guard).
    ctx.strokeStyle = dark; ctx.lineWidth = this.species === 'bear' ? 13 : 9;
    ctx.beginPath(); ctx.moveTo(-4, -h * 0.68); ctx.lineTo(-26, -h * 0.5); ctx.stroke();

    // Attack arm / leg extension.
    if (this.attack) {
      const d = this.attack.def;
      const ext = Math.min(1, Math.max(0, (this.attack.t - d.startup + 2) / 3));
      const reach = d.range * ext;
      ctx.strokeStyle = body; ctx.lineWidth = this.attack.move === 'kick' ? 14 : 11;
      ctx.beginPath();
      if (this.attack.move === 'kick') {
        ctx.moveTo(6, -46); ctx.lineTo(10 + reach, -72);
      } else if (this.attack.move === 'special') {
        // Special: both fists forward with a glow.
        ctx.strokeStyle = acc; ctx.lineWidth = 13;
        ctx.moveTo(4, -h * 0.66); ctx.lineTo(12 + reach, -h * 0.66);
        ctx.moveTo(4, -h * 0.56); ctx.lineTo(12 + reach * 0.9, -h * 0.56);
      } else {
        ctx.moveTo(4, -h * 0.66); ctx.lineTo(12 + reach, -h * 0.68);
      }
      ctx.stroke();
      // Fist.
      ctx.fillStyle = acc;
      ctx.beginPath(); ctx.arc(12 + reach, this.attack.move === 'kick' ? -72 : -h * 0.67, 9, 0, Math.PI * 2); ctx.fill();
    } else {
      // Idle guard arm.
      ctx.strokeStyle = body; ctx.lineWidth = this.species === 'bear' ? 13 : 9;
      ctx.beginPath(); ctx.moveTo(4, -h * 0.68); ctx.lineTo(26, -h * 0.52); ctx.stroke();
    }

    // Head.
    const hy = -h + 26;
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.arc(10, hy, this.species === 'bear' ? 30 : 26, 0, Math.PI * 2); ctx.fill();
    // Ears: fox pointed, bear round.
    ctx.fillStyle = dark;
    if (this.species === 'fox') {
      ctx.beginPath(); ctx.moveTo(-6, hy - 16); ctx.lineTo(2, hy - 44); ctx.lineTo(14, hy - 18); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(16, hy - 18); ctx.lineTo(28, hy - 42); ctx.lineTo(36, hy - 14); ctx.closePath(); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(-8, hy - 20, 11, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(26, hy - 20, 11, 0, Math.PI * 2); ctx.fill();
    }
    // Muzzle / snout.
    ctx.fillStyle = acc;
    ctx.beginPath(); ctx.ellipse(30, hy + 8, 13, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#241a12';
    ctx.beginPath(); ctx.arc(40, hy + 5, 4, 0, Math.PI * 2); ctx.fill();
    // Eye: determined, or X when KO'd.
    ctx.fillStyle = '#fff';
    if (ko) {
      ctx.strokeStyle = '#241a12'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(12, hy - 6); ctx.lineTo(24, hy + 6); ctx.moveTo(24, hy - 6); ctx.lineTo(12, hy + 6); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.ellipse(18, hy - 4, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#241a12';
      ctx.beginPath(); ctx.arc(20, hy - 4, 3, 0, Math.PI * 2); ctx.fill();
    }
    // Block guard shimmer.
    if (this.blocking && this.state !== 'ko') {
      ctx.strokeStyle = 'rgba(150,220,255,0.85)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(34, -h * 0.55, 34, -1.1, 1.1); ctx.stroke();
    }
    ctx.restore();
  }
}

// The two fighters, original characters with distinct silhouettes and stats.
function makeFighters() {
  const kira = new Fighter({
    name: 'KIRA', title: 'the Ember Fox', species: 'fox',
    color: '#e8703a', dark: '#a34a22', accent: '#ffd9a0',
    speed: 5.6, jumpV: -15.5, hpMul: 1, x: 420, facing: 1,
  });
  const bram = new Fighter({
    name: 'BRAM', title: 'the Stone Bear', species: 'bear',
    color: '#8a6a4f', dark: '#5d4632', accent: '#e8d5b5',
    speed: 4.1, jumpV: -13.5, hpMul: 1, x: 860, facing: -1,
  });
  return [kira, bram];
}
