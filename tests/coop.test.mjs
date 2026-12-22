import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Game, CONFIG, COOP, ZONE } from '../src/game.mjs';
import { romChars, romWidth } from '../fonts.mjs';
import { quietGame, conserved, near } from './helpers.mjs';

const dt = 1 / 60;
const pose = g => g.actors.map(a => [a.x, a.y, a.hp, a.water, a.alive, a.weapon, a.stats.shots]);
// A two-player game on the stage-less layout, started, every bot standing still.
function coopGame(seed = 42, stageId = null) {
  const g = new Game(seed, stageId, 2);
  g.botControl = a => ({ x: 0, y: 0, aim: a.aim, shoot: false });
  g.start();
  return g;
}
// Both players in the open strip along the top of the stage-less layout, the bots out of the way in a corner.
function apart(g, x0, x1, y = 80) {
  g.actors.forEach((a, i) => Object.assign(a, { x: 60 + i * 30, y: 650 }));
  Object.assign(g.actors[0], { x: x0, y });
  Object.assign(g.actors[1], { x: x1, y });
}

test('a game has one player unless it is made with two: then actors 0 and 1 are played, on the same team', () => {
  const one = new Game(1, 'tutorial'), two = new Game(1, 'tutorial', 2);
  assert.equal(one.players, 1);
  assert.deepEqual(one.actors.map(a => a.human), [true, false, false, false, false, false]);
  assert.deepEqual(one.actors.map(a => a.name), ['YOU', 'アオ', 'ミオ', 'カイ', 'レン', 'ナギ']);
  assert.equal(two.players, 2);
  assert.deepEqual(two.actors.map(a => a.human), [true, true, false, false, false, false]);
  assert.deepEqual(two.actors.map(a => a.name), ['1P', '2P', 'ミオ', 'カイ', 'レン', 'ナギ']);
  assert.deepEqual(two.actors.map(a => a.team), [0, 0, 0, 1, 1, 1]);
  assert.equal(new Game(1, 'tutorial', 3).players, 1, 'any other count is one player');
});

test('reset keeps the number of players unless it is given a new one', () => {
  const g = new Game(1, 'tutorial', 2);
  g.reset(2, 'lanes');
  assert.equal(g.players, 2);
  assert.equal(g.actors[1].human, true);
  g.reset(3, 'lanes', 1);
  assert.equal(g.players, 1);
  assert.equal(g.actors[1].human, false);
  assert.equal(g.actors[1].name, 'アオ');
});

test('two players start where the one player and its first bot do, and the same bots get the same start', () => {
  const one = new Game(9, 'alleys'), two = new Game(9, 'alleys', 2);
  assert.deepEqual(two.actors.map(a => [a.x, a.y, a.aim, a.ai.phase]), one.actors.map(a => [a.x, a.y, a.aim, a.ai.phase]));
  assert.equal(two.initialTotalWater, one.initialTotalWater);
  // the second player is nobody's supplier: what it does first is up to the player
  assert.equal(one.actors[1].ai.refill, true);
  assert.equal(two.actors[1].ai.refill, false);
});

test('each player follows its own control; a control alone is the first player\'s', () => {
  const g = coopGame();
  apart(g, 300, 500);
  const [p1, p2] = g.actors;
  for (let i = 0; i < 15; i++) g.update(dt, [{ x: 1, y: 0, aim: 1 }, { x: -1, y: 0, aim: 2 }]);
  near(p1.x, 300 + CONFIG.speed * .25);
  near(p2.x, 500 - CONFIG.speed * .25);
  assert.equal(p1.aim, 1);
  assert.equal(p2.aim, 2);
  const at = p2.x;
  for (let i = 0; i < 15; i++) g.update(dt, { x: 1, y: 0 });
  near(p1.x, 300 + CONFIG.speed * .5);
  assert.equal(p2.x, at, 'no control for the second player: it stands');
  assert.equal(p2.aim, 2, 'and keeps its aim');
});

test('a player\'s control is taken as numbers only', () => {
  const g = coopGame();
  apart(g, 300, 500);
  g.update(dt, [{ x: 0, y: 0 }, { x: NaN, y: Infinity, aim: NaN, shoot: 1 }]);
  const p2 = g.actors[1];
  assert.equal(p2.x, 500);
  assert.equal(p2.y, 80);
  assert.ok(Number.isFinite(p2.aim));
});

test('each player fires its own shots and picks its own weapon', () => {
  const g = coopGame();
  apart(g, 300, 500);
  const [p1, p2] = g.actors;
  assert.ok(g.selectWeapon(p2, 'splash'));
  for (let i = 0; i < 3; i++) g.update(dt, [{ shoot: false, aim: 0 }, { shoot: true, aim: 0 }]);
  assert.equal(p1.stats.shots, 0);
  assert.equal(p2.stats.shots, 1);
  assert.equal(p1.weapon, 'normal');
  assert.equal(p2.weapon, 'splash');
});

