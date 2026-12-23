// Helpers shared by several test files. Not a test file itself: `npm test` runs tests/*.test.mjs only.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInThisContext } from 'node:vm';
import { romChars, romWidth } from '../fonts.mjs';
import { Game, CONFIG } from '../src/game.mjs';

// A file of src/ as text.
export const source = name => readFile(new URL('../src/' + name, import.meta.url), 'utf8');

// Equal within 1e-6.
export const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

// A line of ROM text (`where` names it in the messages): the ROM can show every character of it but the spaces, and it
// fits in `room` px.
export async function fitsRom(line, where = 'ROM text', room = 224) {
  assert.equal(await romChars(line), line.replaceAll(' ', ''), `${where}: the ROM can show every character of ${line}`);
  assert.ok([...line].reduce((w, ch) => w + romWidth(ch), 0) <= room, `${where}: ${line} fits in ${room} px`);
}

// A game (by default the stage-less layout, seed 42, one player), started, with every bot standing still, keeping its
// aim and never firing.
export function quietGame(seed = 42, stageId = null, players = 1, versus = false) {
  const g = new Game(seed, stageId, players, versus);
  g.botControl = a => ({ x: 0, y: 0, aim: a.aim, shoot: false });
  g.start();
  return g;
}

// Only `bot` keeps the game's own controller (its control passed through `edit`); every other bot stands still.
export function soloBot(g, bot, edit = c => c) {
  const original = g.botControl.bind(g);
  g.botControl = (a, dt) => a === bot ? edit(original(a, dt)) : { x: 0, y: 0, aim: 0, shoot: false };
}

// Every pool and faucet dry, every tank at `tank`.
export function drain(g, tank = 0) {
  for (const p of [...g.puddles, ...g.taps]) p.water = 0;
  for (const a of g.actors) a.water = tank;
}

// The points a body reaches walking from `start` (on a 10 px grid; every step leaves room for a body), with the walls
// and sand standing as they are now.
export function floodFill(g, start = { x: 110, y: 360 }) {
  const queue = [start], seen = new Set([`${start.x},${start.y}`]);
  for (let i = 0; i < queue.length; i++) for (const [dx, dy] of [[10, 0], [-10, 0], [0, 10], [0, -10]]) {
    const p = { x: queue[i].x + dx, y: queue[i].y + dy }, key = `${p.x},${p.y}`;
    if (seen.has(key) || !g.validPosition(p.x, p.y) || !g.clearPath(queue[i], p, CONFIG.radius + 2)) continue;
    seen.add(key);
    queue.push(p);
  }
  return queue;
}

// The middle of a rect (a block, a wall).
export const centerOf = b => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

// Puts actor 0 at p (aim toward q) and every other actor far away in a corner, out of the way.
export function place(g, p, q) {
  const [you, ...rest] = g.actors;
  Object.assign(you, { x: p.x, y: p.y, aim: q ? Math.atan2(q.y - p.y, q.x - p.x) : 0 });
  rest.forEach((a, i) => Object.assign(a, { x: 60 + i * 30, y: 650 }));
}

// The two players of g in the open strip along the top of the stage-less layout, the bots out of the way in a corner.
export function apart(g, x0, x1) {
  g.actors.forEach((a, i) => Object.assign(a, { x: 60 + i * 30, y: 650 }));
  g.actors.filter(a => a.human).forEach((a, p) => Object.assign(a, { x: p ? x1 : x0, y: 80 }));
}

// For a match whose two teams start as each other's 180° image: the one random thing a bot has, made the same for each
// bot and its image ...
export const evenBots = g => { for (let r = 0; r < 3; r++) g.actors[3 + r].ai.phase = g.actors[r].ai.phase; };
// ... and that a and b are each other's image (a little float noise: 1200 - x is not always exact).
export function alike(a, b, at) {
  assert.ok(Math.hypot(a.x + b.x - CONFIG.width, a.y + b.y - CONFIG.height) < .01, `positions at ${at}`);
  assert.ok(Math.abs(Math.sin(a.aim - b.aim)) < .01 && Math.cos(a.aim - b.aim) < 0, `aims at ${at}`);
  const state = c => [c.alive, c.firing, c.weapon, c.hp, Math.round(c.water * 1e6), c.stats.shots, c.stats.hits, c.stats.kills];
  assert.deepEqual(state(a), state(b), `state at ${at}`);
}

// n updates of 1/60 s, all with the same input.
export function ticks(g, n, input = {}) {
  for (let i = 0; i < n; i++) g.update(1 / 60, input);
}
// Math.round(seconds * 60) of them.
export const advance = (g, seconds, input = {}) => ticks(g, Math.round(seconds * 60), input);

// One shot by actor 0: 48 ticks (the full charge) for a ready long barrel with water for a paid shot, else one tick.
export function fire(g, input = { shoot: true }) {
  const a = g.actors[0],
    n = a.weapon === 'long' && a.water >= 25 && a.recoil <= 1e-6 && a.weaponCooldowns.long <= 1e-6 ? 48 : 1;
  ticks(g, n, input);
}

