/* ガン・スプラッシュ 復刻版 — live bridge (ES module).
 * Owns the real match (game.mjs) and implements window.GS.app for the classic ROM scripts in js/*.js.
 * The classic scripts never import modules: they read GS.app (and GS.app.rules).
 *
 * Boot order: js/core.js holds the ROM loop (GS.boot), the launcher's power-on and the hash routes until this
 * module calls GS.installApp(app) (see core.js "boot gate").
 * GS.whenReady(fn) callbacks registered by classic scripts run inside installApp, before the first ROM frame.
 *
 * Screen convention: a screen drives the REAL match only when it was entered with params.live === true
 * (startRound / retry / startDemo below pass it). Without it (MOCK panel, #hash routes with ?mock=1,
 * GS.still for the manual and the launcher) the screens keep their scripted mock data.
 */
import * as rules from './game.mjs';
import { AimAssist } from './aim.mjs';

const { Game, STAGES, LAB_STAGES } = rules;

const GS = window.GS;
if (!GS || typeof GS.installApp !== 'function') throw new Error('[app] js/core.js (boot gate) is not loaded');

// ------------------------------------------------------------------ URL switches (testing)
const query = new URLSearchParams(location.search);
const SEED = query.has('seed') && Number.isFinite(+query.get('seed')) ? Math.trunc(+query.get('seed')) : null; // ?seed=N
const AUTO = query.get('auto') === '1';   // ?auto=1: actor 0 is a bot too (needs game.autopilot, see resetGame)
const newSeed = () => (SEED != null ? SEED : Math.floor(Math.random() * 1e8));
const PLAYERS = query.get('players') === '2' ? 2 : 1;   // ?players=2: rounds start with two players (as the menu's ふたりで あそぶ)
const VERSUS = PLAYERS === 2 && query.get('vs') === '1';   // ?players=2&vs=1: the two as opponents (たいせん), not co-op

const STAGE_IDS = STAGES.map(s => s.id);
const stageNo = id => Math.max(1, STAGE_IDS.indexOf(id) + 1);          // 1..5 (title states stage1..stage5)
// the title demo shows the regular stages only: the special one stays a secret
const DEMO_IDS = STAGES.filter(s => !s.special).map(s => s.id);
const validStage = id => STAGE_IDS.indexOf(id) >= 0;
// ?lab=<id>: an experimental stage (game.mjs LAB_STAGES). The page opens on its card (title.js 'lab': shell.js asks
// showLab, without the start screen), whose あそぶ starts a match on it; retry stays on it and the stage select (pause,
// result) comes back to the card. It is not in the stage select or the unlock order, and its wins are not saved. An id
// that is not a lab stage is ignored (shell.js says so and goes to the title as usual).
const LAB_IDS = LAB_STAGES.map(s => s.id);
const validLab = id => LAB_IDS.indexOf(id) >= 0;
const LAB = validLab(query.get('lab')) ? query.get('lab') : null;

// ------------------------------------------------------------------ stage progress (saved in this browser)
// The stages open in order: at first only the first one, and a win on the last open stage opens the next (a win on
// the fourth opens the special stage, which the stage select keeps secret until then). Saved
// in localStorage (where it cannot be saved, it lasts while the page is open). ?unlock=1 opens every stage for
// playtests and leaves the saved progress as it is.
const UNLOCK_ALL = query.get('unlock') === '1';
let opened = GS.loadProgress(STAGE_IDS.length);   // open stages
let openedNow = null;    // the stage this round's win opened (the result says so)
let newStage = null;     // the same, until the stage select first opens on it
let unveil = null;       // the special stage, once opened, until the stage select has shown it (its static clears)
// Versus has no progress of its own: while the next round is one (app.players 2 and app.versus), every regular stage
// is open; the special stage only as the saved progress has it.
const stageOpen = id => validStage(id) && (UNLOCK_ALL || stageNo(id) <= opened
  || (app.players === 2 && !!app.versus && !STAGES[stageNo(id) - 1].special));
const saveProgress = () => GS.savePrefs(GS.PROGRESS_KEY, { opened });
function openAfter(id) {
  // stageNo reads any other id as stage 1: a lab stage must never open the next stage
  if (UNLOCK_ALL || !validStage(id) || stageNo(id) !== opened || opened >= STAGE_IDS.length) return;
  opened++; saveProgress();
  openedNow = newStage = STAGE_IDS[opened - 1];
  if (STAGES[opened - 1].special) unveil = newStage;
}