test('neither player walks further from the other than the shared screen shows', () => {
  const g = coopGame();
  apart(g, 200, 300);
  const [p1, p2] = g.actors;
  for (let i = 0; i < 600; i++) g.update(dt, [{ x: 0, y: 0 }, { x: 1, y: 0 }]);
  near(p2.x - p1.x, COOP.leashX);
  assert.equal(p1.x, 200, 'the one that stands is not dragged along');
  // back toward the other, and across to its far side
  for (let i = 0; i < 60; i++) g.update(dt, [{ x: 0, y: 0 }, { x: -1, y: 0 }]);
  near(p2.x, 200 + COOP.leashX - CONFIG.speed);
  // both walking apart stop at the same distance
  Object.assign(p1, { x: 500 }); Object.assign(p2, { x: 700 });
  for (let i = 0; i < 600; i++) g.update(dt, [{ x: -1, y: 0 }, { x: 1, y: 0 }]);
  assert.ok(p2.x - p1.x <= COOP.leashX + 1e-6);
  assert.ok(p2.x - p1.x > COOP.leashX - CONFIG.speed * dt * 2 - 1e-6, 'they use all of it');
});

test('the leash holds along y too, and along both at once', () => {
  const g = coopGame();
  g.actors.forEach((a, i) => Object.assign(a, { x: 60 + i * 30, y: 650 }));
  const [p1, p2] = g.actors;
  Object.assign(p1, { x: 60, y: 80 }); Object.assign(p2, { x: 60, y: 120 });
  for (let i = 0; i < 600; i++) g.update(dt, [{ x: 0, y: -1 }, { x: 0, y: 1 }]);
  assert.ok(Math.abs(p2.y - p1.y) <= COOP.leashY + 1e-6);
  assert.ok(Math.abs(p2.y - p1.y) > COOP.leashY - CONFIG.speed * dt * 2 - 1e-6);
});

test('a player already out of the leash may stand or come back, never go further', () => {
  const g = coopGame();
  apart(g, 100, 100 + COOP.leashX + 90);
  const [p1, p2] = g.actors, far = p2.x;
  g.update(dt, [{}, { x: 1, y: 0 }]);
  assert.equal(p2.x, far);
  g.update(dt, [{}, { x: -1, y: 0 }]);
  near(p2.x, far - CONFIG.speed * dt);
  g.update(dt, [{ x: -1, y: 0 }, {}]);
  assert.equal(p1.x, 100);
});

test('the leash ends when one of the two is down, and never holds a bot or a single player', () => {
  const g = coopGame();
  apart(g, 200, 300);
  const [p1, p2] = g.actors;
  p1.alive = false;
  for (let i = 0; i < 600; i++) g.update(dt, [{}, { x: 1, y: 0 }]);
  assert.ok(p2.x - 200 > COOP.leashX + 50);
  assert.equal(g.leashMate(p2), null);
  const one = quietGame();
  assert.equal(one.leashMate(one.actors[0]), null);
  const two = coopGame();
  assert.equal(two.leashMate(two.actors[0]), two.actors[1]);
  assert.equal(two.leashMate(two.actors[2]), null);
});

test('autopilot drives both players with the bot controller and keeps them marked as players', () => {
  const g = new Game(5, 'tutorial', 2);
  g.autopilot = true;
  g.start();
  const start = g.actors.slice(0, 2).map(a => ({ x: a.x, y: a.y }));
  const moved = [false, false];
  for (let i = 0; i < 1800 && g.state === 'playing'; i++) {
    g.update(dt, [{ x: -1, y: 0 }, { x: -1, y: 0 }]);   // the players' input is ignored while the bots drive
    for (const k of [0, 1]) moved[k] ||= Math.hypot(g.actors[k].x - start[k].x, g.actors[k].y - start[k].y) > 40;
    assert.deepEqual(g.actors.map(a => a.human), [true, true, false, false, false, false]);
  }
  assert.deepEqual(moved, [true, true]);
});

test('a two-player match is deterministic for a seed and its inputs', () => {
  const run = () => {
    const g = new Game(23, 'lanes', 2);
    g.start();
    for (let i = 0; i < 480; i++) g.update(dt, [{ x: .6, y: .1, aim: .2, shoot: i % 30 < 12 }, { x: .5, y: -.3, aim: -.1, shoot: i % 50 < 25 }]);
    return g;
  };
  const a = run(), b = run();
  assert.deepEqual(pose(a), pose(b));
  assert.deepEqual(a.scores, b.scores);
});

