// Drops (game.mjs DROP_RULES, the drops lab stage): an item falls on each pad at the start, the next one only after
// the one lying there is taken, and bots go for them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, STAGES, LAB_STAGES, CONFIG, DROP_RULES, ITEMS, distance } from '../src/game.mjs';
import { advance, conserved, floodFill, quietGame } from './helpers.mjs';

// the items lying on a pad, and the ids of the pads they lie on (sorted)
const padItems = g => g.items.filter(it => it.pad != null);
const filledPads = g => padItems(g).map(it => it.pad).sort((p, q) => p - q);
// actor 0 on the spot, the others out of the way in a corner
function stand(g, p) {
  const [you, ...rest] = g.actors;
  Object.assign(you, { x: p.x, y: p.y });
  rest.forEach((a, i) => Object.assign(a, { x: 60 + i * 30, y: 650 }));
}

test('only the drops stage has pads, mirrored and in reach', () => {
  for (const s of [...STAGES, ...LAB_STAGES]) assert.equal(new Game(1, s.id).pads.length, s.id === 'drops' ? 2 : 0, s.id);
  const g = new Game(1, 'drops'), [a, b] = g.pads;
  assert.deepEqual([a.x + b.x, a.y + b.y], [CONFIG.width, CONFIG.height], 'the two pads are each other turned 180°');
  const reach = floodFill(g);
  for (const p of g.pads) {
    assert.ok(g.validPosition(p.x, p.y), `pad ${p.id} stands clear of the walls`);
    assert.ok(reach.some(q => distance(q, p) < 15 && g.clearPath(q, p, CONFIG.radius + 2)), `pad ${p.id} can be reached`);
    assert.ok(!g.puddles.some(w => distance(w, p) < 100), `pad ${p.id} is on dry ground`);
  }
});

test('an item falls on each pad at the start, and the next only once that one is taken', () => {
  const g = quietGame(5, 'drops');
  advance(g, DROP_RULES.first - .1);
  assert.equal(padItems(g).length, 0, 'nothing before the first drop');
  advance(g, .2);
  assert.deepEqual(padItems(g).map(it => [it.pad, it.x, it.y]), g.pads.map(p => [p.id, p.x, p.y]));
  assert.ok(padItems(g).every(it => ITEMS.some(k => k.id === it.kind)));
  assert.ok(g.pads.every(p => p.dropAt === null));
  advance(g, DROP_RULES.every + 1);
  assert.equal(padItems(g).length, 2, 'a pad whose item lies there drops no other');
  // take the item on pad 0: pad 0's next one falls `every` seconds later, pad 1 still waits
  stand(g, g.pads[0]);
  advance(g, 1 / 60);
  const takenAt = g.time;
  assert.deepEqual(filledPads(g), [1]);
  advance(g, 1 / 60);
  assert.ok(Math.abs(g.pads[0].dropAt - (takenAt + DROP_RULES.every)) < .05);
  stand(g, { x: 108, y: 360 });   // off the pad, or the next item would be taken as it lands
  advance(g, DROP_RULES.every - .2);
  assert.deepEqual(filledPads(g), [1]);
  advance(g, .3);
  assert.deepEqual(filledPads(g), [0, 1]);
});

test('drops are the same for the same seed', () => {
  const kinds = seed => { const g = quietGame(seed, 'drops'); advance(g, DROP_RULES.first + .1); return padItems(g).map(it => it.kind); };
  assert.deepEqual(kinds(7), kinds(7));
});

test('bots go for the dropped items, and the water still adds up', () => {
  let taken = 0;
  for (const seed of [3, 11]) {
    const g = new Game(seed, 'drops');
    g.autopilot = true;
    g.start();
    for (let i = 0; i < 5500 && g.state === 'playing'; i++) {
      const before = g.items.length;
      g.update(1 / 60, {});
      if (g.items.length < before) taken += before - g.items.length;
    }
    assert.equal(g.state, 'ended');
    conserved(g);
  }
  assert.ok(taken >= 6, `bots took ${taken} items in two matches`);
});