const game = new Game(newSeed(), 'tutorial');
const aimAssists = [new AimAssist(), new AimAssist()];   // one per player
let demoStage = -1;
let lastRegular = 'tutorial';   // the regular stage the stage select opens on while the lab stage is selected (ゲームスタート)

// Fresh match on the given stage, for app.players players, two of them as opponents with app.versus (the title demo:
// one player). autopilot: the players' actors are driven by botControl too (demo / ?auto=1; see
// tests/autopilot.test.mjs).
function resetGame(stageId, autopilot) {
  game.reset(newSeed(), stageId, app.demo ? 1 : app.players, !app.demo && app.versus);
  game.autopilot = !!autopilot;
  for (const a of aimAssists) a.reset();
  app.countdown = -1;
  app.round++;
  app.recorded = false;
  openedNow = null;
}
// startRound / retry / startDemo: a fresh match on the stage, then the play screen (countdown; the title demo:
// demo) with params.live. The title demo always runs on autopilot; a normal round only with ?auto=1.
function startLiveMatch(stageId, demo) {
  app.demo = demo;
  resetGame(stageId, demo || AUTO);
  GS.go('play', demo ? 'demo' : 'countdown', { live: true });
}
// showLab / toStageSelect: an idle match on the lab stage, then its card (title.js 'lab')
function goLabCard() {
  resetGame(LAB, false);
  GS.go('title', 'lab', { fade: true });
}

