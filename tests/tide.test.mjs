// Tides (game.mjs TIDE_RULES, the tide lab stage): waves from the sea fill the two big pools up by turns, and each pool
// ebbs back into the sea until its next wave. The sea never runs out: the match's water total follows what goes in and
// out, so it still adds up, and the tide itself never drains a pool dry.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, STAGES, LAB_STAGES, TIDE_RULES } from '../src/game.mjs';
import { advance, conserved, near, quietGame } from './helpers.mjs';

// the stage's two tidal pools, the first to get a wave first
const tidal = g => g.tide.ids.map(id => g.puddles.find(p => p.id === id));
const T = TIDE_RULES;

test('only the tide stage has a tide: its two big pools, on the centre line', () => {
  for (const s of [...STAGES, ...LAB_STAGES]) assert.equal(!!new Game(1, s.id).tide, s.id === 'tide', s.id);
  const g = new Game(1, 'tide'), [a, b] = tidal(g);
  assert.deepEqual([a.x, b.x, a.capacity, b.capacity], [600, 600, 250, 250]);
  assert.equal(a.y + b.y, 720);
});

test('the waves come to the two pools by turns, on time', () => {
  const g = quietGame(3, 'tide'), arrivals = [];
  let surging = null;
  while (g.time < T.first + 4 * T.period - 1) {
    advance(g, 1 / 60);
    if (g.tide.surging && g.tide.surging !== surging) arrivals.push([Math.round(g.time), g.tide.surging]);
    surging = g.tide.surging;
  }
  const [a, b] = g.tide.ids;
  assert.deepEqual(arrivals, [0, 1, 2, 3].map(k => [T.first + k * T.period, k % 2 ? b : a]));
  // what the view reads to show the next one coming
  assert.equal(g.tide.wave, 3);
  assert.deepEqual([g.tide.nextAt, g.tide.nextId], [T.first + 4 * T.period, a]);
});

test('both pools ebb into the sea, and a wave fills its pool up at once, however low it was', () => {
  const g = quietGame(3, 'tide'), [a, b] = tidal(g), [a0, b0] = [a.water, b.water], start = g.initialTotalWater;
  advance(g, T.first - .5);
  assert.deepEqual([g.tide.wave, g.tide.surging, g.tide.nextId], [-1, null, a.id], 'no wave yet');
  assert.ok(a.water < a0 - 60 && b.water < b0 - 60, `both ebbing: ${a.water}, ${b.water}`);
  near(g.initialTotalWater, start - (a0 - a.water) - (b0 - b.water));   // what ebbed left the match
  conserved(g);
  advance(g, .5 + T.surge - .1);
  near(a.water, a.capacity);   // the first wave: full again, before its surge is over
  assert.ok(b.water < b0 - 60, 'the other one still ebbing');
  conserved(g);
  // the second wave fills the other pool from its floor, and a third one a pool a player drank dry
  advance(g, T.period - T.surge - .4);
  near(b.water, b.capacity * T.floor);
  advance(g, .5 + T.surge - .1);
  near(b.water, b.capacity);
  g.discardedWater += a.water;   // as if a player had drunk it all
  a.water = 0;
  advance(g, T.period - T.surge + .1 + T.rise / 2);   // an empty pool takes `rise` seconds to fill
  assert.ok(Math.abs(a.water - a.capacity / 2) < a.capacity * .05, `half full: ${a.water}`);
  advance(g, T.rise / 2 - .1);
  assert.ok(a.water < a.capacity - 1, `not full yet: ${a.water}`);
  advance(g, .15);
  near(a.water, a.capacity);
  conserved(g);
});

test('the tide never drains a pool below its floor, nor fills one past its capacity', () => {
  const g = quietGame(3, 'tide'), [a, b] = tidal(g), floor = T.floor * a.capacity;
  let low = Infinity, high = 0;
  for (let i = 0; i < 60 * 60; i++) {
    advance(g, 1 / 60);
    for (const p of [a, b]) { low = Math.min(low, p.water); high = Math.max(high, p.water); }
  }
  assert.ok(low >= floor - 1e-6 && high <= a.capacity + 1e-6, `${low} .. ${high}`);
  assert.ok(!g.events.some(e => e.type === 'dry'), 'no pool ran dry');
  // a pool a player drained below the floor gives the sea nothing (no wave is coming in at 60 s)
  assert.equal(g.tide.surging, null);
  a.water = 3;
  advance(g, 1 / 60);
  assert.equal(a.water, 3);
});

test('with the tide, bots still finish a match and the water adds up', () => {
  for (const seed of [3, 11]) {
    const g = new Game(seed, 'tide');
    g.autopilot = true;
    g.start();
    for (let i = 0; i < 5500 && g.state === 'playing'; i++) g.update(1 / 60, {});
    assert.equal(g.state, 'ended');
    conserved(g);
  }
});