// All water of the match: sources, tanks, water spent on shots and water lost with defeated actors.
export function accountedWater(g) {
  return g.remainingWater() + g.actors.reduce((s, a) => s + a.water, 0) + g.usedWater + g.discardedWater;
}
// No water appeared or vanished unaccounted for: it all still adds up to the match's total (which a bucket or the
// tide moves).
export const conserved = g => near(accountedWater(g), g.initialTotalWater);

// app.mjs in a stand-in page: `search` is the URL's query, `opened` the saved progress. Returns GS.app, every
// savePrefs call (saved) and every GS.go call (went). Each call loads a fresh copy of the module.
let pages = 0;
export async function loadApp(search = '', opened = 1) {
  const saved = [], went = [];
  const GS = {
    PROGRESS_KEY: 'gs-progress-v1', loadProgress: () => opened, savePrefs: (key, value) => saved.push([key, value]),
    installApp(app) { GS.app = app; }, go: (...args) => went.push(args), current: {}, state: {},
  };
  Object.assign(globalThis, {
    window: { GS, addEventListener() {} }, location: { search }, requestAnimationFrame() {},
    document: { querySelector: () => null, addEventListener() {}, documentElement: { classList: { toggle() {} } } },
  });
  await import(new URL(`../src/app.mjs?page=${++pages}`, import.meta.url));
  return { app: GS.app, saved, went };
}

// The whole game in a stand-in page: every script index.html loads but the shell, on canvases that draw nothing.
// search: the URL's query. GS.tick(n) runs n frames; frame(ms): the browser asks for its next one at that time.
// key(code) presses a key until key(code, false), true if the browser does not get it; pads: what the Gamepad API
// reports (pad() makes one); mouse(type, x, y, button): a pointer event at a point of the 256x224 screen; store: what
// the page has saved.
export async function loadPage(search = '') {
  const on = {}, pads = [], store = new Map();
  let next = null;
  const listen = (type, fn) => (on[type] ??= []).push(fn), fire = (type, e) => (on[type] ?? []).forEach(fn => fn(e));
  const blank = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
  const canvas = () => {
    const c = { width: 0, height: 0, style: {}, setAttribute() {}, addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 256, height: 224 }) };
    const own = { canvas: c, createImageData: blank, getImageData: (x, y, w, h) => blank(w, h), measureText: s => ({ width: s.length * 8 }) };
    const ctx = new Proxy(own, { get: (o, k) => (k in o ? o[k] : () => {}) });
    c.getContext = () => ctx;
    return c;
  };
  const page = {
    window: { GS: {}, addEventListener: listen, matchMedia: () => ({ matches: false, addEventListener() {} }) },
    document: { body: {}, hidden: false, createElement: canvas, addEventListener: listen, getElementById: () => null, querySelector: () => null,
      hasFocus: () => true, documentElement: { classList: { add() {}, toggle() {} } } },
    location: { search, hash: '', pathname: '/' }, navigator: { getGamepads: () => pads }, requestAnimationFrame(f) { next = f; },
    ImageData: function (w, h) { return blank(w, h); },   // (the title's logo)
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
  };
  for (const [k, value] of Object.entries(page)) Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  for (const [, file] of (await source('index.html')).matchAll(/<script src="\.\/(js\/[\w-]+\.js)"><\/script>/g)) {
    if (file !== 'js/shell.js') runInThisContext(await source(file), { filename: file });
  }
  const { GS } = page.window, rom = canvas();
  await import(`../src/app.mjs?page=${++pages}`);
  await GS.boot({ rom });
  return {
    GS, pads, store, frame: ms => next(ms),
    pad: () => ({ index: pads.length, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }),
    key(code, down = true) { let kept = false; fire(down ? 'keydown' : 'keyup', { code, key: code, preventDefault() { kept = true; } }); return kept; },
    mouse: (type, x, y, button = 0) => fire(type, { type, target: rom, clientX: x + .5, clientY: y + .5, button, pointerType: 'mouse' }),
  };
}

// The texts a frame draws on the screen (or `draw`), from the top left on, with the box and the colour set of each (x1,
// y1: just past it).
export function texts(GS, draw = GS.render) {
  const seen = [], size = { text8: s => [s.length * 8, 8], text16: s => [GS.measure16(s), 16], banner: s => [s.length * 16, 16] }, kept = {};
  for (const name of Object.keys(size)) {
    kept[name] = GS[name];
    GS[name] = (c, s, x, y, o = {}) => {
      const [w, h] = size[name](s), x0 = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
      if (s.trim() && c.canvas.width === 256) seen.push({ s, name, set: o.set, x0, y0: y, x1: x0 + w, y1: y + h });
      return kept[name](c, s, x, y, o);
    };
  }
  draw();
  Object.assign(GS, kept);
  return seen.sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
}
