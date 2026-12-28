/* ガン・スプラッシュ 復刻版 — play screen
 * Two paths share every drawing function:
 *  - MOCK (MOCK panel, #hash, GS.still for the manual / launcher): no game logic runs. A small deterministic
 *    scene simulation ("sim") plays a 480f script on stage 1 with GS.MOCK.play data. Inputs only
 *    change the aim, the weapon, pause and R (restart). still() pre-rolls a fresh sim, so stills equal the frames
 *    the running scene shows. Runtime state: `mock`.
 *  - LIVE (params.live from GS.app.startRound / retry / startDemo; see "LIVE" near the end): the real match of
 *    game.mjs (GS.app.game) is updated in this screen's fixed 60 fps step and shown through a view object with
 *    the sim's shape (v.real = true). Runtime state: `real`.
 * In this file "live" always means the real match; the mock's field scenes are FIELD_STATES.
 *
 * Coordinates: world / 3 = map px (400x240). Screen = (mx - cam.x, my - cam.y + 32). Field rows y32-190.
 * Versus (live, v.views): the field is drawn twice, 1P's view in rows y32-109 and 2P's in y113-190, each from its own
 * camera (inView).
 * Layers: bg1 = ground (wet and dark in the rain), zone, pumps, sliding doors / bg2 = the sea (a tide), puddles, rain
 * rings (fx.wave rows 32-190) / obj = a tide's waves, rain, lightning marks, actors, shots, effects, bolts, aim, edge
 * marks, tide marks / hud = top band, bottom band, message window, overlays.
 */