test('the team\'s one bot holds the objective while two players play', () => {
  const g = new Game(7, 'tutorial', 2);
  g.start();
  const bot = g.actors[2];
  for (let i = 0; i < 600 && g.state === 'playing'; i++) g.update(dt, [{}, {}]);
  assert.equal(bot.ai.refill, false);
  assert.ok(Math.hypot(bot.x - ZONE.x, bot.y - ZONE.y) < Math.hypot(108 - ZONE.x, 418 - ZONE.y), 'it went for the objective');
});

// a plain stage, the grid stage with sand and items, a lab stage with its own rule
for (const id of ['tutorial', 'special', 'rain']) {
  test(`${id}: a full two-player round ends, conserves water and keeps the players within the leash`, () => {
    const g = new Game(31, id, 2);
    g.start();
    const [p1, p2] = g.actors;
    // both players steered by the bot controller's choices, through the players' own input path
    const drive = g.botControl.bind(g);
    let out = 0;
    for (let i = 0; i < 90 * 60 + 600 && g.state === 'playing'; i++) {
      const ctl = [p1, p2].map(a => (a.alive ? drive(a, dt) : {}));
      g.update(dt, ctl);
      if (p1.alive && p2.alive && (Math.abs(p1.x - p2.x) > COOP.leashX + 1e-6 || Math.abs(p1.y - p2.y) > COOP.leashY + 1e-6)) out++;
    }
    assert.equal(g.state, 'ended');
    assert.equal(out, 0);
    conserved(g);
  });
}

// ---------------------------------------------------------------------------------------------------------------
// The screens (src/js), read as text: nothing here runs them.
const source = name => readFile(new URL('../src/' + name, import.meta.url), 'utf8');
// A line of ROM text: the ROM can show every character of it but the spaces, and it fits in 224 px.
async function fitsRom(line) {
  assert.equal(await romChars(line), [...line].filter(ch => ch !== ' ').join(''), `the ROM can show every character of ${line}`);
  assert.ok([...line].reduce((w, ch) => w + romWidth(ch), 0) <= 224, `${line} fits in 224 px`);
}
const menuItems = (text, name) => [...text.match(new RegExp('const ' + name + ' = \\[([\\s\\S]*?)\\];'))[1].matchAll(/id: '(\w+)', label: '([^']+)'/g)].map(m => [m[1], m[2]]);

test('the play screen can keep both players in view as far apart as the leash lets them go', async () => {
  const play = await source('js/play.js');
  const [fy0, fy1] = play.match(/const FY0 = (\d+), FY1 = (\d+);/).slice(1).map(Number);
  const [l, r, t, b] = play.match(/const COOP_VIEW = \{ l: (\d+), r: (\d+), t: (\d+), b: (\d+) \};/).slice(1).map(Number);
  // the view: 256 px wide, the rows FY0..FY1 tall, 1 px of it 3 px of the rules; the margins keep a whole actor inside
  assert.equal(COOP.leashX, (255 - l - r) * 3);
  assert.equal(COOP.leashY, (fy1 - fy0 - t - b) * 3);
  assert.ok(l >= 8 && r >= 8 && t >= 16 && b >= 8, 'an actor (16 px wide, drawn up from its feet) fits in the margins');
});

test('the lines that name a player fit the message window', async () => {
  const play = await source('js/play.js');
  const line = re => play.match(re)[1];
  const low = ['hp30', 'hp6', 'hp4'].map(k => line(new RegExp('\\b' + k + ": '([^']+)'")));
  const struck = line(/bolt: \{ tip: '[^']+', hit: '([^']+)'/);
  for (const tag of ['1P', '2P']) {
    for (const text of [...low, struck]) await fitsRom(tag + ' ' + text);
    for (const name of ['カイ', 'レン', 'ナギ']) await fitsRom(tag + 'が ' + name + 'を たおした!');
    await fitsRom(tag + 'が やられた…');
    await fitsRom(tag + 'に かみなりが おちた');
  }
});

test('the menus offer two players, and the demo stays a one-player round', async () => {
  const title = await source('js/title.js'), app = await source('app.mjs');
  const menu = menuItems(title, 'MENU_ITEMS'), lab = menuItems(title, 'LAB_ITEMS');
  assert.deepEqual(menu.map(i => i[0]), ['start', 'start2', 'manual', 'option']);
  assert.deepEqual(lab.map(i => i[0]), ['play', 'play2', 'manual']);
  for (const [, label] of [...menu, ...lab]) await fitsRom(label);
  assert.match(title, /GS\.app\.players = id === 'start2' \? 2 : 1;/);
  assert.match(title, /GS\.app\.players = id === 'play2' \? 2 : 1;/);
  assert.match(app, /game\.reset\(newSeed\(\), stageId, app\.demo \? 1 : app\.players\)/);
});
