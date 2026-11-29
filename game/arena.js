// arena.js — the stage and the HUD, all drawn in code.
// A dusk mountain arena: layered peaks, paper lanterns, a cheering crowd of
// silhouettes, and a stone floor. The HUD carries the health bars, round
// timer, round pips and the fighters' names.

const Arena = (() => {
  const W = 1280, H = 720, FLOOR = 600;

  // Fixed crowd dots so the crowd does not flicker between frames.
  const crowd = [];
  for (let i = 0; i < 90; i++) {
    crowd.push({ x: 20 + (i * 137) % 1240, y: 470 + ((i * 53) % 46), r: 9 + (i % 5), bob: (i * 0.7) % 6.28 });
  }
  const lanterns = [150, 420, 700, 980, 1160];

  function drawBackground(ctx, t) {
    // Sky gradient.
    const sky = ctx.createLinearGradient(0, 0, 0, 520);
    sky.addColorStop(0, '#2b1d4a');
    sky.addColorStop(0.55, '#7a3b5e');
    sky.addColorStop(1, '#e8703a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, 520);
    // Sun.
    ctx.fillStyle = '#ffd9a0';
    ctx.beginPath(); ctx.arc(640, 300, 74, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,217,160,0.25)';
    ctx.beginPath(); ctx.arc(640, 300, 110, 0, Math.PI * 2); ctx.fill();
    // Mountain layers.
    ctx.fillStyle = '#4a2d63';
    ctx.beginPath(); ctx.moveTo(0, 520); ctx.lineTo(0, 380); ctx.lineTo(220, 240); ctx.lineTo(420, 400);
    ctx.lineTo(640, 210); ctx.lineTo(880, 400); ctx.lineTo(1080, 260); ctx.lineTo(1280, 390);
    ctx.lineTo(1280, 520); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#33204a';
    ctx.beginPath(); ctx.moveTo(0, 520); ctx.lineTo(0, 440); ctx.lineTo(180, 330); ctx.lineTo(360, 460);
    ctx.lineTo(560, 330); ctx.lineTo(760, 470); ctx.lineTo(960, 340); ctx.lineTo(1140, 460);
    ctx.lineTo(1280, 380); ctx.lineTo(1280, 520); ctx.closePath(); ctx.fill();
    // Lanterns swaying.
    for (const lx of lanterns) {
      const sway = Math.sin(t * 0.02 + lx) * 5;
      ctx.strokeStyle = '#1d1426'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx + sway, 58); ctx.stroke();
      ctx.fillStyle = '#ff5a3c';
      ctx.beginPath(); ctx.ellipse(lx + sway, 78, 16, 22, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd23e';
      ctx.fillRect(lx + sway - 2, 52, 4, 8);
    }
    // Crowd silhouettes.
    for (const c of crowd) {
      const jump = Math.sin(t * 0.08 + c.bob) > 0.85 ? -8 : 0;
      ctx.fillStyle = '#241a33';
      ctx.beginPath(); ctx.arc(c.x, c.y + jump, c.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(c.x - c.r, c.y + jump + c.r - 2, c.r * 2, 26);
    }
    // Stone floor.
    const floor = ctx.createLinearGradient(0, FLOOR, 0, H);
    floor.addColorStop(0, '#5d4a6e');
    floor.addColorStop(1, '#2e2340');
    ctx.fillStyle = floor;
    ctx.fillRect(0, FLOOR, W, H - FLOOR);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      ctx.beginPath(); ctx.moveTo(0, FLOOR + 18 + i * 17); ctx.lineTo(W, FLOOR + 18 + i * 17); ctx.stroke();
    }
    // Centre emblem on the floor.
    ctx.strokeStyle = 'rgba(255,210,62,0.35)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(640, 668, 46, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(640, 668, 26, 0, Math.PI * 2); ctx.stroke();
  }

  function bar(ctx, x, y, w, h, frac, color, flip) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
    ctx.fillStyle = '#3a2b22';
    ctx.fillRect(x, y, w, h);
    const fw = Math.max(0, w * frac);
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    if (flip) { grad.addColorStop(0, color); grad.addColorStop(1, '#ffe08a'); }
    else { grad.addColorStop(0, '#ffe08a'); grad.addColorStop(1, color); }
    ctx.fillStyle = grad;
    if (flip) ctx.fillRect(x + w - fw, y, fw, h);
    else ctx.fillRect(x, y, fw, h);
    // Low-health pulse.
    if (frac < 0.25) {
      ctx.strokeStyle = `rgba(255,60,40,${0.4 + 0.4 * Math.sin(Date.now() / 120)})`;
      ctx.lineWidth = 3;
      ctx.strokeRect(x - 3, y - 3, w + 6, h + 6);
    }
    ctx.strokeStyle = '#0e0a14'; ctx.lineWidth = 2;
    ctx.strokeRect(x - 3, y - 3, w + 6, h + 6);
  }

  function drawHud(ctx, p1, p2, timer, round) {
    // Health bars.
    bar(ctx, 40, 34, 480, 26, p1.hp / p1.maxHp, '#ff5a3c', false);
    bar(ctx, 760, 34, 480, 26, p2.hp / p2.maxHp, '#4f9dff', true);
    // Names + titles.
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${p1.name} — ${p1.title}`, 42, 92);
    ctx.textAlign = 'right';
    ctx.fillText(`${p2.name} — ${p2.title}`, 1238, 92);
    // Round pips.
    for (let i = 0; i < 2; i++) {
      ctx.fillStyle = i < p1.wins ? '#ffd23e' : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(66 + i * 28, 112, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = i < p2.wins ? '#ffd23e' : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(1214 - i * 28, 112, 9, 0, Math.PI * 2); ctx.fill();
    }
    // Timer in a round badge.
    ctx.fillStyle = '#0e0a14';
    ctx.beginPath(); ctx.arc(640, 52, 40, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(640, 52, 40, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = timer <= 10 ? '#ff5a3c' : '#fff';
    ctx.font = 'bold 34px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.max(0, Math.ceil(timer))), 640, 64);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(`ROUND ${round}`, 640, 116);
    // Special cooldown meters.
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '13px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(p1.specialCd > 0 ? `KIRA special recharging…` : `KIRA special ready (H)`, 42, 138);
    ctx.textAlign = 'right';
    ctx.fillText(p2.specialCd > 0 ? `BRAM special recharging…` : `BRAM special ready (;)`, 1238, 138);
  }

  return { drawBackground, drawHud, FLOOR };
})();