(function () {
  'use strict';
  const GS = window.GS;
  const R = Math.round, F = Math.floor;
  const STAGE = 'tutorial', SC = 1 / 3, LOOP = 480;
  const FY0 = 32, FY1 = 190;
  // The rows the field is drawn to (y0-y1), those its edge marks keep to (in0-in1), and how far above and below it (far)
  // they show the enemies of team: the whole field, or one of versus' two views (few rows; their marks keep clear of the
  // message bar between them; makeView adds the rest). port: the one in use, see inView.
  const FIELD = { y0: FY0, y1: FY1, in0: FY0 + 8, in1: FY1 - 8, far: 40, team: 'blue' };
  const VS_VIEWS = [{ y0: FY0, y1: 109, in0: FY0 + 8, in1: 98, far: 80 }, { y0: 113, y1: FY1, in0: 125, in1: FY1 - 8, far: 80 }];
  let port = FIELD;
  const PL_TAG = ['1P', '2P'], PL_SET = ['H7', 'H8'], PL_COL = ['self', 'self2'];   // two players: a player's tag and its colours
  const BV = 470 / 3 / 60;                                   // shot speed, map px per frame
  const WEAP = ['normal', 'splash', 'long'];
  const WEAPON_LABEL = { normal: 'NORMAL', splash: 'SPLASH', long: 'LONG' };   // HUD / pause weapon names
  const COST = { normal: 5, splash: 15, long: 25 };
  const RANGE = { normal: 120, splash: 40, long: 466, weak: 60 };   // map px (world / 3)
  const SPLASH = { pellets: 5, spread: 0.56 };               // the splash volley (spread in rad), as game.mjs WEAPONS
  const LONG_WAIT0 = 564;                                    // 9.4 s left on YOU's long barrel
  // mock states that show the running field scene; pause and end-* have their own handlers
  const FIELD_STATES = ['countdown', 'normal', 'contest', 'lowhp', 'finale', 'spectate', 'demo'];
  const PAUSABLE = ['countdown', 'normal', 'contest', 'lowhp', 'finale', 'spectate'];
  const ENDS = ['end-final', 'end-set', 'end-timeup', 'end-draw'];
  // message priority: finale > own KO or struck > the sky, the cake, the sheep > the lightning tip > capture change > low
  // HP, a wave coming > other KO > dry > 15 s left
  const MPRIO = { start: 9, finale: 8, self: 7, sky: 6.5, cake: 6.5, face: 6.5, bolt: 6.4, capture: 6, lowhp: 5, tide: 5, item: 4, ko: 4, dry: 3, left15: 2, tip: 1, sand: 1, door: 1, long: 1, gate: 1, spring: 1, rain: 1, part: 1 };
  const DOOR_OPEN = 5, DOOR_SHUT = 8;                 // the frames a sliding door takes to open and to shut
  // items (the special stage): sprite palette per kind; an item effect shows while it lasts, blinking in its last 1.5 s
  const ITEM_PAL = { dash: 'danger', nozzle: 'gold', coat: 'self', endless: 'blue', bucket: 'blue', heal: 'neutral' };
  const buffShown = (t, f) => t > 0 && (t > 1.5 || GS.blink(f, 4, 4));
  const WOB = [0, 0.09, -0.07, 0.13, -0.11, 0.04, -0.14, 0.08];   // YOU's shot spread pattern (rad)
  const AO_SPLASH = [45, 200, 380];                          // アオ fires; the f45 volley lands on カイ at f60
  // Countdown frames (both paths). The iris opens over f0-23 (reduced motion: a 16f fade-in) and the window over
  // f24-29. CD_COUNT: the 3 appears, then one number every 60f, each with a beep (CD_BEEPS). CD_GO: GO!, the timer
  // starts (live: game.start()). CD_MSG: the countdown window is gone and the start message opens (in versus at
  // CD_END; mock: the scripted match starts, BLUE captures). CD_END: the GO! banner and the overlay are gone.
  const CD_COUNT = 30, CD_GO = 210, CD_MSG = 216, CD_END = 255;
  const CD_BEEPS = [CD_COUNT, CD_COUNT + 60, CD_COUNT + 120];   // 3, 2, 1
  // co-op, before GO: the upper one stands this far under the field view's top edge, clear of the countdown window
  const CD_UNDER = 90;
  // hit stop lengths in frames (see hitStop): a hit YOU lands or takes, YOU's long-barrel shot, a KO
  const STOP_HIT = 2, STOP_LONG = 3, STOP_KO = 4;
  const CAM_MAX = { x: 144, y: 81 };                         // camera limits: the 400x240 map minus the 256x159 field view
  // Versus: a view's camera keeps its player on row `row` of its 78, or up to `lead` rows off it to show more of where
  // they aim (eased to within `hold`), and never outside the rows `keep`, where the tag and the HP bar still show.
  // Before GO: CD_ROWS (1P, 2P), clear of the countdown window between them.
  const VS_CAM = { row: 42, lead: 16, hold: 4, keep: [21, 64], max: { x: CAM_MAX.x, y: 162 } };
  const CD_ROWS = [22, 58];

  const Z = () => ({ x: GS.ZONE.x * SC, y: GS.ZONE.y * SC, r: R(GS.ZONE.r * SC) });
  const pidx = dir => GS.poolByDir(STAGE, dir);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  // =====================================================================
  // simulation
  // =====================================================================
  function baseActors() {
    const N = GS.MOCK.play.normal, st = GS.stage(STAGE), sd = GS.PUMP_LAYOUT.stand;
    return N.actors.map(a => {
      const o = {
        id: a.id, team: a.team, self: !!a.self, x: a.x * SC, y: a.y * SC,
        hp: a.hp, water: a.water, weapon: a.weapon, pose: a.pose, faceLeft: !!a.faceLeft,
        alive: a.alive !== false, act: a.act, dir: a.faceLeft ? 8 : 0, ang: a.faceLeft ? Math.PI : 0,
        flashT: 0, lastFlash: -99, hpBarT: 0, charge: 0, locked: false, aimA: null, recoil: 0,
        ko: -1, moving: false, gcool: 0, gcoolTotal: 0, vulnerable: false, gold: false, assistId: -1, lockF: 0,
        cool: { normal: 0, splash: 0, long: 0 }, coolT: { normal: 12, splash: 48, long: 900 },   // waits, as the live view keeps them
      };
      if (a.act === 'pump') { const tp = st.taps[a.pump || 0]; o.pumpIdx = a.pump || 0; o.x = tp.x * SC + sd[0]; o.y = tp.y * SC + sd[1]; }
      o.hx = o.x; o.hy = o.y;
      return o;
    });
  }

  function makeSim(kind) {
    const N = GS.MOCK.play.normal, M = GS.MOCK.play, st = GS.stage(STAGE), A = baseActors(), you = A[0];
    const s = {
      kind, f: -1, actors: A, pl: [you], bullets: [], parts: [], beams: [], ev: [],
      cam: { x: N.camera.x, y: N.camera.y }, zone: N.zone, x2: N.attackX2, capturing: 'blue',
      // start: frame the 480f script loop starts; running: false (end-*) stops the script and the scene clock
      time0: N.time, cap0: { blue: N.capture.blue, orange: N.capture.orange }, start: 0, running: true,
      pools: st.pools.map(() => null), pumps: st.taps.map(() => null), msg: { q: [], cur: null },
      weapon: 0, hudId: 0, label: null, follow: null, timeFix: null, capFix: null, noDry: false,
      glint: { normal: 0, splash: 0, long: 0 }, lastWait: { normal: 0, splash: 0, long: 0 },
      hpShown: 0, userAim: null, shotN: 0, wedge: null, dryAt: st.pools.map(() => -1), koQueue: [],
      stop: 0,                                   // hit stop: frames the runtime holds the sim still (see hitStop)
    };
    N.pools.forEach(p => { s.pools[pidx(p.dir)] = { level: p.level, water: p.water, capacity: p.capacity, level0: p.level, water0: p.water }; });
    N.pumps.forEach(p => { s.pumps[pidx(p.dir)] = { level: p.level, water: p.water, operating: false, footOn: false }; });
    you.cool.long = LONG_WAIT0;
    switch (kind) {
      case 'countdown':
        s.start = CD_MSG; s.time0 = 90; s.cap0 = { blue: 0, orange: 0 }; s.zone = 'neutral'; s.x2 = null; s.capturing = null; s.noDry = true;
        A.forEach(a => { a.hp = 100; a.water = 50; a.alive = true; if (a.pose === 'down') a.pose = 'field'; });
        A[2].pose = 'field'; A[2].preMatch = true;
        s.pools.forEach((p, i) => { const c = st.pools[i]; p.water = p.water0 = c.initial; p.level = p.level0 = GS.poolLevel(c.initial, c.capacity); });
        s.pumps.forEach(p => { p.level = 4; p.water = 100; });
        you.cool.long = 0;
        break;
      case 'contest': {
        const kai = A[3]; kai.x = kai.hx = 650 * SC; kai.y = kai.hy = 372 * SC; kai.still = true;
        s.zone = 'contest'; s.x2 = null; s.capturing = null;
        break;
      }
      case 'lowhp':
        you.x = you.hx = 560 * SC; you.y = you.hy = 380 * SC; you.hp = M.lowhp.self.hp;
        s.hitIntro = true;
        break;
      case 'finale': {
        const F_ = M.finale;
        s.time0 = F_.time; s.noDry = true;
        s.pools.forEach(p => { p.level = p.level0 = 0; p.water = p.water0 = 0; });
        s.pumps.forEach(p => { p.level = 0; p.water = 0; });
        A.forEach(a => { if (F_.waters[a.id] != null) a.water = F_.waters[a.id]; });
        A[2].pose = 'field'; A[2].act = null;
        A[3].approach = { x: 640 * SC, y: 345 * SC };
        A[5].approach = { x: 760 * SC, y: 330 * SC };
        break;
      }
      case 'spectate':
        s.koQueue.push({ f: 0, id: 0 });
        s.hudId = s.follow = M.spectate.follow; s.label = 'WATCH ' + GS.NAME8[s.follow];   // as pickFollow (live)
        break;
    }
    s.hpShown = A[s.hudId].hp;
    if (s.hitIntro) s.hpShown = 14;              // lowhp opens with a hit: 14 -> 6 (weak shot x2 in the zone)
    poseAll(s);
    return s;
  }

  // end-* field: the normal scene frozen with the final numbers
  function makeEndSim(kind) {
    const s = makeSim('normal');
    s.kind = kind; s.running = false;           // no script: the pumps stay idle, the clock holds
    s.endE = endInfo(MOCK_END[kind]);
    const A = s.actors;
    const down = a => { a.alive = false; a.pose = 'down'; a.charge = 0; };
    // ミオ fell next to her pump and レン is down; ナギ goes down in end-set / end-final only
    down(A[2]); down(A[4]);
    const kai = A[3];
    if (kind === 'end-set') { s.timeFix = 28; s.capFix = { blue: 30.0, orange: 11.2 }; down(A[5]); }
    if (kind === 'end-final') { s.timeFix = 35; s.capFix = { blue: 22.6, orange: 11.2 }; down(A[5]); s.koQueue.push({ f: 0, id: 3 }); kai.alive = true; }
    if (kind === 'end-timeup' || kind === 'end-draw') {
      kai.x = kai.hx = 650 * SC; kai.y = kai.hy = 372 * SC;
      s.zone = 'contest'; s.x2 = null; s.capturing = null; s.timeFix = 0;
      s.capFix = kind === 'end-timeup' ? { blue: 18.6, orange: 25.0 } : { blue: 17.5, orange: 17.5 };
      A[5].water = 0;
    }
    poseAll(s);
    return s;
  }

  function preroll(kind, frames) {
    const s = ENDS.indexOf(kind) >= 0 ? makeEndSim(kind) : makeSim(kind);
    for (let i = 0; i <= frames; i++) advance(s);
    return s;
  }

  const hudActor = s => s.actors[s.hudId];
  const beforeGo = s => s.kind === 'countdown' && s.f < CD_GO;
  function loopF(s, f) { return s.running && f >= s.start ? (f - s.start) % LOOP : -1; }
  function timeAt(s, f) {
    if (s.real) return s.remaining;             // live view (see LIVE below): the Game's remaining seconds
    if (s.timeFix != null) return s.timeFix;
    if (s.kind === 'countdown') return f < CD_GO ? 90 : Math.max(0.01, 90 - (f - CD_GO) / 60);
    const lf = Math.max(0, loopF(s, f));
    return s.time0 - lf / 60;
  }
  function capAt(s, f, team) {
    if (s.real) return s.scores[team === 'blue' ? 0 : 1];
    if (s.capFix) return s.capFix[team];
    if (s.kind === 'countdown') return team === 'blue' && f >= CD_MSG ? Math.min(29.9, (f - CD_MSG) / 60) : 0;
    const lf = Math.max(0, loopF(s, f));
    return s.cap0[team] + (s.capturing === team ? lf / 60 : 0);
  }
  const shownTime = s => Math.max(0, Math.ceil(timeAt(s, Math.max(0, s.f)) - 1e-9));

  function pushMsg(s, kind, text, tone, extra) {
    const q = s.msg.q, m = Object.assign({ kind, text, tone: tone || 'std', dur: 90, prio: MPRIO[kind] || 0 }, extra || {});
    const i = q.findIndex(x => x.kind === kind); if (i >= 0) q.splice(i, 1);
    q.push(m);
    q.sort((a, b) => b.prio - a.prio);
    while (q.length > 3) q.pop();
  }
  const MSG_SHORT = 45;
  function msgStep(s) {
    const M = s.msg;
    if (M.cur) { M.cur.t++; if (M.cur.t >= M.cur.dur + 12) M.cur = null; }
    // a line true only until a frame (until: a wave coming) is dropped if it is still waiting then; shown, it closes
    // by then (shortened), and one that would be up for less than MSG_SHORT frames is dropped as well
    for (let i = M.q.length - 1; i >= 0; i--) if (M.q[i].until != null && s.f >= M.q[i].until) M.q.splice(i, 1);
    while (!M.cur && M.q.length) {
      const m = M.q.shift();
      if (m.until != null && (m.dur = Math.min(m.dur, m.until - s.f - 12)) < MSG_SHORT) continue;
      M.cur = Object.assign(m, { t: 0 });
      s.ev.push({ say: M.cur.text, tone: M.cur.tone });
      s.ev.push({ sfx: 'msg' });
      if (M.cur.sfx) s.ev.push({ sfx: M.cur.sfx });
    }
  }

  function aimPoint(s) {
    if (s.userAim) return s.userAim;
    const kai = s.actors[3];
    if (kai.alive) return { x: kai.x, y: kai.y };
    return { x: s.actors[0].x + 40, y: s.actors[0].y };
  }
  // touch aim assist: the visible enemy nearest to the aim point, within 48px
  function assistTarget(s) {
    const p = aimPoint(s); let best = null, bd = 48;
    for (const a of s.actors) {
      if (!a.alive || a.team === 'blue') continue;
      const [sx, sy] = scr(s, a.x, a.y); if (!onScreen(sx, sy)) continue;
      const d = Math.hypot(a.x - p.x, a.y - p.y); if (d < bd) { bd = d; best = a; }
    }
    return best;
  }
  function muzzle(a, ang) {
    const Lo = GS.ACTOR_LAYOUT, r = Lo.gunR + 3;
    return { x: a.x + Math.cos(ang) * r, y: a.y + Lo.gunDy + Math.sin(ang) * r };
  }
  // a sound's pan by where it shows (versus: in the view that shows it, the middle of the two for both or neither)
  function panOf(s, x, y) {
    const all = eachView(s, () => ({ pan: clamp((x - s.cam.x - 128) / 128, -1, 1), on: nearView(s, x, y, 0) }));
    const on = all.filter(p => p.on), heard = on.length ? on : all;
    return heard.reduce((n, p) => n + p.pan, 0) / heard.length;
  }
  function shoot(s, a, ang, type, opts) {
    opts = opts || {};
    const m = muzzle(a, ang), n = type === 'splash' ? SPLASH.pellets : 1, life = Math.ceil(RANGE[type] / BV);
    const gold = type !== 'weak' && s.x2 === a.team;
    for (let i = 0; i < n; i++) {
      const aa = n > 1 ? ang + (i / (n - 1) - 0.5) * SPLASH.spread : ang;
      s.bullets.push({ x: m.x, y: m.y, vx: Math.cos(aa) * BV, vy: Math.sin(aa) * BV, life, type, team: a.team, gold, owner: a.id });
    }
    if (opts.sound) s.ev.push({ sfx: type === 'normal' ? 'shotN' : type === 'splash' ? 'shotS' : 'shotW', pan: panOf(s, a.x) });
  }
  // hit stop (STOP_HIT / STOP_LONG / STOP_KO): the runtime (updateMockField / updateRealPlay) skips the frame step
  // while s.stop > 0, so the whole scene (timer, blinks, messages) holds on the hit frame. Omitted with reduced motion.
  function hitStop(s, n) { if (!GS.state.reduced) s.stop = Math.max(s.stop, n); }
  // KO burst, shared by both paths (s = sim or live view): a.ko = now (drawActors blinks the actor out from there),
  // 8 splashes, SPLASH OUT! and the KO sound
  function koBurst(s, a) {
    a.ko = s.f;
    for (let i = 0; i < 8; i++) {
      const an = (i / 8) * Math.PI * 2;
      s.parts.push({ type: 'splash', x: a.x, y: a.y, vx: Math.cos(an) * 0.5, vy: Math.sin(an) * 0.5, t0: s.f, dur: 24 });
    }
    s.parts.push({ type: 'out', x: a.x, y: a.y - 12, t0: s.f, dur: 32 });
    s.ev.push({ sfx: 'ko', pan: panOf(s, a.x, a.y) });
  }
  // a hit on t at (x, y), both paths: white flash 2f (not again within 12f), the HP bar for 40f and a spark
  function markHit(s, t, x, y) {
    if (s.f - t.lastFlash >= 12) { t.flashT = 2; t.lastFlash = s.f; }
    t.hpBarT = 40;
    s.parts.push({ type: 'spark', x, y, t0: s.f, dur: 8 });
  }
  function koActor(s, a) {
    a.alive = false; a.charge = 0; a.locked = false;
    hitStop(s, STOP_KO);
    koBurst(s, a);
  }
  function hit(s, b, t) {
    markHit(s, t, b.x, b.y);
    if (b.owner === 0 || t.id === 0) hitStop(s, STOP_HIT);   // hits YOU lands or takes; CPU-vs-CPU hits do not stop the game
    if (b.owner === 0) {
      let dmg = b.type === 'weak' ? 4 : 6;
      if (b.gold) dmg *= 2;
      if (t.vulnerable) dmg *= 2;
      s.parts.push({ type: 'num', x: t.x, y: t.y - 10, t0: s.f, dur: 24, text: String(dmg), gold: b.gold });
      s.ev.push({ sfx: 'hit', pan: panOf(s, t.x) });
    }
  }

  function loopReset(s) {
    s.pools.forEach(p => { p.level = p.level0; p.water = p.water0; });
    s.dryAt.fill(-1);
    if (s.kind !== 'countdown') s.actors[0].cool.long = LONG_WAIT0;
  }

  function fireYou(s) {
    const you = s.actors[0], w = WEAP[s.weapon];
    if (!you.alive || you.pose !== 'field') return;
    if (Math.max(you.gcool, you.cool[w]) > 0) return;
    const p = aimPoint(s), base = Math.atan2(p.y - you.y - GS.ACTOR_LAYOUT.gunDy, p.x - you.x);
    const ang = base + WOB[s.shotN % 8] * (s.userAim ? 0.5 : 1);
    if (you.water >= COST[w]) {
      if (w !== 'normal') return;                 // the mock only auto-fires the normal gun
      shoot(s, you, ang, 'normal', { sound: true }); you.gcool = you.gcoolTotal = 12; you.cool.normal = 12;
    } else {
      shoot(s, you, ang, 'weak', { sound: true }); you.gcool = you.gcoolTotal = 36;
    }
    s.shotN++;
  }

  function script(s, lf) {
    const A = s.actors, you = A[0], ao = A[1], mio = A[2], kai = A[3], nagi = A[5], k = s.kind;
    if (lf === 0) loopReset(s);
    // ---- messages (the live match's lines, TXT)
    if (k === 'demo') { if (lf % 120 === 0) pushMsg(s, 'tip', TXT.demo[(lf / 120) % 4], 'std'); }
    else if (lf === 0) {
      if (k === 'normal') pushMsg(s, 'capture', TXT.blue, 'blue', { sfx: 'capture' });
      if (k === 'contest') pushMsg(s, 'capture', TXT.contest, 'std');
      if (k === 'lowhp') pushMsg(s, 'lowhp', TXT.hp6, 'danger');
      // the seconds are the real remaining time (game.mjs: min(15, remaining)), so TIME 12 says のこり12秒
      if (k === 'finale') pushMsg(s, 'finale', TXT.finale(Math.ceil(timeAt(s, s.f) - 1e-9)), 'danger', { dur: 180, sfx: 'buzz' });
      if (k === 'spectate') pushMsg(s, 'self', TXT.selfDown, 'danger');
      if (k === 'countdown' && s.f === s.start) { pushMsg(s, 'start', TXT.start, 'std'); pushMsg(s, 'capture', TXT.blue, 'blue', { sfx: 'capture' }); }
    }
    if (k === 'finale' && lf === 12) s.ev.push({ sfx: 'buzz' });
    if (!s.noDry && lf === 300) {
      const i = pidx('北'); s.pools[i].level = 0; s.pools[i].water = 0; s.dryAt[i] = s.f;
      if (k !== 'demo') pushMsg(s, 'dry', TXT.dry('北'), 'std', { sfx: 'dry' });
    }
    if (s.capturing === 'blue' && k !== 'demo' && capAt(s, s.f - 1, 'blue') < 25 && capAt(s, s.f, 'blue') >= 25) pushMsg(s, 'capture', TXT.blue25, 'blue');
    if (k === 'lowhp' && lf % 51 === 0) s.ev.push({ sfx: 'heart' });
    if (k === 'finale') {
      const t0 = Math.ceil(timeAt(s, s.f - 1) - 1e-9), t1 = Math.ceil(timeAt(s, s.f) - 1e-9);
      if (t1 !== t0 && t1 <= 10) s.ev.push({ sfx: 'tick10' });
    }
    // ---- YOU
    if (k !== 'spectate') fireYou(s);
    // ---- アオ: splash on カイ (weak shots when the tank is short)
    if (ao.alive && kai.alive) {
      const ang = Math.atan2(kai.y - ao.y - GS.ACTOR_LAYOUT.gunDy, kai.x - ao.x);
      if (ao.water >= COST.splash) { if (AO_SPLASH.indexOf(lf) >= 0) { shoot(s, ao, ang, 'splash', { sound: true }); ao.gcool = ao.gcoolTotal = 48; } }
      else if (lf % 36 === 18) { shoot(s, ao, ang, 'weak'); ao.gcool = ao.gcoolTotal = 36; }
    }
    // ---- ミオ: pumping the west pump
    if (mio.alive && mio.act === 'pump' && !mio.preMatch) {
      mio.pose = 'pump';
      const pm = s.pumps[mio.pumpIdx]; pm.operating = pm.level > 0; pm.footOn = pm.level > 0;
    }
    // ---- カイ: advancing on the zone, weak shots at アオ
    if (kai.alive) {
      if (kai.approach) { const p = lf / LOOP; kai.x = kai.hx + (kai.approach.x - kai.hx) * p; kai.y = kai.hy + (kai.approach.y - kai.hy) * p; kai.moving = true; }
      else if (!kai.still) { const p = lf < 240 ? lf / 240 : (480 - lf) / 240; kai.x = kai.hx - 12 * p; kai.moving = true; }
      if (lf % 36 === 10 && ao.alive) {
        const ang = Math.atan2(ao.y - kai.y - GS.ACTOR_LAYOUT.gunDy, ao.x - kai.x);
        shoot(s, kai, ang, kai.water >= COST.normal ? 'normal' : 'weak'); kai.gcool = kai.gcoolTotal = 36;
      }
    }
    // ---- ナギ: off screen, long-barrel charge f120-167 (locked from f156), shot at f168
    if (nagi.alive) {
      if (nagi.approach) {
        const p = lf / LOOP; nagi.x = nagi.hx + (nagi.approach.x - nagi.hx) * p; nagi.y = nagi.hy + (nagi.approach.y - nagi.hy) * p; nagi.moving = true;
        if (lf % 36 === 28 && ao.alive && Math.hypot(ao.x - nagi.x, ao.y - nagi.y) < RANGE.weak) shoot(s, nagi, Math.atan2(ao.y - nagi.y, ao.x - nagi.x), 'weak');
      } else if (nagi.water >= COST.long) {
        if (lf >= 120 && lf <= 167) {
          nagi.charge = 1 + Math.min(3, F((lf - 120) / 12));
          if (lf < 156 || nagi.aimA == null) nagi.aimA = Math.atan2(ao.y - 9 - nagi.y, ao.x - nagi.x);
          nagi.locked = lf >= 156;
        } else if (lf === 168) {
          const m = muzzle(nagi, nagi.aimA);
          s.beams.push({ x0: m.x, y0: m.y, x1: m.x + Math.cos(nagi.aimA) * RANGE.long, y1: m.y + Math.sin(nagi.aimA) * RANGE.long, t0: s.f, dur: 14 });
          s.ev.push({ sfx: 'shotL', pan: 1 }); s.ev.push({ shake: [2, 4] });
          nagi.charge = 0; nagi.locked = false; nagi.recoil = 300; nagi.aimA = null;
        } else { nagi.charge = 0; nagi.locked = false; if (lf < 120) nagi.aimA = null; }
      }
    }
  }

  function poseAll(s) {
    const A = s.actors, z = Z(), kai = A[3], ao = A[1];
    A.forEach(a => {
      a.gold = s.x2 === a.team;
      if (!a.alive) return;
      let tx = null, ty = null;
      if (a.id === 0) { const p = aimPoint(s); tx = p.x; ty = p.y; }
      else if (a.id === 1 && kai.alive) { tx = kai.x; ty = kai.y; }
      else if (a.team === 'orange' && ao.alive) { tx = ao.x; ty = ao.y; }
      if (a.charge > 0 && a.aimA != null) a.ang = a.aimA;
      else if (tx != null) a.ang = Math.atan2(ty - a.y - GS.ACTOR_LAYOUT.gunDy, tx - a.x);
      if (a.pose === 'pump') { a.faceLeft = true; a.ang = Math.PI; }
      else a.faceLeft = Math.cos(a.ang) < -0.05;
      a.dir = GS.dir16(Math.cos(a.ang), Math.sin(a.ang));
      a.vulnerable = a.pose === 'pump' || Math.hypot(a.x - z.x, a.y - z.y) < z.r;
      a.slow = inPool(s, a);
    });
  }
  // standing in a puddle with water (ellipse of the current size, world coords)
  function inPool(s, a) {
    const st = GS.stage(STAGE), wx = a.x / SC, wy = a.y / SC;
    return st.pools.some((p, i) => {
      const lv = s.pools[i].level; if (lv <= 0) return false;
      const k = Math.sqrt(lv / 5), c = Math.cos(-p.angle), sn = Math.sin(-p.angle);
      const dx = wx - p.x, dy = wy - p.y, u = dx * c - dy * sn, v = dx * sn + dy * c;
      return (u * u) / (p.rx * k * p.rx * k) + (v * v) / (p.ry * k * p.ry * k) < 1;
    });
  }

  // Camera (both paths): the target centres the field view on the point camLead px ahead of the followed actor along
  // its aim (live: further while it charges the long barrel); easing holds within 8px, else moves 1/8 of the way, at
  // most 6px per frame, inside 0..CAM_MAX (snap: it goes there at once).
  const camLead = a => (a.charge > 0 ? 64 : 22);
  function camTarget(a) { const n = camLead(a); return [a.x + Math.cos(a.ang) * n - 128, a.y + Math.sin(a.ang) * n - 79]; }
  function easeCam(cam, tx, ty, snap, max = CAM_MAX, holdY = 8) {
    const mv = (cur, tgt, hold) => { const d = tgt - cur; return snap ? R(tgt) : Math.abs(d) <= hold ? cur : cur + clamp(R(d / 8), -6, 6); };
    cam.x = clamp(mv(cam.x, tx, 8), 0, max.x); cam.y = clamp(mv(cam.y, ty, holdY), 0, max.y);
  }
  function cameraStep(s) {
    if (s.follow == null) return;
    easeCam(s.cam, ...camTarget(s.actors[s.follow]));
  }

  // Both paths: the countdown window's lines, and its sounds and screen-reader lines at frame f: a beep with each
  // number (the first one read with the window text), then GO (no subtitle: all of it is on screen).
  function countdownLines(s) { const id = s.stage || STAGE; return [GS.stage(id).tag + ' ' + romStageName(id)].concat(s.views ? TXT.vsRule : TXT.rule); }
  function countdownCues(s, f) {
    const n = CD_BEEPS.indexOf(f);
    if (n >= 0) {
      s.ev.push({ sfx: 'count' });
      s.ev.push({ say: n === 0 ? countdownLines(s).join(' ') + ' 3' : String(3 - n), sub: false });
    }
    if (f === CD_GO) s.ev.push({ sfx: 'go' }, { say: 'GO!', sub: false });
  }
  // Both paths: weapon-icon glint, 4f white when a wait longer than 0.25 s ends (YOU's HUD only)
  function glintStep(s) {
    if (s.hudId === 0) WEAP.forEach(w => {
      const you = s.actors[0], wait = waitOf(you, w);
      if (s.lastWait[w] > 0 && wait === 0 && totalOf(you, w) > 15) s.glint[w] = 4; else if (s.glint[w] > 0) s.glint[w]--;
      s.lastWait[w] = wait;
    });
  }

  function advance(s) {
    s.f++; s.ev = [];
    const f = s.f, A = s.actors;
    A.forEach(a => { if (a.flashT > 0) a.flashT--; if (a.hpBarT > 0) a.hpBarT--; if (a.gcool > 0) a.gcool--; if (a.recoil > 0) a.recoil--; });
    for (const w of WEAP) if (A[0].cool[w] > 0) A[0].cool[w]--;
    const ha = hudActor(s);
    if (s.hpShown > ha.hp) s.hpShown = Math.max(ha.hp, s.hpShown - 0.75);
    for (let i = s.koQueue.length - 1; i >= 0; i--) if (s.koQueue[i].f === f) { koActor(s, A[s.koQueue[i].id]); s.koQueue.splice(i, 1); }
    if (s.hitIntro && f === 0) {
      const you = A[0]; you.flashT = 2; you.lastFlash = 0;
      s.wedge = { t0: 0, y: you.y };
      s.ev.push({ shake: [2, 4] }); s.ev.push({ sfx: 'hit' });
      hitStop(s, STOP_HIT);
    }
    if (s.kind === 'countdown') {
      countdownCues(s, f);
      if (f === CD_MSG) { s.zone = 'blue'; s.x2 = 'blue'; s.capturing = 'blue'; A[2].preMatch = false; }
    }
    const lf = loopF(s, f);
    if (lf >= 0) script(s, lf);
    // shots
    for (const b of s.bullets) {
      b.x += b.vx; b.y += b.vy; b.life--;
      for (const t of A) {
        if (!t.alive || t.team === b.team) continue;
        if (Math.hypot(t.x - b.x, t.y - b.y) < 6) { hit(s, b, t); b.dead = true; break; }
      }
      if (!b.dead && b.life <= 0) { b.dead = true; s.parts.push({ type: 'drip', x: b.x, y: b.y, t0: f, dur: 8 }); }
    }
    s.bullets = s.bullets.filter(b => !b.dead);
    s.parts = s.parts.filter(p => f - p.t0 < p.dur);
    s.beams = s.beams.filter(b => f - b.t0 < b.dur);
    if (s.wedge && f - s.wedge.t0 >= 30) s.wedge = null;
    glintStep(s);
    msgStep(s);
    poseAll(s);
    cameraStep(s);
    const you = A[0], tg = assistTarget(s), id = tg ? tg.id : -1;
    if (id !== you.assistId) { you.assistId = id; you.lockF = f; }
  }

  // Water / range as the HUD judges them. Live (s.real): the game.mjs rules themselves (hasWeaponWater is
  // water >= cost - 1e-8, so a refill that ends at 4.999999999999981 still fires the normal gun; WEAPONS cost /
  // range, CONFIG.weakRange). The mock keeps its hand-copied numbers (the same values).
  const ruleWeapon = w => GS.app.rules.WEAPONS.find(x => x.id === w) || GS.app.rules.WEAPONS[0];
  function costOf(s, w) { return s.real ? ruleWeapon(w).cost : COST[w]; }
  function shortOf(s, a, w) { return s.real ? !GS.app.rules.hasWeaponWater(a.g, w) : a.water < COST[w]; }
  function rangeOf(s, w, weak) {
    if (!s.real) return weak ? RANGE.weak : RANGE[w];
    return (weak ? GS.app.rules.CONFIG.weakRange : ruleWeapon(w).range) * SC;
  }

  // an actor's waits (frames) as seen on the HUD
  function waitOf(a, w) { return w === a.weapon ? Math.max(a.gcool, a.cool[w]) : a.cool[w]; }
  function totalOf(a, w) { return (w === a.weapon && a.gcool > a.cool[w] ? a.gcoolTotal : a.coolT[w]) || 1; }
  function hudWeapon(s) { const a = hudActor(s); return a.wsel || a.weapon; }   // (wsel: live, see cycleWeapon)

  // =====================================================================
  // drawing: field
  // =====================================================================
  function scr(s, x, y) { return [R(x - s.cam.x), R(y - s.cam.y + port.y0)]; }
  function onScreen(sx, sy) { return sx >= 0 && sx < 256 && sy >= port.y0 && sy <= port.y1; }
  // more than 16 px off the field: a sprite drawn about that point would not reach it, so it is skipped
  function offView(sx, sy) { return sx < -16 || sx > 272 || sy < port.y0 - 16 || sy > port.y1 + 16; }
  // map px (x, y) shows on the field, or within m px of it
  function nearView(s, x, y, m) { const [sx, sy] = scr(s, x, y); return sx > -m && sx < 256 + m && sy > port.y0 - m && sy < port.y1 + m; }
  // Versus: fn with one player's view in use, and its camera (shaking for 3 frames after a hit on that player, on
  // GS.state.frame so a hit stop does not hold it). eachView: fn's results, one per view (else one, for the whole field);
  // inAnyView: whether any of them is true.
  function inView(s, vw, fn) {
    const { cam } = s, k = GS.state.frame - vw.hitAt;
    port = vw;
    s.cam = k >= 0 && k < 3 && !GS.state.reduced ? { x: vw.cam.x + (k & 1 ? 2 : -2), y: vw.cam.y } : vw.cam;
    try { return fn(); } finally { port = FIELD; s.cam = cam; }
  }
  const eachView = (s, fn) => (s.views ? s.views.map(vw => inView(s, vw, fn)) : [fn()]);
  const inAnyView = (s, fn) => eachView(s, fn).some(Boolean);
  // Versus: a view's label, at its outer corner: whose it is, and who it follows while that player is down. offLabel: the
  // y of a mark 8 px high (w wide, at x, y) moved off it.
  function viewLabel(vw) {
    const text = PL_TAG[vw.p] + (vw.follow === vw.id ? '' : ' WATCH ' + GS.NAME8[vw.follow]), w = text.length * 8;
    return { text, w, x: vw.p ? 248 - w : 8, y: vw.p ? vw.y1 - 10 : vw.y0 + 2 };
  }
  function offLabel(x, y, w) {
    if (port === FIELD) return y;
    const l = viewLabel(port);
    return x > l.x + l.w || x + w < l.x || y > l.y + 8 || y + 8 < l.y ? y : port.p ? l.y - 9 : l.y + 9;
  }

  // text on an ink plate, 1 px wider all round (x, y: the text's)
  function plate(c, text, x, y, set) { GS.rect(c, x - 1, y - 1, text.length * 8 + 2, 10, 'ink'); GS.text8(c, text, x, y, { set }); }
  // Two players: a player's tag. Over the head; before GO beside them (the way they face), clear of the countdown window
  // and of each other; under the feet, and under row below, where the head is covered.
  function drawTag(c, a, sx, sy, below, o) {
    const text = PL_TAG[a.player], set = PL_SET[a.player];
    if (o.youTag) plate(c, text, sx + (a.team === 'orange' ? -31 : 15), sy - 4, set);
    else if (!a.alive || o.noMarker) return;
    else if (sy - 20 < below) plate(c, text, sx - 8, Math.max(sy + 13, below + 2), set);
    else GS.text8(c, text, sx, sy - 20, { set, align: 'center', style: 'outline' });
  }
  // hop: only the bodies tossed (the fork, the sneeze), in the air (over everything); else all the others
  function drawActors(c, s, f, o, hop = false) {
    const list = s.actors.slice().sort((a, b) => ((a.alive || a.ko >= 0 ? 1 : 0) - (b.alive || b.ko >= 0 ? 1 : 0)) || a.y - b.y);
    const [below] = freeRows(s, o);   // two players: where their tags stay clear of the message window and the top band
    for (const a of list) {
      if ((a.hop != null) !== hop) continue;
      let [sx, sy] = scr(s, a.x, a.y);
      if (offView(sx, sy)) continue;
      let pose = a.alive ? a.pose : 'down', flash = a.flashT > 0, visible = true;
      if (a.ko >= 0) {
        const k = f - a.ko;
        // the KO frame holds for the KO hit stop (STOP_KO; live: YOU's KOs only), then the 2f hit flash, two 10f/10f
        // blinks and the down pose
        if (k < 2) { pose = 'field'; flash = true; }
        else if (k < 42) { pose = 'field'; visible = GS.blink(k - 2, 10, 10); }
        else pose = 'down';
      }
      if (!visible) continue;
      if (s.cake && pose === 'down' && inPiece(GS.cake.shown(s.cake, f), a)) continue;   // gone with its piece
      if (a.alive && a.moving && (F(f / 8) & 1)) sy -= 1;
      const standing = a.alive || pose !== 'down';
      const own = port === FIELD ? a.self : a.id === port.id;   // (versus: the other player shows as any enemy does)
      const hp = own ? (a.alive && a.hp <= 30 ? a.hp / 100 : null) : (a.hpBarT > 0 && a.alive ? a.hp / 100 : null);
      const tagged = s.two && a.self;                        // two players: a tag in place of the marker
      if (hop) {                                             // it tumbles over its shadow
        GS.ellipse(c, sx, sy + 7, 5, 2, 'ink', { fill: true });
        sy -= R(Math.sin(a.hop * Math.PI) * 24);
        c.save(); c.translate(sx, sy); if (!GS.state.reduced) c.rotate((F(a.hop * 8) % 4) * (a.faceLeft ? -1 : 1) * Math.PI / 2); c.translate(-sx, -sy);
      }
      GS.actor(c, sx, sy, {
        team: a.team, pose, faceLeft: a.faceLeft, aimDir16: a.dir, tank: GS.tankLevel(a.water), gold: a.gold && standing,
        flash, corners: a.alive && a.vulnerable, hpBar: hop ? null : hp, recoil: a.recoil > 0 ? a.recoil / 60 : 0,
        self: own && a.alive && !o.noMarker && !hop, marker: !tagged, charge: a.charge, frame: F(f / 8), lockGold: a.gold, slow: a.alive && a.slow,
      });
      if (s.cake && standing) GS.cake.hat(c, sx, sy, a.faceLeft);
      if (s.face && standing) GS.fuku.cap(c, sx, sy, a.faceLeft);
      if (hop) c.restore();
      if (s.cake && own && a.alive && !hop && onMark(s.cake, a) && GS.blink(f, 10, 10)) GS.text8(c, '!', sx + 10, sy - 14, { set: 'H4', style: 'outline' });
      if (a.flinch > 0 && a.alive) GS.circle(c, sx, sy, 10, 'orangeHi');   // flinch ring (live view only)
      // item effects (live): the raincoat's shine, the endless tank's dotted ring; both blink in their last 1.5 s
      if (a.alive && a.buffs) {
        if (buffShown(a.buffs.coat, f)) GS.circle(c, sx, sy, 11, F(f / 4) & 1 ? 'white' : 'waterHi');
        if (buffShown(a.buffs.endless, f)) GS.circle(c, sx, sy, 13, 'water', { dash: [2, 2] });
      }
      if (tagged) drawTag(c, a, sx, sy, below, o);
      else if (o.youTag && a.self) plate(c, 'YOU', sx - 12, sy + 11, 'H7');   // below the feet: the countdown window covers the head
    }
  }

  // the cake: whether body a (map px) is on one of the pieces (world units); on a marked one
  const inPiece = (pieces, a) => pieces.some(h => a.x > h.x * SC && a.x < (h.x + h.w) * SC && a.y > h.y * SC && a.y < (h.y + h.h) * SC);
  const onMark = (k, a) => !!k.marks && inPiece(k.marks, a);
  const blockLook = s => (s.cake ? { look: 'cake' } : s.trees);   // how s.blocks are drawn (GS.drawBlocks opts)

  // drop pads (a stage with pads, live only): a metal plate; for the last DROP_RULES.warn seconds before an item lands
  // on it, a gold ring that closes in on it (blinking, unless motion is reduced)
  function drawPads(c, s, f) {
    const warn = GS.app.rules.DROP_RULES.warn;
    s.pads.forEach((p, i) => {
      const [x, y] = scr(s, p.x * SC, p.y * SC);
      if (offView(x, y)) return;
      GS.ellipse(c, x, y + 1, 8, 4, 'pumpDk', { fill: true });
      GS.ellipse(c, x, y, 8, 4, 'pumpMetal', { fill: true });
      GS.ellipse(c, x, y, 8, 4, 'ink');
      const left = s.padIn[i];
      if (left < 0 || left > warn || !GS.blink(f, 10, 10)) return;   // the house blink (10f phases; on under reduced motion)
      const r = 6 + R(10 * left / warn);
      GS.ellipse(c, x, y, r + 2, R(r / 2) + 1, 'gold');
    });
  }

  // A stage with a tide (live only). The sea: a strip along the field's top and bottom edges, on bg2 under the pools
  // (the water's wobble moves it too). Each wave (s.waves, see syncView: ph 0..1 coming, 1..2 filling its pool, 2..3
  // after it) is drawn on obj by drawWaves: over the warning a dark wall rises out of the sea in front of its pool in
  // 3 steps, the HUD strip's own wave as its crest; then the crest breaks and runs across the pool to its far shore,
  // foam streaks behind it, while the pool fills; there it lands (landWave: spray, FULL!) and leaves a backwash line
  // and foam flecks. drawTideMarks marks it on the field's edge, drawStrip and drawShore on the HUD.
  const SEA = 5;                                   // map px of sea at the field's edge
  const WAVE_AFTER = 1;                            // seconds the foam stays after a wave (ph 2..3)
  const DRAIN = .3;                                // seconds the foam streaks drain toward the far shore after landing
  const SPRAY_G = .04;                             // the spray's gravity (map px per frame²; landWave, drawParts)
  const CREST = ['water', 'waterDeep', 'foam'], CREST_HOT = ['water', 'waterDeep', 'white'];   // the crest's strip
  // by warning step: the wall's body rows, its share of the width, its crest (none on the first: foam dashes)
  const WALL = [2, 4, 8], WALL_W = [.6, .8, 1], WALL_TILE = [null, CREST, CREST_HOT];
  function drawSea(c, ox, oy, f) {
    const C = GS.app.rules.CONFIG, mapH = C.height * SC, x0 = R(ox), w = R(C.width * SC);
    const lap = GS.state.reduced ? 0 : F(f / 16) % 8;
    for (const [y, dir] of [[R(oy), 1], [R(oy + mapH) - SEA, -1]]) {
      GS.rect(c, x0, y, w, SEA, 'waterDeep');
      const shore = dir > 0 ? y + SEA - 1 : y;                   // the foam at the sea's edge, on the field side
      GS.rect(c, x0, shore - dir, w, 1, 'waterDk');
      for (let x = -8 + lap; x < w; x += 8) GS.rect(c, x0 + x, shore, 5, 1, 'foam');
    }
  }
  // a stable 0..1 from three whole numbers (so a wave's foam and spray look the same in every run)
  function hash3(a, b, c) {
    let h = Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663) ^ Math.imul(c | 0, 83492791);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  // A tide pool's full outline in map px (cached per stage and pool): its centre, its side (dir 1: on the north edge,
  // the sea above it), the wall's x extent (the outline's, 4 px wider each side), the outline's x span on each row,
  // the far shore (the outline's row furthest from the sea) of each column and of the whole pool, and the near shore's
  // depth. Depths count map px from the field's edge on the pool's side, so one depth means the same for both edges.
  const waveGeos = new Map();
  function waveGeo(stage, id) {
    const key = stage + '|' + id; let geo = waveGeos.get(key); if (geo) return geo;
    const p = GS.stage(stage).pools.find(q => q.id === id), mapH = GS.app.rules.CONFIG.height * SC;
    const pts = GS.RULES.puddleShape(p).points.map(v => [(p.x + v.x) * SC, (p.y + v.y) * SC]);
    const dir = p.y * SC < mapH / 2 ? 1 : -1, ys = pts.map(q => q[1]), xs = pts.map(q => q[0]);
    const ymin = Math.ceil(Math.min(...ys)), ymax = F(Math.max(...ys)), rows = new Map(), cols = new Map();
    for (let y = ymin; y <= ymax; y++) {
      const cut = [];
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const a = pts[i], b = pts[j];
        if ((a[1] > y) !== (b[1] > y)) cut.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
      }
      if (cut.length < 2) continue;
      const xa = Math.min(...cut), xb = Math.max(...cut);
      rows.set(y, [xa, xb]);
      for (let x = Math.ceil(xa); x <= xb; x++) { const y0 = cols.get(x); if (y0 == null || (dir > 0 ? y > y0 : y < y0)) cols.set(x, y); }
    }
    const depth = y => (dir > 0 ? y : mapH - y);
    geo = { cx: p.x * SC, cy: p.y * SC, dir, x0: F(Math.min(...xs)) - 4, x1: Math.ceil(Math.max(...xs)) + 4, rows, cols,
      ymin, ymax, far: depth(dir > 0 ? ymax : ymin), near: depth(dir > 0 ? ymin : ymax), depth, yOf: d => (dir > 0 ? d : mapH - d) };
    waveGeos.set(key, geo);
    return geo;
  }
  // the outline's x span at a depth (null off the outline's rows)
  function spanAt(geo, d) { return geo.rows.get(R(geo.yOf(d))) || null; }
  // A wave by its phase (see drawWaves): body: the wall's rows over the sea's edge, w: its share of the wall's width,
  // tile: the crest strip's colours (null: none; foam dashes on a 2-row wall), lip: the depth of the crest's land edge,
  // land: seconds since it landed on the far shore (-1: not yet), out: its foam's share of time gone (0..1)
  function crestOf(geo, ph) {
    const T = GS.app.rules.TIDE_RULES, kFull = T.rise / T.surge;
    if (ph < 1) {
      const step = Math.min(2, F(ph * 3));
      return { body: WALL[step], w: WALL_W[step], tile: WALL_TILE[step], lip: SEA + WALL[step] + (step ? 8 : 0), land: -1 };
    }
    // the break starts from the last warning step's wall and crest
    const k = ph - 1, lip0 = SEA + WALL[2] + 8, far = geo.far + 2, settle = (1 - kFull) * T.surge;
    if (ph < 2 && k < kFull) {   // the crest breaks (the wall sinks back over 10 f) and runs to the far shore
      const body = R(WALL[2] * Math.max(0, 1 - (k * T.surge * 60) / 10));
      return { body, w: 1, tile: CREST_HOT, lip: lip0 + (far - lip0) * GS.ease.out(k / kFull), land: -1 };
    }
    const land = ph < 2 ? (k - kFull) * T.surge : settle + (ph - 2) * WAVE_AFTER;
    return { body: 0, w: 1, tile: null, lip: far, land, out: land / (settle + WAVE_AFTER) };
  }
  function drawWaves(c, s, ox, oy, f) {
    const roll = GS.state.reduced ? 0 : F(f / 4) % 16, lap = GS.state.reduced ? 0 : F(f / 2);
    for (const wv of s.waves) {
      if (wv.ph < 0) continue;
      const geo = waveGeo(s.stage, wv.id), cr = crestOf(geo, wv.ph), dir = geo.dir;
      const Y = d => R(oy + geo.yOf(d));                            // a depth -> screen y
      const rows = (d0, d1) => [Math.min(Y(d0), Y(d1)), Math.abs(Y(d1) - Y(d0))];   // depths d0..d1 -> screen top, height
      const wx0 = geo.x0, wx1 = geo.x1, ww = wx1 - wx0;
      // the wall (and the crest on it until the wave breaks): centred on its x extent, as much of it as its step has
      const half = (ww * cr.w) / 2, wallX = R(ox + (wx0 + wx1) / 2 - half), wallW = R(2 * half);
      // the wall: dark rows standing out of the sea, foam at its two ends
      if (cr.body > 0) {
        const x = wallX, w = wallW, [y, h] = rows(SEA, SEA + cr.body);
        GS.rect(c, x, y, w, h, 'waterDeep');
        GS.rect(c, x, y, 2, h, 'white'); GS.rect(c, x + w - 2, y, 2, h, 'white');
        if (!cr.tile) {   // the first step: foam dashes along its land edge
          const yy = rows(SEA + cr.body - 1, SEA + cr.body)[0];
          for (let xx = x + 2 + ((roll >> 1) % 8); xx < x + w - 4; xx += 8) GS.rect(c, xx, yy, 3, 1, 'foam');
        }
      }
      // foam streaks behind the running crest (land < 0), and for DRAIN seconds after it has landed draining from the
      // sea's side; stepping landward
      if (wv.ph >= 1 && cr.land < DRAIN) {
        const tail = cr.lip - 8, from = SEA + (tail - SEA) * (Math.max(0, cr.land) / DRAIN);
        for (let d = Math.ceil(from); d < tail; d++) {
          if ((d - lap) & 1) continue;
          const sp = spanAt(geo, d), xa = sp ? sp[0] : wx0 + 4, xb = sp ? sp[1] : wx1 - 4, n = 1 + F((xb - xa) / 24);
          for (let i = 0; i < n; i++) {
            const len = 3 + F(hash3(d - lap, i, wv.n * 2 + 1) * 4);
            const xx = xa + (xb - xa - len) * hash3(d - lap, i, wv.n * 2);
            GS.rect(c, R(ox + xx), Y(d), len, 1, tail - d < 6 ? 'white' : 'waterHi');
          }
        }
      }
      // the crest: the HUD strip's wave (north: as the top strip, its curl toward the land; south: as the bottom one),
      // as wide as the wall, or as the pool where it runs across it; rolling sideways while it waits to break
      if (cr.tile) {
        const sp = wv.ph < 1 ? null : spanAt(geo, Math.max(geo.near, cr.lip - 4));
        const xa = sp ? R(ox + sp[0] - 4) : wallX, w = sp ? R(sp[1] - sp[0] + 8) : wallW;
        const [y] = rows(cr.lip - 8, cr.lip);
        c.drawImage(waveCanvas(dir < 0, cr.tile), wv.ph < 1 ? roll : 0, 0, Math.min(w, 256), 8, xa, y, Math.min(w, 256), 8);
        const cy = y + (dir > 0 ? 0 : 2);   // foam at its ends, over the strip's body rows
        GS.rect(c, xa, cy, 1, 6, 'white'); GS.rect(c, xa + w - 1, cy, 1, 6, 'white');
      }
      if (cr.land < 0) continue;
      // landed: a backwash line along the far shore, sliding back to the sea as its dashes shorten, and foam flecks
      // on the new water, each gone at its own time (the last fifth of it lighter)
      const on = 4 - F(cr.out * 4.999);
      if (on > 0) {
        const slide = R(6 * cr.out);
        for (const [x, y] of geo.cols) if (((x % 6) + 6) % 6 < on) GS.px(c, R(ox + x), Y(geo.depth(y) - 1 - slide), 'foam');
      }
      for (let i = 0; i < 24; i++) {
        const life = .3 + .7 * hash3(wv.n, i, 3); if (cr.out >= life) continue;
        const y = R(geo.ymin + (geo.ymax - geo.ymin) * (.15 + .7 * hash3(wv.n, i, 2))), sp = geo.rows.get(y); if (!sp) continue;
        const x = sp[0] + (sp[1] - sp[0]) * (.1 + .8 * hash3(wv.n, i, 1));
        GS.rect(c, R(ox + x), R(oy + y), hash3(wv.n, i, 4) < .5 ? 1 : 2, 1, cr.out > life - .2 ? 'waterHi' : 'foam');
      }
    }
  }
  // A wave landing on its pool's far shore (the pool is full by then): splashes running up the beach and spray
  // thrown far inland from that shore, FULL! over the pool (positions hashed from the wave's number)
  function landWave(v, wv, n) {
    const geo = waveGeo(v.stage, wv.id), f = v.f, dir = geo.dir, x0 = geo.x0 + 8, w = geo.x1 - geo.x0 - 16;
    const shore = x => { const y = geo.cols.get(R(x)); return y == null ? geo.yOf(geo.far) : y; };
    for (let i = 0; i < 12; i++) {
      const x = x0 + (w * (i + .5)) / 12;
      v.parts.push({ type: 'splash', pal: 'white', x, y: shore(x), vx: (hash3(n, i, 5) - .5) * .3, vy: dir * (.3 + .2 * hash3(n, i, 6)), t0: f, dur: 24 });
    }
    for (let i = 0; i < 16; i++) {
      const x = x0 + w * hash3(n, i, 7), vz = 1 + .6 * hash3(n, i, 8), air = vz / SPRAY_G;
      v.parts.push({ type: 'spray', x, y: shore(x), vx: (hash3(n, i, 9) - .5) * .4, vy: dir * (.6 + .4 * hash3(n, i, 10)), vz, air, t0: f, dur: R(air) + 12 });
    }
    v.parts.push({ type: 'tag', x: geo.cx, y: geo.cy - 4, t0: f, dur: 40, text: 'FULL!', set: 'H0' });
  }
  // Where the next wave comes, on the field's edge over its pool: edge_wave and the seconds left, then ! (blinking)
  // while it fills the pool. It sits at the edge of the view, clear of the message window while one is open; beside the
  // crest instead when that is in view.
  function drawTideMarks(c, s, f, oy, o) {
    const [top, bottom] = freeRows(s, o);
    for (const wv of s.waves) {
      if (!waveOn(wv)) continue;
      const surge = wv.ph >= 1;
      if (surge && !GS.blink(f, 10, 10)) continue;
      const geo = waveGeo(s.stage, wv.id), lip = R(oy + geo.yOf(crestOf(geo, wv.ph).lip));
      const x = clamp(R(wv.x - s.cam.x), 16, 232);
      const y = offLabel(x - 9, geo.dir > 0 ? Math.max(top, lip) + 2 : Math.min(bottom, lip) - 10, 18);
      GS.spr(c, 'edge_wave', x - 9, y, { pal: surge ? 'white' : 'water' });
      const n = clamp(Math.ceil(wv.left - 1e-9), 1, 9);
      GS.text8(c, surge ? '!' : String(n), x + 1, y, { set: surge || n === 1 ? 'H3' : 'H0' });
    }
  }

  // items lying on the field: the icon bobbing over a small shadow
  function drawItems(c, s, f) {
    for (const it of s.items) {
      const [x, y] = scr(s, it.x * SC, it.y * SC);
      if (offView(x, y)) continue;
      const bob = [0, -1, -2, -1][F((f + it.id * 7) / 8) % 4];
      GS.ellipse(c, x, y + 5, 5, 2, 'ink', { fill: true });
      GS.spr(c, 'item_' + it.kind, x - 8, y - 10 + bob, { pal: ITEM_PAL[it.kind] });
    }
  }

  function drawShots(c, s, f) {
    for (const b of s.bullets) {
      const [x, y] = scr(s, b.x, b.y);
      if (b.type === 'weak') GS.spr(c, 'bullet_weak', x - 2, y - 2, { pal: b.team });
      else if (b.gold) GS.spr(c, 'bullet_gold', x - 3, y - 3, { pal: 'gold' });
      else GS.spr(c, 'bullet_n', x - 3, y - 3, { pal: b.team });
    }
    // long-barrel water stream: 2px white, fades through half after 7f
    for (const bm of s.beams) {
      const k = f - bm.t0, [x0, y0] = scr(s, bm.x0, bm.y0), [x1, y1] = scr(s, bm.x1, bm.y1);
      const a0 = c.globalAlpha; if (k >= 7) c.globalAlpha = 0.5;
      GS.line(c, x0, y0, x1, y1, 'white', { w: 2 });
      c.globalAlpha = a0;
    }
    // locked long-barrel warning line (team colour and white, a dot every 2px)
    for (const a of s.actors) {
      if (!a.alive || !a.locked || a.aimA == null) continue;
      const m = muzzle(a, a.aimA), [x0, y0] = scr(s, m.x, m.y);
      let x1 = x0 + Math.cos(a.aimA) * RANGE.long, y1 = y0 + Math.sin(a.aimA) * RANGE.long;
      if (s.real && a.rayX != null) [x1, y1] = scr(s, a.rayX, a.rayY);   // live: the real ray stops at walls
      GS.line(c, x0, y0, x1, y1, a.team, { dash: [1, 3] });
      GS.line(c, x0, y0, x1, y1, 'white', { dash: [1, 3], dashOffset: 2 });
    }
  }

  // the springs (pools that well up: the spring lab stage): at the middle of each the water welling up, a boil of light
  // flecks and, while it fills (below its capacity), two rings spreading out from it; under reduced motion the
  // flecks stand still and one ring stays put
  const SPRING_RING = Array.from({ length: 16 }, (_, k) => [Math.cos(k / 16 * Math.PI * 2), Math.sin(k / 16 * Math.PI * 2)]);   // a ring's dots (unit circle)
  const SPRING_FLECKS = [[-2, -1], [2, -1], [1, 1], [-2, 1]];   // the boil's flecks about the middle (px)
  function drawSprings(c, s, st, ox, oy, f) {
    const red = GS.state.reduced;
    for (const i of s.springs) {
      const q = s.pools[i], p = st.pools[i];
      if (!(q.level > 0)) continue;
      const cx = R(ox + p.x * SC), cy = R(oy + p.y * SC);
      const rings = red ? [.5] : q.water < q.capacity - 1e-6 ? [(f % 48) / 48, ((f + 24) % 48) / 48] : [];
      for (const t of rings) {   // a ring: 16 dots on a flat ellipse, every other one gone as it fades
        const r = 3 + t * 7;
        SPRING_RING.forEach(([ux, uy], k) => { if (t < .6 || (k & 1) === 0) GS.px(c, cx + ux * r, cy + uy * r * .6, 'waterHi'); });
      }
      const b = red ? 0 : F(f / 8) % 4;
      GS.rect(c, cx - 1, cy - 1, 2, 2, 'waterHi');
      SPRING_FLECKS.forEach(([dx, dy], k) => { if (k !== b) GS.px(c, cx + dx, cy + dy, 'white'); });
    }
  }
  // The rain, under everything else on obj: streaks that splash, on a 272 x 176 patch tiled so they move with the
  // ground. RAIN_FALL: px a frame, streak length, fall. Reduced motion: half as many, still.
  const RAIN_DROPS = [0, 30, 100], RAIN_WARN = [8, 60];
  const RAIN_FALL = [null, { v: 3, len: 5, d: 30 }, { v: 6, len: 9, d: 42 }];
  const RAIN_SPLASH = 3;   // a splash's frames
  function drawRain(c, s, f) {
    const r = s.rain, red = GS.state.reduced, n = (r.warning ? RAIN_WARN : RAIN_DROPS)[r.step] >> (red ? 1 : 0);
    const fall = RAIN_FALL[Math.max(1, r.step)], T = Math.ceil(fall.d / fall.v) + RAIN_SPLASH;
    if (red && r.end !== null) return;
    for (let i = 0; i < n; i++) {
      const t = red ? F(GS.hash2(i, 3) * (T - RAIN_SPLASH)) : f + F(GS.hash2(i, 1) * T), lap = F(t / T), u = t - lap * T;
      if (r.end !== null && f - u > r.end) continue;
      const x = (((R(GS.hash2(i * 7 + 1, lap) * 272 - s.cam.x) % 272) + 272) % 272) - 8;
      const y = (((R(GS.hash2(lap, i * 7 + 2) * 176 - s.cam.y) % 176) + 176) % 176) - 8 + port.y0;
      if (u < T - RAIN_SPLASH) {   // falling
        const h = Math.max(0, fall.d - u * fall.v), hx = x + R(h / 2), hy = y - h;
        GS.line(c, hx + (fall.len >> 1), hy - fall.len, hx, hy, 'rain');
      } else {                     // landed
        const k = u - (T - RAIN_SPLASH);
        if (k === 0) GS.px(c, x, y, 'rain');
        else { GS.px(c, x - k, y - k + 1, 'rain'); GS.px(c, x + k, y - k + 1, 'rain'); }
      }
    }
  }
  // Rings on the pools, RAIN_RINGS per 250 of capacity.
  const RAIN_RINGS = [0, 1, 3], RING_LAP = 24, RING_GROW = 16;
  const RAIN_RING = SPRING_RING.filter((_, k) => (k & 1) === 0);   // 8 dots
  function drawRainRings(c, s, st, ox, oy, f) {
    const r = s.rain, red = GS.state.reduced;
    if (!RAIN_RINGS[r.step] || (red && r.end !== null)) return;
    s.pools.forEach((q, i) => {
      const p = st.pools[i], fr = q.level > 0 ? Math.sqrt(Math.max(0, q.water / q.capacity)) : 0;
      if (!fr) return;
      const pts = GS.RULES.puddleShape(p).points, n = Math.ceil(RAIN_RINGS[r.step] * q.capacity / 250 - 1e-9);
      for (let j = 0; j < n; j++) {
        const t = red ? RING_GROW >> 1 : f + F(GS.hash2(i * 16 + j, 5) * RING_LAP), lap = F(t / RING_LAP), u = t - lap * RING_LAP;
        if (u >= RING_GROW || (r.end !== null && f - u > r.end)) continue;
        const pt = pts[F(GS.hash2(lap, i * 16 + j) * pts.length)], k = (.2 + .55 * GS.hash2(i * 16 + j, lap + 9)) * fr;
        const cx = R(ox + (p.x + pt.x * k) * SC), cy = R(oy + (p.y + pt.y * k) * SC), rad = 1 + (u / RING_GROW) * 3;
        RAIN_RING.forEach(([ux, uy], m) => { if (u < RING_GROW * .6 || (m & 1) === 0) GS.px(c, cx + ux * rad, cy + uy * rad * .6, 'waterHi'); });
      }
    });
  }
  // The storm's shadow: the ground multiplied darker (RAIN_SKY per step), clearing after the match.
  const RAIN_SKY = [[255, 255, 255], [210, 216, 232], [174, 183, 212]], SKY_SWELL = 5, SKY_CLEAR = 90;
  function shadeGround(c, r, endT) {
    const S = GS.app.rules.RAIN_RULES, [, drizzle, downpour] = S.steps, t = r.time;
    const [a, b, u] = t < drizzle.at ? [0, 1, t / drizzle.at] : [1, 2, GS.clamp((t - downpour.at) / SKY_SWELL, 0, 1)];
    const clear = r.end === null ? 0 : GS.clamp((endT || 0) / SKY_CLEAR, 0, 1);
    const rgb = RAIN_SKY[a].map((v, i) => R(255 - (255 - v - (RAIN_SKY[b][i] - v) * u) * (1 - clear)));
    if (rgb.every(v => v >= 255)) return;
    c.globalCompositeOperation = 'multiply'; c.fillStyle = 'rgb(' + rgb.join(',') + ')';
    c.fillRect(0, port.y0, 256, port.y1 - port.y0 + 1); c.globalCompositeOperation = 'source-over';
  }
  // A strike's flash, on GS.state.frame so a hit stop does not hold it. None under reduced motion.
  const THUNDER_FLASH = [.5, .5, .25, .25];
  function thunderFlash(r) {
    if (r.thunder === null || GS.state.reduced) return 0;
    return THUNDER_FLASH[GS.state.frame - r.thunder] || 0;
  }
  // The lightning's marks, under the bodies, blinking faster as the strike nears (MARK_BLINK: [seconds left, frames
  // on, off]), and the scorches where they fell.
  const MARK_BLINK = [[1, 10, 10], [2, 16, 10], [Infinity, 30, 12]], SCORCH = 90;
  const MARK_ICON = ['..##', '.##.', '####', '.##.', '##..'];
  // every `every`th of n dots in a ring round (cx, cy)
  function dotRing(c, cx, cy, rad, n, cl, every) {
    for (let k = 0; k < n; k += every) GS.px(c, R(cx + Math.cos(k * 2 * Math.PI / n) * rad), R(cy + Math.sin(k * 2 * Math.PI / n) * rad), cl);
  }
  function drawBoltMarks(c, s, f) {
    const r = s.rain;
    for (const b of r.bolts) {
      const k = f - b.f0;
      if (k >= SCORCH) continue;
      const [x, y] = scr(s, b.x, b.y), d = .85 * (1 - k / SCORCH);
      for (let j = -4; j <= 4; j++) for (let i = -5; i <= 5; i++) {
        const e = (i * i) / 25 + (j * j) / 16;
        if (e <= 1 && GS.hash2(b.id * 16 + i + 5, j + 4) < d * (1.2 - e * .6)) GS.px(c, x + i, y + j, 'ink');
      }
    }
    if (r.end !== null) return;
    for (const m of r.marks) {
      const [cx, cy] = scr(s, m.x, m.y), left = m.strikeAt - r.time, u = GS.clamp(1 - left / (m.strikeAt - m.at), 0, 1);
      if (cx < -m.r - 2 || cx > 256 + m.r + 2 || cy < port.y0 - m.r - 2 || cy > port.y1 + m.r + 2) continue;
      const [, on, off] = MARK_BLINK.find(([t]) => left < t), lit = GS.blink(f, on, off), col = lit ? 'gold' : 'goldDk';
      const n = Math.ceil(2 * Math.PI * (m.r + 1) * 1.5), ring = (rad, cl, every) => dotRing(c, cx, cy, rad, n, cl, every);
      if (lit && left < 1) {   // the last second: a dither
        for (let j = -F(m.r); j <= F(m.r); j += 2) for (let i = -F(m.r); i <= F(m.r); i++) {
          if (((i + (j >> 1) * 2) & 3) === 0 && i * i + j * j < (m.r - 1.5) * (m.r - 1.5)) GS.px(c, cx + i, cy + j, 'goldDk');
        }
      }
      ring(m.r + 1, 'ink', 1); ring(m.r - 1, 'ink', 1); ring(m.r, col, 1);
      if (u < 1 && m.r * (1 - u) > 3) ring(m.r * (1 - u), col, 6);   // closing in
      MARK_ICON.forEach((row, j) => [...row].forEach((ch, i) => {
        if (ch === '#') GS.px(c, cx - 2 + i, cy - 2 + j, col);
      }));
    }
  }
  // A strike, over everyone for BOLT_SHOW frames.
  const BOLT_SHOW = 6;
  function drawBolts(c, s, f) {
    for (const b of s.rain.bolts) {
      const k = f - b.f0;
      if (k >= BOLT_SHOW) continue;
      const [tx, ty] = scr(s, b.x, b.y);
      if (ty < port.y0 || tx < -24 || tx > 280) continue;
      const n = Math.max(2, Math.ceil((ty - port.y0) / 8)), x0 = tx + R((GS.hash2(b.id, 3) - .5) * 30), pts = [];
      for (let j = 0; j <= n; j++) {
        const jag = j > 0 && j < n ? R((GS.hash2(b.id * 31 + j, 7) - .5) * 10) : 0;
        pts.push([R(x0 + (tx - x0) * j / n) + jag, R(port.y0 + (ty - port.y0) * j / n)]);
      }
      const full = k < BOLT_SHOW - 2;
      if (full) {
        for (let j = 0; j < n; j++) for (const dx of [-1, 1]) GS.line(c, pts[j][0] + dx, pts[j][1], pts[j + 1][0] + dx, pts[j + 1][1], 'goldHi');
        const [fx, fy] = pts[n >> 1], side = GS.hash2(b.id, 9) < .5 ? -1 : 1;
        GS.line(c, fx, fy, fx + side * 6, fy + 5, 'white'); GS.line(c, fx + side * 6, fy + 5, fx + side * 8, fy + 11, 'white');
      }
      for (let j = 0; j < n; j++) GS.line(c, pts[j][0], pts[j][1], pts[j + 1][0], pts[j + 1][1], 'white');
      if (k < 3) dotRing(c, tx, ty, b.r, Math.ceil(2 * Math.PI * b.r * 1.5), 'white', 1);
    }
  }
  // where a spring or a rain-filled pool reaches into the zone (wetZone), the zone's ring and fill once more over the
  // water: on bg2, only on its pixels (source-atop), so the water hides neither, and they ripple with it and go through
  // the match end's mosaic and dim with the rest of the field
  let wetBuf = null;
  function zoneOverWater(c, ox, oy, s, f) {
    if (!wetBuf) wetBuf = GS.makeCanvas(c.canvas.width, c.canvas.height);
    const w = wetBuf.getContext('2d');
    w.clearRect(0, 0, wetBuf.width, wetBuf.height);
    GS.drawZone(w, ox, oy, SC, s.zone, f);
    c.globalCompositeOperation = 'source-atop'; c.drawImage(wetBuf, 0, 0); c.globalCompositeOperation = 'source-over';
  }
  function drawParts(c, s, f) {
    for (const p of s.parts) {
      const k = f - p.t0;
      if (p.type === 'drip') { const [x, y] = scr(s, p.x, p.y); GS.spr(c, 'splash_' + Math.min(4, 1 + F(k / 2)), x - 4, y - 4, { pal: 'water' }); }
      else if (p.type === 'spark') { const [x, y] = scr(s, p.x, p.y); GS.spr(c, 'spark', x - 4, y - 4, { pal: 'white' }); }
      else if (p.type === 'splash') { const [x, y] = scr(s, p.x + p.vx * k * 2, p.y + p.vy * k * 2); GS.spr(c, 'splash_' + Math.min(4, 1 + F(k / 6)), x - 4, y - 4, { pal: p.pal || 'water' }); }
      // spray from a wave (landWave): thrown up and inland (map px per frame, gravity SPRAY_G), a wet dot where it lands
      else if (p.type === 'spray') {
        const z = p.vz * k - SPRAY_G * k * k, fly = Math.min(k, p.air), [x, y] = scr(s, p.x + p.vx * fly, p.y + p.vy * fly);
        if (k < p.air) GS.rect(c, x - 1, y - 1 - R(Math.max(0, z)), 2, 2, k < 6 ? 'white' : 'waterHi'); else GS.px(c, x, y, 'waterHi');
      }
      else if (p.type === 'num') { const [x, y] = scr(s, p.x, p.y - k * 0.5); GS.text8(c, p.text, x, y - 4, { set: p.gold ? 'H3' : 'H0', align: 'center' }); }
      else if (p.type === 'out') { const [x, y] = scr(s, p.x, p.y - k * 0.5); GS.text8(c, 'SPLASH OUT!', clamp(x, 52, 204), y - 4, { set: 'H5', align: 'center' }); }
      else if (p.type === 'tag') { const [x, y] = scr(s, p.x, p.y - k * 0.5); GS.text8(c, p.text, clamp(x, 24, 232), y - 4, { set: p.set || 'H3', align: 'center' }); }
      // sand: a chunk thrown up and falling back (map px per frame, gravity 0.06); dust: a puff left behind a dash
      else if (p.type === 'sand') { const [x, y] = scr(s, p.x + p.vx * k, p.y + p.vy * k + 0.03 * k * k); GS.rect(c, x - 1, y - 1, 2, 2, k < 8 ? 'sandTop' : 'sandSide'); }
      // leaf: tossed up from a tree, then drifting down and swaying; chip: a splinter of bark (as sand)
      else if (p.type === 'leaf') {
        const up = Math.min(k, 6), [x, y] = scr(s, p.x + p.vx * up + Math.sin((k + p.ph) * .3) * 1.5, p.y - up * .5 + Math.max(0, k - 6) * .12);
        GS.rect(c, x, y, (k + p.ph) % 8 < 4 ? 2 : 1, 1, p.ph & 1 ? 'leafHi' : 'leaf');
      }
      else if (p.type === 'chip') { const [x, y] = scr(s, p.x + p.vx * k, p.y + p.vy * k + 0.03 * k * k); GS.rect(c, x - 1, y - 1, 2, 1, k < 8 ? 'bark' : 'barkDk'); }
      else if (p.type === 'dust') { const [x, y] = scr(s, p.x, p.y - k * 0.25); if (k < 8 || GS.blink(k, 2, 2)) GS.rect(c, x - 1, y - 1, 2, 2, k < 5 ? 'white' : 'gray'); }
    }
  }

  // The range guide from the gun at (ox, oy): a dot every 8px along the aim out to the weapon's range (16 dots at
  // most), and for a volley (the splash gun, not its weak shot) a dot per pellet across its spread at that range.
  function rangeGuide(c, s, ox, oy, ang, w, weak, col) {
    const ux = Math.cos(ang), uy = Math.sin(ang), range = rangeOf(s, w, weak);
    for (let i = 1; i <= 16 && i * 8 <= range; i++) GS.px(c, ox + ux * i * 8, oy + uy * i * 8, col);
    const v = weak ? null : s.real ? ruleWeapon(w) : w === 'splash' ? SPLASH : null;
    if (v && v.pellets > 1) {
      for (let i = 0; i < v.pellets; i++) { const aa = ang + (i / (v.pellets - 1) - 0.5) * v.spread; GS.px(c, ox + Math.cos(aa) * range, oy + Math.sin(aa) * range, col); }
    }
  }
  // Player p's aim marks (mode: see aimMode); two players' guides and target marks are in their own colours.
  function drawAim(c, s, f, mode, p) {
    const you = s.pl[p], col = s.two ? PL_COL[p] : 'white';
    if (!you.alive || !mode) return;
    const w = you.wsel || you.weapon, weak = shortOf(s, you, w), [ox, oy] = scr(s, you.x, you.y + GS.ACTOR_LAYOUT.gunDy);
    if (mode === 'mouse') {                     // PC: the guide toward the cursor, the crosshair on it (red when short)
      const at = aimPoint(s), [ax, ay] = scr(s, at.x, at.y);
      rangeGuide(c, s, ox, oy, Math.atan2(ay - oy, ax - ox), w, weak, col);
      GS.spr(c, 'crosshair', ax - 4, ay - 4, { pal: weak ? 'danger' : 'white' });
    } else if (mode === 'assist') {
      // touch, keys, a pad: the same guide along the way they face (the aim the game uses), in red when the tank is
      // short (there is no crosshair to turn red); none at a pump, where they cannot shoot. Then the aim-assist target
      // mark (live: aim.mjs AimAssist's target), shrinking over 10f (2 frames).
      if (you.pose !== 'pump') rangeGuide(c, s, ox, oy, you.ang, w, weak, weak ? 'danger' : col);
      const tg = s.real ? s.actors[you.assistId] : assistTarget(s); if (!tg) return;   // (assistId -1: none)
      const [kx, ky] = scr(s, tg.x, tg.y);
      GS.spr(c, f - you.lockF < 5 ? 'aim_lock' : 'aim_lock_1', kx - 8, ky - 8, { pal: col });
    }
  }

  // an edge mark's corner (8x8), inside x8-247 and the port's in0-in1 (the whole field: y40-182)
  function edgePos(s, sx, sy) {
    const x = clamp(sx - 4, 8, 239), y = offLabel(x, clamp(sy - 4, port.in0, port.in1 - 8), 8);
    const side = sx > 255 ? 'r' : sx < 0 ? 'l' : sy < port.y0 ? 't' : 'b';
    return { x: offBody(s, x, y, 8), y, side };
  }
  // Versus: a view has few rows, so a w x w mark at x, y can fall on the player it is for: its x, beside them then.
  function offBody(s, x, y, w) {
    if (port === FIELD) return x;
    const a = s.actors[port.follow], [sx, sy] = scr(s, a.x, a.y), m = w / 2;
    return Math.abs(x + m - sx) > m + 8 || Math.abs(y + m - sy) > m + 8 ? x : sx < 128 ? sx + 10 : sx - 10 - w;
  }
  function drawEdges(c, s, f) {
    const z = Z(), [zx, zy] = scr(s, z.x, z.y);
    if (!onScreen(zx, zy)) {
      const e = edgePos(s, zx, zy);
      const pal = s.zone === 'blue' ? 'blueUI' : s.zone === 'orange' ? 'orangeUI' : s.zone === 'contest' ? (GS.alt(f, 20) ? 'blueUI' : 'orangeUI') : 'neutral';
      GS.spr(c, 'edge_flag', e.x, e.y, { pal });
    }
    // the enemies just outside
    let near = 0;
    for (const a of s.actors) {
      if (!a.alive || a.team === port.team) continue;
      const [sx, sy] = scr(s, a.x, a.y);
      if (onScreen(sx, sy)) continue;
      const e = edgePos(s, sx, sy);
      if (a.charge > 0) {                       // required on every device
        if (a.locked || GS.blink(f, 16, 16)) GS.spr(c, 'edge_drop', e.x, e.y, { pal: 'danger' });
        if (a.locked) GS.circle(c, e.x + 4, e.y + 4, 6, 'danger');
        continue;
      }
      if (Math.max(sx - 255, -sx) <= 40 && Math.max(port.y0 - sy, sy - port.y1) <= port.far && near < 3) {
        near++;
        if (e.side === 'r' || e.side === 'l') GS.spr(c, 'edge_near', e.x, e.y, { pal: a.team + 'UI', flipX: e.side === 'l' });
        else GS.spr(c, 'edge_near_v', e.x, e.y, { pal: a.team + 'UI', flipY: e.side === 't' });
      }
    }
    const wedge = port.wedge || s.wedge;        // (versus: the view's own)
    if (wedge && wedge.real) drawWedgeReal(c, s, wedge);
    else if (wedge) {
      const [, wy] = scr(s, 0, wedge.y);
      GS.spr(c, 'edge_hit_r', 232, clamp(wy - 8, 40, 167), { pal: 'danger' });
    }
  }
  // live: the hit wedge sits on the field edge in the direction the shot came from (seen from the player it hit)
  function drawWedgeReal(c, s, { id, dx, dy }) {
    const a = s.actors[id], [sx, sy] = scr(s, a.x, a.y);
    const kx = dx > 1e-6 ? (247 - sx) / dx : dx < -1e-6 ? (8 - sx) / dx : Infinity;
    const top = port.in0, bottom = port.in1 - 15;            // the wedge's rows (the whole field: 40, 167)
    const ky = dy > 1e-6 ? (port.in1 - sy) / dy : dy < -1e-6 ? (top - sy) / dy : Infinity;
    if (kx <= ky) {
      const y = clamp(R(sy + dy * Math.max(0, kx)) - 8, top, bottom);
      GS.spr(c, 'edge_hit_r', dx > 0 ? 232 : 8, y, { pal: 'danger', flipX: dx < 0 });
    } else {
      const y = dy < 0 ? top : bottom, x = offBody(s, clamp(R(sx + dx * Math.max(0, ky)) - 8, 8, 232), y, 16);
      GS.spr(c, 'edge_hit', x, y, { pal: 'danger', flipY: dy > 0 });
    }
  }

  // The field; in versus once for each view, straight into the layers, clipped to its rows.
  function drawField(L, s, o) {
    if (!s.views) { drawFieldIn(L, s, o); return; }
    const C = [L.bg1, L.bg2, L.obj];
    eachView(s, () => {
      C.forEach(c => { c.save(); c.beginPath(); c.rect(0, port.y0, 256, port.y1 - port.y0 + 1); c.clip(); });
      try { drawFieldIn(L, s, o); } finally { C.forEach(c => c.restore()); }
    });
  }
  function drawFieldIn(L, s, o) {
    o = o || {};
    const f = Math.max(0, s.f), ox = -s.cam.x, oy = port.y0 - s.cam.y, stage = s.stage || STAGE, st = GS.stage(stage);
    L.bg1.drawImage(GS.mapCanvas(stage, SC), ox, oy);
    const wet = s.rain && GS.wetGround(stage, SC, s.rain.wet);   // wet ground
    if (wet) L.bg1.drawImage(wet, ox, oy);
    if (s.rain) shadeGround(L.bg1, s.rain, o.endT);              // storm shadow
    if (s.cake) { GS.cake.holes(L.bg1, GS.cake.shown(s.cake, f), ox, oy, SC); GS.cake.flames(L.bg1, st, ox, oy, SC, f); }
    if (s.face) GS.fuku.nose(L.bg1, s.face, ox, oy, SC);
    GS.drawZone(L.bg1, ox, oy, SC, s.zone, f);   // the zone's ring on the map (over pool water too: zoneOverWater)
    if (st.look === 'gate') GS.drawGateFlags(L.bg1, st, ox, oy, SC, s.zone, f);   // the banners on the gate posts
    GS.drawBlocks(L.bg1, s.blocks, ox, oy, SC, f, s.sandHp, blockLook(s));   // sand (live), over the zone's ring (the fort); trees, strawberries
    if (!s.real) GS.drawPumps(L.bg1, STAGE, s.pumps, ox, oy, SC, f);
    GS.drawDoors(L.bg1, s.doors, ox, oy, SC);          // sliding doors (live), under everyone
    if (s.waves) drawSea(L.bg2, ox, oy, f);
    GS.drawPuddles(L.bg2, stage, s.pools.map(p => p.level), ox, oy, SC, f);
    if (s.rain) drawRainRings(L.bg2, s, st, ox, oy, f);
    if (s.springs) drawSprings(L.bg2, s, st, ox, oy, f);
    if (st.wetZone) zoneOverWater(L.bg2, ox, oy, s, f);
    GS.fx.wave = GS.state.reduced ? null : { y0: FY0, y1: FY1, amp: 1, period: 32, phase: F(f / 2) };
    const c = L.obj;
    if (s.waves) drawWaves(c, s, ox, oy, f);   // a wave (under the pump art at the wall's ends)
    if (s.cake && s.cake.marks) GS.cake.marks(c, s.cake.marks, s.cake.left, GS.app.rules.CAKE_RULES.warn, ox, oy, SC, f);
    if (s.face) GS.fuku.parts(c, s.face.parts, ox, oy, SC);
    // live: the pump art sits one stand-offset beside its tap and may reach a shoreline, so it goes on obj
    // (above the water, under every part and actor)
    if (s.real) drawPumpsAtTap(c, stage, s.pumps, ox, oy, f);
    if (s.face) GS.fuku.sheep(c, s.face, ox, oy, SC);
    if (s.pads) drawPads(c, s, f);
    if (s.items) drawItems(c, s, f);
    if (s.rain) drawRain(c, s, f);              // under the splashes, actors and shots
    if (s.rain) drawBoltMarks(c, s, f);
    if (s.face && o.endT === undefined) GS.fuku.words(c, s.face, ox, oy, SC, f, ...freeRows(s, o));
    drawParts(c, s, f);                         // ground splashes under the actors
    drawActors(c, s, f, o);
    drawShots(c, s, f);
    if (s.rain) drawBolts(c, s, f);             // over everyone
    if (s.cake) { GS.cake.forks(c, s.cake, ox, oy, SC, f); drawActors(c, s, f, o, true); }
    if (s.face) { GS.fuku.breath(c, s.face, ox, oy, SC, f); drawActors(c, s, f, o, true); }
    if (o.aim) o.aim.forEach((mode, p) => { if (port === FIELD || port.p === p) drawAim(c, s, f, mode, p); });   // (versus: each in their own view)
    drawEdges(c, s, f);
    if (s.waves) drawTideMarks(c, s, f, oy, o);
  }

  // =====================================================================
  // drawing: HUD
  // =====================================================================
  // 16x8 wave-crest strip (b body, e edge, l light: the H6 colours unless waveCanvas is given others; '.' = clear)
  const WAVE = [
    'bbbbbbbbbbbbbbbb',
    'bbbbbbbbbbbbbbbb',
    'bbbbbbbbbllbbbbb',
    'bbbbbbblleelbbbb',
    'lbbbblee...elbbl',
    'ellllee......lle',
    '.eeee.........e.',
    '................',
  ];
  // the strip, 272 px wide (a tile more, for a strip that rolls): flip for the bottom band; cols: other colours
  // ([body, edge, light] PAL names; none: the frame's own H6); mirror: each tile turned left to right
  const waveStrips = new Map();
  function waveCanvas(flip, cols, mirror) {
    const key = (flip ? 'b' : 't') + (cols ? cols.join() : 'H6') + (mirror ? 'm' : '');
    let cv = waveStrips.get(key); if (cv) return cv;
    cv = GS.makeCanvas(272, 8);
    const x = cv.getContext('2d'), H6 = GS.HUD.H6, P = GS.PAL;
    const cc = cols ? { b: P[cols[0]], e: P[cols[1]], l: P[cols[2]] } : { b: H6[0], e: H6[1], l: H6[2] };
    for (let y = 0; y < 8; y++) for (let i = 0; i < 272; i++) {
      const ch = WAVE[flip ? 7 - y : y][mirror ? 15 - (i % 16) : i % 16]; if (ch === '.') continue;
      x.fillStyle = cc[ch]; x.fillRect(i, y, 1, 1);
    }
    waveStrips.set(key, cv);
    return cv;
  }
  // The HUD's wave strip (top band: y 0; bottom band: flip, y 216). On a stage with a tide it shows the pool on its
  // side (top: the north edge). As the next wave draws near, its strip fills with sea from both ends, a tile at a
  // time (fuse); over the warning it turns bright and rolls in toward the pool from both sides (blinking white in the
  // last third of the warning, its last second); while the wave fills the pool it foams and rolls faster. Under
  // reduced motion it does not roll.
  const TIDE_CALM = ['waterDeep', 'waterDk', 'water'], TIDE_WARN = ['waterDk', 'water', 'waterHi'];
  const TIDE_HOT = ['waterDk', 'water', 'white'], TIDE_SURGE = ['water', 'waterHi', 'white'];
  const tideWave = (s, top) => s.waves && s.waves.find(w => w.top === top);   // the wave on a band's side
  // a wave's column on its band, by the camera of the field next to it
  const waveX = (s, wv) => clamp(R(wv.x - (s.views ? s.views[wv.top ? 0 : 1] : s).cam.x), 16, 240);
  const waveOn = wv => wv.ph >= 0 && wv.ph < 2;                               // coming or filling its pool
  function drawStrip(c, s, f, top) {
    const flip = !top, y = top ? 0 : 216;
    c.drawImage(waveCanvas(flip), 0, y);
    const wv = tideWave(s, top);
    if (!wv) return;
    if (!waveOn(wv)) {
      const n = wv.fuse < 0 ? 0 : Math.min(8, F(wv.fuse * 8 + 1e-9)), cv = waveCanvas(flip, TIDE_CALM);
      if (n > 0) { c.drawImage(cv, 0, 0, 16 * n, 8, 0, y, 16 * n, 8); c.drawImage(cv, 256 - 16 * n, 0, 16 * n, 8, 256 - 16 * n, y, 16 * n, 8); }
      return;
    }
    const surge = wv.ph >= 1, cols = surge ? TIDE_SURGE : wv.ph > 2 / 3 && GS.blink(f, 10, 10) ? TIDE_HOT : TIDE_WARN;
    const px = waveX(s, wv), off = GS.state.reduced ? 0 : (surge ? f : F(f / 2)) % 16;
    c.save(); c.beginPath(); c.rect(0, y, px, 8); c.clip();
    c.drawImage(waveCanvas(flip, cols), off - 16, y);          // left of the pool: rolling right
    c.restore();
    c.save(); c.beginPath(); c.rect(px, y, 256 - px, 8); c.clip();
    c.drawImage(waveCanvas(flip, cols, true), -off, y);        // right of it: mirrored, rolling left
    c.restore();
  }
  // the band's edge row next to the field (top: y 31, bottom: y 191) on the side of a wave coming or filling its
  // pool: water, its white dashes running in toward the pool (standing still under reduced motion)
  function drawShore(c, s, f, top) {
    const wv = tideWave(s, top);
    if (!wv || !waveOn(wv)) return;
    const y = top ? 31 : 191, px = waveX(s, wv), lap = GS.state.reduced ? 0 : F(f / 2);
    GS.rect(c, 0, y, 256, 1, 'water');
    for (let x = 0; x < 256; x++) if ((Math.abs(x - px) + lap) % 8 < 4) GS.px(c, x, y, 'white');
  }
  function ring(c, x, y, w, h, col) { GS.rect(c, x, y, w, 1, col); GS.rect(c, x, y + h - 1, w, 1, col); GS.rect(c, x, y, 1, h, col); GS.rect(c, x + w - 1, y, 1, h, col); }
  function zoneCol(s, f) { return s.zone === 'contest' ? (GS.alt(f, 20) ? 'blue' : 'orange') : s.zone === 'blue' ? 'blue' : s.zone === 'orange' ? 'orange' : 'neutral'; }

  function captureGauge(c, x, team, val, capturing, f, rtl) {
    GS.rect(c, x, 16, 80, 8, 'ink');
    GS.rect(c, x, 17, 80, 6, team + 'Dk');
    const w = clamp(R(val / 0.375), 0, 80);
    if (w > 0) {
      GS.rect(c, rtl ? x + 80 - w : x, 17, w, 6, team);
      if (capturing && w < 80) GS.rect(c, rtl ? x + 80 - w : x + w - 1, 17, 1, 6, GS.blink(f, 10, 10) ? 'white' : team);
    }
    [27, 53].forEach(d => GS.rect(c, rtl ? x + 79 - d : x + d, 17, 1, 6, 'white'));
  }

  function drawTop(c, s, f) {
    GS.rect(c, 0, 0, 256, 32, 'band');
    drawStrip(c, s, f, true);
    GS.text8(c, 'BLUE', 16, 8, { set: 'H1' });
    GS.text8(c, 'ORANGE', 192, 8, { set: 'H2' });
    const A = s.actors;
    [0, 1, 2].forEach((id, i) => { const a = A[id]; GS.spr(c, a.alive ? 'face' : 'face_x', 64 + i * 8, 8, { pal: a.alive ? 'blue' : 'gray' }); });
    [3, 4, 5].forEach((id, i) => { const a = A[id]; GS.spr(c, a.alive ? 'face' : 'face_x', 168 + i * 8, 8, { pal: a.alive ? 'orange' : 'gray' }); });
    if (s.x2 === 'blue') GS.text8(c, '×2', 88, 8, { set: 'H3' });
    if (s.x2 === 'orange') GS.text8(c, '×2', 152, 8, { set: 'H3' });
    // centre plate: ink, outer 1px ink + inner 1px zone colour
    GS.rect(c, 104, 8, 48, 24, 'ink');
    ring(c, 105, 9, 46, 22, zoneCol(s, f));
    const tm = shownTime(s);
    const set = s.kind === 'finale' || s.finale ? (GS.alt(f, 30) ? 'H4' : 'H3') : tm <= 15 ? 'H4' : 'H0';
    GS.banner(c, GS.pad(tm, 2, '0'), 112, 12, { set });
    // capture gauges and flags
    const cb = capAt(s, Math.max(0, s.f), 'blue'), co = capAt(s, Math.max(0, s.f), 'orange');
    captureGauge(c, 16, 'blue', cb, s.capturing === 'blue', f, false);
    captureGauge(c, 160, 'orange', co, s.capturing === 'orange', f, true);
    GS.spr(c, 'flag', 96, 16, { pal: 'gold' });
    GS.spr(c, 'flag', 152, 16, { pal: 'gold', flipX: true });
    GS.text8(c, fmtCap(cb), 16, 24, { set: 'H1' });
    GS.text8(c, fmtCap(co), 208, 24, { set: 'H2' });
    GS.rect(c, 0, 31, 256, 1, 'frameHi');       // last: the y24 text shadows must not break the band's edge line
    drawShore(c, s, f, true);
  }
  function fmtCap(v) { const t = GS.fixed1(clamp(v, 0, 30)); return t.length < 4 ? '0' + t : t; }
  function fmtWait(fr) { const v = fr / 60; return v >= 10 ? String(Math.ceil(v - 1e-9)) : (Math.ceil(v * 10 - 1e-9) / 10).toFixed(1); }

  // ten cells from x0, `pitch` px apart (YOU's HUD: x32, 7 px); the narrow ones of a player's panel show any amount
  function cells(c, y, val, shown, col, x0 = 32, pitch = 7) {
    const w = pitch - 1, px = n => { const v = clamp(n, 0, 10) * (w / 10); return pitch === 7 ? R(v) : Math.ceil(v - 1e-9); };
    GS.rect(c, x0, y, pitch * 10, 8, 'ink');
    for (let k = 0; k < 10; k++) {
      const x = x0 + k * pitch, cur = px(val - k * 10);
      GS.rect(c, x, y + 1, w, 6, 'dim');
      if (shown > val) { const w2 = px(shown - k * 10); if (w2 > cur) GS.rect(c, x + cur, y + 1, w2 - cur, 6, 'white'); }
      if (cur > 0) GS.rect(c, x, y + 1, cur, 6, col);
    }
  }

  // the state of an actor's weapon w, as the HUD words it
  function weaponStatus(s, a, w) {
    // seconds rounded up, with the same 1e-9 slack as the timer (live recoil 4.0000000000000036 s is RECOIL 5 otherwise)
    if (a.recoil > 0) return { text: 'RECOIL ' + Math.ceil(a.recoil / 60 - 1e-9), set: 'H2' };
    // live: pumpNear = YOU stands still within reach of a free pump, so game.mjs walks YOU onto it and holds fire
    if (a.pose === 'pump' || a.pumpNear) return { text: 'PUMP', set: 'H7' };
    if (a.charge > 0) return { text: 'CHARGE', set: 'H3', charge: a.charge };
    const wait = waitOf(a, w);
    if (wait > 15) return { text: 'WAIT ' + fmtWait(wait), set: 'H0' };
    if (shortOf(s, a, w)) return { text: 'WEAK OK', set: 'H4' };
    return { text: 'READY', set: 'H5' };
  }
  // that state at x, and a charge's four steps from cx, pitch px apart
  function drawStatus(c, s, a, w, x, cx, pitch) {
    const st = weaponStatus(s, a, w);
    GS.text8(c, st.text, x, 208, { set: st.set });
    if (st.charge) for (let i = 0; i < 4; i++) GS.rect(c, cx + i * pitch, 209, pitch - 1, 6, i < st.charge ? (st.charge >= 4 ? 'white' : 'gold') : 'dim');
  }
  // an actor's item effect (live, the special stage): its icon at x and the seconds left at tx (several take turns every
  // second); false: none
  function drawBuff(c, a, f, x, tx) {
    const on = Object.keys(a.buffs || {}).filter(k => a.buffs[k] > 0);
    if (!on.length) return false;
    const k = on[F(f / 60) % on.length], t = a.buffs[k];
    if (buffShown(t, f)) GS.spr(c, 'buff_' + k, x, 200, { pal: ITEM_PAL[k] });
    GS.text8(c, String(Math.ceil(t - 1e-9)), tx, 200, { set: 'H3' });
    return true;
  }

  let darkPal = null;
  function drawBottom(c, s, f) {
    GS.rect(c, 0, 191, 256, 33, 'band');
    GS.rect(c, 0, 191, 256, 1, 'frameHi');
    // two players: a panel each, the radar between them; in co-op until both are down and the HUD shows the ally watched
    const two = s.two && hudActor(s).self, rx = two ? 108 : 204;
    if (two) s.pl.forEach((a, p) => drawPanel(c, s, f, a, p, PANEL_X[p])); else drawHudOne(c, s, f);
    GS.rect(c, rx - 1, 192, 1, 24, 'frameLo'); GS.rect(c, rx + 40, 192, 1, 24, 'frameLo');
    GS.radar(c, rx, 192, radarSnap(s), f);
    // the wave strip last, on a fresh band row, so the y208 text shadows cannot bite into it
    GS.rect(c, 0, 216, 256, 8, 'band');
    drawStrip(c, s, f, false);
    drawShore(c, s, f, false);
  }
  // one player's HUD (the HUD's actor: YOU, or the ally watched)
  function drawHudOne(c, s, f) {
    const a = hudActor(s), w = hudWeapon(s);
    // HP
    GS.text8(c, 'HP', 16, 192, { set: 'H7' });
    const low = a.hp <= 30;
    cells(c, 192, a.hp, s.hpShown, low ? (GS.blink(f, 30, 30) ? 'danger' : 'dangerDk') : 'self');
    GS.text8(c, GS.pad(Math.max(0, Math.ceil(a.hp)), 3), 104, 192, { set: low ? 'H4' : 'H0' });
    if (a.alive && a.vulnerable) { GS.rect(c, 132, 192, 16, 8, 'danger'); GS.text8(c, '×2', 132, 192, { set: 'HK', style: 'plain' }); }
    // water
    GS.spr(c, 'tank_icon', 16, 200, { pal: 'blue' });
    const short = shortOf(s, a, w);
    cells(c, 200, a.water, a.water, short ? 'gray' : 'water');
    const tx = 32 + R(costOf(s, w) * 0.7);
    GS.rect(c, tx, 199, 1, 1, 'gold'); GS.rect(c, tx, 208, 1, 1, 'gold');
    // + the rules' 1e-8 slack: 4.999999999999981 reads 005, and the number reaches the cost exactly when !short
    GS.text8(c, GS.pad(F(a.water + 1e-8), 3), 104, 200, { set: short ? 'HL' : 'H0' });
    // an item effect, or the rain: a drop per step
    if (!drawBuff(c, a, f, 129, 140) && s.rain && s.rain.end === null) {
      const r = s.rain, n = r.step + (r.warning ? 1 : 0);
      for (let k = 0; k < n; k++) if (k < r.step || GS.blink(f, 8, 8)) GS.spr(c, 'drop', 130 + k * 9, 200, { pal: 'water' });
    }
    // weapon name + state
    if (s.label) GS.text8(c, s.label, 16, 208, { set: 'H7' });
    else {
      GS.text8(c, WEAPON_LABEL[w], 16, 208, { set: 'H0' });
      drawStatus(c, s, a, w, 72, 120, 6);
    }
    // weapon icons
    if (!darkPal) darkPal = GS.makePal('blue', { 1: 'ink', 2: 'grayDk', 3: 'gray', 4: 'dim', 7: 'grayDk', 11: 'waterDk', 12: 'waterDk', 13: 'gray', 14: 'grayDk' });
    WEAP.forEach((wn, i) => {
      const x = 152 + i * 16, sel = wn === w;
      GS.rect(c, x, 192, 16, 16, sel ? 'win' : 'dim');
      GS.spr(c, 'icon_' + wn, x, 192, { pal: sel ? 'blue' : darkPal });
      const rem = waitOf(a, wn), tot = totalOf(a, wn);
      if (rem > 0 && tot > 15) GS.half(c, x, 192, 16, Math.ceil(16 * Math.min(1, rem / tot)), 'ink');
      if (s.hudId === 0 && s.glint[wn] > 0) GS.half(c, x, 192, 16, 16, 'white');
      if (a.recoil > 0) GS.half(c, x, 192, 16, 16, 'orange');
      if (sel) { ring(c, x, 192, 16, 16, 'gold'); GS.text8(c, '▲', x + 4, 208, { set: 'H3' }); }
    });
  }
  // One of two players' panels (x8-101, x154-247): ×2 takes turns with the tag while a hit costs them double; an item
  // effect takes the tank's place; a dot over the water marks the picked weapon's cost; a weapon that waits is dim.
  const PANEL_X = [8, 154];
  function drawPanel(c, s, f, a, p, x) {
    const w = a.wsel, up = a.alive, low = up && a.hp <= 30, short = !up || shortOf(s, a, w);
    // tag, HP
    if (up && a.vulnerable && GS.blink(f, 20, 20)) { GS.rect(c, x, 192, 16, 8, 'danger'); GS.text8(c, '×2', x, 192, { set: 'HK', style: 'plain' }); }
    else GS.text8(c, PL_TAG[p], x, 192, { set: up ? PL_SET[p] : 'HL' });
    cells(c, 192, up ? a.hp : 0, up ? a.hpShown : 0, low ? (GS.blink(f, 30, 30) ? 'danger' : 'dangerDk') : PL_COL[p], x + 18, 5);
    GS.text8(c, GS.pad(up ? Math.max(0, Math.ceil(a.hp)) : 0, 3), x + 70, 192, { set: !up ? 'HL' : low ? 'H4' : 'H0' });
    // tank (or item effect), water
    if (!up || !drawBuff(c, a, f, x, x + 8)) GS.spr(c, 'tank_icon', x, 200, { pal: up ? 'blue' : 'gray' });
    cells(c, 200, a.water, a.water, short ? 'gray' : 'water', x + 18, 5);
    if (up) GS.rect(c, x + 18 + R(costOf(s, w) * 0.5), 199, 1, 1, 'gold');
    GS.text8(c, GS.pad(F(a.water + 1e-8), 3), x + 70, 200, { set: short ? 'HL' : 'H0' });
    // weapons, state
    WEAP.forEach((wn, i) => {
      const ix = x + i * 9, waits = !up || waitOf(a, wn) > 15, ch = WEAPON_LABEL[wn][0];
      if (up && wn === w) { GS.rect(c, ix - 1, 208, 9, 8, waits ? 'goldDk' : 'gold'); GS.text8(c, ch, ix, 208, { set: 'HK', style: 'plain' }); }
      else GS.text8(c, ch, ix, 208, { set: waits ? ['dim', 'ink', 'dim'] : 'HL' });
    });
    if (up) drawStatus(c, s, a, w, x + 30, x + 79, 4); else GS.text8(c, 'DOWN', x + 30, 208, { set: 'H4' });
  }

  function radarSnap(s) {
    const f = Math.max(0, s.f);
    return {
      stage: s.stage || STAGE, zone: s.zone, blocks: s.blocks, doors: s.doors, cake: s.cake, face: s.face && s.face.parts,   // blocks, doors, cake, face: live only (else the stage's own)
      views: (s.views || [{ ...FIELD, cam: s.cam }]).map(vw => ({ x: vw.cam.x, y: vw.cam.y, h: vw.y1 - vw.y0 + 1, col: s.views ? PL_COL[vw.p] : 'gray' })),
      // ratio: the real water (live); the mock's script empties a pool by its level, so level 0 reads dry
      pools: s.pools.map((p, i) => ({ ratio: s.real || p.level > 0 ? p.water / p.capacity : 0, gone: p.level < 0, dryBlink: s.dryAt[i] >= 0 ? f - s.dryAt[i] : undefined })),
      pumps: s.pumps.map(p => ({ level: p.level, operating: p.operating, gone: p.gone })),
      // (an enemy's charge shows: in versus everyone is one of the two's enemy)
      actors: s.actors.map(a => ({ x: a.x / SC, y: a.y / SC, col: s.two && a.self ? PL_COL[a.player] : a.team, self: a.self, alive: a.alive, charging: a.charge > 0 && (!!s.views || a.team === 'orange') })),
    };
  }

  // the message window's box (x, y, w, h), in versus a bar over the line between the views; its open share (0..1:
  // opening over 6f, open for the line's dur, closing over 6f); and the port's rows it leaves free (it covers the top of
  // the field, but the foot of versus' upper view)
  const MSG_WIN = [8, 32, 240, 32], VS_MSG = [8, 100, 240, 24];
  const msgWin = s => (s.views ? VS_MSG : MSG_WIN);
  function msgOpen(m) { const t = m.t, d = m.dur; return t < 6 ? GS.step(t, 0, 6) : t < 6 + d ? 1 : 1 - GS.step(t, 6 + d, 6); }
  function freeRows(s, o) {
    const m = s.msg.cur, open = m && !o.noMsg ? msgOpen(m) : 0; if (open <= 0) return [port.y0, port.y1];
    const [, y, , h] = msgWin(s), hh = open < 1 ? Math.max(2, R((h * open) / 2) * 2) : h, y0 = y + ((h - hh) >> 1);   // GS.win's opening
    return port.p === 0 ? [port.y0, Math.min(port.y1, y0)] : [Math.max(port.y0, y0 + hh), port.y1];
  }
  function drawMsg(c, s) {
    const m = s.msg.cur; if (!m) return;
    const open = msgOpen(m);
    if (open <= 0) return;
    const [x, y, w, h] = msgWin(s);
    GS.win(c, x, y, w, h, { fill: 'half', tone: m.tone, open });
    if (open >= 1) GS.text16(c, m.text, 128, y + ((h - 16) >> 1), { align: 'center' });
  }
  // versus: the line between the two views, and their labels
  function drawSplit(c, s) {
    const y = VS_VIEWS[0].y1 + 1;
    GS.rect(c, 0, y, 256, VS_VIEWS[1].y0 - y, 'band'); GS.rect(c, 0, y + 1, 256, 1, 'frameHi');
    s.views.forEach(vw => { const l = viewLabel(vw); plate(c, l.text, l.x, l.y, PL_SET[vw.p]); });
  }

  // o: { noMsg, noMarker, aim (a mode per player, see aimMode), youTag, endT (drawEnd's clock) }
  function drawScene(L, s, o) {
    o = o || {};
    // set every frame, so no flash outlives its frames
    GS.fx.flash = s.rain ? thunderFlash(s.rain) : 0;
    drawField(L, s, o);
    drawTop(L.hud, s, Math.max(0, s.f));
    drawBottom(L.hud, s, Math.max(0, s.f));
    if (s.views) drawSplit(L.hud, s);
    if (!o.noMsg) drawMsg(L.hud, s);
  }

  // =====================================================================
  // overlays: countdown / demo / pause / end
  // =====================================================================
  // win: the window (x16-239: ~9px side margin for the 200px 3rd line); num, go: the rows of the number and of GO!;
  // inside: both in the window (versus: it stands over the line between the views), else under it, the number dropping in
  const CD_LOOK = { win: [16, 48, 224, 64], num: 128, go: 128, inside: false };
  const VS_CD_LOOK = { win: [8, 72, 240, 80], num: 115, go: 96, inside: true };
  function drawCountdown(L, s) {
    const f = Math.max(0, s.f), c = L.hud, red = GS.state.reduced, look = s.views ? VS_CD_LOOK : CD_LOOK;
    if (red) { if (f < 16) GS.fx.bright = Math.min(15, F(((f + 1) * 15) / 16)); }
    else GS.fx.iris = f < 24 ? { x: s.real ? s.iris[0] : 101, y: s.real ? s.iris[1] : 116, r: R((176 * f) / 24) } : null;
    // the window opens over f24-29 (full when the 3 appears) and closes over the 6f from GO
    if (f >= 24 && f < CD_MSG) {
      const open = f < CD_COUNT ? GS.step(f, 24, 6) : f >= CD_GO ? 1 - GS.step(f, CD_GO, 6) : 1;
      GS.win(c, ...look.win, { fill: 'solid', open });
      if (open >= 1 && !(look.inside && f >= CD_GO)) countdownLines(s).forEach((line, i) => GS.text16(c, line, 128, look.win[1] + 8 + i * 16, { align: 'center' }));
    }
    if (f >= CD_COUNT && f < CD_GO) {
      const n = 3 - F((f - CD_COUNT) / 60), k = (f - CD_COUNT) % 60, dy = !red && !look.inside && k < 4 ? -8 + k * 2 : 0;
      GS.banner(c, String(n), 112, look.num + dy, { size: 32, set: 'H0' });
    }
    if (f >= CD_GO && f < CD_END) GS.banner(c, 'GO!', 80, look.go, { size: 32, set: 'H3' });
  }

  function drawDemo(L, s) {
    if (GS.blink(Math.max(0, s.f), 32, 32)) GS.banner(L.hud, 'DEMO PLAY', 80, 72, { set: 'H0' });
  }

  // mock field scenes: the aim mark (stills always show the mouse crosshair) and the YOU tag before GO
  function mockFieldOpts(s, forStill) {
    const k = s.kind;
    let aim = null;
    if (k !== 'demo' && k !== 'spectate' && !beforeGo(s)) aim = [forStill || (GS.state.layout === 'pc' && !GS.state.touch) ? 'mouse' : 'assist'];
    return { aim, youTag: beforeGo(s) };
  }
  function drawMockField(L, s, forStill) {
    drawScene(L, s, mockFieldOpts(s, forStill));
    if (s.kind === 'countdown') drawCountdown(L, s);
    if (s.kind === 'demo') drawDemo(L, s);
  }

  // ---- pause
  // cursor x16 / x128, text 8px after the 8px cursor (x32 / x144) so ▶ does not touch the label
  const PAUSE_ITEMS = [
    { id: 'cont', label: 'つづける', x: 32, y: 164, cx: 16 },
    { id: 'retry', label: 'やりなおす', x: 144, y: 164, cx: 128 },
    { id: 'stage', label: 'ステージ選択', x: 32, y: 184, cx: 16 },
    { id: 'manual', label: 'せつめいしょ', x: 144, y: 184, cx: 128 },
  ];
  function newPauseMenu() { return GS.menu({ items: PAUSE_ITEMS.map(i => Object.assign({}, i)), cols: 2, index: 0 }); }
  function fieldWater(s) { return s.pools.reduce((n, p) => n + (p.level > 0 ? p.water : 0), 0) + s.pumps.reduce((n, p) => n + p.water, 0); }
  function drawPauseWin(c, s, t, menu, open) {
    // x8 y32 w240 h184 (y32-215): on the 8px grid and covering the bottom band's y208 text row; the contents keep their own y
    GS.win(c, 8, 32, 240, 184, { fill: 'solid', open });
    if (open < 1) return;
    if (GS.blink(t, 30, 30)) GS.banner(c, 'PAUSE', 88, 44, { set: 'H0' });
    // whole map 1/10 (120x72) with a 1px frame
    const mx = 16, my = 64, f = Math.max(0, s.f);
    const stage = s.stage || STAGE;
    ring(c, mx - 1, my - 1, 122, 74, 'frameHi');
    c.save(); c.beginPath(); c.rect(mx, my, 120, 72); c.clip();
    c.drawImage(GS.mapCanvas(stage, 0.1), mx, my);
    GS.drawBlocks(c, s.blocks, mx, my, 0.1, f, s.sandHp, blockLook(s));
    GS.drawDoors(c, s.doors, mx, my, 0.1);
    GS.drawPuddles(c, stage, s.pools.map(p => p.level), mx, my, 0.1, f);
    GS.drawZone(c, mx, my, 0.1, s.zone, f);
    if (s.face) GS.fuku.parts(c, s.face.parts, mx, my, 0.1);
    GS.drawPumps(c, stage, s.pumps, mx, my, 0.1, f);
    if (s.cake) GS.cake.holes(c, s.cake.holes, mx, my, 0.1);
    if (s.cake && s.cake.marks) GS.cake.marks(c, s.cake.marks, 3, 3, mx, my, 0.1, t);
    s.actors.forEach(a => {
      if (!a.alive) return;
      const x = R(mx + a.x * 0.3), y = R(my + a.y * 0.3);
      if (a.self && s.face) GS.circle(c, x, y, 4, 'ink');   // (the ring stands out from the skin)
      if (a.self) GS.circle(c, x, y, 3, s.two ? PL_COL[a.player] : 'white');
      GS.rect(c, x - 1, y - 1, 2, 2, a.team);
    });
    if (s.views) s.views.forEach((vw, p) => ring(c, R(mx + vw.cam.x * 0.3), F(my + vw.cam.y * 0.3), 77, 24, PL_COL[p]));
    else ring(c, R(mx + s.cam.x * 0.3), R(my + s.cam.y * 0.3), 77, 48, 'gray');
    c.restore();
    // info
    const A = s.actors, ab = A.filter(a => a.team === 'blue' && a.alive).length, ao = A.filter(a => a.team === 'orange' && a.alive).length;
    const st = GS.stage(stage);
    GS.text8(c, st.tag, 144, 64, { set: st.tagSet });
    GS.text8(c, 'TIME  ' + GS.pad(shownTime(s), 2, '0'), 144, 76);
    GS.text8(c, 'ALIVE', 144, 88);
    GS.text8(c, String(ab), 192, 88, { set: 'H1' }); GS.text8(c, '-', 200, 88); GS.text8(c, String(ao), 208, 88, { set: 'H2' });
    GS.text8(c, 'WATER', 144, 100);
    GS.text8(c, s.real ? GS.pad(s.fieldWater, 3) + '/' + s.fieldTotal : GS.pad(fieldWater(s), 3) + '/900', 144, 110, { set: 'H5' });
    if (s.two) s.pl.forEach((a, p) => {         // two players: each one's weapon
      GS.text8(c, PL_TAG[p], 144, 122 + p * 10, { set: PL_SET[p] });
      GS.text8(c, WEAPON_LABEL[a.wsel], 168, 122 + p * 10);
    });
    else GS.text8(c, WEAPON_LABEL[hudWeapon(s)], 144, 122);
    GS.text16(c, st.short + ' ' + romStageName(stage), 16, 140);
    menu.draw(c, t);
  }

  // ---- end banners
  // out = frame the mosaicOut (32f; reduced: 16f fade) starts; the result appears out + fade + 8f black.
  // end-final: the result appears 123f after the decision (reduced 66f), so out = 123-32-8 = 83 (reduced 66-16-8 = 42).
  const OUT_FADE = () => (GS.state.reduced ? 16 : 32);
  function endTiming(kind) {
    const red = GS.state.reduced;
    if (kind === 'end-final') return red ? { slow: false, flash: false, banner: 5, out: 66 - 16 - 8 } : { slow: true, flash: false, banner: 51, out: 123 - 32 - 8 };
    const b = red ? 5 : 7;
    return { slow: false, flash: !red, banner: b, out: b + 16 + 90 };
  }
  // the decisions the mock end-* scenes show (game.mjs winner / reason): endInfo words the banner as in a live match
  const MOCK_END = {
    'end-final': { winner: 0, reason: '全滅' }, 'end-set': { winner: 0, reason: '陣地を30秒確保' },
    'end-timeup': { winner: 1, reason: 'タイムアップ' }, 'end-draw': { winner: null, reason: 'タイムアップ' },
  };
  const END_TONE = { win: 'blue', lose: 'orange', draw: 'std' };
  function drawEnd(L, s, kind, t) {
    const E = s.endE, T = endTiming(kind), c = L.hud;
    // hide the YOU ▼ once the banner is up: through the half band it read as a stray glyph between the words
    drawScene(L, s, { noMsg: true, noMarker: t >= T.banner, endT: t });
    // no end flash right after a strike
    const thunderNear = s.rain && s.rain.thunder !== null && GS.state.frame - s.rain.thunder < 60;
    GS.fx.flash = T.flash && !thunderNear && t >= 5 && t < 7 ? 1 : GS.fx.flash;
    if (t < T.banner) return;
    // the field dims once BLUE has lost; in versus the loser's view does
    const lost = s.views ? s.views[E.lost] : E.lost === 0;
    if (lost) { GS.fx.dim = true; GS.fx.dimTarget = 'bg'; GS.fx.dimRows = s.views ? [lost.y0, lost.y1] : null; }
    GS.half(c, 0, 88, 256, 32, 'ink');
    const k = t - T.banner, red = GS.state.reduced;
    if (E.drop) {
      // one letter every 4f, falls from y-16 in 12f (accelerating), then a 2px bounce
      Array.from(E.banner).forEach((ch, i) => {
        const kk = red ? 99 : k - i * 4; if (kk < 0) return;
        const p = (kk + 1) / 12, dy = kk < 12 ? R(-16 + 16 * p * p) : kk < 14 ? -2 : 0;
        GS.banner(c, ch, E.x + i * 16, 96 + dy, { set: E.set });
      });
    } else {
      let x = E.x;
      if (k < 12) x = R(256 + (E.x - 4 - 256) * GS.ease.out((k + 1) / 12));
      else if (k < 16) x = E.x - 4 + (k - 11);
      GS.banner(c, E.banner, x, 96, { set: E.set });
    }
    if (k >= 16) {
      GS.win(c, 24, 120, 208, 24, { fill: 'solid', open: GS.step(k, 16, 6) });
      if (k >= 22) GS.text16(c, E.sub, 128, 124, { align: 'center' });
    }
  }

  // =====================================================================
  // runtime (mock path; the real match has its own below, see LIVE)
  // =====================================================================
  const mock = { kind: null, sim: null, lock: 0, mouseAim: false, leave: -1, menu: null, pauseFrom: 'normal', closing: -1, resultAt: -1 };

  // The queue is taken first and each event stands alone: a sound or announcement that throws is dropped, and
  // neither plays again next frame nor holds up the ones behind it.
  function consumeEvents(s) {
    const ev = s.ev; s.ev = [];
    for (const e of ev) {
      try {
        if (e.sfx) GS.sfx(e.sfx, e.pan != null ? { pan: e.pan } : undefined);
        if (e.say) GS.shell.say(e.say, e.sub === false ? { sub: false } : { tone: e.tone });
        if (e.shake) GS.shake(e.shake[0], e.shake[1]);
      } catch (err) { GS.warnOnce('play:event', '[play] event dropped', err); }
    }
  }

  function goPause() { GS.go('play', 'pause', { from: mock.kind, sim: mock.sim }); }
  function goTitle(state) {
    if (GS.screens.title) GS.go('title', state);
    else GS.go('play', 'countdown');
  }
  function setDeckWeapon() { if (mock.sim) GS.shell.setDeck({ type: 'play', weapon: WEAP[mock.sim.weapon] }); }

  function userAim(s, input) {
    const p = input.pointer, ox = s.cam.x, oy = s.cam.y - FY0;
    if (p.type === 'mouse') {
      if (p.inside && p.x >= 0 && (p.moved || mock.mouseAim)) { mock.mouseAim = true; s.userAim = { x: p.x + ox, y: p.y + oy }; }
    } else {
      const st = input.stick;
      if (st.x || st.y) { const a = input.aim; s.userAim = { x: a.x + ox, y: a.y + oy }; }
    }
  }

  function enterMockField(st, params) {
    const p = params || {};
    mock.kind = st; mock.mouseAim = false; mock.leave = -1;
    if (p.sim && p.sim.kind === st) { mock.sim = p.sim; mock.lock = 10; }
    else { mock.sim = makeSim(st); advance(mock.sim); mock.lock = 0; }
  }
  function updateMockField(t, input) {
    const s = mock.sim; if (!s) return;
    if (t === 0) GS.shell.setCursor(s.kind === 'demo' || s.kind === 'spectate' ? '' : 'none');
    if (s.kind === 'demo') {
      if (mock.leave >= 0) { mock.leave++; if (mock.leave >= 32) goTitle('title'); }
      else if (input.pressed('any') || input.pointer.justDown) { mock.leave = 0; GS.transition('fadeOut', { frames: 32 }); }
    } else if (mock.lock > 0) mock.lock--;
    else {
      if (input.pressed('pause')) { goPause(); return; }
      if (input.pressed('restart')) { GS.go('play', 'countdown'); return; }
      if (input.pressed('weapon') && s.hudId === 0) { s.weapon = (s.weapon + 1) % 3; s.actors[0].weapon = WEAP[s.weapon]; GS.sfx('cursor'); setDeckWeapon(); }
      if (s.hudId === 0) userAim(s, input);
    }
    if (t > 0) { if (s.stop > 0) s.stop--; else advance(s); }   // hit stop: hold the scene, keep drawing
    const you = s.actors[0];
    const [yx, yy] = scr(s, you.x, you.y);
    GS.input.aimOrigin = { x: yx, y: yy };
    consumeEvents(s);
  }

  function enterPause(st, params) {
    const p = params || {};
    mock.kind = 'pause'; mock.closing = -1; mock.leave = -1;
    mock.pauseFrom = p.from && PAUSABLE.indexOf(p.from) >= 0 ? p.from : 'normal';
    mock.sim = p.sim || preroll('normal', GS.MOCK.play.pause.frame);
    mock.menu = newPauseMenu();
    // aria-live at once (also for the auto pause on blur / hidden / rotate, when no frame may run for a while);
    // the window shows PAUSE, so no subtitle. The menu then announces the selected item.
    GS.shell.say('ポーズ', { sub: false });
  }
  // Both paths: one step of the pause menu. P = mock / real (menu, closing, leave); go = that path's ways out
  // (resume after the 6f close, retry at once, stage select after the 16f fade).
  function pauseStep(P, t, input, go) {
    if (t === 0) { GS.sfx('pause'); GS.shell.setCursor(''); GS.activeMenu = P.menu; P.menu.setIndex(P.menu.index); }
    if (P.closing >= 0) { if (++P.closing >= 6) go.resume(); return; }
    if (P.leave >= 0) { if (++P.leave >= 16) go.stage(); return; }
    if (input.pressed('restart')) { go.retry(); return; }
    if (t < 6) return;                          // window still opening: the menu waits
    if (input.pressed('pause') || input.pressed('back')) { P.closing = 0; return; }
    const id = P.menu.update(input);
    if (id === 'cont') { GS.sfx('ok'); P.closing = 0; }
    else if (id === 'retry') { GS.sfx('ok'); go.retry(); }
    else if (id === 'stage') { GS.sfx('ok'); P.leave = 0; GS.transition('fadeOut', { frames: 16 }); }
    else if (id === 'manual') { GS.sfx('ok'); GS.shell.openManual('p8'); }   // GS.app.openManual is this same call
  }
  const MOCK_PAUSE = { resume: () => GS.go('play', mock.pauseFrom, { sim: mock.sim }), retry: () => GS.go('play', 'countdown'), stage: () => goTitle('stage1') };
  function drawPauseOf(L, t, s, menu, closing) {
    drawScene(L, s, { noMsg: true, aim: null });
    let dim, open;
    if (closing >= 0) { dim = 1 - closing / 6; open = 1 - GS.step(closing, 0, 6); }
    else { dim = Math.min(1, (t + 1) / 8); open = GS.step(t + 1, 0, 6); }
    GS.fx.dim = dim; GS.fx.dimTarget = 'bgobj'; GS.fx.flash = 0;   // no strike flash under the menu
    drawPauseWin(L.hud, s, t, menu, open);
  }

  function enterEnd(st) {
    mock.kind = st; mock.sim = makeEndSim(st); advance(mock.sim); mock.resultAt = -1;
  }
  // Both paths, at end-clock t: end-final's slow motion (a step every 6f over t5-50, then every frame), the banner's
  // line, the jingle 16f later (o = 'win' | 'lose' | 'draw') and the mosaic out. P = mock / real (resultAt).
  // True on the frame the result screen is due.
  function endStep(P, s, t, o, step) {
    const T = endTiming(s.kind), E = s.endE;
    if (T.slow && t >= 5 && (t > 50 || (t - 5) % 6 === 0)) step(s);
    if (t === T.banner) GS.shell.say(E.banner + ' ' + E.sub, { tone: E.tone || END_TONE[o] });
    if (t === T.banner + 16) GS.sfx(o);         // the jingle plays here once (a live result page 1 never repeats it)
    if (t === T.out) { GS.transition('mosaicOut'); P.resultAt = t + OUT_FADE() + 8; }
    if (P.resultAt < 0 || t < P.resultAt) return false;
    P.resultAt = -1; return true;
  }
  function updateEnd(t) {
    const s = mock.sim, o = outcomeOf(MOCK_END[s.kind]);
    if (t === 0) GS.shell.setCursor('');
    if (endStep(mock, s, t, o, advance)) {
      if (GS.screens.result) GS.go('result', o + '-1', { from: s.kind });
      else goTitle('title');
    }
    consumeEvents(s);
  }

  // =====================================================================
  // LIVE: the real match (GS.app.game = game.mjs) on this screen
  // =====================================================================
  // Entered only with params.live (GS.app.startRound / retry / startDemo). The view v has the mock sim's shape
  // (v.real = true) and is refreshed from the Game every frame, so every drawing function above is shared and
  // the live screen looks the same as the mock path. game.update(1/60, input) runs inside this screen's fixed
  // 60 fps update, so GS.tick(n) advances the match deterministically (?seed=N).
  const DEMO_MAX = 1800;                             // the title demo shows at most 30 s of a match
  const TEAMS = ['blue', 'orange'];
  const LIVE_PAUSABLE = ['countdown', 'normal', 'spectate'];
  const TXT = {                                       // message lines of both paths (names are filled in where they are used)
    dry: dir => dir + 'の 水たまりが 枯れた', finale: sec => '水が つきた! のこり' + sec + '秒',   // the pool's compass name, the seconds left
    rule: ['陣地を 30秒 確保するか', 'あいてを ぜんめつで かち!'],   // the countdown window, under the stage's name
    vsRule: ['陣地 30秒か ぜんめつで かち!'],                         // (versus: in one line)
    start: '中央の 陣地を とれ!', blue: 'ブルーが 陣地を 確保!', orange: 'オレンジが 陣地を 確保!', contest: '陣地を とりあい中!',
    neutral: '陣地が 中立に もどった', selfDown: 'やられた… なかまを おうえん', hp30: '体力わずか! かくれよう',
    hp6: '通常弾 1発で ダウン!', hp4: 'あと 1発で ダウン!', blue25: 'ブルー あと5秒で かち!', orange25: 'オレンジ あと5秒で かち!',
    vsWin: ['ブルーチームの かち!', 'オレンジチームの かち!'],   // versus: under the end banner
    left15: 'のこり 15秒!', hints: ['陣地の中は ダメージ×2', 'ポンプ中は うてない!', '水が へった! 水たまりへ'],
    demo: ['水たまりで 水を ほきゅう!', '陣地を とると こうげき×2!', 'ぜんめつ させても かち!', '陣地を 30秒 とれば かち!'],
    // a stage with sand: its hints at the start (the second with items only); YOU's item lines, the tag over whoever
    // takes an item
    sand: ['すなは うつと くずれる!', 'ひかる すなに アイテム!'],
    // the forest (a stage with look 'forest'): its hints at the start (the second where trees grow again), and the
    // long barrel's once YOU picks it (tests/lab.test.mjs checks that they fit the ROM)
    forest: ['きは うつと たおれる!', 'たおれた きは また はえる!', 'ロングで 1れつ なぎたおせ!'],
    drop: 'アイテムが ふってくる!',   // a stage with drop pads: its hint at the start
    // a stage with a tide: TIDE_RULES.warn seconds before each wave, its pool's side (top: ▲) and compass name (<= 3
    // glyphs); the rule, once at the start (the two pools' names). tests/lab.test.mjs checks these lines fit the ROM
    // (written out there): change both together
    tide: (dir, top) => (top ? '▲' : '▼') + dir + 'に なみが くる!',
    tideTip: (a, b) => 'なみは ' + a + 'と' + b + 'に 交代で くる',
    // a stage with sliding doors: its hints at the start (tests/lab.test.mjs checks that they fit the ROM)
    door: ['ふすまは ちかづくと ひらく!', 'とじた ふすまは 弾を とめる!'],
    // the checkpoint (a stage with look 'gate'): its hints at the start (tests/lab.test.mjs checks that they fit the
    // ROM)
    gate: ['陣地は せきしょの もん!', '上下の うら道から まわれ!'],
    // a stage with springs (v.springs): its hints at the start (tests/lab.test.mjs checks that they fit the ROM)
    spring: ['上と下の いずみは 枯れない!', '陣地の 水でも ダメージ×2!'],
    // a stage with rain: its hints, and the sky's lines as each step nears and begins
    rain: ['雨が ふると タンクに 水!', 'のこり30秒で どしゃぶり!'],
    sky: [['もうすぐ 雨が ふる!', '雨が ふってきた!'], ['もうすぐ どしゃぶり!', 'どしゃぶりと かみなりだ!']],
    bolt: { tip: 'しるしに かみなりが おちる!', hit: 'かみなりに うたれた!', ko: name => name + 'に かみなりが おちた' },
    // the cake: its hint at the start; a piece marked, the second bite, the last piece left, a player tossed
    cake: { tip: 'いちごを うつと アイテム!', warn: 'フォークの かげから にげろ!', bite: 'サンタが ひとくち ガブッ!',
      last: 'さいごの ひときれ!', toss: 'フォークに とばされた!' },
    // the fukuwarai: its two hints at the start, the sheep at the nose
    part: ['まゆも くちも うつと すべる!', 'からだで おして たてに しろ!'], sniff: 'ひつじが はなを くすぐる!',
    items: { dash: 'ダッシュぐつ! はやい!', nozzle: 'ジャンボノズル! ×2', coat: 'レインコート! むてき!',
      endless: 'むげんタンク! うちほうだい', bucket: 'バケツ! 水が まんタン', heal: 'ばんそうこう! かいふく' },
    itemTag: { dash: 'DASH!', nozzle: '×2!', coat: 'GUARD!', endless: 'FREE!', bucket: 'FULL!', heal: 'HEAL!' },
  };
  // active: this screen shows the real match (set by enter; else the mock path runs). v: the view.
  // mouseIdle: steps without mouse motion / button (see readControl). guide: one player aims without the mouse (a pad, the
  // fire key), so the range guide shows (aimMode). endT: the end banner's own clock (see enterReal / updateRealEnd).
  const real = { active: false, v: null, lock: 0, leave: -1, mouseAim: false, mouseIdle: 0, pauseFrom: 'normal', closing: -1, menu: null,
    resultAt: -1, deckWeapon: null, guide: false, endT: 0, pads: 0 };
  const msgFrom = v => (v.vs ? CD_END : CD_MSG);      // the start line's frame (versus: once GO! has left its place)
  const MOUSE_IDLE_KEYS = 180;                        // 3 s of keys-only steering: the keys aim again (see readControl)
  const liveApp = () => (GS.app && GS.app.live && GS.app.game ? GS.app : null);
  // Two players (live only: v.two; co-op v.coop, versus v.vs). v.pl: the players' actors by player number: actor 0, and
  // 1 (co-op) or 3 (versus). In co-op the field view keeps both inside these margins (map px: room for the tag over a
  // head and the bars under the feet), which the rules' leash (game.mjs COOP: 696 x 381 world px, the view less the
  // margins) always allows.
  const COOP_VIEW = { l: 12, r: 11, t: 21, b: 10 };
  // an actor's name in a line (two players: a player's tag)
  const N16 = id => (real.v.two && played(real.v, id) ? PL_TAG[real.v.actors[id].player] : GS.NAME16[id]);
  const played = (v, id) => v.actors[id].self;        // a player's actor

  function romStageName(id) { const st = GS.stage(id); return st ? (st.nameRom ? st.nameRom.join('') : st.name) : ''; }
  function poolDir(stage, i) { const st = GS.stage(stage), p = st && st.pools[i]; return p && p.dir ? p.dir : ''; }

  // The Game operates a pump AT its tap point, so live draws the pump art one PUMP_LAYOUT.stand away: the
  // footprints and the operator sit on the real operating spot (mock: pump at the tap, operator at tap + stand).
  function drawPumpsAtTap(c, stage, pumps, ox, oy, f) {
    const base = GS.PUMP_LAYOUT, sd = base.stand, sh = p => [p[0] - sd[0], p[1] - sd[1]];
    GS.PUMP_LAYOUT = Object.assign({}, base, { body: sh(base.body), lever: sh(base.lever), foot: sh(base.foot), gauge: sh(base.gauge), dropFrom: sh(base.dropFrom), stand: [0, 0] });
    try { GS.drawPumps(c, stage, pumps, ox, oy, SC, f); } finally { GS.PUMP_LAYOUT = base; }
  }

  // Build every cached static image of a stage once (map at 1/3, 1/10, 1/30, all 6 puddle levels, the rain's wet
  // ground) when its first round starts, so no level change rasterises one mid-match (~5-10 ms each).
  const warmed = new Set();
  function prewarm(id) {
    if (warmed.has(id)) return;
    warmed.add(id);
    const c = GS.makeCanvas(8, 8).getContext('2d');
    [SC, 0.1, 1 / 30].forEach(k => GS.mapCanvas(id, k));
    for (let lv = 0; lv <= 5; lv++) [SC, 0.1].forEach(k => GS.drawPuddles(c, id, [lv, lv, lv, lv], 0, 0, k, 0));
    if (GS.stage(id).look === 'cake') GS.cake.prewarm();
    if (GS.stage(id).face) GS.fuku.prewarm(GS.stage(id).face, SC);
    if (GS.stage(id).look === 'rain') for (let k = 1; k <= GS.WET_LEVELS; k++) GS.wetGround(id, SC, k);
  }

  function makeView(kind) {
    const app = GS.app, g = app.game, id = g.stage ? g.stage.id : 'tutorial', C = app.rules.CONFIG;
    // two players, unless bots play for them (?auto=1): then the view is one player's
    const two = g.players === 2 && !g.autopilot, vs = two && g.versus, pl = two ? g.played : [0];
    const v = {
      real: true, kind, stage: id, round: app.round, f: 0, two, vs, coop: two && !vs,
      // versus: each player's view of the field: its rows, its player (p; id: the actor) and team, who it follows, its
      // camera (v.cam: the first one's), its hit wedge and when its player was last hit (GS.state.frame)
      views: vs ? VS_VIEWS.map((rows, p) => Object.assign({ p, id: pl[p], team: TEAMS[p], follow: pl[p], cam: { x: 0, y: 0 }, wedge: null, hitAt: -99 }, rows)) : null,
      actors: [], bullets: [], parts: [], beams: [], ev: [],
      cam: { x: 0, y: 0 }, iris: [128, 112], zone: 'neutral', x2: null, capturing: null, finale: false,
      remaining: g.remainingTime(), scores: g.scores.slice(),
      pools: g.puddles.map(p => ({ level: GS.poolLevel(p.water, p.capacity), water: p.water, capacity: p.capacity })),
      pumps: g.taps.map(t => ({ level: GS.pumpLevel(t.water), water: t.water, operating: false, footOn: false })),
      msg: { q: [], cur: null }, hudId: 0, follow: 0, label: null,
      glint: { normal: 0, splash: 0, long: 0 }, lastWait: { normal: 0, splash: 0, long: 0 },
      hpShown: g.actors[0].hp, userAim: null, wedge: null, dryAt: g.puddles.map(() => -1), endE: null, stop: 0,
      fieldWater: 0, fieldTotal: Math.round(g.initialTotalWater - g.actors.length * C.initialWater),
      // the Game's blocks and lying items (empty but on the special stage, the forest and the cake), and a
      // block's full hp (its cracks, a tree's worn steps)
      blocks: g.blocks, items: g.items, sandHp: app.rules.SAND.hp,
      // a forest (look 'forest'): its blocks drawn as trees (GS.drawBlocks opts; now: the match's seconds); each
      // block's hp as last seen (a drop is a hit: leaves fall); the frames the last rustle and tree fall were heard
      trees: GS.stage(id).look === 'forest' ? { look: 'forest', now: 0, regrow: g.stage.regrow || 0 } : null,
      blockHp: g.blocks.map(b => b.hp), rustleF: -99, timberF: -1,
      // the drop pads (a stage with pads) and the seconds until each one's next item lands (-1: one lies there)
      pads: g.pads, padIn: [],
      // the sliding doors (a stage with doors): g: the Game's; open: as last seen; slide: 0 shut .. 1 open, as drawn
      doors: g.doors.map(d => ({ g: d, x: d.x, y: d.y, w: d.w, h: d.h, open: d.open, slide: d.open ? 1 : 0 })),
      // the springs (pools that well up: game.mjs well), by index in pools (null without one): see drawSprings
      springs: g.puddles.some(p => p.well) ? g.puddles.flatMap((p, i) => (p.well ? [i] : [])) : null,
      // a stage with a tide (null without one): each pool's wave (see syncView, drawWaves), its pool's x (map px) and
      // side (top: on the north edge); the last wave announced, the last one heard arriving and the last one landed
      // (-1: none yet)
      waves: g.tide ? g.tide.ids.map(id => { const p = g.puddles.find(q => q.id === id); return { id, ph: -1, fuse: -1, left: -1, n: -1, x: p.x * SC, top: p.y < C.height / 2 }; }) : null,
      tideSeen: -1, tideHeard: -1, tideLanded: -1,
      // a stage with rain (null without): the sky, the ground's wetness, and the lightning's marks and bolts
      rain: g.rain ? { step: 0, warning: false, time: 0, warned: 0, begun: 0, wet: 0, end: null, thunder: null, marks: [], bolts: [], seen: -1 } : null,
      // the cake (null without; syncCake): the eaten pieces (holes) and the marked ones, the seconds left to their bite;
      // the bites the fork is still at; the blocks standing a step ago. matchCake: the last second rung, and the steps
      // last warned of, swung at and heard
      cake: g.cake ? { eaten: g.cake.eaten, holes: g.holes.slice(), marks: null, left: null, bites: [], stood: [], sec: 0, warned: 0, swung: 0, heard: g.cake.eaten } : null,
      // the fukuwarai (null without; syncFace): its parts, who shot last, the seconds to the sneeze (null: none coming), how
      // far the next one reaches and the last one reached (world units), the frame of it, whether the nose runs since; the
      // frames of the last sounds
      face: g.face ? { parts: [], shooter: null, left: null, warn: app.rules.FACE_RULES.warn, r: 0, blown: 0, f0: -999, run: false, sneezed: g.face.sneezed, sec: 0, slideF: -99, tossF: -99 } : null,
      seenFx: new WeakSet(), seenEv: new WeakSet(), boost: new Map(), lastCombat: g.combatSequence,
      tips: {}, zoneSeen: 'neutral', zoneSince: 0, zoneSaid: 'neutral', poolW: g.puddles.map(p => p.water), dryArmed: g.puddles.map(() => true),
      prevRemain: g.remainingTime(), prevScores: g.scores.slice(), lastSec: 99, heartT: 0,
    };
    g.effects.forEach(e => v.seenFx.add(e)); g.events.forEach(e => v.seenEv.add(e));
    prewarm(id);
    if (v.views) v.cam = v.views[0].cam;
    // self: a player's actor; player: whose (0, 1; else -1); hpShown, prevHp, assistId, lockF, wsel: a player's HP trail,
    // HP a step ago, aim-assist target and its mark's clock, and weapon as shown (see cycleWeapon)
    v.actors = g.actors.map(ga => ({
      g: ga, id: ga.id, team: TEAMS[ga.team], self: pl.indexOf(ga.id) >= 0, player: pl.indexOf(ga.id), alive: ga.alive, was: ga.alive,
      hpShown: ga.hp, prevHp: ga.hp, assistId: -1, lockF: 0, wsel: ga.weapon,
      x: ga.x * SC, y: ga.y * SC, hp: ga.hp, water: ga.water, weapon: ga.weapon, pose: 'field', faceLeft: ga.team === 1,
      dir: ga.team ? 8 : 0, ang: ga.aim, flashT: 0, lastFlash: -99, hpBarT: 0, charge: 0, chargeLv: 0, locked: false, wasLocked: false,
      aimA: null, rayX: null, rayY: null, recoil: 0, flinch: 0, ko: -1, moving: false, vulnerable: false, gold: false, slow: false, pumpNear: false,
      buffs: ga.buffs,                         // item effects, seconds left (the Game's own object)
      cool: { normal: 0, splash: 0, long: 0 }, coolT: { normal: 12, splash: 48, long: 900 }, gcool: 0, gcoolTotal: 12, shots: ga.stats.shots,
    }));
    v.pl = pl.map(i => v.actors[i]);
    syncView(v);
    cameraReal(v, true);
    // the iris opens on the player (co-op: between the two; versus: on the middle of the field)
    const a = v.pl[0], b = v.pl[v.pl.length - 1];
    v.iris = vs ? [128, (FY0 + FY1) >> 1] : scr(v, (a.x + b.x) / 2, (a.y + b.y) / 2);
    return v;
  }

  // the time a tide's wave n comes (game.mjs moveTide; n -1: one period before the first)
  const waveTime = (T, n) => T.first + n * T.period;
  // Refresh the view from the Game (positions, HUD values, pools, pumps, zone, shots). Display-only state
  // (flash timers, parts, messages, KO frames) lives in the view.
  function syncView(v) {
    const app = GS.app, g = app.game, rules = app.rules, C = rules.CONFIG;
    v.remaining = g.remainingTime(); v.scores = g.scores.slice();
    if (v.trees) v.trees.now = g.time;
    v.zone = g.contested ? 'contest' : g.zoneOwner === 0 ? 'blue' : g.zoneOwner === 1 ? 'orange' : 'neutral';
    v.x2 = g.zoneOwner == null ? null : TEAMS[g.zoneOwner];
    v.capturing = g.state === 'playing' ? v.x2 : null;
    v.finale = g.finaleEndsAt !== null;
    if (v.cake) syncCake(v, g);
    if (v.face) syncFace(v, g);
    // (level -1: gone with its piece of cake)
    g.puddles.forEach((p, i) => { const q = v.pools[i]; q.water = p.water; q.capacity = p.capacity; q.level = p.gone ? -1 : GS.poolLevel(p.water, p.capacity); });
    g.taps.forEach((t, i) => {
      const q = v.pumps[i], near = g.actors.filter(a => a.alive && rules.distance(a, t) <= C.tapRadius);
      q.water = t.water; q.level = GS.pumpLevel(t.water); q.gone = !!t.gone;
      q.operating = near.some(a => a.tapId === t.id); q.footOn = g.usableTap(t) && near.length > 0;
    });
    v.fieldWater = Math.max(0, Math.ceil(g.remainingWater() - 1e-7));
    // a tide, a spring, the rain or a sneeze into the pools: the field total follows it, rounded up as the field water is
    if (g.tide || v.springs || g.rain || g.face) v.fieldTotal = Math.ceil(g.initialTotalWater - g.actors.length * C.initialWater - (g.rain ? g.rain.inTanks : 0) - 1e-7);
    if (v.rain) {
      const r = v.rain, S = rules.RAIN_RULES.steps, t = g.time;
      r.step = g.rain.step; r.warning = g.rain.warning; r.time = t;
      r.wet = r.step < 1 ? 0 : [S[1].at, (S[1].at + S[2].at) / 2, S[2].at, S[2].at + 10].filter(at => t > at).length;
      if (g.state === 'ended' && r.end === null) r.end = v.f;
      r.marks = g.rain.marks.map(m => ({ x: m.x * SC, y: m.y * SC, r: m.r * SC, at: m.at, strikeAt: m.strikeAt }));
    }
    v.padIn = g.pads.map(p => (p.dropAt === null ? -1 : p.dropAt - g.time));
    if (v.waves) {
      // ph: 0..1 over the warning before the next wave, 1..2 while a wave fills its pool, 2..3 over WAVE_AFTER seconds
      // after that, else -1. n: the number of the wave the pool is on (next or last); left: the seconds to its next
      // wave (-1: the other pool's); fuse: 0..1 from the end of the last wave's surge (or the start) to the next one's
      // warning, on its pool (-1 elsewhere, and when it would come after time-up). Once the match is over no wave
      // comes: none is shown coming (a wave already in shows as it was)
      const t = g.tide, T = rules.TIDE_RULES, at = waveTime(T, t.wave), since = g.time - at, left = t.nextAt - g.time;
      const from = t.wave < 0 ? 0 : at + T.surge, to = t.nextAt - T.warn, over = g.state === 'ended';
      for (const wv of v.waves) {
        const next = wv.id === t.nextId && !over, last = t.wave >= 0 && wv.id === t.ids[t.wave % 2];
        wv.ph = wv.id === t.surging ? 1 + Math.min(1, since / T.surge)
          : next && left <= T.warn ? 1 - Math.max(0, left) / T.warn
          : last && since < T.surge + WAVE_AFTER ? 2 + (since - T.surge) / WAVE_AFTER : -1;
        wv.n = next ? t.wave + 1 : last ? t.wave : -1;
        wv.left = next ? left : -1;
        wv.fuse = next && wv.ph < 0 && left <= v.remaining + 1e-9 ? clamp((g.time - from) / (to - from), 0, 1) : -1;
      }
    }
    g.actors.forEach((ga, i) => {
      const a = v.actors[i], pump = ga.alive && ga.tapId != null;
      a.alive = ga.alive; a.x = ga.x * SC; a.y = ga.y * SC; a.hp = ga.hp; a.water = ga.water; a.weapon = ga.weapon;
      // 0..1 of its flight off the cake or from the sneeze (the end of the match lands it: the view stands still from then on)
      a.hop = ga.alive && ga.air > 0 && g.state !== 'ended' ? 1 - ga.air / (g.face ? rules.FACE_RULES : rules.CAKE_RULES).air : null;
      if (a.hop !== null) { const k = (1 - a.hop) * SC; a.x += (ga.airFrom.x - ga.x) * k; a.y += (ga.airFrom.y - ga.y) * k; }
      if (g.state !== 'ready') a.wsel = ga.weapon;          // (before GO: the one picked, see cycleWeapon)
      a.pose = pump ? 'pump' : 'field';
      a.ang = ga.charge > 0 ? ga.chargeAim : ga.aim;
      if (pump) { a.faceLeft = true; a.ang = Math.PI; } else a.faceLeft = Math.cos(a.ang) < -0.05;
      a.dir = GS.dir16(Math.cos(a.ang), Math.sin(a.ang));
      a.charge = ga.alive && ga.charge > 0 ? 1 + Math.min(3, F((ga.charge * 60) / 12 + 1e-6)) : 0;   // orb: 4 steps of 12f
      a.locked = a.charge > 0 && ga.charge >= C.longChargeDuration - C.longLockDuration - 1e-8;       // last 12f: aim fixed
      a.aimA = a.charge > 0 ? ga.chargeAim : null;
      if (a.locked) { const e = rules.longRayEnd(ga, ga.chargeAim, g.shotStops()); a.rayX = e.x * SC; a.rayY = e.y * SC; } else a.rayX = a.rayY = null;
      a.recoil = ga.alive ? ga.recoil * 60 : 0; a.flinch = ga.alive ? ga.flinch : 0;
      a.moving = ga.alive && Math.hypot(ga.vx, ga.vy) > 1;
      a.vulnerable = rules.incomingDamageMultiplier(ga) > 1;
      a.gold = v.x2 === a.team || ga.buffs.nozzle > 0;             // the zone's x2, or the nozzle item's
      a.slow = ga.alive && ga.puddleId != null && !(ga.buffs.dash > 0);
      // waits in frames; a wait that grows starts a new "total" (icon shadow = rest / total)
      WEAP.forEach(w => { const cw = ga.weaponCooldowns[w] * 60; if (cw > a.cool[w] + 0.5) a.coolT[w] = cw; a.cool[w] = cw; });
      const gc = ga.cooldown * 60; if (gc > a.gcool + 0.5) a.gcoolTotal = gc; a.gcool = gc;
    });
    v.bullets = g.bullets.map(b => {
      if (!v.boost.has(b.id)) v.boost.set(b.id, !!b.boosted);
      return { x: b.x * SC, y: b.y * SC, vx: (b.vx * SC) / 60, vy: (b.vy * SC) / 60, rem: (b.remaining || 0) * SC,
        type: b.weak ? 'weak' : b.weapon, gold: !!b.boosted && !b.weak, team: TEAMS[b.team] };
    });
  }

  // how far sneeze n of the match (from 0) reaches
  const sneezeReach = n => { const { blasts } = GS.app.rules.FACE_RULES; return blasts[Math.min(n, blasts.length - 1)][0]; };
  // The fukuwarai: its parts (the eyes look at who shot last), the seconds to the sneeze and its reach.
  function syncFace(v, g) {
    const k = v.face, { at, parts, sneezed } = g.face, shot = g.bullets[g.bullets.length - 1];
    if (shot) k.shooter = shot.owner;
    const last = g.actors.find(a => a.alive && a.id === k.shooter), look = last ? [last.x, last.y] : null;
    k.parts = parts.map(p => ({ ...p, flash: p.hitAt >= 0 && g.time - p.hitAt < .05, look }));
    k.left = at !== null && g.state === 'playing' && at - g.time <= k.warn ? at - g.time : null;
    k.r = sneezeReach(sneezed);
    k.run = v.f - k.f0 < 40;                           // the nose runs into the pool under it
  }
  // The fukuwarai: the sheep's baa, a sniff each second of the breath, the sneeze, the parts slid.
  function matchFace(v, g, demo) {
    const k = v.face, f = v.f, sec = k.left === null ? 0 : Math.ceil(k.left - 1e-9);
    if (sec !== k.sec) {
      if (sec > k.sec && !demo && g.face.sneezed < 2) pushMsg(v, 'face', TXT.sniff, 'std', { until: f + 120 });
      k.sec = sec;
      if (sec > 0) v.ev.push({ sfx: sec === k.warn ? 'baa' : 'sniff' });
    }
    if (g.face.sneezed > k.sneezed) {
      k.blown = sneezeReach(k.sneezed);
      k.sneezed = g.face.sneezed; k.f0 = f;
      v.ev.push({ sfx: 'sneeze' }, { shake: [3, 14] });
      const x = GS.ZONE.x * SC, y = GS.ZONE.y * SC;
      for (let i = 0; i < 20; i++) {
        const an = i * Math.PI / 10, sp = .9 + GS.hash2(i, 5) * 1.1;
        v.parts.push({ type: 'splash', x: x + Math.cos(an) * 12, y: y + Math.sin(an) * 12, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, t0: f, dur: 24 });
      }
    }
    for (const p of g.face.parts) if (p.hitAt >= 0 && g.time - p.hitAt < 1e-9 && f - k.slideF >= 5 && sfxNear(v, 'slide', (p.x + p.w / 2) * SC, (p.y + p.h / 2) * SC, 16)) k.slideF = f;
  }
  // The cake: its holes, the marked pieces and the seconds to their bite (none once the match is over). A piece just
  // eaten is kept as a picture with its strawberries, pool and pump, for the fork to carry off: v still holds the step before.
  function syncCake(v, g) {
    const k = v.cake, m = g.state === 'ended' ? null : g.cake.marks;
    if (g.cake.eaten > k.eaten) {
      const fresh = g.holes.slice(k.holes.length);
      k.bites = k.bites.filter(b => v.f - b.f0 <= GS.cake.BITE);
      k.bites.push({ f0: v.f, pieces: fresh.map(h => Object.assign({ art: pieceArt(v, g, h) }, h)) });
      k.eaten = g.cake.eaten; k.holes = g.holes.slice();
    }
    k.marks = m && m.pieces;
    k.left = m ? (g.state === 'ready' ? (CD_GO - v.f) / 60 : m.at - g.time) : null;
    k.stood = g.blocks.map(b => b.hp > 0);
  }
  function pieceArt(v, g, h) {
    const cv = GS.makeCanvas(R(h.w * SC), R(h.h * SC)), c = cv.getContext('2d'), ox = -R(h.x * SC), oy = -R(h.y * SC);
    const on = (x, y) => x > h.x && x < h.x + h.w && y > h.y && y < h.y + h.h;
    c.drawImage(GS.mapCanvas(v.stage, SC), ox, oy);
    GS.drawBlocks(c, g.blocks.filter((b, i) => v.cake.stood[i] && on(b.x + b.w / 2, b.y + b.h / 2)).map(b => ({ x: b.x, y: b.y, w: b.w, h: b.h })), ox, oy, SC, 0, null, blockLook(v));
    GS.drawPuddles(c, v.stage, v.pools.map((p, i) => (on(g.puddles[i].x, g.puddles[i].y) ? p.level : -1)), ox, oy, SC, 0);
    drawPumpsAtTap(c, v.stage, v.pumps.map((p, i) => ({ level: p.level, gone: !on(g.taps[i].x, g.taps[i].y) })), ox, oy, 0);
    return cv;
  }

  function tickView(v) {
    const f = v.f;
    v.actors.forEach(a => { if (a.flashT > 0) a.flashT--; if (a.hpBarT > 0) a.hpBarT--; });
    v.parts = v.parts.filter(p => f - p.t0 < p.dur);
    v.beams = v.beams.filter(b => f - b.t0 < b.dur);
    for (const w of v.views || [v]) if (w.wedge && f - w.wedge.t0 >= 30) w.wedge = null;
  }

  // Everything that happened in the last game.update -> parts, sounds, hit stop, shake and the message queue.
  // The steps run in this order (the order of the sounds and messages they queue).
  function processMatch(v) {
    const g = GS.app.game, demo = v.kind === 'demo';
    const fx = matchEffects(v, g);
    matchTrees(v, g);
    matchDust(v);
    matchDoors(v);
    const kills = matchHits(v, g, fx);
    matchKOs(v, kills, demo);
    if (v.rain) matchLightning(v, g, demo);
    if (v.cake) matchCake(v, g, demo);
    if (v.face) matchFace(v, g, demo);
    matchShots(v, g);
    matchPools(v, g, demo);
    matchEvents(v, g, demo);
    matchZone(v, g, demo);
    matchThresholds(v, g, demo);
    matchAlarms(v, g, demo);
  }

  // new effects: drips and long-barrel beams; hit effects by position and beam boosts are returned for matchHits
  function matchEffects(v, g) {
    const f = v.f, hitAt = new Map(), beamBoost = {};
    for (const e of g.effects) {
      if (v.seenFx.has(e)) continue;
      v.seenFx.add(e);
      if (e.kind === 'splash') v.parts.push({ type: 'drip', x: e.x * SC, y: e.y * SC, t0: f, dur: 8 });
      else if (e.kind === 'beam') { v.beams.push({ x0: e.x * SC, y0: e.y * SC, x1: e.endX * SC, y1: e.endY * SC, t0: f, dur: 14 }); beamBoost[e.owner] = !!e.boosted; }
      else if (e.kind === 'hit') hitAt.set(e.x + ',' + e.y, e);
      else if (e.kind === 'crumble') { if (v.trees) treeFall(v, e); else if (v.cake) berryBurst(v, e); else sandBurst(v, e); }
      else if (e.kind === 'toss' && v.face) { if (v.face.tossF !== f && sfxNear(v, 'toss', e.x * SC, e.y * SC, 24)) v.face.tossF = f; }
      else if (e.kind === 'toss') tossed(v, e);
      else if (e.kind === 'regrow') treeGrow(v, e);
      else if (e.kind === 'glow') v.parts.push({ type: 'spark', x: e.x * SC, y: e.y * SC, t0: f, dur: 8 });   // a block lights up
      else if (e.kind === 'item') {
        // the tag over whoever took it; YOU's chime at once (the message line may wait in the queue)
        const a = v.actors[e.owner];
        v.parts.push({ type: 'spark', x: e.x * SC, y: e.y * SC, t0: f, dur: 8 });
        v.parts.push({ type: 'tag', x: a.x, y: a.y - 14, t0: f, dur: 36, text: TXT.itemTag[e.item], set: a.team === 'blue' ? 'H1' : 'H2' });
        if (a.self) v.ev.push({ sfx: 'item' });
      }
    }
    return { hitAt, beamBoost };
  }
  // a sound from map px (x, y), panned to it, when that point lies within m px of the field (a thing heard a little
  // beyond what is seen; versus: of either view); true when it was queued
  function sfxNear(v, sfx, x, y, m) {
    if (!inAnyView(v, () => nearView(v, x, y, m))) return false;
    v.ev.push({ sfx, pan: panOf(v, x, y) }); return true;
  }
  // a broken sand block: chunks thrown up from it, and its crumble sound when it is near the screen. An item
  // coming out sparkles; one that was hidden (the block did not glow) also gets a "!".
  function sandBurst(v, e) {
    const x = e.x * SC, y = e.y * SC, f = v.f;
    for (let i = 0; i < 8; i++) {
      const an = -Math.PI / 2 + (i / 7 - 0.5) * 2.4;
      v.parts.push({ type: 'sand', x: x + (i - 3.5) * 1.5, y, vx: Math.cos(an) * (0.3 + (i % 3) * 0.15), vy: Math.sin(an) * 0.6, t0: f, dur: 18 });
    }
    if (e.item) {
      v.parts.push({ type: 'spark', x, y, t0: f, dur: 8 });
      if (!e.glow) v.parts.push({ type: 'tag', x, y: y - 12, t0: f, dur: 30, text: '!', set: 'H3' });
    }
    sfxNear(v, 'crumble', x, y, 48);
  }
  // a forest: a hit on a tree shakes leaves off it (and rustles, near the screen; one rustle every 4f at most)
  function matchTrees(v, g) {
    if (!v.trees) return;
    g.blocks.forEach((b, i) => {
      const was = v.blockHp[i]; v.blockHp[i] = b.hp;
      if (!(b.hp < was) || b.hp <= 0) return;
      const x = (b.x + b.w / 2) * SC, y = (b.y + b.h / 3) * SC, f = v.f;
      for (let j = 0; j < 3; j++) v.parts.push({ type: 'leaf', x: x + (j - 1) * 4, y, vx: (j - 1) * .3, ph: (b.id * 3 + j + f) % 16, t0: f, dur: 28 });
      if (f - v.rustleF >= 4 && sfxNear(v, 'rustle', x, y, 16)) v.rustleF = f;
    });
  }
  // a tree falling: a burst of leaves and splinters, and it cracks and thuds near the screen
  function treeFall(v, e) {
    const x = e.x * SC, y = e.y * SC, f = v.f;
    for (let i = 0; i < 9; i++) v.parts.push({ type: 'leaf', x: x + (i - 4) * 2, y: y - 3, vx: (i - 4) * .25, ph: i * 5 % 16, t0: f, dur: 36 });
    for (let i = 0; i < 4; i++) {
      const an = -Math.PI / 2 + (i / 3 - 0.5) * 2;
      v.parts.push({ type: 'chip', x, y: y + 2, vx: Math.cos(an) * .5, vy: Math.sin(an) * .6, t0: f, dur: 16 });
    }
    if (v.timberF !== f && sfxNear(v, 'timber', x, y, 48)) v.timberF = f;
  }
  // a tree standing again from its stump: a puff of leaves, and a chirp near the screen
  function treeGrow(v, e) {
    const x = e.x * SC, y = e.y * SC, f = v.f;
    v.parts.push({ type: 'spark', x, y, t0: f, dur: 8 });
    for (let i = 0; i < 4; i++) v.parts.push({ type: 'leaf', x: x + (i - 1.5) * 4, y: y - 4, vx: (i - 1.5) * .2, ph: i * 3, t0: f, dur: 20 });
    sfxNear(v, 'sprout', x, y, 16);
  }
  // a strawberry shot to pieces: juice, a few leaves and the item's sparkle
  function berryBurst(v, e) {
    const x = e.x * SC, y = e.y * SC, f = v.f;
    for (let i = 0; i < 7; i++) {
      const an = i * Math.PI * 2 / 7;
      v.parts.push({ type: 'splash', x, y, vx: Math.cos(an) * .6, vy: Math.sin(an) * .45, t0: f, dur: 16, pal: 'danger' });
    }
    for (let i = 0; i < 4; i++) v.parts.push({ type: 'leaf', x: x + (i - 1.5) * 4, y: y - 6, vx: (i - 1.5) * .3, ph: i * 3, t0: f, dur: 24 });
    if (e.item) v.parts.push({ type: 'spark', x, y, t0: f, dur: 8 });
    sfxNear(v, 'berry', x, y, 48);
  }
  // the fork tossed a body off its piece: the damage, and a player's own line (versus: none)
  function tossed(v, e) {
    const a = v.actors[e.owner];
    markHit(v, a, a.x, a.y);
    sfxNear(v, 'toss', a.x, a.y, 48);
    if (!a.self) return;
    v.parts.push({ type: 'num', x: e.x * SC, y: e.y * SC - 10, t0: v.f, dur: 30, text: String(Math.round(e.damage)), gold: false });
    if (v.views) v.views[a.player].hitAt = GS.state.frame;
    else pushMsg(v, 'self', (v.coop ? N16(a.id) + ' ' : '') + TXT.cake.toss, 'danger');
  }
  // The cake: a line as a piece is marked (the first three times, then only with a player on it), a bell each second,
  // the fork's swoosh, its bite.
  function matchCake(v, g, demo) {
    const k = v.cake, sec = k.marks ? Math.ceil(k.left - 1e-9) : 0;
    if (sec !== k.sec) { k.sec = sec; if (sec > 0) v.ev.push({ sfx: 'sleigh' }); }
    if (k.marks && k.warned !== k.eaten) {
      k.warned = k.eaten;
      if (!demo && (k.eaten <= 3 || v.pl.some(a => a.alive && onMark(k, a)))) pushMsg(v, 'cake', TXT.cake.warn, 'danger', { until: v.f + Math.ceil(k.left * 60) });
    }
    if (k.marks && k.left * 60 <= GS.cake.DOWN && k.swung !== k.eaten) { k.swung = k.eaten; v.ev.push({ sfx: 'fork' }); }
    if (k.heard === k.eaten) return;
    k.heard = k.eaten;
    v.ev.push({ sfx: 'chomp' }, { shake: [3, 10] });
    for (const h of k.bites[k.bites.length - 1].pieces) for (let i = 0; i < 10; i++) {   // crumbs
      const an = i * Math.PI / 5;
      v.parts.push({ type: 'sand', x: (h.x + h.w / 2) * SC + Math.cos(an) * 14, y: (h.y + h.h / 2) * SC + Math.sin(an) * 10, vx: Math.cos(an) * .7, vy: Math.sin(an) * .5 - .5, t0: v.f, dur: 26 });
    }
    if (demo) return;
    if (k.eaten === g.cake.steps.length) pushMsg(v, 'cake', TXT.cake.last, 'std');
    else if (k.eaten === 2) pushMsg(v, 'cake', TXT.cake.bite, 'std');
  }
  // sliding doors: each slides open or shut over a few frames, and is heard on the screen and a little beyond
  function matchDoors(v) {
    for (const d of v.doors) {
      if (d.open !== d.g.open) {
        d.open = d.g.open;
        sfxNear(v, d.open ? 'door' : 'doorShut', (d.x + d.w / 2) * SC, (d.y + d.h / 2) * SC, 32);
      }
      d.slide = d.open ? Math.min(1, d.slide + 1 / DOOR_OPEN) : Math.max(0, d.slide - 1 / DOOR_SHUT);
    }
  }
  // a dashing actor (the item) leaves a puff behind every 4f while it moves
  function matchDust(v) {
    if (v.f % 4) return;
    for (const a of v.actors) if (a.alive && a.moving && a.buffs.dash > 0) v.parts.push({ type: 'dust', x: a.x, y: a.y + 5, t0: v.f, dur: 12 });
  }

  // new combat events: hit marks, YOU's damage numbers (summed per target), one hit sound, the hit stop and the
  // wedge + shake when YOU is hit (two players: either of them; versus: in that player's view only). Returns the events
  // that knocked an actor out.
  function matchHits(v, g, fx) {
    const A = v.actors, f = v.f;
    let youHit = false, hurt = null;
    const nums = {}, kills = [], guarded = new Set();
    for (const e of g.combatEvents) {
      if (e.id <= v.lastCombat) continue;
      v.lastCombat = e.id;
      const t = A[e.target];
      markHit(v, t, e.x * SC, e.y * SC);
      // a raincoat (item) shed it: GUARD over the target (once a frame) instead of a damage number
      if (e.guarded) { if (!guarded.has(t.id)) { guarded.add(t.id); v.parts.push({ type: 'tag', x: t.x, y: t.y - 10, t0: f, dur: 20, text: 'GUARD', set: 'H0' }); } }
      else if (played(v, e.owner)) {
        youHit = true;
        const hx = fx.hitAt.get(e.x + ',' + e.y);
        const gold = !e.weak && (e.weapon === 'long' ? !!fx.beamBoost[e.owner] : hx && v.boost.has(hx.seed) ? v.boost.get(hx.seed) : g.zoneOwner === g.actors[e.owner].team);
        const n = nums[e.target] || (nums[e.target] = { dmg: 0, gold: false });
        n.dmg += e.damage; n.gold = n.gold || gold;
      }
      if (t.self) { hurt = e; if (v.views) Object.assign(v.views[t.player], { wedge: wedgeOf(v, e), hitAt: GS.state.frame }); }
      if (e.killed) kills.push(e);
    }
    const hitIds = Object.keys(nums);
    hitIds.forEach(id => { const t = A[id]; v.parts.push({ type: 'num', x: t.x, y: t.y - 10, t0: f, dur: 24, text: String(Math.round(nums[id].dmg)), gold: nums[id].gold }); });
    // one hit sound per frame (a splash volley is 5 pellets); hit stop when YOU lands or takes a hit
    if (youHit || hurt) { v.ev.push({ sfx: 'hit', pan: hurt || !hitIds.length ? 0 : panOf(v, A[hitIds[0]].x, A[hitIds[0]].y) }); hitStop(v, STOP_HIT); }
    if (hurt && !v.views) { v.wedge = wedgeOf(v, hurt); v.ev.push({ shake: [2, 4] }); }
    return kills;
  }
  const wedgeOf = (v, e) => ({ real: true, t0: v.f, dx: -e.dx, dy: -e.dy, id: e.target });   // where hit e came from

  // actors that went down: the KO burst (hit stop only for YOU's KOs, made or taken) and the KO lines (a player's KO
  // names them only with two players)
  function matchKOs(v, kills, demo) {
    v.actors.forEach(a => {
      if (a.was && !a.alive) {
        const k = kills.find(e => e.target === a.id);
        koBurst(v, a);
        if (a.self || (k && played(v, k.owner))) hitStop(v, STOP_KO);
      }
      a.was = a.alive;
    });
    if (!demo) kills.forEach(k => {
      const by = v.actors[k.owner], down = N16(k.target);
      koLine(v, k.target, by.self, (by.self && !v.two ? '' : N16(k.owner) + 'が ') + down + 'を たおした' + (by.self ? '!' : ''), by.team, down + 'が やられた…');
    });
  }
  // A knock-out's line (id: who went down; mine: a player's KO). Versus: each a kind of its own, so when the two down
  // each other both are shown. Else, as a player goes down: `fell` while their partner still plays, then YOU's own.
  function koLine(v, id, mine, line, tone, fell = line) {
    const on = played(v, id), kind = mine || on ? 'self' : 'ko';
    if (on && !mine && !v.vs) pushMsg(v, kind, v.pl.some(a => a.alive) ? fell : TXT.selfDown, 'danger');
    else pushMsg(v, v.vs ? 'ko' + id : kind, line, tone, { prio: MPRIO[kind] });
  }

  // New lightning strikes: bolts, one flash and thunder, each body's hit and a KO's line (nobody's kill).
  function matchLightning(v, g, demo) {
    const sky = v.rain, f = v.f, fresh = g.rain.strikes.filter(s => s.id > sky.seen);
    sky.bolts = sky.bolts.filter(b => f - b.f0 < SCORCH);
    if (!fresh.length) return;
    sky.seen = Math.max(...fresh.map(s => s.id));
    sky.thunder = GS.state.frame;
    v.ev.push({ sfx: 'thunder' });
    const hit = new Set(), down = [];
    for (const s of fresh) {
      const x = s.x * SC, y = s.y * SC;
      sky.bolts.push({ id: s.id, x, y, r: s.r * SC, f0: f });
      for (let i = 0; i < 6; i++) {
        const an = (i / 6) * Math.PI * 2;
        v.parts.push({ type: 'splash', x, y, vx: Math.cos(an) * .7, vy: Math.sin(an) * .5, t0: f, dur: 14, pal: 'gold' });
      }
      s.hit.forEach(id => hit.add(id));
      down.push(...s.down);
    }
    hit.forEach(id => { const a = v.actors[id]; markHit(v, a, a.x, a.y - 4); });
    const struck = v.pl.filter(a => hit.has(a.id));   // the players it hit
    if (struck.length) {
      for (const you of struck) {
        v.parts.push({ type: 'num', x: you.x, y: you.y - 10, t0: f, dur: 24, text: String(GS.app.rules.LIGHTNING_RULES.damage), gold: false });
        if (v.views) v.views[you.player].hitAt = GS.state.frame;
      }
      if (!v.views) v.ev.push({ shake: [2, 4] });
      hitStop(v, STOP_HIT);
      // (co-op: whose it was, unless it was both; versus: no line for one player alone)
      if (!demo && !v.vs) pushMsg(v, 'self', (v.coop && struck.length === 1 ? N16(struck[0].id) + ' ' : '') + TXT.bolt.hit, 'danger');
    }
    if (!demo) for (const id of down) koLine(v, id, false, TXT.bolt.ko(N16(id)), 'std');
  }

  // shots (sounds, long-barrel shake and hit stop) and long-barrel charges (tally per orb step / enemy lock-on)
  function matchShots(v, g) {
    const rules = GS.app.rules;
    g.actors.forEach((ga, i) => {
      const a = v.actors[i], mine = a.self;
      if (ga.stats.shots > a.shots) {
        a.shots = ga.stats.shots;
        const long = ga.lastShotWeapon === 'long' && !ga.lastShotWeak, pan = panOf(v, a.x, a.y);
        if (mine) v.ev.push({ sfx: ga.lastShotWeak ? 'shotW' : long ? 'shotL' : ga.lastShotWeapon === 'splash' ? 'shotS' : 'shotN', pan });
        else if (long) v.ev.push({ sfx: 'shotL', pan });
        else if (ga.lastShotWeapon === 'splash' && !ga.lastShotWeak && inAnyView(v, () => onScreen(...scr(v, a.x, a.y)))) v.ev.push({ sfx: 'shotS', pan });
        if (long) { v.ev.push({ shake: [2, 4] }); if (mine) hitStop(v, STOP_LONG); }
      }
      if (mine && a.charge > a.chargeLv) v.ev.push({ sfx: 'tally' });   // YOU: each orb step of the charge
      // an enemy locks its long barrel on, with a player in its reach and sight
      if (!mine && a.locked && !a.wasLocked && v.pl.some(you => you.team !== a.team && you.alive && rules.distance(ga, you.g) < 600 && g.clearPath(ga, you.g))) v.ev.push({ sfx: 'tally', pan: panOf(v, a.x, a.y) });
      a.chargeLv = a.charge; a.wasLocked = a.locked;
    });
  }

  // pools running dry (the compass name from data.js)
  // A pump trickling into a pool that is being drained empties it again and again: announce (and blink the
  // radar) once, then again only after the pool held 20% of its capacity. A spring (well) is never announced: it
  // wells up again at once.
  function matchPools(v, g, demo) {
    const f = v.f;
    g.puddles.forEach((p, i) => {
      if (p.water >= p.capacity * 0.2) v.dryArmed[i] = true;
      if (v.poolW[i] > 0 && p.water <= 0 && v.dryArmed[i] && !p.well && !p.gone) {
        v.dryArmed[i] = false; v.dryAt[i] = f;
        if (!demo) pushMsg(v, 'dry', TXT.dry(poolDir(v.stage, i)), 'std', { sfx: 'dry' });
      }
      v.poolW[i] = p.water;
    });
  }

  // new game events: YOU's items (versus: the tag over the taker says it), the finale (water ran out)
  function matchEvents(v, g, demo) {
    for (const e of g.events) {
      if (v.seenEv.has(e)) continue;
      v.seenEv.add(e);
      if (e.type === 'item' && played(v, e.actor) && !demo && !v.vs) pushMsg(v, 'item', TXT.items[e.item], 'blue');
      if (e.type === 'finale' && !demo) {
        pushMsg(v, 'finale', TXT.finale(Math.ceil(g.remainingTime() - 1e-8)), 'danger', { dur: 180, sfx: 'buzz' });
        const cur = v.msg.cur;                    // the most urgent line: an open window closes now (6f) to make room
        if (cur && cur.kind !== 'finale' && cur.t < cur.dur + 6) cur.t = cur.dur + 6;
      }
    }
  }

  // zone: a state is announced once it held for 20f (a body on the circle's edge would otherwise spam)
  function matchZone(v, g, demo) {
    const f = v.f;
    if (v.zone !== v.zoneSeen) { v.zoneSeen = v.zone; v.zoneSince = f; }
    else if (f - v.zoneSince >= 20 && v.zone !== v.zoneSaid && g.state === 'playing') {
      const prev = v.zoneSaid; v.zoneSaid = v.zone;
      // the window already says this state (it flipped and came back): drop the queued, outdated zone line instead
      const sayZone = (text, tone, extra) => {
        const cur = v.msg.cur;
        if (cur && cur.kind === 'capture' && cur.text === text) { v.msg.q = v.msg.q.filter(m => m.kind !== 'capture'); return; }
        pushMsg(v, 'capture', text, tone, extra);
      };
      // the checkpoint (a stage with look 'gate'): the wooden clappers in place of the chime as the gate changes hands
      const clap = GS.stage(v.stage).look === 'gate';
      if (!demo) {
        if (v.zone === 'blue') sayZone(TXT.blue, 'blue', { sfx: clap ? 'clack' : 'capture' });
        else if (v.zone === 'orange') sayZone(TXT.orange, 'orange', { sfx: (clap ? 'clack' : 'capture') + (v.vs ? '' : 'Enemy') });
        else if (v.zone === 'contest') sayZone(TXT.contest, 'std');
        else if (prev !== 'neutral') sayZone(TXT.neutral, 'std');
      }
    }
  }

  // threshold lines: a team's capture reaching 25 s, 15 s left, YOU's HP steps, the tutorial hints and, after the start
  // line, a stage's own (sand, drop pads, sliding doors, the checkpoint, springs, the fukuwarai, rain and the cake: once;
  // the forest's long-barrel line once YOU holds it; the sky's changes; a tide: its rule once, then each wave as it comes
  // and lands); then keep the values the next step compares with. Two players: YOU is either of them (an HP line says
  // whose). Versus: only the lines for both, so no HP line, tutorial hint or long-barrel line.
  function matchThresholds(v, g, demo) {
    // living: the players whose own lines may come (none in versus); begun: the start line has come
    const rules = GS.app.rules, C = rules.CONFIG, living = v.vs ? [] : v.pl.filter(a => a.alive), begun = v.f > msgFrom(v);
    if (!demo && g.state === 'playing') {
      [0, 1].forEach(t => { if (v.prevScores[t] < 25 && g.scores[t] >= 25 && g.scores[t] < C.captureGoal - 1e-8) pushMsg(v, 'cap25', t ? TXT.orange25 : TXT.blue25, TEAMS[t], { prio: MPRIO.capture }); });
      if (v.prevRemain > 15 && v.remaining <= 15 && !v.finale) pushMsg(v, 'left15', TXT.left15, 'std');
      living.forEach(you => {
        const ph = you.prevHp, hp = you.hp, who = v.coop ? N16(you.id) + ' ' : '';
        if (hp >= ph) return;
        if (hp <= C.weakDamage && ph > C.weakDamage) pushMsg(v, 'lowhp', who + TXT.hp4, 'danger');
        else if (hp <= C.damage && ph > C.damage) pushMsg(v, 'lowhp', who + TXT.hp6, 'danger');
        else if (hp <= 30 && ph > 30) pushMsg(v, 'lowhp', who + TXT.hp30, 'danger');
      });
      if (v.stage === 'tutorial') {             // tutorial-only hints, once each
        if (!v.tips.zone && living.some(you => rules.distance(you.g, rules.ZONE) <= rules.ZONE.r)) { v.tips.zone = 1; pushMsg(v, 'tip', TXT.hints[0], 'std'); }
        if (!v.tips.pump && living.some(you => you.g.tapId)) { v.tips.pump = 1; pushMsg(v, 'tip', TXT.hints[1], 'std'); }
        if (!v.tips.water && living.some(you => you.water < 15)) { v.tips.water = 1; pushMsg(v, 'tip', TXT.hints[2], 'std'); }
      }
      if (v.cake && !v.tips.cake && begun) { v.tips.cake = 1; pushMsg(v, 'tip', TXT.cake.tip, 'std'); }
      if (v.blocks.length && !v.cake && !v.tips.sand && begun) {   // a stage with sand: its hints, once, after the start line
        v.tips.sand = 1;
        if (v.trees) { pushMsg(v, 'tip', TXT.forest[0], 'std'); if (v.trees.regrow) pushMsg(v, 'sand', TXT.forest[1], 'std'); }
        else pushMsg(v, 'tip', TXT.sand[0], 'std');
        if (g.stage && g.stage.items) pushMsg(v, 'sand', TXT.sand[1], 'std');
      }
      // the forest's long-barrel line, once a living YOU holds it and the start hints have left the queue (a line of the
      // same kind would replace one still waiting there)
      if (v.trees && !v.tips.long && begun && living.some(you => you.weapon === 'long') && !v.msg.q.some(m => m.kind === 'tip' || m.kind === 'sand')) {
        v.tips.long = 1; pushMsg(v, 'long', TXT.forest[2], 'std');
      }
      if (g.pads.length && !v.tips.drop && begun) { v.tips.drop = 1; pushMsg(v, 'tip', TXT.drop, 'std'); }
      // a stage's two hints TXT[k], once: the first as a tip, the second as a line of its own kind k (MPRIO)
      const stageHints = k => {
        if (!v.tips[k] && begun) { v.tips[k] = 1; pushMsg(v, 'tip', TXT[k][0], 'std'); pushMsg(v, k, TXT[k][1], 'std'); }
      };
      if (v.doors.length) stageHints('door');                      // sliding doors
      if (GS.stage(v.stage).look === 'gate') stageHints('gate');   // the checkpoint
      if (v.springs) stageHints('spring');                         // springs
      if (v.face) stageHints('part');                              // the fukuwarai's parts
      if (v.rain) stageHints('rain');                              // rain
      const rain = g.rain, sky = v.rain;
      if (rain && begun) {
        // each step of the sky as it nears and begins, and the marks' tip once
        if (rain.warning && sky.warned !== rain.step + 1) {
          sky.warned = rain.step + 1;
          pushMsg(v, 'sky', TXT.sky[rain.step][0], 'std', { until: v.f + Math.ceil((rain.nextAt - g.time) * 60) });
        }
        if (rain.step > sky.begun) {
          sky.begun = rain.step;
          pushMsg(v, 'sky', TXT.sky[rain.step - 1][1], 'std');
          v.ev.push({ sfx: rain.step === 1 ? 'drop' : 'rumble' });
        }
        if (rain.bolts && !v.tips.bolt) { v.tips.bolt = 1; pushMsg(v, 'bolt', TXT.bolt.tip, 'std'); }
      }
      const tide = g.tide;
      if (tide && begun) {
        // a stage with a tide: its rule once at the start; as each wave is shown coming, where it comes (the line
        // never stays up once the wave is there, see msgStep) and its sound; a crash as it reaches its pool; spray and
        // FULL! as it lands on the far shore. v.waves (syncView, just before) holds each pool's side and x.
        const T = rules.TIDE_RULES, poolIx = id => g.puddles.findIndex(p => p.id === id);
        const waveOf = id => v.waves.find(w => w.id === id);
        if (!v.tips.tide) { v.tips.tide = 1; pushMsg(v, 'tip', TXT.tideTip(...tide.ids.map(id => poolDir(v.stage, poolIx(id)))), 'std'); }
        if (tide.wave + 1 !== v.tideSeen && tide.nextAt - g.time <= T.warn) {
          v.tideSeen = tide.wave + 1;
          const nx = waveOf(tide.nextId);
          pushMsg(v, 'tide', TXT.tide(poolDir(v.stage, poolIx(tide.nextId)), nx.top), 'std', { until: v.f + Math.ceil((tide.nextAt - g.time) * 60) });
          v.ev.push({ sfx: 'tide', pan: panOf(v, nx.x) });
        }
        if (tide.surging && tide.wave !== v.tideHeard) {
          v.tideHeard = tide.wave;
          v.ev.push({ sfx: 'surf', pan: panOf(v, waveOf(tide.surging).x) });
        }
        if (tide.wave >= 0 && tide.wave !== v.tideLanded && g.time - waveTime(T, tide.wave) >= T.rise) {
          v.tideLanded = tide.wave;
          landWave(v, waveOf(tide.ids[tide.wave % 2]), tide.wave);
        }
      }
    }
    v.prevScores = g.scores.slice(); v.prevRemain = v.remaining;
    v.pl.forEach(a => { a.prevHp = a.hp; });
  }

  // low HP heartbeat (75f, HP<=6: 51f; GS.sfx mutes it when けいこくおん is OFF), the last 10 s ticks and the BGM hurry
  function matchAlarms(v, g, demo) {
    const C = GS.app.rules.CONFIG, low = v.pl.filter(a => a.alive && a.hp <= 30);   // the players low on HP
    if (!demo && low.length && g.state === 'playing') {
      if (--v.heartT <= 0) { v.ev.push({ sfx: 'heart' }); v.heartT = low.some(a => a.hp <= C.damage) ? 51 : 75; }
    } else v.heartT = 0;
    const sec = Math.ceil(v.remaining - 1e-9);
    if (g.state === 'playing' && sec !== v.lastSec && sec <= 10 && sec > 0) v.ev.push({ sfx: 'tick10' });
    v.lastSec = sec;
    // BGM 03 plays 15% faster for the last 15 s (the finale's clock also starts at 15 s or less)
    if (!demo && !v.hurry && g.state === 'playing' && v.remaining <= 15) { v.hurry = true; if (GS.bgm) GS.bgm.hurry(true); }
  }

  // Versus: each view follows its player and, once they are down, a living mate of theirs (that one while it lives).
  function cameraVs(v, snap) {
    const C = VS_CAM, A = v.actors, ready = beforeGo(v);
    v.views.forEach((vw, p) => {
      const mate = A.find(a => a.alive && a.team === vw.team);
      if (!A[vw.follow].alive && mate) { vw.follow = mate.id; vw.wedge = null; }
      const a = A[vw.follow], cam = vw.cam;
      const ty = a.y - (ready ? CD_ROWS[p] : C.row - clamp(Math.sin(a.ang) * camLead(a), -C.lead, C.lead));
      easeCam(cam, camTarget(a)[0], ty, snap, C.max, C.hold);
      if (vw.follow === vw.id) cam.y = clamp(clamp(cam.y, Math.ceil(a.y - C.keep[1]), F(a.y - C.keep[0])), 0, C.max.y);
    });
  }

  // the live camera (snap: no easing); versus: see cameraVs
  function cameraReal(v, snap) {
    if (v.views) { cameraVs(v, snap); return; }
    const P = v.pl.filter(a => a.alive);
    if (P.length < 2) {
      if (P.length) v.follow = P[0].id;         // (one of the two is down: the other's camera)
      easeCam(v.cam, ...camTarget(v.actors[v.follow]), snap);
      return;
    }
    // Co-op: midway between the points each one's own camera would centre, and always where both stand inside
    // COOP_VIEW's margins (the eased camera too). Before GO the upper one stands just under the countdown window.
    const [a, b] = P, M = COOP_VIEW, T = P.map(camTarget);
    const lo = [Math.max(a.x, b.x) + M.r - 255, Math.max(a.y, b.y) + M.b - (FY1 - FY0)];
    const hi = [Math.min(a.x, b.x) - M.l, Math.min(a.y, b.y) - M.t];
    // (as far apart as the leash lets them, or nearly: the one place that keeps both in, the same every frame)
    const inside = (t, k) => { const c0 = Math.ceil(lo[k]), c1 = F(hi[k]); return c0 >= c1 ? R((lo[k] + hi[k]) / 2) : clamp(t, c0, c1); };
    const tx = inside((T[0][0] + T[1][0]) / 2, 0);
    const ty = inside(beforeGo(v) ? Math.min(a.y, b.y) - CD_UNDER : (T[0][1] + T[1][1]) / 2, 1);
    easeCam(v.cam, tx, ty, snap);
    v.cam.x = clamp(inside(v.cam.x, 0), 0, CAM_MAX.x); v.cam.y = clamp(inside(v.cam.y, 1), 0, CAM_MAX.y);
  }

  // Versus: the mouse is out of play, for either both have the keyboard (it would be one's alone) or a pad each; with one
  // pad, the second player's, the first has it as in co-op.
  const noMouse = v => v.vs && padsHeld() !== 1;
  const padsHeld = () => Math.min(2, GS.input.padCount);   // how many of the two hold a pad (real.pads: the last count)
  // the map point under the mouse (versus: kept on the rows of the first player's view)
  function pointerAim(v, ptr) {
    return { x: ptr.x + v.cam.x, y: (v.views ? clamp(ptr.y, FY0, v.views[0].y1) : ptr.y) - FY0 + v.cam.y };
  }

  // A player's input -> the game's control (p: 0, 1). Mouse (the first player's): ROM point -> world (camera), left =
  // fire (hold = long charge). Touch (shell: left half stick, right half fire): the stick also aims while it is steered.
  // No mouse yet, the second player's keys, a pad without its right stick: the way they walk aims, like the stick; a
  // pad's right stick aims while it leans. aim.mjs AimAssist corrects with scale = CSS px per world unit.
  // The mouse aims from its first motion (or click / held button) over the ROM. After MOUSE_IDLE_KEYS steps of
  // steering with the keys and no mouse motion or button, the keys aim again until the mouse is used; every new
  // round starts with key aim (enterReal).
  function readControl(v, input, p) {
    const app = GS.app, g = app.game, va = v.pl[p], you = va.g, ptr = input.pointer, off = noMouse(v);
    const c = input.control(p, v.two, off), steer = Math.hypot(c.x, c.y) > 0.05;
    if (p === 0) {
      if (ptr.type !== 'mouse' || c.aim || off) { real.mouseAim = false; real.mouseIdle = 0; }
      else if (ptr.inside && (ptr.moved || ptr.justDown || input.fire)) { real.mouseAim = true; real.mouseIdle = 0; }
      else if (real.mouseAim && steer && ++real.mouseIdle >= MOUSE_IDLE_KEYS) { real.mouseAim = false; real.mouseIdle = 0; }
    }
    const mouse = p === 0 && real.mouseAim;
    if (!you.alive) return {};
    let direction = null, cursor = null;
    if (mouse) {
      const m = pointerAim(v, ptr);
      cursor = { x: m.x / SC, y: m.y / SC };
      direction = Math.atan2(cursor.y - you.y, cursor.x - you.x);
    } else if (c.aim) direction = Math.atan2(c.aim.y, c.aim.x);
    else if (steer) direction = Math.atan2(c.y, c.x);
    const shooting = c.fire;
    if (!c.mouse && (shooting || c.aim)) real.guide = true;
    const css = GS.state.scale && GS.state.scale.cssW ? GS.state.scale.cssW / 256 : 3;
    const assist = app.aimAssists[p];
    const aim = assist.resolve(g, you, { direction, shooting, cursor, scale: css / 3 }, 1 / 60);
    const tg = mouse ? null : assist.visibleTarget(g, you, shooting);
    const id = tg == null ? -1 : tg;
    if (id !== va.assistId) { va.assistId = id; va.lockF = v.f; }
    return { x: c.x, y: c.y, aim, shoot: shooting };
  }

  const battleTrack = () => { const v = real.active && real.v; return v && v.cake ? 'xmas' : v && v.face ? 'newyear' : 'battle'; };
  function stepReal(v, input) {
    const app = GS.app, g = app.game;
    v.f++; tickView(v);
    if (v.kind === 'countdown' && v.f <= CD_GO) {
      const f = v.f;
      countdownCues(v, f);
      if (f === CD_GO) {
        g.start();
        v.pl.forEach(a => g.selectWeapon(a.g, a.wsel));   // picked during 3-2-1
        if (GS.bgm) GS.bgm.scene(battleTrack());     // BGM 03 hits with GO (the state is still countdown until CD_END)
      }
      app.countdown = f < CD_GO ? Math.max(0, (CD_GO - Math.max(CD_COUNT, f)) / 60) : -1;
      syncView(v); msgStep(v);
      return;
    }
    const idle = real.lock > 0 || v.kind === 'demo' || g.autopilot;
    const ctl = v.pl.map((a, p) => (idle ? {} : readControl(v, input, p)));
    if (g.state === 'playing') g.update(1 / 60, ctl);
    syncView(v);
    v.pl.forEach((a, p) => { a.pumpNear = pumpNear(g, ctl[p], a.g); });
    processMatch(v);
    if (v.kind === 'countdown' && v.f === msgFrom(v)) pushMsg(v, 'start', TXT.start, 'std');
    if (v.kind === 'demo' && v.f % 120 === 1) pushMsg(v, 'tip', TXT.demo[F(v.f / 120) % 4], 'std');
    msgStep(v);
    const m = v.msg.cur; if (m && m.kind === 'finale' && m.t === 12) v.ev.push({ sfx: 'buzz' });   // finale: buzz x2
    glintStep(v);
    if (v.kind === 'spectate' && !v.views) pickFollow(v);
    v.hpShown = Math.max(hudActor(v).hp, v.hpShown - 0.75);
    cameraReal(v);
    v.pl.forEach(a => { a.hpShown = Math.max(a.hp, a.hpShown - 0.75); });   // each player's own HP trail
  }

  // game.mjs update: an actor with no stick input takes a usable tap within tapRadius that no other living body
  // blocks (closer than 2 radii), walks onto it and holds fire (firing = shoot && !tap) until it stands on it (tapId,
  // pose 'pump'). The HUD shows PUMP for that walk too: the same test on the player's input of this step, which the
  // next update repeats. Bots (autopilot) and the dead never show it. a: the player's actor, the Game's.
  function pumpNear(g, ctl, a) {
    if (g.state !== 'playing' || g.autopilot || !a.alive || a.tapId != null) return false;
    if (Math.hypot(ctl.x || 0, ctl.y || 0) >= 1e-8) return false;
    return !!g.tapInReach(a);
  }

  // spectate: follow a living ally (the HUD shows that ally, WATCH name)
  function pickFollow(v) {
    const g = GS.app.game, ally = g.actors.find(a => a.team === 0 && a.alive);
    if (!ally || g.actors[v.follow].alive) return;
    v.follow = v.hudId = ally.id; v.label = 'WATCH ' + GS.NAME8[ally.id]; v.hpShown = ally.hp;
  }

  // reason / winner -> banner, sub line (with the loss wordings), end state and the team that lost (null: a draw)
  function endInfo(g) {
    const w = g.winner, r = g.reason;
    const E = (kind, banner, x, sub, set, drop) => ({ kind, banner, x, sub, set: set || 'H0', drop: !!drop, lost: w == null ? null : 1 - w });
    if (g.versus && w != null) {                // versus: a win's banner whoever won, and the team that did
      const won = endInfo({ winner: 0, reason: r });
      return won && Object.assign(won, { sub: TXT.vsWin[w], tone: TEAMS[w], lost: 1 - w });
    }
    if (r === '全滅') return w === 0 ? E('end-final', 'FINAL SPLASH!', 24, 'あいてを ぜんめつ!', 'H3') : w === 1 ? E('end-set', 'GAME SET', 64, 'なかまが ぜんめつ…') : E('end-draw', 'DRAW GAME', 56, 'りょうチーム ぜんめつ', 'H0', true);
    if (r === '陣地を30秒確保') return w === 0 ? E('end-set', 'GAME SET!', 56, '陣地を 30秒 確保!') : E('end-set', 'GAME SET', 64, '陣地を 30秒 とられた…');
    if (r === 'タイムアップ' || r === '最終局面終了') {
      if (w == null) return E('end-draw', 'DRAW GAME', 56, '確保タイム どうてん', 'H0', true);
      return E('end-timeup', 'TIME UP!', 64, r === '最終局面終了' ? '水ぎれで タイムアップ' : '確保タイムで しょうぶ');
    }
    return null;
  }
  const outcomeOf = g => (g.winner == null ? 'draw' : g.winner === 0 || g.versus ? 'win' : 'lose');   // (versus: a win whoever's)

  function goRealEnd(v) {
    const app = GS.app, g = app.game, E = endInfo(g) || endInfo(MOCK_END['end-timeup']);
    v.endE = E; v.kind = E.kind; v.msg.q = []; v.msg.cur = null; v.stop = 0;
    app.countdown = -1;
    app.recordResult();                         // once per round (idle-safe); a later R cannot lose the decided result
    GS.go('play', E.kind, { live: true, cont: true });
  }
  function enterSpectate(v) {
    v.kind = 'spectate';
    if (!v.views) { v.follow = 0; v.wedge = null; pickFollow(v); }   // (versus: the views follow mates by themselves, see cameraVs)
    v.msg.q = v.msg.q.filter(m => m.kind !== 'lowhp' && m.kind !== 'tip' && m.kind !== 'long');   // YOU's own warnings are stale now
    const cur = v.msg.cur;
    if (cur && (cur.kind === 'lowhp' || cur.kind === 'tip') && cur.t < cur.dur + 6) cur.t = cur.dur + 6;
    GS.go('play', 'spectate', { live: true, cont: true, keepFx: true });
  }
  function leaveDemo() { real.leave = 0; GS.transition('fadeOut', { frames: 32 }); if (GS.bgm) GS.bgm.stop(32); }
  function goRealPause() { GS.go('play', 'pause', { live: true, from: GS.current.state }); }
  // E / right click / weapon button (the second player: / or their pad's). game.selectWeapon only takes a pick while
  // 'playing', so during 3-2-1 the pick waits in the actor's wsel for GO (stepReal); HUD and deck show it at once, as in
  // the mock.
  function cycleWeapon(v, a) {
    const g = GS.app.game, next = WEAP[(WEAP.indexOf(a.wsel) + 1) % WEAP.length];
    if (g.state !== 'ready' && !g.selectWeapon(a.g, next)) return;
    a.wsel = next; GS.sfx('cursor');
    syncDeckWeapon(v);
  }
  // the deck's weapon button shows YOU's weapon, in spectate the followed ally's (the one the HUD shows; versus: 1P's)
  function syncDeckWeapon(v) {
    if (v.kind !== 'countdown' && v.kind !== 'normal' && v.kind !== 'spectate') return;
    const w = hudWeapon(v);
    if (w !== real.deckWeapon) { real.deckWeapon = w; GS.shell.setDeck({ type: 'play', weapon: w }); }
  }

  function enterReal(st, p) {
    const app = GS.app;
    real.leave = -1; real.closing = -1; real.resultAt = -1;
    const keep = !!(p.resume || p.cont) && real.v && real.v.round === app.round;
    // a new round: the keys aim until the mouse is used again (readControl)
    const fresh = () => { real.guide = false; real.mouseAim = false; real.mouseIdle = 0; };
    if (st === 'pause') {
      if (!real.v || real.v.round !== app.round) { fresh(); real.v = makeView('normal'); }
      real.pauseFrom = LIVE_PAUSABLE.indexOf(p.from) >= 0 ? p.from : real.v.kind === 'spectate' ? 'spectate' : 'normal';
      real.menu = newPauseMenu();
      GS.shell.say('ポーズ', { sub: false });  // as in enterPause
      return;
    }
    if (!keep) {
      fresh();
      real.v = makeView(st); real.lock = 0; real.deckWeapon = null;
      if (st !== 'countdown' && ENDS.indexOf(st) < 0 && app.game.state === 'ready') app.game.start();   // demo / direct entry
      app.countdown = st === 'countdown' ? 3 : -1;
    } else { real.v.kind = st; if (p.resume) real.lock = 10; }   // back from pause: 10f without input
    real.pads = padsHeld();
    if (ENDS.indexOf(st) >= 0) {
      if (!real.v.endE) real.v.endE = endInfo(app.game) || endInfo(MOCK_END[st]);
      // The end timing counts from the decision. goRealEnd (cont) enters inside the deciding step, whose frame already
      // shows the end at 0, and the screen's first update then runs with t = 0 again: the end clock starts at 1
      // there, so end-final reaches the result 123f after the decision (reduced 66f), not 124f.
      real.endT = p.cont ? 0 : -1;
    }
  }

  function updateRealPlay(t, input) {
    const app = GS.app, v = real.v, g = app.game;
    if (!v) return;
    if (t === 0) GS.shell.setCursor(v.kind === 'demo' || v.kind === 'spectate' ? '' : 'none');
    if (v.kind === 'demo') {
      if (real.leave >= 0) { if (++real.leave >= 32) { real.leave = -1; app.endDemo(); return; } }
      else if (input.pressed('any') || input.pointer.justDown) leaveDemo();
    } else if (real.lock > 0) real.lock--;
    else {
      if (input.pressed('pause')) { goRealPause(); return; }
      // (two players: not while one of them plays, R sits among the first player's keys; the pause menu restarts)
      if (input.pressed('restart') && !(v.two && v.kind !== 'spectate')) { app.retry(); return; }
      if (v.kind !== 'spectate') v.pl.forEach((a, p) => { if (input.weaponPressed(p, v.two, noMouse(v))) cycleWeapon(v, a); });
    }
    if (v.two && v.kind !== 'spectate' && padsHeld() !== real.pads) {
      // a pad went: the one left would play the other player
      if (padsHeld() < real.pads) { goRealPause(); GS.shell.toast('コントローラーが はずれました'); return; }
      real.pads = padsHeld(); GS.shell.syncLegend();   // one came: its hints
    }
    if (v.stop > 0) v.stop--;                   // hit stop: hold the match, keep drawing
    else stepReal(v, input);
    const a = v.actors[v.follow], p = scr(v, a.x, a.y);
    GS.input.aimOrigin = { x: p[0], y: p[1] };
    consumeEvents(v);
    if (g.state === 'ended') {
      if (v.kind === 'demo') { if (real.leave < 0) leaveDemo(); }
      else goRealEnd(v);
      return;
    }
    if (v.kind === 'demo') { if (v.f >= DEMO_MAX && real.leave < 0) leaveDemo(); return; }
    if (!v.pl.some(a => a.g.alive) && v.kind !== 'spectate') { enterSpectate(v); return; }   // every player is down
    if (v.kind === 'countdown' && v.f >= CD_END) { v.kind = 'normal'; GS.go('play', 'normal', { live: true, cont: true, keepFx: true }); return; }
    syncDeckWeapon(v);
  }

  // the live pause menu's ways out (see pauseStep)
  const LIVE_PAUSE = { resume: () => GS.go('play', real.pauseFrom, { live: true, resume: true }), retry: () => GS.app.retry(), stage: () => { real.leave = -1; GS.app.toStageSelect(); } };

  function endAdvance(v) {                      // the decided field: effects run out, shots in flight land
    v.f++; tickView(v);
    if (v.face) for (const p of v.face.parts) p.flash = false;
    v.bullets = v.bullets.filter(b => {
      b.x += b.vx; b.y += b.vy; b.rem -= Math.hypot(b.vx, b.vy);
      if (b.rem > 0) return true;
      v.parts.push({ type: 'drip', x: b.x, y: b.y, t0: v.f, dur: 8 }); return false;
    });
  }
  function updateRealEnd(t0, input) {
    const app = GS.app, v = real.v; if (!v) return;
    const o = outcomeOf(app.game);
    if (t0 === 0) GS.shell.setCursor('');
    if (input.pressed('restart')) { app.retry(); return; }
    if (endStep(real, v, ++real.endT, o, endAdvance)) {   // the end clock (see enterReal), not the screen's t0
      app.recordResult();
      if (GS.screens.result) GS.go('result', o + '-1', { live: true, from: v.kind });
      else app.toTitle();
    }
    consumeEvents(v);
  }

  // How player p's aim shows: 'mouse' (the crosshair on the cursor), 'assist' (the range guide along the way they face,
  // and the aim assist's mark) or null: one player on a PC sees none until they use a pad or the fire key.
  function aimMode(v, p) {
    if (!v.pl[p].g.alive) return null;
    if (p === 0 && real.mouseAim) return 'mouse';
    return v.two || real.guide || GS.state.layout !== 'pc' || GS.state.touch ? 'assist' : null;
  }
  function drawRealLive(L, v) {
    const k = v.kind, g = GS.app.game;
    let aim = null;
    if (k !== 'demo' && k !== 'spectate' && !beforeGo(v) && !g.autopilot) {
      aim = v.pl.map((a, p) => aimMode(v, p));
      // the crosshair stays on the cursor even when the camera moved
      if (aim[0] === 'mouse') v.userAim = pointerAim(v, GS.input.pointer);
    }
    drawScene(L, v, { aim, youTag: beforeGo(v) });
    if (k === 'countdown' && v.f < CD_END) drawCountdown(L, v);
    if (k === 'demo') drawDemo(L, v);
  }
  function drawReal(L, st, t) {
    const v = real.v; if (!v) return;
    if (st === 'pause') drawPauseOf(L, t, v, real.menu, real.closing);
    else if (ENDS.indexOf(st) >= 0) drawEnd(L, v, st, Math.max(0, real.endT));
    else drawRealLive(L, v);
  }
  // spectate keeps the play deck (stick / fire pads / weapon button), as deck(st) does on the mock path; a dead YOU's input is
  // dropped by readControl (the weapon button: see syncDeckWeapon)
  function realDeck(st) {
    if (st === 'pause') return { type: 'menu' };
    if (ENDS.indexOf(st) >= 0 || st === 'demo') return { type: 'none' };
    const w = hudWeapon(real.v); real.deckWeapon = w;
    return { type: 'play', weapon: w };
  }

  // =====================================================================
  // registration
  // =====================================================================
  const STATES = ['countdown', 'normal', 'contest', 'lowhp', 'finale', 'spectate', 'pause', 'end-final', 'end-set', 'end-timeup', 'end-draw', 'demo'];
  const LABELS = {
    countdown: 'カウントダウン', normal: 'ふつう（BLUE確保中）', contest: '争奪中', lowhp: 'HP6（低体力）', finale: '最終局面',
    spectate: '観戦', pause: 'ポーズ', 'end-final': '決着 FINAL SPLASH!', 'end-set': '決着 GAME SET!', 'end-timeup': '決着 TIME UP!',
    'end-draw': '決着 DRAW GAME', demo: 'デモ',
  };
  // The shell names the ROM canvas from LABELS (the mock path's scenes, e.g. ふつう（BLUE確保中）) right after enter().
  // A live match renames it once that GS.go is over, with what is really on screen (the zone owner changes
  // without a state change, so the play state does not name it).
  function liveLabel(st) {
    if (ENDS.indexOf(st) >= 0) { const E = real.v && real.v.endE; return '決着' + (E ? ' ' + E.banner : ''); }
    return st === 'normal' ? 'プレイ中' : LABELS[st] || st;
  }
  function queueLiveLabel() {
    Promise.resolve().then(() => {
      const c = GS.current, rom = document.getElementById('rom');
      if (real.active && c.id === 'play' && rom) rom.setAttribute('aria-label', 'ゲーム画面：プレイ ' + liveLabel(c.state));
    });
  }
  const LEGEND_PLAY = {
    pc: 'WASD／矢印：いどう ／ マウス：ねらう ／ 左クリック：うつ（ロングは長おし） ／ E・右クリック：ぶき ／ Esc：ポーズ ／ R：すぐやりなおし',
    touch: '左半分で いどう・右半分で うつ・ぶきボタンで きりかえ',
  };
  // two players' pc hints. Co-op, with pads in hand too (a pad works beside its player's keys: core.js control)
  const LEGEND_COOP = '1P ／ WASD：いどう ／ マウス：ねらう ／ 左クリック・F：うつ ／ E：ぶき ／ 2P ／ 矢印：いどう ／ Enter：うつ ／ /：ぶき ／ Esc：ポーズ';
  // versus, by the pads in hand (padsHeld): none, one (the second player's), one each
  const LEGEND_VS = [
    '1P ／ WASD：いどう・ねらう ／ F・Space：うつ ／ E：ぶき ／ 2P ／ 矢印：いどう・ねらう ／ Enter：うつ ／ /：ぶき ／ Esc：ポーズ',
    '1P ／ WASD：いどう ／ マウス：ねらう ／ 左クリック・F：うつ ／ E：ぶき ／ 2P ／ コントローラー：R うつ・L ぶき ／ Esc・START：ポーズ',
    '1P・2P ／ スティック：いどう・ねらう ／ R：うつ ／ L：ぶき ／ START：ポーズ',
  ];

  GS.registerScreen('play', {
    title: 'プレイ',
    states: STATES,
    labels: LABELS,
    enter(st, params) {
      // the real match only with params.live and a live GS.app (startRound / retry / startDemo); else the mock
      real.active = !!(params && params.live && liveApp());
      if (real.active) { enterReal(st, params); queueLiveLabel(); return; }
      if (FIELD_STATES.indexOf(st) >= 0) enterMockField(st, params);
      else if (st === 'pause') enterPause(st, params);
      else if (ENDS.indexOf(st) >= 0) enterEnd(st);
    },
    update(t, input) {
      const st = GS.current.state;
      if (real.active) {
        if (st === 'pause') pauseStep(real, t, input, LIVE_PAUSE);
        else if (ENDS.indexOf(st) >= 0) updateRealEnd(t, input);
        else updateRealPlay(t, input);
        return;
      }
      if (FIELD_STATES.indexOf(st) >= 0) updateMockField(t, input);
      else if (st === 'pause') pauseStep(mock, t, input, MOCK_PAUSE);
      else if (ENDS.indexOf(st) >= 0) updateEnd(t, input);
    },
    draw(L, t) {
      const st = GS.current.state;
      if (real.active) { drawReal(L, st, t); return; }
      if (!mock.sim) return;
      if (FIELD_STATES.indexOf(st) >= 0) drawMockField(L, mock.sim, false);
      else if (st === 'pause') drawPauseOf(L, t, mock.sim, mock.menu, mock.closing);
      else if (ENDS.indexOf(st) >= 0) drawEnd(L, mock.sim, st, t);
    },
    still(st, L) {
      if (st === 'pause') {
        const s = preroll('normal', GS.MOCK.play.pause.frame);
        const m = newPauseMenu();
        drawScene(L, s, { noMsg: true });
        GS.fx.dim = 1; GS.fx.dimTarget = 'bgobj';
        drawPauseWin(L.hud, s, 0, m, 1);
      } else if (ENDS.indexOf(st) >= 0) {
        // DRAW GAME drops one letter every 4f (last letter lands + bounces by k=46), so its still waits until k=48
        const s = makeEndSim(st), T = endTiming(st), hold = Math.min(T.banner + (s.endE.drop ? 48 : 40), T.out - 1);
        for (let i = 0; i <= hold; i++) advance(s);
        drawEnd(L, s, st, hold);
      } else {
        const s = preroll(st, st === 'countdown' ? 100 : 60);
        drawMockField(L, s, true);
        // the still always shows the DEMO PLAY label (the running blink may be in its off phase at the still frame)
        if (st === 'demo' && !GS.blink(Math.max(0, s.f), 32, 32)) GS.banner(L.hud, 'DEMO PLAY', 80, 72, { set: 'H0' });
      }
    },
    deck(st) {
      if (real.active) return realDeck(st);
      if (st === 'pause') return { type: 'menu' };
      if (ENDS.indexOf(st) >= 0 || st === 'demo') return { type: 'none' };
      return { type: 'play', weapon: mock.sim && mock.sim.kind === st ? WEAP[mock.sim.weapon] : st === 'spectate' ? 'splash' : 'normal' };
    },
    legend(st) {
      if (st === 'pause') return { pc: 'Esc：つづける ／ ↑↓←→：えらぶ ／ Enter：けってい ／ R：やりなおし（確認なし）', touch: '下のボタンで えらんでね' };
      if (st === 'demo') return { pc: 'Enter・クリック：タイトルへ', touch: 'がめんに タッチで タイトルへ' };
      if (ENDS.indexOf(st) >= 0) return { pc: '', touch: '' };
      if (st === 'spectate') return { pc: 'Esc：ポーズ ／ R：すぐやりなおし', touch: 'なかまを おうえん中' };
      const v = real.active && real.v;
      return v && v.two ? { pc: v.vs ? LEGEND_VS[padsHeld()] : LEGEND_COOP, touch: LEGEND_PLAY.touch } : LEGEND_PLAY;
    },
    // BGM (js/bgm.js): silent 3-2-1; BGM 03 (on the cake and the fukuwarai their own) from GO (stepReal asks at CD_GO; and in the
    // demo) through play and spectate; held in pause and going on from there; cut at the decision (the jingle follows)
    bgm(st) {
      if (st === 'pause') return 'pause';
      // a countdown resumed from pause after GO keeps the music (a fresh one starts with real.v.f = 0: silent)
      if (st === 'countdown') return real.active && real.v && real.v.f >= CD_GO ? battleTrack() : null;
      if (ENDS.indexOf(st) >= 0) return null;
      return battleTrack();
    },
    onPause(reason) {
      const st = GS.current.state;
      // auto pause (blur / hidden / rotate): the live match pauses in countdown, play and spectate
      if (real.active) { if (LIVE_PAUSABLE.indexOf(st) >= 0 && real.v) goRealPause(); return; }
      if (PAUSABLE.indexOf(st) >= 0 && mock.sim && mock.leave < 0) goPause();
      void reason;
    },
    // ROM coordinates for the manual's leader lines (p8: ①-⑫ in this order)
    anchors: {
      normal: {
        timer: [128, 20], blueGauge: [56, 20], orangeGauge: [200, 20], alive: [72, 12], attackX2: [96, 12], message: [128, 48],
        zone: [144, 112], self: [101, 110], hp: [66, 196], water: [66, 204], weapon: [176, 200], radar: [224, 204],
      },
      countdown: { info: [128, 80], count: [128, 144], self: [101, 110] },
      pause: { title: [128, 52], map: [76, 100], info: [192, 92], stage: [80, 148], menu: [128, 184] },
      end: { banner: [128, 104], reason: [128, 132] },
    },
  });

  // debugging / tests (S = the mock runtime state, LS = the real match's)
  GS.PLAY = { S: mock, makeSim, makeEndSim, preroll, advance, timeAt, capAt, LS: real, makeView, syncView, endInfo, waitOf, totalOf, weaponStatus, pumpNear, liveLabel };
})();
