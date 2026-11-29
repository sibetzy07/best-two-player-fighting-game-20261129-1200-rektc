// input.js — keyboard + mouse state for both players on one keyboard.
// P1: A/D move, W jump, S block, F punch, G kick, H special.
// P2: arrows move/jump/block, K punch, L kick, ; (semicolon) special.
// Mouse: clicks are reported as canvas coordinates for the Start / Rematch buttons.

const Input = (() => {
  const keys = Object.create(null);
  let click = null; // {x, y} in canvas pixels, consumed once per frame

  const P1 = { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', punch: 'KeyF', kick: 'KeyG', special: 'KeyH' };
  const P2 = { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', punch: 'KeyK', kick: 'KeyL', special: 'Semicolon' };

  function down(code) { return !!keys[code]; }

  // Edge-triggered press: true only on the frame the key went down.
  const pressed = Object.create(null);
  function wasPressed(code) { return !!pressed[code]; }
  function endFrame() {
    for (const k in pressed) delete pressed[k];
    click = null;
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (!keys[e.code]) pressed[e.code] = true;
    keys[e.code] = true;
    Sfx.unlock();
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  function bindCanvas(canvas) {
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      click = {
        x: (e.clientX - r.left) * (canvas.width / r.width),
        y: (e.clientY - r.top) * (canvas.height / r.height),
      };
      Sfx.unlock();
    });
  }

  function takeClick() { const c = click; click = null; return c; }

  return { P1, P2, down, wasPressed, endFrame, bindCanvas, takeClick };
})();
