// Helpers shared by several test files. Not a test file itself: `npm test` runs tests/*.test.mjs only.
import assert from 'node:assert/strict';
import { Game, CONFIG } from '../src/game.mjs';

// Equal within 1e-6.
export const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

// A game (by default the stage-less layout, seed 42), started, with every bot standing still, keeping its aim and
// never firing.
export function quietGame(seed = 42, stageId = null) {
  const g = new Game(seed, stageId);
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
