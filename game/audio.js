// audio.js — all sound is synthesised with WebAudio; no audio files, no network.
// One tiny helper per sound so the rest of the game just calls Sfx.hit(), etc.

const Sfx = (() => {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol || 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise(dur, vol, lowpass) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lowpass || 1200;
    const g = c.createGain();
    g.gain.setValueAtTime(vol || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(c.destination);
    src.start(t);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    // A short thump for a jab landing.
    jab() { noise(0.07, 0.25, 900); tone(180, 0.08, 'triangle', 0.18, 70); },
    // A heavier kick impact.
    kick() { noise(0.12, 0.3, 700); tone(120, 0.14, 'triangle', 0.22, 50); },
    // Special: rising whoosh then a deep boom.
    special() { tone(300, 0.22, 'sawtooth', 0.08, 900); setTimeout(() => { noise(0.2, 0.35, 500); tone(90, 0.25, 'sine', 0.3, 35); }, 160); },
    // Blocked hit: metallic clink.
    block() { tone(620, 0.06, 'square', 0.08, 480); tone(930, 0.05, 'square', 0.05, 700); },
    // A whiffed swing.
    swing() { noise(0.09, 0.08, 2400); },
    jump() { tone(260, 0.12, 'sine', 0.07, 520); },
    bell() { tone(880, 0.5, 'sine', 0.16); tone(1320, 0.4, 'sine', 0.08); },
    ko() { noise(0.5, 0.4, 400); tone(70, 0.6, 'sine', 0.35, 30); },
    win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.14), i * 130)); },
  };
})();