const app = {
  live: true,
  game,                         // the Game instance (screens only read it)
  rules,                        // game.mjs module namespace: CONFIG, STAGES, WEAPONS, ZONE, OBSTACLES, puddleOutline, ...
  aimAssist: aimAssists[0],     // aim.mjs AimAssist for touch / stick aiming (play.js passes scale = CSS px per world unit)
  aimAssists,                   // every player's (two players: the second's too)
  players: PLAYERS,             // 1, or 2: how many play the next round (title.js sets it; game.players has the match's)
  versus: VERSUS,               // two players: the next round is a versus match, not co-op (game.versus has the match's)
  selectedStage: 'tutorial',    // 'tutorial' | 'lanes' | 'alleys' | 'maze' | 'special', or a lab stage's id
  // Results of this run (not saved). record: 'win' | 'lose' | 'draw' of each one-player or co-op round; vs: the versus
  // rounds so far, those 1P won, those 2P won and the draws.
  session: { record: [], vs: { p1: 0, p2: 0, draw: 0 } },
  round: 0,                     // ++ on every reset of the match (see resetGame)
  recorded: false,              // session already has this round
  countdown: -1,                // seconds left in 3-2-1-GO, -1 = none. The play screen keeps it current.
  demo: false,                  // the current match is the title demo (actor 0 is a bot)
  auto: AUTO,
  seed: SEED,
  stageNo,
  labStage: LAB,                // the page's lab stage id (?lab=<id>), or null

  // ステージ選択「しゅつげき」, the lab card's あそぶ -> play countdown -> real match
  startRound(stageId) {
    if (validStage(stageId) || (LAB && stageId === LAB)) app.selectedStage = stageId;
    // js/play.js (live path): 3-2-1-GO, game.start() at GO, game.update(1/60, input) in its fixed 60 fps update,
    // then the decision banner, recordResult() and result/<outcome>-1 with params.live.
    startLiveMatch(app.selectedStage, false);
  },
  // R / pause「やりなおす」/ result「もういちど」: same stage at once, no confirmation
  retry() {
    startLiveMatch(app.selectedStage, false);
  },
  // pause「ステージ選択」/ result menu: stage select showing the selected stage (or the one a win just opened); after a
  // match on the lab stage, its card
  toStageSelect() {
    app.demo = false;
    if (LAB && app.selectedStage === LAB) { goLabCard(); return; }
    const id = app.stageToShow();
    resetGame(id, false);
    GS.go('title', 'stage' + stageNo(id), { fade: true });
  },
  // Stage progress. stageOpen(id): the stage can be played. stageToShow(): the stage the stage select opens on, the
  // one a win opened (once; it becomes the selected stage) or else the selected one. resetProgress(): settings
  // 「ステージの進みぐあいを最初にもどす」, only the first stage open again.
  stageOpen,
  stageToShow() {
    if (newStage) { app.selectedStage = newStage; newStage = null; }
    if (!validStage(app.selectedStage)) app.selectedStage = lastRegular;
    return app.selectedStage;
  },
  resetProgress() {
    opened = 1; newStage = null; unveil = null;
    saveProgress();
  },
  // The way into the ?lab=<id> stage as the page starts: its card (title.js 'lab'), the lab stage selected. false when
  // the page has no lab stage.
  showLab() {
    if (!LAB) return false;
    if (validStage(app.selectedStage)) lastRegular = app.selectedStage;   // the stage select comes back to it
    app.selectedStage = LAB;
    goLabCard();
    return true;
  },
  // title.js: true once, when the stage select first shows the special stage after the win that opened it
  takeUnveil(id) {
    if (!id || unveil !== id) return false;
    unveil = null;
    return true;
  },
  // result menu「タイトルへ」, end of the demo: the title with the intro already finished
  toTitle() {
    app.demo = false;
    GS.go('title', 'title', { complete: true });
  },
  // title idle 1200f -> demo match (actor 0 is a bot too); any input -> endDemo()
  startDemo() {
    demoStage = (demoStage + 1) % DEMO_IDS.length;   // the demo walks through the stages in order
    // play/demo (live): game.start() at once, DEMO PLAY + tips; any input, the decision or 30 s -> 32f fade-out
    // -> endDemo(). Demo matches are never recorded.
    startLiveMatch(DEMO_IDS[demoStage], true);
  },
  endDemo() {
    app.abandonRound();
    app.toTitle();
  },
  // Drop the match on hand (countdown, play, demo) for an idle one on the selected stage: Game 'ready',
  // countdown -1, demo off. Every way to the title runs it (see "leaving for the title" below).
  abandonRound() {
    app.demo = false;
    resetGame(app.selectedStage, false);
  },
  openManual(page) { GS.shell.openManual(page); },
  // Store this round's outcome once (call when the decided match hands over to the result screen); a win may open
  // the next stage, unless a bot played it (?auto=1: a link must not be able to change what is saved). A versus round
  // counts in session.vs only: it is not the one player's result, and it opens no stage. Demo matches are never
  // recorded. Returns 'win' | 'lose' | 'draw' (blue's, so 1P's in versus) | null.
  recordResult() {
    if (game.state !== 'ended') return null;
    const r = outcome();
    if (!app.recorded && !app.demo) {
      app.recorded = true;
      if (game.versus) app.session.vs[r === 'win' ? 'p1' : r === 'lose' ? 'p2' : 'draw']++;
      else {
        app.session.record.push(r);
        if (r === 'win' && game.stage && !game.autopilot) openAfter(game.stage.id);
      }
    }
    return r;
  },
  // Numbers of the decided match. result.js reads only this. Plain values, world units / seconds.
  resultSnapshot() {
    const st = game.stage;
    return {
      stage: { id: st ? st.id : null, name: st ? st.name : '', level: st ? st.level : '' },
      players: game.players,
      versus: game.versus,
      winner: game.winner,
      reason: game.reason,
      time: game.time,
      scores: [game.scores[0], game.scores[1]],
      actors: game.actors.map(a => ({ id: a.id, name: a.name, team: a.team, human: a.human, alive: a.alive, water: a.water,
        stats: { shots: a.stats.shots, weakShots: a.stats.weakShots, hits: a.stats.hits, kills: a.stats.kills,
          refilled: a.stats.refilled, capture: a.stats.capture } })),
      // initial = used + discarded + Σ water of the living + remaining (game.mjs conservation; dead actors hold 0)
      water: { used: game.usedWater, discarded: game.discardedWater, remaining: game.remainingWater(), initial: game.initialTotalWater },
      opened: openedNow,   // the stage id this win opened, or null
      tally: { ...app.session.vs },   // versus: the rounds 1P won, 2P won and the draws (this one too, once recorded)
    };
  },
};
const outcome = () => (game.winner === null ? 'draw' : game.winner === 0 ? 'win' : 'lose');

