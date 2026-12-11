// The forest lab stage (くずれるはやし): trees (sand blocks of SAND.hp, drawn as trees) in a lattice, four rocks round
// the zone; a fallen tree stands again 20 s later, as soon as nobody is on its cell; the long barrel fells a row.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, Game, SAND, CELL, ZONE, WEAPONS, stageById, distance } from '../src/game.mjs';
import { advance, centerOf, fire, floodFill, place, quietGame } from './helpers.mjs';

const forest = stageById('forest');

test('forest: trees of sand hp (three normal shots), a long shot fells one, regrow is 20 s', () => {
  assert.equal(forest.regrow, 20);
  assert.equal(Math.ceil(SAND.hp / WEAPONS[0].damage), 3, 'three normal shots fell a tree');
  assert.ok(new Game(1, 'forest').blocks.every(b => b.hp === SAND.hp));
  assert.ok(SAND.hp <= WEAPONS[2].damage, 'one long shot fells a tree');
  assert.equal(stageById('special').regrow, undefined, 'the special stage\'s sand never grows again');
});

test('forest: 38 trees, none within 90 of the zone, four rocks two cells from its middle on each side', () => {
  const trees = forest.blocks.map(centerOf), rocks = forest.obstacles.map(centerOf);
  assert.equal(trees.length, 38);
  assert.ok(trees.every(t => distance(t, ZONE) >= 90));
  assert.deepEqual(rocks.map(r => [r.x - ZONE.x, r.y - ZONE.y]).sort((p, q) => p[0] - q[0] || p[1] - q[1]),
    [[-2 * CELL, 0], [0, -2 * CELL], [0, 2 * CELL], [2 * CELL, 0]]);
});

test('forest: with every tree standing, both spawns walk into the zone', () => {
  const g = quietGame(3, 'forest');
  for (const start of [{ x: 110, y: 360 }, { x: 1090, y: 360 }]) {
    const reach = floodFill(g, start);
    assert.ok(reach.some(p => distance(p, ZONE) < 40), `from ${start.x}`);
  }
});

test('forest: a fallen tree stands again 20 s after it fell, once nobody, standing or down, is on its cell', () => {
  const g = quietGame(3, 'forest'), b = g.blocks[0], c = centerOf(b);
  g.damageBlock(b, Infinity);
  assert.ok(!g.obstacles.includes(b));
  const version = g.blockVersion;
  place(g, c);                       // someone on the stump
  advance(g, 21);
  assert.equal(b.hp, 0, 'it waits while a body is on its cell');
  place(g, { x: b.x - CONFIG.radius + 2, y: c.y });   // someone reaching into the cell from beside it
  assert.ok(g.validPosition(g.actors[0].x, g.actors[0].y));
  advance(g, 1);
  assert.equal(b.hp, 0, 'it waits while a body reaches into its cell');
  place(g, c);
  Object.assign(g.actors[0], { alive: false });
  advance(g, 1);
  assert.equal(b.hp, 0, 'a body that is down keeps it down too');
  Object.assign(g.actors[0], { alive: true });
  place(g, { x: c.x, y: c.y + CELL });   // off the cell and out of reach, on open ground
  assert.ok(g.validPosition(g.actors[0].x, g.actors[0].y));
  advance(g, .1);
  assert.equal(b.hp, SAND.hp);
  assert.ok(g.obstacles.includes(b) && g.blockVersion > version);
  assert.ok(g.effects.some(e => e.kind === 'regrow'));
  const h = quietGame(3, 'forest'), t = h.blocks[0];
  h.damageBlock(t, Infinity); advance(h, 19.9);
  assert.equal(t.hp, 0, 'not before 20 s');
  advance(h, .2);
  assert.equal(t.hp, SAND.hp);
  const s = quietGame(3, 'special'), sand = s.blocks[0];
  s.damageBlock(sand, Infinity); advance(s, 25);
  assert.equal(sand.hp, 0, 'sand of the special stage never comes back');
});

test('forest: the long barrel fells every tree on its row', () => {
  const g = quietGame(3, 'forest'), row = 4, y = row * CELL + CELL / 2;
  const onRow = g.blocks.filter(b => b.y === row * CELL);
  assert.ok(onRow.length >= 4);
  place(g, { x: 60, y }, { x: 1100, y });
  Object.assign(g.actors[0], { weapon: 'long', water: 100 });
  fire(g);
  assert.ok(onRow.every(b => b.hp === 0), onRow.map(b => b.hp).join(' '));
});
