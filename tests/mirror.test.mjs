// Bots play both teams alike. Every bot decides from one snapshot of the step (moveActors), fires to a rhythm set by
// its role, and takes the mirrored lane, route or spot where two cost the same (sideOrder, the terrain graphs, the
// grid queue). Started as each other's 180° image, the two teams stay each other's image, so a bot match is won by
// how it plays out, not by being blue or orange. (Before, the team moved second saw the other's new positions and won
// most matches on some stages: 31 of 40 for orange in the maze, for one.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, CONFIG } from '../src/game.mjs';

// Stages with nothing random or one-sided in play. Left out: the tutorial (orange holds back at the start), the
// special stage (it hides its items at random), the drops stage (random kinds) and the tide (north gets the first wave).
const STAGE_IDS = ['lanes', 'alleys', 'maze', 'rooms'];
const SECONDS = 20;
// what a bot and its image share as they are (position and aim are mirrored)
const state = a => [a.alive, a.firing, a.weapon, a.hp];

for (const id of STAGE_IDS) test(`${id}: a match started mirrored stays mirrored`, () => {
  const g = new Game(1, id);
  g.actors[0].human = false;   // six bots
  for (let r = 0; r < 3; r++) g.actors[3 + r].ai.phase = g.actors[r].ai.phase;   // the one random thing a bot has
  g.start();
  for (let f = 1; f <= SECONDS * 60 && g.state === 'playing'; f++) {
    g.update(1 / 60, {});
    for (let r = 0; r < 3; r++) {
      const blue = g.actors[r], orange = g.actors[3 + r], at = `${g.time.toFixed(2)} s, role ${r}`;
      // (a little float noise: 1200 - x is not always exact)
      assert.ok(Math.hypot(blue.x + orange.x - CONFIG.width, blue.y + orange.y - CONFIG.height) < .01,
        `positions at ${at}`);
      assert.ok(Math.abs(Math.sin(blue.aim - orange.aim)) < .01 && Math.cos(blue.aim - orange.aim) < 0,
        `aims at ${at}`);
      assert.deepEqual(state(blue), state(orange), `state at ${at}`);
    }
    assert.equal(g.scores[0], g.scores[1]);
  }
});
