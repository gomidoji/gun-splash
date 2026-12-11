// Sliding doors (game.mjs DOOR_RULES, the rooms lab stage): one in every doorway. A door opens for a living body within
// reach and shuts a little after the last one has left; shut, it stops shots and sight, never a body.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, STAGES, LAB_STAGES, DOOR_RULES, CONFIG, longRayEnd } from '../src/game.mjs';
import { advance, floodFill, near, quietGame, ticks } from './helpers.mjs';

const D = DOOR_RULES;
// the door between the west room (blue's spawn) and the middle room, and a spot on each side of it, out of its reach
// (the one in the middle room short of the post there)
const westDoor = g => g.doors.find(d => d.x === 388 && d.y === 252);
const WEST = { x: 300, y: 283 }, MID = { x: 456, y: 283 };
// YOU at p; the others where they started (quietGame: standing still)
const place = (g, p) => Object.assign(g.actors[0], p);

test('only the rooms stage has doors: twelve, one filling each doorway, the same after a half turn', () => {
  for (const s of [...STAGES, ...LAB_STAGES]) assert.equal(new Game(1, s.id).doors.length, s.id === 'rooms' ? 12 : 0, s.id);
  const g = new Game(1, 'rooms'), key = d => [d.x, d.y, d.w, d.h].join();
  const all = new Set(g.doors.map(key));
  for (const d of g.doors) {
    assert.ok(all.has(key({ x: CONFIG.width - d.x - d.w, y: CONFIG.height - d.y - d.h, w: d.w, h: d.h })), `mirrored: ${key(d)}`);
    // it lies in a wall's line, between two wall ends, and overlaps no wall
    const touch = g.solid.filter(o => d.w > d.h
      ? o.y === d.y && o.h === d.h && (o.x + o.w === d.x || o.x === d.x + d.w)
      : o.x === d.x && o.w === d.w && (o.y + o.h === d.y || o.y === d.y + d.h));
    assert.equal(touch.length, 2, `fills its doorway: ${key(d)}`);
    assert.ok(!g.solid.some(o => d.x < o.x + o.w && d.x + d.w > o.x && d.y < o.y + o.h && d.y + d.h > o.y), `no overlap: ${key(d)}`);
    assert.ok(Math.min(d.w, d.h) === 24 && Math.max(d.w, d.h) > 2 * CONFIG.radius + 20, `wide enough: ${key(d)}`);
  }
  assert.ok(g.doors.every(d => !d.open) && g.shut.length === 12, 'all shut at the start');
});

test('a door opens for a body within reach and shuts `hold` seconds after it has left', () => {
  const g = quietGame(3, 'rooms'), door = westDoor(g);
  place(g, { x: door.x - D.reach - 2, y: 283 });
  ticks(g, 1);
  assert.equal(door.open, false, 'just out of reach');
  place(g, { x: door.x - D.reach + 1, y: 283 });
  ticks(g, 1);
  assert.equal(door.open, true, 'within reach');
  assert.equal(g.shut.length, 11);
  assert.ok(!g.shut.includes(door));
  place(g, WEST);
  advance(g, D.hold - .1);
  assert.equal(door.open, true, 'still open');
  advance(g, .2);
  assert.equal(door.open, false, 'shut again');
  assert.equal(g.shut.length, 12);
  // a body that is down opens nothing
  place(g, { x: door.x - 20, y: 283 });
  g.actors[0].alive = false;
  ticks(g, 2);
  assert.equal(door.open, false);
});

test('a shut door stops a shot and a line of sight; an open one lets both through', () => {
  const g = quietGame(3, 'rooms'), door = westDoor(g), you = g.actors[0], foe = g.actors[3];
  Object.assign(foe, MID);
  place(g, WEST);
  ticks(g, 1);
  assert.equal(door.open, false);
  assert.equal(g.clearPath(you, foe), false, 'no sight through it');
  assert.equal(g.clearPath(you, foe, 2), false, 'no line of fire (the aim assist)');
  assert.equal(g.clearPath(you, foe, CONFIG.radius), true, 'a body walks through');
  advance(g, 1, { shoot: true, aim: 0 });
  assert.equal(foe.hp, CONFIG.health, 'the shots end at the door');
  assert.equal(longRayEnd(you, 0, g.shotStops()).x < door.x, true, 'and so would a long barrel beam');
  // an ally holds the door open: now everything goes through
  Object.assign(g.actors[1], { x: door.x - 20, y: 300 });
  advance(g, .5);
  assert.equal(door.open, true);
  assert.equal(g.clearPath(you, foe), true);
  assert.ok(longRayEnd(you, 0, g.shotStops()).x > foe.x);
  advance(g, 1, { shoot: true, aim: 0 });
  assert.ok(foe.hp < CONFIG.health, 'hit through the open door');
});

test('a long barrel beam stops at a shut door', () => {
  const g = quietGame(3, 'rooms'), you = g.actors[0], foe = g.actors[3];
  Object.assign(foe, MID);
  place(g, WEST);
  you.weapon = 'long';
  advance(g, 2, { shoot: true, aim: 0 });
  assert.ok(you.stats.shots > 0, 'it fired');
  assert.equal(foe.hp, CONFIG.health);
});

test('a body walks through a door without being held up, and with every door shut reaches all nine rooms', () => {
  const g = quietGame(3, 'rooms'), door = westDoor(g), you = g.actors[0];
  place(g, { x: 280, y: 283 });
  advance(g, 1, { x: 1, y: 0 });
  near(you.x, 280 + CONFIG.speed);
  assert.ok(you.x > door.x + door.w + CONFIG.radius, 'through the door');
  // and with every door shut, a walker still reaches all nine rooms
  const h = new Game(1, 'rooms'), reached = floodFill(h);
  for (const [x, y] of [[200, 130], [600, 60], [1000, 130], [200, 360], [600, 360], [1000, 360], [200, 590], [600, 660], [1000, 590]]) {
    assert.ok(reached.some(p => Math.hypot(p.x - x, p.y - y) < 30), `reaches the room at ${x},${y}`);
  }
});

// (stages.test.mjs plays full rounds on every stage; this one watches the doors for a while)
test('in a bot match the doors open and shut, and no body is ever at a shut door', () => {
  const g = new Game(3, 'rooms');
  g.autopilot = true;
  g.start();
  const away = (a, d) => Math.hypot(Math.max(d.x - a.x, 0, a.x - d.x - d.w), Math.max(d.y - a.y, 0, a.y - d.y - d.h));
  let opened = 0, moves = 0, was = g.doors.map(d => d.open);
  for (let i = 0; i < 1500 && g.state === 'playing'; i++) {
    g.update(1 / 60, {});
    if (g.shut.length < 12) opened++;
    g.doors.forEach((d, k) => { if (d.open !== was[k]) { moves++; was[k] = d.open; } });
    assert.deepEqual(g.shut, g.doors.filter(d => !d.open));
    for (const d of g.shut) for (const a of g.actors) if (a.alive) assert.ok(away(a, d) > D.reach, `${a.name} at a shut door`);
  }
  assert.ok(opened > 60, `doors were open for ${opened} ticks`);
  assert.ok(moves >= 8, `doors moved ${moves} times`);
});
