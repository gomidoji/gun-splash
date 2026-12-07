// The box's sounds, made the way the game makes its own (src/js/core.js, GS.sfx): square, triangle and noise notes
// timed in frames of 1/60 s, through one master volume. Silent until the visitor turns the sound on, as the game is.

// { w: 'sq' | 'tri' | 'noise', f: Hz, f1: Hz to glide to, d: frames, at: frames from the start, g: gain, lp: Hz }
export const SFX = {
  on: [{ w: 'sq', f: 880, d: 6 }, { w: 'sq', f: 1320, d: 6, at: 6 }],                    // the game's ok: sound is on
  snick: [{ w: 'noise', d: 2, lp: 4000, g: 0.5 }, { w: 'sq', f: 2400, d: 1, g: 0.3 }],  // the tuck flap comes free
  rise: [{ w: 'tri', f: 330, f1: 660, d: 18, g: 0.7 }],                                 // the insert slides up
  present: [{ w: 'sq', f: 1318.5, d: 3, g: 0.5 }, { w: 'sq', f: 1568, d: 3, at: 3, g: 0.5 }, { w: 'sq', f: 2093, d: 8, at: 6, g: 0.5 }],
  sink: [{ w: 'tri', f: 660, f1: 330, d: 14, g: 0.6 }],                                 // the insert goes back down
  thump: [{ w: 'noise', d: 6, lp: 600 }, { w: 'tri', f: 110, f1: 70, d: 6, g: 1.2 }],   // the lid shuts
  clunk: [{ w: 'sq', f: 1800, d: 1, g: 0.25 }, { w: 'noise', d: 5, lp: 700 }, { w: 'tri', f: 90, f1: 55, d: 8, g: 1.5 }], // seated
  power: [{ w: 'sq', f: 3000, d: 1, g: 0.3 }, { w: 'noise', d: 1, lp: 6000, g: 0.4 }],  // the switch
  // the picture tube warming up: a low hum and a hiss, no high whine; 0.4 s, over before the page changes
  crt: [{ w: 'tri', f: 60, d: 24 }, { w: 'noise', d: 20, at: 2, lp: 3000, g: 0.35 }],
};
export const SFX_NAMES = Object.keys(SFX);

const VOLUME = 0.3;   // the game's level when it starts with sound (js/shell.js)
let ctx = null, master = null, noise = null, on = false;
let voices = [];

function init() {
  if (ctx && ctx.state !== 'closed') return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  try {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = VOLUME;
    master.connect(ctx.destination);
    const n = ctx.sampleRate, b = ctx.createBuffer(1, n, n), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    noise = b;
    return true;
  } catch {
    ctx = null;
    return false;
  }
}

// 'suspended' (no gesture yet, or the browser paused it) and iOS 'interrupted' both need resume(); a refusal is not
// an error, the next sound tries again
function resume() {
  if (!ctx || ctx.state === 'running' || ctx.state === 'closed') return;
  try { ctx.resume().catch(() => {}); } catch { /* the next sound tries again */ }
}

export const soundOn = () => on;

// Called from a press or a key (a user gesture): a browser that paused the sound lets it start again only then, and
// some of the sounds come later, from the animation.
export function wake() {
  if (on) resume();
}

// Turns the sound on or off; on only takes where the browser can make sound. Returns whether it is on.
export function setSound(value) {
  on = !!value && init();
  if (on) resume();
  return on;
}

export function sfx(name) {
  if (!on || !ctx) return;
  resume();
  const def = SFX[name];
  if (!def) return;
  const t0 = ctx.currentTime + 0.005, fr = 1 / 60, nodes = [];
  let end = t0;
  for (const n of def) {
    const s = t0 + (n.at || 0) * fr, e = s + n.d * fr;
    end = Math.max(end, e);
    const g = ctx.createGain(), gv = (n.w === 'sq' ? 0.16 : n.w === 'tri' ? 0.34 : 0.28) * (n.g || 1);
    g.gain.setValueAtTime(0, s);
    g.gain.linearRampToValueAtTime(gv, s + 0.002);
    g.gain.setValueAtTime(gv, Math.max(s + 0.002, e - 0.006));
    g.gain.linearRampToValueAtTime(0, e);
    g.connect(master);
    nodes.push(g);
    let src;
    if (n.w === 'noise') {
      src = ctx.createBufferSource();
      src.buffer = noise;
      src.loop = true;
      if (n.lp) {
        const fl = ctx.createBiquadFilter();
        fl.type = 'lowpass';
        fl.frequency.value = n.lp;
        src.connect(fl);
        fl.connect(g);
        nodes.push(fl);
      } else {
        src.connect(g);
      }
    } else {
      src = ctx.createOscillator();
      src.type = n.w === 'sq' ? 'square' : 'triangle';
      src.frequency.setValueAtTime(n.f, s);
      if (n.f1) src.frequency.linearRampToValueAtTime(n.f1, e);
      src.connect(g);
    }
    src.start(s);
    src.stop(e + 0.01);
    nodes.push(src);
  }
  // at most eight sounds at once, as in the game: the oldest is cut
  voices = voices.filter(v => v.end > ctx.currentTime);
  voices.push({ nodes, end });
  while (voices.length > 8) {
    for (const nd of voices.shift().nodes) {
      try { if (nd.stop) nd.stop(); nd.disconnect(); } catch { /* already stopped */ }
    }
  }
}

// Cuts every sound still playing (the page is being put away, or comes back from the browser's page cache).
export function stopSounds() {
  for (const v of voices) {
    for (const nd of v.nodes) {
      try { if (nd.stop) nd.stop(); nd.disconnect(); } catch { /* already stopped */ }
    }
  }
  voices = [];
}
