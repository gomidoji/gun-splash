/* ガン・スプラッシュ 復刻版 — data
 * Stage geometry and rules come from src/game.mjs (the single source of truth).
 * game.mjs is an ES module and this is a classic script, so the data is converted at start-up:
 *
 *   GS.setGameData(rules)   rules = the game.mjs module namespace ({ STAGES, CONFIG, ZONE, Game, ... })
 *
 * It is called for you by GS.whenReady (core.js boot gate) when GS.installApp(app) brings app.rules:
 *   - index.html: app.mjs installs GS.app (rules = game.mjs) -> GS.STAGES exists before the first ROM frame.
 *   - manual.html: its inline module loads game.mjs with import() and calls
 *     GS.installApp({ live: false, rules }) (GS.boot({headless:true}) waits for it).
 * Nothing hand-copied is kept: without that call GS.STAGES stays undefined and the first read reports it
 * (console.error; in ?debug=1 also a toast) instead of drawing stale geometry.
 *
 * Only the ROM text (kana + the 44 kanji, <= 224 px), the ground colours, a map's look and the pool names
 * are ROM data.
 * The mock datasets GS.MOCK.* (scripted play / result for the stills and the manual) stay below.
 * World = CONFIG.width x CONFIG.height (1200 x 720).
 */
(function () {
  'use strict';
  const GS = window.GS;

  // ---- ROM-only text per game.mjs stage id ------------
  // nameRom 2 lines / levelRom / descRom 3 lines: J16, kana + the 44 allowed kanji, each line <= 224 px.
  // pool names for a stage with one pool in each corner (game.mjs pool id -> name)
  const BY_CORNER = Object.freeze({ 'home-blue': '南西', 'home-orange': '北東', north: '北西', south: '南東' });
  const ROM_TEXT = {
    tutorial: {
      nameRom: ['はじまりの', '中庭'], levelRom: 'にゅうもん',
      descRom: ['水辺を とおって 中央へ。', 'みじかい かべと ひろい道', 'てきは はじめの 4秒 うたない'],
      ground: ['g1a', 'g1b'],
    },
    lanes: {
      nameRom: ['みっつの', '通り道'], levelRom: 'しょきゅう',
      descRom: ['水は 上と下の 通りだけ', 'くんだら 中央の 陣地へ', 'かべの すきまから せめこめ!'],
      ground: ['g2a', 'g2b'],
      // The pools lie in the corners of the top and bottom lanes, so they are named by corner (the compass rule
      // would call the bottom-left one 西).
      poolNames: BY_CORNER,
    },
    alleys: {
      nameRom: ['斜めの', '水路'], levelRom: 'ちゅうきゅう',
      descRom: ['斜めに つらなる 水辺と かど', '水辺を わたって', 'べつの かどから せめこもう!'],
      ground: ['g3a', 'g3b'],
      // The 4 pools lie on one diagonal: 2 in the same direction west-north-west of the zone, 2 east-south-east,
      // so the compass rule below would call the inner one 北 although it is south-east of 西. Named by where
      // they are on the map instead (game.mjs pool id -> name): the corner pools and the two next to the zone.
      poolNames: { 'home-blue': '北西', 'home-orange': '南東', north: '中央西', south: '中央東' },
    },
    maze: {
      nameRom: ['いきどまりの', '路地'], levelRom: 'じょうきゅう',
      descRom: ['水は どれも 路地の おく', 'くみに いけば にげ道なし!', 'かべを たてに 陣地を とれ'],
      ground: ['g4a', 'g4b'],
      // Each pool lies in a dead end in one corner; two of them are west of the zone, so named by corner.
      poolNames: BY_CORNER,
    },
    special: {
      nameRom: ['すなの', 'とりで'], levelRom: 'スペシャル',
      descRom: ['かべは すなで できている', 'うてば くずれて アイテムも', 'とりでを ほって 陣地へ!'],
      ground: ['g5a', 'g5b'],
    },
    // the lab stages (game.mjs LAB_STAGES, ?lab=<id>): their card (title.js 'lab') shows the text as the stage select
    // does (nameRom also on the countdown and the pause)
    drops: {
      nameRom: ['おとどけ', 'ひろば'], levelRom: 'じっけん',
      descRom: ['陣地の 上と下に', 'アイテムが ふってくる', '陣地か アイテムか!'],
      ground: ['g4a', 'g4b'],
    },
    tide: {
      nameRom: ['みちひきの', 'はま'], levelRom: 'じっけん',
      descRom: ['北と 南に 交代で', 'なみが おしよせて', '水たまりが いっきに みちる!'],
      ground: ['g3a', 'g3b'],
    },
    // look 'house': core.js drawHouse draws the map as a mansion on a floor of its own, so this entry's ground is not
    // drawn (it is there because convert reads one from every entry)
    rooms: {
      nameRom: ['こべやの', 'やしき'], levelRom: 'じっけん', look: 'house',
      descRom: ['ふすまで しきった', '3×3の へやの やしき', 'とじた ふすまは 弾を とめる!'],
      ground: ['g3a', 'g3b'],
    },
    // look 'forest': its ground is the forest floor's earth and moss, core.js lays a glade and fallen leaves on it, and
    // GS.drawBlocks draws the sand blocks as trees (opts)
    forest: {
      nameRom: ['くずれる', 'はやし'], levelRom: 'じっけん', look: 'forest',
      descRom: ['きは うつと たおれる', 'たおれた きは 20秒で はえる!', '陣地を かこむ いわは のこる!'],
      ground: ['floorA', 'floorB'],
    },
    // look 'gate': its ground is a meadow (grass and its dots), core.js lays the highway through the gate, the back
    // paths and the hedge round the field on it, and draws the wall as a roofed wall with a gate post at each end by the
    // zone
    gate: {
      nameRom: ['まんなかの', 'せきしょ'], levelRom: 'じっけん', look: 'gate',
      descRom: ['中央の かべで 東西に', 'わかれる。 せきしょの もんを', 'とるか うら道を まわるか!'],
      ground: ['meadowA', 'meadowB'],
      // Each team's two pools lie on its own side, so two of them are west of the zone: named by corner.
      poolNames: BY_CORNER,
    },
    // look 'spring': its ground is moss; core.js lays a stone-rimmed basin under each spring (a pool that wells up),
    // and play.js draws the water welling up at the middle of each
    spring: {
      nameRom: ['わきでる', 'いずみ'], levelRom: 'じっけん', look: 'spring',
      descRom: ['陣地の 上と下は いずみ', 'くんでも くんでも わきでる', 'でも 水の中は おそくなる!'],
      ground: ['mossA', 'mossB'],
    },
    // look 'rain': the first stage's courtyard in the rain (game.mjs RAIN_RULES); core.js lays a hollow under each
    // pool, play.js draws the rain and the lightning
    rain: {
      nameRom: ['どしゃぶりの', '中庭'], levelRom: 'じっけん', look: 'rain',
      descRom: ['とちゅうから また 雨が ふる', '雨は タンクにも 水たまりにも', 'さいごは かみなりが おちる!'],
      ground: ['wetA', 'wetB'],
    },
    // look 'cake': cake.js draws the map, the strawberries (its blocks), the eaten pieces and the fork; its ground is not
    // drawn (as the mansion's)
    cake: {
      nameRom: ['たべられる', 'ケーキ'], levelRom: 'じっけん', look: 'cake',
      descRom: ['10秒ごとに サンタが', 'ケーキを ひとくち ガブッ!', 'フォークの かげから にげろ!'],
      ground: ['cake', 'cakeLo'],
      poolNames: { 'home-blue': '北西', 'home-orange': '南東', north: '北', south: '南' },
    },
    // look 'fukuwarai': fuku.js draws the map, the parts and the nose; its ground is not drawn
    fukuwarai: {
      nameRom: ['くしゃみの', 'ふくわらい'], levelRom: 'じっけん', look: 'fukuwarai',
      descRom: ['まゆも くちも うごく かべ', 'うって おして すべらせろ!', 'ムズムズしたら くしゃみだ!'],
      ground: ['tatami', 'tatamiLo'],
    },
  };

  // ---- pool names from coordinates (seen from the zone centre) ------------
  // p.dir is shown as p.dir + 'の 水たまりが 枯れた' (play.js; J16, <= 224 px: a 3-glyph name gives 208 px).
  // Each stage has 4 pools; by default the 4 compass names are assigned by the permutation that best matches
  // the actual direction (sum of cosines). The game.mjs pool order / ids are NOT used (placePools keeps the PUDDLES
  // ids wherever a stage puts a pool, so "north" need not lie in the north).
  // That only works while every pool has its own nearest compass direction. When two pools lie in the same
  // direction, the permutation has to give one of them a wrong name, so such a stage carries its own names in
  // ROM_TEXT[id].poolNames (game.mjs pool id -> name, kana + the 44 kanji). Without them it warns.
  const DIRS = [['西', -1, 0], ['東', 1, 0], ['北', 0, -1], ['南', 0, 1]];
  function perms(a) { return a.length <= 1 ? [a] : a.flatMap((x, i) => perms(a.slice(0, i).concat(a.slice(i + 1))).map(p => [x].concat(p))); }
  const dot = (v, d) => v[0] * DIRS[d][1] + v[1] * DIRS[d][2];
  function nearestDir(v) { let b = 0; for (let d = 1; d < DIRS.length; d++) if (dot(v, d) > dot(v, b)) b = d; return b; }
  function setName(p, name) { p.dir = name; p.label = name + 'の水たまり'; }
  function assignCompass(pools, zone, stageId, names) {
    if (names) {
      const got = pools.map(p => names[p.id]);
      if (got.every(n => typeof n === 'string' && n !== '') && new Set(got).size === got.length) { pools.forEach((p, i) => setName(p, got[i])); return; }
      GS.warnOnce('data:poolNames:' + stageId, '[data] ROM_TEXT.' + stageId + '.poolNames must give each pool id (' +
        pools.map(p => p.id).join(', ') + ') its own name; got', JSON.stringify(names), '- using the compass names');
    }
    const v = pools.map(p => { const dx = p.x - zone.x, dy = p.y - zone.y, m = Math.hypot(dx, dy) || 1; return [dx / m, dy / m]; });
    const near = v.map(nearestDir);
    let best = null, bestS = -Infinity;
    for (const p of perms([0, 1, 2, 3])) {
      const s = v.reduce((sum, w, i) => sum + (p[i] != null ? dot(w, p[i]) : 0), 0);
      if (s > bestS) { bestS = s; best = p; }
    }
    pools.forEach((p, i) => setName(p, DIRS[best[i] != null ? best[i] : near[i]][0]));
    // two pools in the same compass direction: at least one name does not match the map
    if (new Set(near).size < near.length) {
      GS.warnOnce('data:compass:' + stageId, '[data] stage ' + stageId + ': pools ' +
        pools.map((p, i) => p.dir + '(' + p.x + ',' + p.y + ' nearest ' + DIRS[near[i]][0] + ')').join(' ') +
        ' share a compass direction from the zone, so the names do not match the map; add ROM_TEXT.' + stageId +
        '.poolNames in js/data.js');
    }
  }

  // fresh objects (game.mjs caches the outline per pool object, in a WeakMap; its own objects stay untouched)
  function pool(src, initial) {
    return { id: src.id, x: src.x, y: src.y, rx: src.rx, ry: src.ry, angle: src.angle, phase: src.phase,
      capacity: src.capacity, initial, slow: src.slow, well: src.well || 0 };
  }
  function taps(list) { return list.map(([x, y], i) => ({ x, y, pool: i })); }

  // ---- missing data: loud, never stale --------------------------------------
  let stages = null, labStages = [], complained = false;
  function complain(why) {
    if (complained) return;
    complained = true;
    const msg = '[data] GS.STAGES is not set (' + why + '): call GS.setGameData(rules) with the game.mjs namespace, ' +
      'or GS.installApp({ rules }) (see js/data.js).';
    console.error(msg);
    if (GS.DEBUG) { try { GS.shell.toast('ステージデータ（game.mjs）が読みこまれていません'); } catch (e) { /* ignore */ } }
  }
  // GS.STAGES reads the converted list; a read before GS.setGameData (once the boot gate is open) reports it.
  Object.defineProperty(GS, 'STAGES', {
    configurable: true, enumerable: true,
    get() {
      if (!stages && GS.isReady()) complain('read before GS.setGameData');
      return stages || undefined;
    },
    set(v) { stages = v || null; },
  });
  GS.hasGameData = () => !!stages;
  // the lab stages (game.mjs LAB_STAGES), in the same format; kept apart so that nothing that walks GS.STAGES (the
  // stage select, its page count, the title demo) meets them. GS.stage(id) finds them by id.
  Object.defineProperty(GS, 'LAB_STAGES', { configurable: true, enumerable: true, get() { return labStages; } });

  // ---- converter --------------------------------------------------------------
  // Builds GS.RULES (the CONFIG values the classic scripts read) / GS.ZONE / GS.SPAWN / GS.STAGES / GS.LAB_STAGES from
  // the game.mjs namespace. GS.STAGES keeps the ROM format: { id, no, name, nameRom, level, levelRom, cpu, difficulty,
  // special, lab, tag, tagSet, short, desc, descRom, obstacles, blocks, pools: [{ id, x, y, rx, ry, angle, phase,
  // capacity, initial, slow, well, dir, label }], wetZone, taps: [{ x, y, pool }], ground, look, cake, face, doors }.
  // Initial pool water and the spawn points are read from a fresh probe Game per stage (they live in
  // Game.reset, not in an export).
  GS.setGameData = function (rules) {
    const STAGES = rules && rules.STAGES, CONFIG = rules && rules.CONFIG, ZONE = rules && rules.ZONE;
    if (!Array.isArray(STAGES) || !CONFIG || !ZONE || typeof rules.Game !== 'function') {
      console.error('[data] GS.setGameData: rules must be the game.mjs namespace (STAGES, CONFIG, ZONE, Game)', rules);
      return null;
    }
    if (stages) GS.clearMapCaches(); // called again: core.js drops the map / puddle images built from the old data
    const dbg = (key, ...msg) => { if (GS.DEBUG) GS.warnOnce('data:' + key, '[data]', ...msg); };

    const LAB_STAGES = Array.isArray(rules.LAB_STAGES) ? rules.LAB_STAGES : [];
    // probe games (one per stage): initial water per pool, spawn points
    const probes = {};
    for (const s of STAGES.concat(LAB_STAGES)) probes[s.id] = new rules.Game(1, s.id);
    const initialOf = (stageId, i) => probes[stageId].puddles[i].water;

    // lab: a lab stage, tagged LAB n / Ln and with no stage number (GS.stage(n) finds the regular stage n only)
    const convert = (s, i, lab) => {
      let rom = ROM_TEXT[s.id];
      if (!rom) {
        console.error('[data] no ROM text for stage', s.id, '(add it to ROM_TEXT in js/data.js)');
        rom = { nameRom: [String(s.name || s.id), ''], levelRom: String(s.level || ''), descRom: [], ground: ['g1a', 'g1b'] };
      }
      if (!Array.isArray(s.pools) || s.pools.length !== 4) dbg('pools:' + s.id, 'stage', s.id, 'has', s.pools && s.pools.length, 'pools (the compass names expect 4)');
      const pools = (s.pools || []).map((p, k) => pool(p, initialOf(s.id, k)));
      assignCompass(pools, ZONE, s.id, rom.poolNames);
      // how screens name it: tag 'STAGE 2' / 'SPECIAL' / 'LAB 1' (8px, in tagSet), short '2' / 'SP' / 'L1' before the
      // name
      const n = i + 1;
      const [tag, tagSet, short] = lab ? ['LAB ' + n, 'H1', 'L' + n] : s.special ? ['SPECIAL', 'H3', 'SP'] : ['STAGE ' + n, 'H0', String(n)];
      return {
        id: s.id, no: lab ? null : n, name: s.name, nameRom: rom.nameRom.slice(), level: s.level, levelRom: rom.levelRom,
        cpu: (s.difficulty | 0) + 1, difficulty: s.difficulty, special: !lab && !!s.special, lab, tag, tagSet, short,
        desc: s.description, descRom: rom.descRom.slice(),
        obstacles: (s.obstacles || []).map(o => ({ x: o.x, y: o.y, w: o.w, h: o.h })),
        // sand (the special stage, the forest and cake lab stages): drawn over the map by GS.drawBlocks, not into it (it breaks)
        blocks: (s.blocks || []).map(o => ({ x: o.x, y: o.y, w: o.w, h: o.h })),
        pools,
        // a spring or a rain-filled pool reaches into the zone (at full): play.js draws the zone's ring and fill over
        // its water too. (The alleys' pools reach in as well, but they run dry; they keep the zone under them.)
        wetZone: pools.some(p => (p.well || s.rain) && rules.puddleOutline(p, 1).some(v => rules.distance(v, ZONE) < ZONE.r)),
        taps: taps(s.taps || []),
        ground: rom.ground.slice(),
        // how the map is drawn (null: the plain ground and walls); sliding doors, drawn over it by GS.drawDoors
        look: rom.look || null,
        cake: s.cake ? rules.cakeSteps() : null,   // its steps, for the card
        face: s.face ? rules.faceParts() : null,   // its parts at the start
        doors: (s.doors || []).map(o => ({ x: o.x, y: o.y, w: o.w, h: o.h })),
      };
    };
    const list = STAGES.map((s, i) => convert(s, i, false));
    if (list.length !== 5) dbg('count', 'game.mjs has', list.length, 'stages; the ROM has stage1..stage5');

    // captureGoal: title.js (the rule line), radius: core.js (the live shoreline), puddleShape: core.js (the puddle
    // images) and play.js (a tide pool's outline). Other rule values are read from GS.app.rules (game.mjs) directly.
    GS.RULES = Object.freeze({ captureGoal: CONFIG.captureGoal, radius: CONFIG.radius, puddleShape: rules.puddleShape });
    GS.ZONE = Object.freeze({ x: ZONE.x, y: ZONE.y, r: ZONE.r });

    const A = probes[list[0].id].actors;
    GS.SPAWN = Object.freeze({
      blue: Object.freeze({ x: A[0].x, ys: Object.freeze([A[0].y, A[1].y, A[2].y]) }),
      orange: Object.freeze({ x: A[3].x, ys: Object.freeze([A[3].y, A[4].y, A[5].y]) }),
    });

    stages = list;
    labStages = LAB_STAGES.map((s, i) => convert(s, i, true));
    GS.dirty = true;
    return list;
  };
  // pool index by compass name for a stage: GS.poolByDir('tutorial','北') -> 2
  GS.poolByDir = (stageId, dir) => GS.stage(stageId).pools.findIndex(p => p.dir === dir);

  // core.js boot gate: GS.installApp(app) runs this before the first ROM frame (app.rules = game.mjs; null on
  // manual.html when game.mjs could not be loaded).
  GS.whenReady(app => { if (app && app.rules && !stages) GS.setGameData(app.rules); });

  // =====================================================================
  // GS.MOCK.play — stage 1「はじまりの中庭」
  // The numbers the mock scenes start from. What happens in them (who fires when, the dry pool, the messages,
  // the 480f loop) is play.js's own script. Pools and pumps are matched to the stage by dir (GS.poolByDir).
  // =====================================================================
  // act 'pump': stands at tap `pump` (+ GS.PUMP_LAYOUT.stand) instead of x / y and works that pump
  const actors = [
    { id: 0, name8: 'YOU', team: 'blue', self: true, x: 470, y: 372, hp: 64, water: 35, weapon: 'normal', pose: 'field', faceLeft: false, act: 'fire-normal' },
    { id: 1, name8: 'AO', team: 'blue', x: 585, y: 340, hp: 52, water: 61, weapon: 'splash', pose: 'field', faceLeft: false, act: 'fire-splash' },
    { id: 2, name8: 'MIO', team: 'blue', x: 225, y: 470, hp: 88, water: 70, weapon: 'normal', pose: 'pump', faceLeft: false, act: 'pump', pump: 0 },
    { id: 3, name8: 'KAI', team: 'orange', x: 705, y: 322, hp: 38, water: 0, weapon: 'normal', pose: 'field', faceLeft: true, act: 'fire-weak' },
    { id: 4, name8: 'REN', team: 'orange', x: 780, y: 250, hp: 0, water: 0, weapon: 'normal', pose: 'down', faceLeft: true, alive: false },
    { id: 5, name8: 'NAGI', team: 'orange', x: 1040, y: 300, hp: 76, water: 55, weapon: 'long', pose: 'field', faceLeft: true, act: 'charge-long' },
  ];

  const normal = {
    time: 47,                                  // seconds left (shown rounded up); -1 every 60f, restarts with the loop
    capture: { blue: 18.6, orange: 11.2 },     // BLUE grows 1/60 s per frame while holding
    zone: 'blue',                              // 'neutral' | 'blue' | 'orange' | 'contest'
    attackX2: 'blue',                          // gold ×2 next to BLUE
    camera: { x: 56, y: 40 },                  // fixed (world x168-936, y120-597 visible)
    // pools: level (0-5) and water (consistent with field total 412/900)
    pools: [
      { dir: '西', level: 2, water: 38, capacity: 100 },
      { dir: '東', level: 1, water: 17, capacity: 100 },
      { dir: '北', level: 1, water: 37, capacity: 250 },   // play.js dries it at loop frame 300
      { dir: '南', level: 3, water: 145, capacity: 250 },
    ],
    // pumps: level (0-4, = ceil(water/25)) and water
    pumps: [
      { dir: '西', level: 3, water: 75 },
      { dir: '東', level: 0, water: 0 },
      { dir: '北', level: 0, water: 0 },
      { dir: '南', level: 4, water: 100 },
    ],
    actors,
  };

  GS.MOCK = GS.MOCK || {};
  GS.MOCK.play = {
    normal,
    lowhp: { self: { hp: 6 } },
    finale: { time: 12, waters: { 0: 4, 1: 3, 2: 0, 3: 2, 5: 1 } },   // waters: actor id -> tank water
    spectate: { follow: 1 },                                           // follow: actor id the camera and HUD show
    pause: { frame: 60 },                                              // frame: the normal scene is pre-rolled to it
  };

  // =====================================================================
  // GS.MOCK.result — the mock data of the result pages (result.js data()). result.js works out sub / comment /
  // tip / titleLines by its own rules; the values here are only compared with them (a console warning if they differ).
  // =====================================================================
  const players = [
    { name8: 'YOU', name16: 'YOU', team: 'blue', self: true, ko: 1, hit: 19, shot: 30, weak: 8, refilled: 48, capture: 12.4, alive: true, tank: 35 },
    { name8: 'AO', name16: 'アオ', team: 'blue', ko: 1, hit: 31, shot: 14, weak: 2, refilled: 72, capture: 21.8, alive: true, tank: 61 },
    { name8: 'MIO', name16: 'ミオ', team: 'blue', ko: 0, hit: 3, shot: 6, weak: 0, refilled: 96, capture: 3.1, alive: false, tank: 0 },
    { name8: 'KAI', name16: 'カイ', team: 'orange', ko: 1, hit: 14, shot: 20, weak: 9, refilled: 64, capture: 9.6, alive: true, tank: 24 },
    { name8: 'REN', name16: 'レン', team: 'orange', ko: 0, hit: 5, shot: 10, weak: 2, refilled: 30, capture: 0.0, alive: false, tank: 0 },
    { name8: 'NAGI', name16: 'ナギ', team: 'orange', ko: 0, hit: 2, shot: 3, weak: 0, refilled: 76, capture: 4.0, alive: false, tank: 0 },
  ];
  // lose / draw reuse the win's personal stats, but with 2-2 alive and ORANGE capture 25.0 / 17.5 they cannot
  // match exactly, so three corrections keep the table self-consistent (YOU's row is unchanged, so the title,
  // tip and comment stay the same):
  //  - ナギ is alive with an empty tank (2-2 alive; tank total stays 120).
  //  - ZONE: game.mjs counts capture for every member inside the zone while the team holds it, so the ORANGE
  //    members' sum must be >= the team capture. カイ 9.6 -> 16.4, ナギ 4.0 -> 9.0 (sum 25.4 >= 25.0 / 17.5).
  //  - KO: only レン is down on ORANGE, so BLUE's KO total must be 1. アオ ko 1 -> 0 (YOU keeps 1).
  const FIX22 = { NAGI: { alive: true, tank: 0, capture: 9.0 }, KAI: { capture: 16.4 }, AO: { ko: 0 } };
  const players22 = players.map(p => Object.assign({}, p, FIX22[p.name8] || {}));
  const water = { shot: 470, spilled: 96, tank: 120, left: 514, total: 1200 };
  // record = this session, oldest first, ending with the match just played (draws are shown but not counted)
  const common = { players, water, titleLines: ['じんちの', 'まもりて'] };
  GS.MOCK.result = {
    win: Object.assign({}, common, {
      record: ['lose', 'win', 'win'], recordText: '○●● 2-1',
      reason: 'zone', reasonText: '陣地30秒確保で 決着', time: 62.4,
      capture: { blue: 30.0, orange: 11.2 },
      sub: 'ブルーチームの かち!', comment: 'やった! チームの しょうり!', tip: '1にん たおした! ナイス!', jingle: 'win',
    }),
    lose: Object.assign({}, common, {
      players: players22, record: ['win', 'win', 'lose'], recordText: '●●○ 2-1', reason: 'timeup', reasonText: 'タイムアップで 決着', time: 90.0,
      capture: { blue: 18.6, orange: 25.0 },
      sub: 'オレンジチームの かち…', comment: '確保タイム 6.4秒の さ…', tip: 'はやめに 陣地へ もどろう', jingle: 'lose',
    }),
    draw: Object.assign({}, common, {
      players: players22, record: ['win', 'lose', 'draw'], recordText: '●○△ 1-1', reason: 'timeup', reasonText: 'タイムアップで 決着', time: 90.0,
      capture: { blue: 17.5, orange: 17.5 },
      sub: 'ひきわけ ごかくの しょうぶ', comment: 'つぎの 一戦で けっちゃくを', tip: 'はやめに 陣地へ もどろう', jingle: 'draw',
    }),
  };
})();