// ------------------------------------------------------------------ leaving for the title
// The app's own routes (toStageSelect, endDemo) reset the match before they go to the title. Others do not know
// GS.app: settings「タイトル画面からリスタート」 (shell.js reset -> goTitle -> GS.go('title', 'boot')), the start screen's
// あそぶ (shell.js powerOn -> enterGame -> goTitle; also after settings「スタート画面にもどる」, and for the package page's
// ?power=1; with ?lab=<id> enterGame asks showLab instead, which resets the match itself), a #title
// route with ?mock=1. So any GS.go to the title that leaves a match half-run (3-2-1, playing, the demo) drops
// it first, and Game, GS.app and window.mizutamari.snapshot() no longer report the abandoned round. A decided match
// ('ended') stays as it was (result -> toTitle).
const screenGo = GS.go;
GS.go = function (id) {
  if (id === 'title' && (app.countdown >= 0 || app.demo || game.state === 'playing')) app.abandonRound();
  return screenGo.apply(this, arguments);
};

// ------------------------------------------------------------------ zoom lock (phones)
// Locked while a match is on screen (countdown / play / spectate), released in pause, demo, end, overlays.
const viewportMeta = document.querySelector('meta[name="viewport"]');
const normalViewport = viewportMeta ? viewportMeta.content : '';
let zoomLocked = false;
function shouldLockZoom() {
  const c = GS.current;
  if (c.id !== 'play' || GS.state.manualOpen || GS.state.settingsOpen || GS.state.bootOpen) return false;
  const st = String(c.state || '');
  return st !== 'pause' && st !== 'demo' && st.indexOf('end') !== 0;
}
function syncZoomLock() {
  const locked = shouldLockZoom();
  if (zoomLocked === locked) return;
  zoomLocked = locked;
  document.documentElement.classList.toggle('zoom-locked', locked);
  if (viewportMeta) viewportMeta.content = locked ? normalViewport + ', maximum-scale=1, user-scalable=no' : normalViewport;
}
for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(type, e => { if (shouldLockZoom()) e.preventDefault(); }, { passive: false });
}
document.addEventListener('touchmove', e => { if (shouldLockZoom() && e.touches.length > 1) e.preventDefault(); }, { passive: false });
window.addEventListener('wheel', e => { if (shouldLockZoom() && (e.ctrlKey || e.metaKey)) e.preventDefault(); }, { passive: false });
window.addEventListener('keydown', e => {
  if (shouldLockZoom() && (e.ctrlKey || e.metaKey) &&
    (['+', '-', '=', '0'].includes(e.key) || ['Equal', 'Minus', 'Digit0', 'NumpadAdd', 'NumpadSubtract', 'Numpad0'].includes(e.code))) e.preventDefault();
}, { capture: true });
(function zoomLoop() { syncZoomLock(); requestAnimationFrame(zoomLoop); })();

// ------------------------------------------------------------------ diagnostics
// Read-only state for reproducible playtest reports and browser diagnostics.
window.mizutamari = Object.freeze({ snapshot: () => {
  const c = GS.current;
  const inPlay = c.id === 'play';
  return {
    stage: game.stage?.id, difficulty: game.stage?.difficulty, lab: validLab(game.stage?.id), players: game.players, versus: game.versus,
    state: game.state, paused: inPlay && (c.state === 'pause' || !!GS.state.manualOpen || !!GS.state.settingsOpen || !!GS.state.bootOpen),
    countdown: app.countdown, time: game.time, scores: [...game.scores], winner: game.winner, reason: game.reason,
    finaleEndsAt: game.finaleEndsAt, remainingTime: game.remainingTime(),
    zoneOwner: game.zoneOwner, contested: game.contested,
    water: game.remainingWater(),
    actors: game.actors.map(a => ({
      id: a.id, team: a.team, human: a.human, x: a.x, y: a.y, hp: a.hp, water: a.water, alive: a.alive,
      aiMode: a.human ? null : a.ai.mode, aiDuty: a.human ? null : a.ai.duty, aimTime: a.human ? 0 : a.ai.aimTime,
      goal: a.ai.goal?.id ?? null, tapId: a.tapId, recoil: a.recoil, charge: a.charge, chargeAim: a.chargeAim,
      weapon: a.weapon, cooldowns: { ...a.weaponCooldowns }, stats: { ...a.stats },
    })),
    taps: game.taps.map(t => ({ ...t })),
    puddles: game.puddles.map(p => ({ id: p.id, water: p.water })),
  };
} });

GS.installApp(app);
