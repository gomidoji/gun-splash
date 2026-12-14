// The 3D view of box.html: loads the pictures, sets up the studio, the box and what is packed in it, and draws them.
// Closed, the box turns in the hand. A tap on it (or Enter on it, or 「はこを あける」) opens it: the lid swings up,
// the clear tray with the cartridge in it is drawn up out of the box (it lies in it on its side, the manual behind it
// rising a little after), comes out to the front, turning to lie across as it comes, and turns there in the hand.
// 「はこに もどす」 (or Escape) packs it again; 「起動する」 pushes the cartridge
// down into a slot, the screen comes on like a picture tube and the page moves to the game. main.mjs loads this
// module and shows what went wrong where it cannot.
import * as THREE from '../vendor/three/three.module.js';
import { BOX, BOX_TEXTURES, WALL, buildBox } from './model.mjs';
import { CART, MANUAL, CART_TEXTURES, buildCart, buildManual, buildSlot } from './cart.mjs';
import { CASE, buildTray } from './tray.mjs';
import { buildStudio, lightCase } from './stage.mjs';
import { HOME, Turntable, pose } from './controls.mjs';
import { Timeline, ease } from './timeline.mjs';
import { setSound, sfx, soundOn, stopSounds, wake } from './sound.mjs';

const deg = THREE.MathUtils.degToRad;
const lerp = THREE.MathUtils.lerp;
const UP = new THREE.Vector3(0, 1, 0);
const inQuart = k => k * k * k * k;

// ---- where things are
// In the box's space: the case lies on its side on the box's floor (the cartridge's top to the box's left), filling
// the box's width, its face to the front (SEAT, SEAT_Q: its middle, its turn); the manual stands on the floor behind
// it. Opened, the tray is drawn straight up RISE, till its lower end is clear of the box's front; the manual rises
// MANUAL_RISE, so its top shows well above the box.
const SEAT = new THREE.Vector3(0, -BOX.h / 2 + WALL + CASE.w / 2 + 0.002, 0.06);
const SEAT_Q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
const RISE = BOX.h / 2 + 0.12 - (SEAT.y - CASE.w / 2);
const MANUAL_AT = new THREE.Vector3(0, -BOX.h / 2 + WALL + MANUAL.h / 2 + 0.002, -0.62);
const MANUAL_RISE = 4.5;
// The lid opens to LID_OPEN (with a little overshoot). Up to LID_FREE the tuck flap is still inside the front wall and
// hangs straight down; past it, the flap comes free and swings out, to lie back at FLAP_OPEN from the lid's own
// plane when the lid is open. Its angle follows the lid's, so it does the same going back.
const LID_FREE = deg(-38), LID_OPEN = deg(-112), FLAP_OPEN = deg(-55);
const flapFor = a => (a >= LID_FREE ? -a : FLAP_OPEN + (-LID_FREE - FLAP_OPEN) * (a - LID_OPEN) / (LID_FREE - LID_OPEN));
// The dust flaps spring up as the lid lifts off them (from DUST_FROM to DUST_TO), to stand leaning out a little, and
// fold in again before it comes down on them: how far up they are, 0 to 1, for the lid's angle.
const DUST_FROM = deg(-25), DUST_TO = deg(-100), DUST_LEAN = deg(8);
const dustFor = a => { const k = THREE.MathUtils.clamp((a - DUST_FROM) / (DUST_TO - DUST_FROM), 0, 1); return k * k * (3 - 2 * k); };

// What the camera frames: a point to centre on, the half width and half height around it that must fit, and which of
// the page's two frames they fit in (0: #frame; 1: #frame-open, which on a phone on its side leaves room for the
// column of buttons). Closed: the box.
const VIEW_CLOSED = { at: new THREE.Vector3(0, 0, 0), halfW: 3.0, halfH: 5.1, frame: 0 };
// Open, by the shape of the frame: tall (STACK, the case above the box) or wide (SIDE, the case beside it). holder and
// box: where the box stands and how it is turned; slot: where the case is shown, home its pose there ({ yaw, pitch }:
// it stands, see controls.mjs); up and toward: how its path leaves the top of the box (forward and up, clear of the
// dust flaps standing up, before it turns or goes to the side) and comes to the slot, as the two inner points of a
// Bezier curve, from the ends; pull: the framing while the tray is drawn up out of the box (it reaches high above it);
// view: the framing open; key: the key light's strength while open (the case shown is nearer the spot above the box
// than beside it); away: where the box goes at the launch, so that only the cartridge is left in the frame as the
// lights go down.
const STACK = {
  holder: new THREE.Vector3(0, 0, 0), box: pose(0, deg(10)),
  slot: new THREE.Vector3(0, 9.2, 3.0), home: { yaw: deg(-14), pitch: deg(-4) },
  up: new THREE.Vector3(0, 0.6, 1.6), toward: new THREE.Vector3(0, -0.8, -0.4),
  pull: { at: new THREE.Vector3(0, 7.2, 0), halfW: 3.0, halfH: 5.3, frame: 1 },
  view: { at: new THREE.Vector3(0, 6.5, 0), halfW: 3.9, halfH: 5.5, frame: 1 },
  key: 650, away: new THREE.Vector3(0, -8, -2),
};
const SIDE = {
  holder: new THREE.Vector3(2.6, 0, 0), box: pose(deg(-10), deg(10)),
  slot: new THREE.Vector3(-3.9, 4.3, 2.6), home: { yaw: deg(14), pitch: deg(-4) },
  up: new THREE.Vector3(0, 0.6, 1.6), toward: new THREE.Vector3(2.4, 1.6, -0.2),
  pull: { at: new THREE.Vector3(2.6, 7.3, 0), halfW: 3.2, halfH: 4.9, frame: 1 },
  view: { at: new THREE.Vector3(-1.2, 4.2, 0), halfW: 6.6, halfH: 3.8, frame: 1 },
  key: 850, away: new THREE.Vector3(6.5, 0, -1.5),
};
// Where the case is when the tray is drawn all the way up out of the box, standing as the layout has it: its middle
// and its turn (on its side still, as in the box).
function outOf(L) {
  return {
    p: SEAT.clone().setY(SEAT.y + RISE).applyQuaternion(L.box).add(L.holder),
    q: L.box.clone().multiply(SEAT_Q),
  };
}
// The eight corners of the case turned by q, its middle at p, the ones on its own top (+y) raised by rise; x, then y,
// then z, each - before +.
function caseCorners(q, p, rise = 0) {
  const out = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const c = new THREE.Vector3(sx * CASE.w / 2, sy * CASE.h / 2, sz * CASE.d / 2).applyQuaternion(q).add(p);
    if (sy > 0) c.y += rise;
    out.push(c);
  }
  return out;
}
// the corners of the case there (the pull framing keeps them in its frame)
function outCorners(L) {
  const { p, q } = outOf(L);
  return caseCorners(q, p);
}
const STACK_BELOW = 1.15;   // an open frame narrower than this (width / height) stacks; at it, both show the case alike
// The case stands nearer the camera than the box, so it shows larger than its size at the framing's depth: the open
// framing also keeps in its frame the corners of the case where it stands, turned to any side (the top a little
// higher, for its float and hop). Tipped far forward or back, it may go past the frame.
function standingCorners(slot, pitch) {
  const out = [];
  for (let i = 0; i < 24; i++) out.push(...caseCorners(pose(i * Math.PI / 12, pitch), slot, 0.3));
  return out;
}
for (const L of [STACK, SIDE]) {
  L.view.near = standingCorners(L.slot, L.home.pitch);
  L.pull.near = outCorners(L);
}
// the camera stands back from what it looks at, and this share of that distance above it
const RAISE = 0.1, SLANT = Math.hypot(1, RAISE);

// the studio's lights (stage.mjs), as they are; the key is lower while the case is out (see the layouts), the others
// go down for the launch, so the cartridge goes into the dark (caseLamp: the share of the case's own lamp that is left)
const LIGHT = { key: 1100, fill: 1.1, sky: 0.7, env: 0.5 };
const LIGHT_DIM = { fill: 0.3, sky: 0.2, env: 0.2, caseLamp: 0.3 };
// the camera's jolt as the cartridge seats: its target's height, over the jolt's time
const SHAKE = [-0.05, 0.03, -0.012, 0];

const TEXT = {
  labelClosed: 'ガン・スプラッシュの はこ。ドラッグか やじるしキーで まわせます。',
  labelOpen: 'とうめいな ケースに 入った カセット。ドラッグか やじるしキーで まわせます。',
  labelLaunch: 'カセットを 起動しています。',
  open: 'はこを あける',
  close: 'はこに もどす',
  opened: 'はこが あきました。カセットと せつめいしょが 出てきました。「起動する」で ゲームが はじまります。',
  closed: 'カセットを はこに もどしました。',
  launching: 'ゲームを 起動します。',
};

async function loadTextures(names, anisotropy) {
  const loader = new THREE.TextureLoader();
  const pairs = await Promise.all(Object.entries(names).map(async ([key, file]) => {
    const t = await loader.loadAsync('./box/tex/' + file);   // from the page, box.html
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = anisotropy;
    return [key, t];
  }));
  return Object.fromEntries(pairs);
}

// A point on the cubic Bezier curve p0 c1 c2 p3 at t, into out.
function bezier(out, p0, c1, c2, p3, t) {
  const u = 1 - t;
  return out.set(0, 0, 0).addScaledVector(p0, u * u * u).addScaledVector(c1, 3 * u * u * t)
    .addScaledVector(c2, 3 * u * t * t).addScaledVector(p3, t * t * t);
}

// Shows the box. fail(reason) is called, once, when it cannot be shown or stops: 'noGl', 'noPictures' or 'lost'.
// Resolves true once the box is showing, false when it failed.
export async function start({ fail }) {
  const $ = id => document.getElementById(id);
  const canvas = $('view'), frame = $('frame'), frameOpen = $('frame-open'), still = $('still'), hint = $('hint');
  const actions = $('actions'), lidButton = $('lid'), resetButton = $('reset'), manualLink = $('manual'), launchLink = $('launch');
  const soundButton = $('sound'), crt = $('crt'), sayLine = $('say');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    fail('noGl');
    return false;
  }
  let failed = false;
  const stop = reason => {
    if (failed) return;
    failed = true;
    renderer.setAnimationLoop(null);
    fail(reason);
  };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); stop('lost'); });
  // the browser has given the context back: a fresh page is the sure way to have everything on the GPU again
  canvas.addEventListener('webglcontextrestored', () => location.reload());
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.localClippingEnabled = true;   // the slot the cartridge goes into at the launch

  let tex;
  try {
    tex = await loadTextures({ ...BOX_TEXTURES, ...CART_TEXTURES }, renderer.capabilities.getMaxAnisotropy());
  } catch {
    stop('noPictures');
    return false;
  }
  if (failed) return false;   // the context was lost while the pictures loaded

  // ---- the scene
  const scene = new THREE.Scene();
  const studio = buildStudio(renderer, scene), { key, fill, sky, pool } = studio;
  // holder floats (a slow bob until the box is first touched) and moves aside when the box opens wide; the box turns
  const holder = new THREE.Group();
  const { group: box, faces, lid, bend, flap, dust, inside } = buildBox(tex);
  holder.add(box);
  scene.add(holder);
  // the plane the cartridge goes down through at the launch: until then it cuts nothing
  const slotPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e4);
  // cartBody: the one part of the cartridge that casts a shadow
  const { group: caseGroup, body: cartBody, pick: cartPick } = buildCart(tex, slotPlane);
  // the clear tray it lies in (it fades out when the cartridge leaves it at the launch)
  const { tray, trayGlass } = buildTray();
  caseGroup.add(tray);
  // down in the box the tray reflects little of the studio (the box's walls and lid stand between): its sheen grows as
  // it is drawn out
  const SHINE = trayGlass.envMapIntensity;
  // where the case lies in the box: it slides up out of it with this
  const seat = new THREE.Group();
  seat.name = 'seat';
  seat.position.copy(SEAT);
  seat.quaternion.copy(SEAT_Q);
  inside.add(seat);
  seat.add(caseGroup);
  const manual = buildManual(tex);
  manual.position.copy(MANUAL_AT);
  inside.add(manual);
  // What a tap on the manual hits: an unseen card over the part of it that shows above the box, and a little more, so
  // that it is easy to hit with a finger (the raycaster hits what is not drawn too).
  const manualHit = new THREE.Mesh(new THREE.PlaneGeometry(4.9, 1.8), new THREE.MeshBasicMaterial());
  manualHit.visible = false;
  manualHit.position.set(0, MANUAL.h / 2 - 0.8, 0.5);
  manual.add(manualHit);
  const slot = buildSlot();
  scene.add(slot.group);
  const setSlot = v => { const [lip, band, mouth] = slot.materials; lip.opacity = 0.55 * v; band.opacity = v; mouth.opacity = 0.9 * v; };
  // the tray's clear plastic fades out when the cartridge leaves it: its materials, and what they were
  const trayMaterials = [];
  tray.traverse(o => { if (o.material) trayMaterials.push([o.material, o.material.opacity]); });
  let lamp = 1;   // the share of the case's lamp that is on
  const setLights = k => {   // 0: the studio as it is; 1: dimmed for the launch
    lamp = lerp(1, LIGHT_DIM.caseLamp, k);
    fill.intensity = lerp(LIGHT.fill, LIGHT_DIM.fill, k);
    sky.intensity = lerp(LIGHT.sky, LIGHT_DIM.sky, k);
    scene.environmentIntensity = lerp(LIGHT.env, LIGHT_DIM.env, k);
  };

  // ---- the camera
  // #frame and #frame-open are the parts of the screen clear of the bars (box.css places them). fit() measures them
  // and sizes the drawing to the canvas; it runs every frame before drawing, so a resize or a move to a screen of
  // another pixel density never shows a stretched frame. It also picks the open layout from the open frame's shape.
  // True when something changed.
  const camera = new THREE.PerspectiveCamera(26, 1, 0.5, 120);
  let W = 1, H = 1, fitted = '', layout = STACK, state = 'closed';
  const rects = [{ x: 0, y: 0, w: 1, h: 1 }, { x: 0, y: 0, w: 1, h: 1 }];
  function fit() {
    const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const c = canvas.getBoundingClientRect();
    const r = [frame, frameOpen].map(el => el.getBoundingClientRect());
    const sig = [w, h, dpr, ...r.flatMap(f => [f.left - c.left, f.top - c.top, f.width, f.height])].join();
    if (sig === fitted) return false;
    fitted = sig;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    W = w; H = h;
    camera.aspect = w / h;
    r.forEach((f, i) => {
      rects[i] = { x: f.left - c.left + f.width / 2, y: f.top - c.top + f.height / 2, w: Math.max(40, f.width), h: Math.max(40, f.height) };
    });
    const next = rects[1].w / rects[1].h < STACK_BELOW ? STACK : SIDE;
    if (next !== layout) {
      layout = next;
      if (state === 'open') snapOpen();   // the screen turned while open: straight to the other layout
    }
    return true;
  }

  // The camera goes from one framing (from) to another (to) as k goes from 0 to 1. It stands back as far as the
  // framing needs to fit its frame, a little above the point it looks at.
  const cam = { from: VIEW_CLOSED, to: VIEW_CLOSED, k: 1 };
  let shakeY = 0;
  const target = new THREE.Vector3(), casePos = new THREE.Vector3();
  function aim() {
    const { from, to, k } = cam;
    const f = lerp(from.frame, to.frame, k), a = rects[0], b = rects[1];
    const cx = lerp(a.x, b.x, f), cy = lerp(a.y, b.y, f), fw = lerp(a.w, b.w, f), fh = lerp(a.h, b.h, f);
    camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);   // the frame's centre is the view's centre
    // how far back one unit of height / width fits the frame
    const tanV = Math.tan(deg(camera.fov / 2)), kV = tanV * fh / H, kH = tanV * camera.aspect * fw / W;
    const dist = v => {
      let d = Math.max(v.halfH / kV, v.halfW / kH);
      // a point nearer the camera (dz) needs it further back: in the camera's own terms, the point is x, y across
      // and depth along its line of sight, which runs down at the slant of RAISE
      for (const p of v.near ?? []) {
        const dx = p.x - v.at.x, dy = p.y - v.at.y, dz = p.z - v.at.z;
        const y = (dy - RAISE * dz) / SLANT, depth = (RAISE * dy + dz) / SLANT;
        d = Math.max(d, (Math.max(Math.abs(y) / kV, Math.abs(dx) / kH) + depth) / SLANT);
      }
      return d;
    };
    // blended in proportion: a straight blend would bend where the other side of the framing starts to limit it
    const d = Math.exp(lerp(Math.log(dist(from)), Math.log(dist(to)), k)) * controls.zoom;
    target.lerpVectors(from.at, to.at, k);
    // open, coming nearer comes nearer to the case: at the nearest, it is in the middle (and so it stays while the
    // box closes or the launch begins, as the distance eases back)
    if ((state === 'open' || state === 'closing' || state === 'launching') && controls.zoom < 1) {
      target.lerp(caseGroup.getWorldPosition(casePos), Math.min(1, (1 - controls.zoom) / 0.45));
    }
    target.y += shakeY;
    camera.position.set(target.x, target.y + d * RAISE, target.z + d);
    camera.lookAt(target);
    // the key light keeps its place to what is looked at, so what is shown never stands in the edge of the spot
    key.position.set(target.x + 4, target.y + 13, target.z + 12);
    key.target.position.set(target.x, target.y - 1, target.z);
    // and the case's lamp its place by the case, on as far as the tray is drawn out of the box
    lightCase(studio, caseGroup.getWorldPosition(casePos), lamp * Math.min(1, slide / RISE));
  }
  // where the camera is now, as a framing (to start a move from)
  function framingNow() {
    const { from, to, k } = cam;
    if (k >= 1) return to;
    return {
      at: from.at.clone().lerp(to.at, k), halfW: lerp(from.halfW, to.halfW, k), halfH: lerp(from.halfH, to.halfH, k),
      frame: lerp(from.frame, to.frame, k),
    };
  }

  // ---- the hand
  // states: closed -> opening -> open -> closing -> closed, or open -> launching -> the game
  const timeline = new Timeline();
  let opened = 0;          // how many times it has been opened: from the second time it goes faster
  let moveStart = 0;       // when the move now running started
  let quiet = false;       // this move plays only its last sound (reduced motion, or hurried along)
  let openTouched = false; // open, the case has been touched: it no longer floats and sways
  const controls = new Turntable(canvas, {
    reduced,
    onTap(x, y, byKey, e) {
      if (state === 'closed') {
        if (byKey || firstHit(x, y, faces)) openBox();
      } else if (state === 'open' && !byKey) {
        // the manual opens its page; the cartridge hops; Enter on the canvas does nothing here (the buttons do it)
        const o = firstHit(x, y, [manualHit, ...cartPick, ...faces]);
        if (o === manualHit) openManual(e);
        else if (cartPick.includes(o)) hop();
      }
    },
    onInput() {
      hint.hidden = true;
      if (state === 'open') openTouched = true;
    },
  });
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  // the nearest of objects under the point (clientX, clientY), or null
  function firstHit(x, y, objects) {
    const r = canvas.getBoundingClientRect();
    ndc.set((x - r.left) / r.width * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObjects(objects, false)[0]?.object ?? null;
  }

  // a press or Enter on the canvas while the box opens or closes hurries the move along (not in its first moments, so
  // the second click of a double click does not)
  const hurry = () => {
    if ((state !== 'opening' && state !== 'closing') || quiet || performance.now() - moveStart < 300) return;
    quiet = true;
    timeline.speedUp(performance.now(), 6);
  };
  canvas.addEventListener('pointerdown', hurry);
  canvas.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) hurry(); });

  // the mouse over the manual: it lifts a little and the pointer says it can be clicked
  let pointer = null, overManual = false;
  canvas.addEventListener('pointermove', e => { pointer = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null; });
  canvas.addEventListener('pointerleave', () => { pointer = null; });
  function hover() {
    const over = state === 'open' && !!pointer && !controls.drag
      && firstHit(pointer.x, pointer.y, [manualHit, ...cartPick, ...faces]) === manualHit;
    if (over !== overManual) {
      overManual = over;
      canvas.classList.toggle('over-link', over);
    }
  }
  let toManual = false;
  // e: the pointerup of the tap that hit the manual. With Ctrl, Cmd or Shift held, it opens the manual in a new tab
  // and this page stays as it is (a click with those keys on the せつめいしょ link also opens it apart from this page).
  function openManual(e) {
    if (e && (e.ctrlKey || e.metaKey || e.shiftKey)) {
      window.open(manualLink.href, '_blank', 'noopener');
      return;
    }
    if (toManual) return;
    toManual = true;   // it lifts out of the box, then its page opens
    setTimeout(() => location.assign(manualLink.href), reduced.matches ? 0 : 140);
  }
  let hopAt = -1;
  const hop = () => { if (!reduced.matches && hopAt < 0) hopAt = performance.now(); };

  // ---- the moves
  // a beat that moves a value from where it is when the beat starts
  const move = (at, dur, ez, from, to, apply) => {
    let a;
    return { at, dur, ease: ez, begin() { a = from(); }, step(k) { apply(a, to, k); } };
  };
  const at = (t, fn) => ({ at: t, dur: 0, begin: fn });
  const quatBeat = (t, dur, ez, obj, to) => move(t, dur, ez, () => obj.quaternion.clone(), to, (a, b, k) => obj.quaternion.slerpQuaternions(a, b, k));
  const posBeat = (t, dur, ez, obj, to) => move(t, dur, ez, () => obj.position.clone(), to, (a, b, k) => obj.position.lerpVectors(a, b, k));
  const numBeat = (t, dur, ez, get, to, set) => move(t, dur, ez, get, to, (a, b, k) => set(a + (b - a) * k));
  const viewBeat = (t, dur, to) => ({ at: t, dur, ease: ease.inOut, begin() { cam.from = framingNow(); cam.to = to; cam.k = 0; }, step(k) { cam.k = k; } });
  // a sound on a beat; a quiet move plays only its last
  const sound = (t, name, last = false) => at(t, () => { if (last || !quiet) sfx(name); });
  let slide = 0, manualRise = 0;
  const setSlide = v => {
    slide = v;
    seat.position.y = SEAT.y + v;
    trayGlass.envMapIntensity = SHINE * lerp(0.2, 1, THREE.MathUtils.clamp(v / RISE, 0, 1));
  };
  const setLid = v => {
    lid.rotation.x = v;
    bend(v);
    flap.rotation.x = flapFor(v);
    const up = dustFor(v);
    dust[0].rotation.z = lerp(-Math.PI / 2, DUST_LEAN, up);
    dust[1].rotation.z = lerp(Math.PI / 2, -DUST_LEAN, up);
  };
  setLid(0);
  setSlide(0);
  const setZoom = v => { controls.zoom = controls.zoomGoal = v; };
  // The case's path between the top of the box (drawn all the way out) and the slot: forward and up first, so that it
  // is clear of the dust flaps before it turns. Out of the box the case moves in the world (and casts no shadow on what
  // has to be read); back in, with the tray's seat.
  const flight = (t, dur, L, outward) => {
    let p0, c1, c2, p3;
    return {
      at: t, dur, ease: ease.inOut,
      begin() {
        if (outward) {
          scene.attach(caseGroup);
          cartBody.castShadow = false;
        }
        p0 = outward ? caseGroup.position.clone() : outOf(L).p;
        p3 = outward ? L.slot.clone() : caseGroup.position.clone();
        c1 = p0.clone().add(L.up);
        c2 = p3.clone().add(L.toward);
      },
      step(k) { bezier(caseGroup.position, p0, c1, c2, p3, outward ? k : 1 - k); },
      end() {
        if (outward) return;
        seat.attach(caseGroup);
        caseGroup.position.set(0, 0, 0);
        caseGroup.quaternion.identity();
        cartBody.castShadow = true;
      },
    };
  };

  // Plays a move. Reduced motion: the view dips out, everything is put where the move ends, and the view comes back.
  function run(beats, speed, reducedNow) {
    quiet = reducedNow;
    moveStart = performance.now();
    if (!reducedNow) return timeline.play(beats, moveStart, speed);
    canvas.classList.add('dip');
    return new Promise(res => setTimeout(() => {
      const done = timeline.play(beats, performance.now(), Infinity);
      timeline.update(performance.now());
      canvas.classList.remove('dip');
      done.then(res);
    }, 120));
  }

  // While things move, the buttons stay where they are (the focus is never lost) but do nothing.
  const buttons = [lidButton, resetButton, manualLink, launchLink];
  const setBusy = on => {
    for (const b of buttons) { if (on) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled'); }
  };
  const busy = el => el.getAttribute('aria-disabled') === 'true';
  // a sentence for screen readers: emptied first, so that the same sentence is read again
  let sayTimer = 0;
  function announce(text) {
    clearTimeout(sayTimer);
    sayLine.textContent = '';
    sayTimer = setTimeout(() => { sayLine.textContent = text; }, 120);
  }

  function openBox() {
    if (state !== 'closed') return;
    state = 'opening';
    opened++;
    const L = layout, reducedNow = reduced.matches;
    controls.setEnabled(false);
    controls.handled = true;   // the box no longer turns by itself, nor bobs (the move takes it from where it is)
    bob = 0;
    hint.hidden = true;
    if (document.activeElement === resetButton) lidButton.focus({ preventScroll: true });
    resetButton.hidden = true;
    setBusy(true);
    // P: when the box has turned to face the viewer (longer from further round)
    const P = 0.35 + 0.4 * box.quaternion.angleTo(L.box) / Math.PI;
    run([
      quatBeat(0, P, ease.inOut, box, L.box),
      posBeat(0, P, ease.inOut, holder, L.holder),
      numBeat(0, P, ease.inOut, () => controls.zoom, 1, setZoom),
      // the view goes up with the tray as it is drawn out, then to where it is shown
      viewBeat(0.1, P + 0.8, L.pull),
      viewBeat(P + 1.0, 0.85, L.view),
      numBeat(0, P + 1.6, ease.inOut, () => key.intensity, L.key, v => { key.intensity = v; }),
      // the lid sticks a moment, comes free and swings open
      numBeat(P - 0.1, 0.16, ease.in, () => lid.rotation.x, LID_FREE, setLid),
      sound(P + 0.06, 'snick'),
      numBeat(P + 0.06, 0.3, ease.back, () => lid.rotation.x, LID_OPEN, setLid),
      // the tray is drawn straight up out of the box, the manual rising a little after it
      sound(P + 0.25, 'rise'),
      numBeat(P + 0.25, 0.8, ease.inOut, () => slide, RISE, setSlide),
      numBeat(P + 0.4, 0.6, ease.out, () => manualRise, MANUAL_RISE, v => { manualRise = v; }),
      // out, it comes forward; it turns to lie across and face the viewer only once it is clear of the dust flaps
      flight(P + 1.05, 0.75, L, true),
      quatBeat(P + 1.3, 0.45, ease.inOut, caseGroup, pose(L.home.yaw, L.home.pitch)),
      sound(P + 1.8, 'present', true),
      { at: P + 1.8, dur: 0.15, ease: ease.linear, step(k) { caseGroup.position.y = L.slot.y + 0.05 * Math.sin(Math.PI * k); } },
    ], opened > 1 ? 1.6 : 1, reducedNow).then(() => {
      if (state !== 'opening') return;
      state = 'open';
      if (layout !== L) snapOpen();   // the screen turned meanwhile
      else controls.retargetStanding(L.home);
      controls.setEnabled(true);
      openTouched = false;
      openedAt = performance.now();
      lidButton.textContent = TEXT.close;
      manualLink.hidden = launchLink.hidden = false;
      setBusy(false);
      canvas.setAttribute('aria-label', TEXT.labelOpen);
      announce(TEXT.opened);
      // the first time, the manual peeks up a moment after, to say it is there to take
      if (!peeked && !reduced.matches) { peeked = true; peekAt = performance.now() + 600; }
    });
  }

  function closeBox() {
    if (state !== 'open') return;
    state = 'closing';
    const L = layout, reducedNow = reduced.matches;
    controls.setEnabled(false);
    // the focus leaves the links before they go
    if (document.activeElement === manualLink || document.activeElement === launchLink) lidButton.focus({ preventScroll: true });
    manualLink.hidden = launchLink.hidden = true;
    setBusy(true);
    hopAt = -1;
    const back = outOf(L);
    // the case turns back onto its side before it comes down between the dust flaps, so its turn is quicker than its
    // path; then the tray slides down into the box
    const turn = 0.2 + 0.1 * caseGroup.quaternion.angleTo(back.q) / Math.PI;
    run([
      numBeat(0, 0.4, ease.inOut, () => controls.zoom, 1, setZoom),
      quatBeat(0, turn, ease.inOut, caseGroup, back.q),
      flight(0, 0.6, L, false),
      viewBeat(0, 0.6, L.pull),
      viewBeat(0.6, 0.8, VIEW_CLOSED),
      numBeat(0.05, 1.35, ease.inOut, () => key.intensity, LIGHT.key, v => { key.intensity = v; }),
      sound(0.6, 'sink'),
      numBeat(0.6, 0.65, ease.inOut, () => slide, 0, setSlide),
      numBeat(0.6, 0.55, ease.inOut, () => manualRise, 0, v => { manualRise = v; }),
      posBeat(0.6, 0.7, ease.inOut, holder, new THREE.Vector3()),
      numBeat(1.15, 0.3, ease.in, () => lid.rotation.x, 0, setLid),
      sound(1.45, 'thump', true),
      { at: 1.45, dur: 0.12, ease: ease.linear, step(k) { holder.position.y = -0.03 * Math.sin(Math.PI * k); } },
    ], 1, reducedNow).then(() => {
      if (state !== 'closing') return;
      state = 'closed';
      controls.retarget(box.quaternion, pose(HOME.yaw, HOME.pitch));
      controls.setEnabled(true);
      lidButton.textContent = TEXT.open;
      resetButton.hidden = false;
      setBusy(false);
      canvas.setAttribute('aria-label', TEXT.labelClosed);
      announce(TEXT.closed);
    });
  }

  // the screen turned while the box was open: everything straight to where the other layout has it
  function snapOpen() {
    const L = layout;
    holder.position.copy(L.holder);
    box.quaternion.copy(L.box);
    key.intensity = L.key;
    setSlide(RISE);
    caseGroup.position.copy(L.slot);
    controls.retargetStanding(L.home);
    caseGroup.quaternion.copy(controls.q);
    cam.from = cam.to = L.view;
    cam.k = 1;
  }

  // 起動する: the tray drops back off the cartridge and fades, the lights go down, the cartridge squares up, dips and is pushed down into
  // a slot, seats with a jolt; the screen comes on like a picture tube (box.css) and the game's page opens
  let navTimer = 0, gone = false;
  const go = () => {
    if (gone) return;
    gone = true;
    clearTimeout(navTimer);
    location.assign(launchLink.href);
  };
  crt.addEventListener('animationend', e => { if (e.animationName === 'crt-beam' && state === 'launching') go(); });
  function launch() {
    if (state !== 'open') return;
    state = 'launching';
    const L = layout;
    controls.setEnabled(false);
    setBusy(true);
    hopAt = -1;
    canvas.setAttribute('aria-label', TEXT.labelLaunch);
    announce(TEXT.launching);
    gone = false;
    quiet = false;
    // the page moves on by the clock too, should the animation stop (a hidden tab draws nothing)
    if (reduced.matches) {
      navTimer = setTimeout(go, 240);
      crt.classList.add('fade');
      return;
    }
    navTimer = setTimeout(go, 1900);
    // how far the cartridge goes down into the slot: a little under half its height
    const y0 = L.slot.y, lineY = y0 - CART.h / 2 - 0.02, down = 0.46 * CART.h;
    slot.group.position.set(L.slot.x, lineY, L.slot.z + CART.d / 2 + 0.03);
    const setY = v => { caseGroup.position.y = v; };
    timeline.play([
      posBeat(0, 0.3, ease.in, tray, new THREE.Vector3(0, 0, -1.2)),
      numBeat(0, 0.3, ease.in, () => 1, 0, v => { for (const [m, o] of trayMaterials) m.opacity = o * v; }),
      posBeat(0, 0.4, ease.inOut, caseGroup, L.slot),
      quatBeat(0, 0.4, ease.inOut, caseGroup, new THREE.Quaternion()),
      numBeat(0, 0.4, ease.inOut, () => controls.zoom, 1, setZoom),
      viewBeat(0, 0.4, { at: new THREE.Vector3(L.slot.x, y0 - 0.6, L.slot.z), halfW: 3.6, halfH: 3.1, frame: 1 }),
      numBeat(0, 0.4, ease.inOut, () => 0, 1, setLights),
      posBeat(0, 0.5, ease.in, holder, L.holder.clone().add(L.away)),
      numBeat(0.2, 0.2, ease.linear, () => 0, 1, setSlot),
      at(0.4, () => { slotPlane.constant = -lineY; }),
      numBeat(0.4, 0.15, ease.out, () => y0, y0 + 0.2, setY),
      numBeat(0.55, 0.2, inQuart, () => y0 + 0.2, y0 - down, setY),
      sound(0.75, 'clunk'),
      { at: 0.75, dur: 0.07, ease: ease.linear, step(k) { setY(y0 - down - 0.04 * Math.sin(Math.PI * k)); } },
      { at: 0.75, dur: 0.09, ease: ease.linear, step(k) { const i = Math.min(2, Math.floor(k * 3)); shakeY = lerp(SHAKE[i], SHAKE[i + 1], k * 3 - i); } },
      numBeat(0.75, 0.35, ease.out, () => controls.zoom, 0.93, setZoom),
      at(0.92, () => { if (!quiet) sfx('power'); crt.classList.add('on'); }),
      sound(1.14, 'crt', true),
    ], performance.now(), 1);
  }

  // back from the game with the back button, out of the browser's page cache: as it was before 起動する
  function restoreOpen() {
    timeline.cancel();
    clearTimeout(navTimer);
    gone = false;
    crt.classList.remove('on', 'fade');
    slotPlane.constant = 1e4;
    setSlot(0);
    setLights(0);
    tray.position.set(0, 0, 0);
    for (const [m, o] of trayMaterials) m.opacity = o;
    shakeY = 0;
    setZoom(1);
    state = 'open';
    snapOpen();
    openTouched = true;
    controls.setEnabled(true);
    setBusy(false);
    canvas.setAttribute('aria-label', TEXT.labelOpen);
    clearTimeout(sayTimer);
    sayLine.textContent = '';
  }
  window.addEventListener('pagehide', () => {
    stopSounds();
    // leaving in the middle of the launch (the back button): the page must not move on by itself when it comes back
    if (state === 'launching') {
      clearTimeout(navTimer);
      timeline.cancel();
    }
  });
  window.addEventListener('pageshow', e => {
    if (!e.persisted) return;
    fitted = '';   // the screen may have turned meanwhile
    toManual = false;
    if (state === 'launching') restoreOpen();
  });

  // ---- the buttons and keys
  lidButton.addEventListener('click', () => {
    if (busy(lidButton)) return;
    if (state === 'closed') openBox();
    else if (state === 'open') closeBox();
  });
  resetButton.addEventListener('click', () => { if (!busy(resetButton) && state === 'closed') controls.reset(); });
  // 起動する and せつめいしょ are links: a click with a key held, or the middle button, opens the page in a new tab as it
  // is; a plain click (or Enter) plays the launch first
  launchLink.addEventListener('click', e => {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    launch();
  });
  manualLink.addEventListener('click', e => { if (state !== 'open') e.preventDefault(); });
  // a held Enter repeats the click: once is enough
  for (const el of [lidButton, launchLink]) {
    el.addEventListener('keydown', e => { if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault(); });
  }
  // Escape: back into the box, or the end of the move now
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (state === 'opening' || state === 'closing') {
      e.preventDefault();
      quiet = true;
      timeline.finish();
    } else if (state === 'open') {
      e.preventDefault();
      closeBox();
    }
  });
  // a press or a key lets paused sound start again (the launch's sounds come from the animation, not the press)
  window.addEventListener('pointerdown', wake, true);
  window.addEventListener('keydown', wake, true);
  soundButton.addEventListener('click', () => {
    if (setSound(!soundOn())) sfx('on');
    soundButton.setAttribute('aria-pressed', String(soundOn()));
  });

  // ---- the loop
  // closed, a slow bob draws the eye until the box is first touched; open, the case floats and sways a little until it
  // is touched; then each settles, so it holds still to be read
  let bob = reduced.matches ? 0 : 1, sway = 0, openedAt = 0, lift = 0, peekAt = 0, peeked = false;
  let last = performance.now(), drawn = false;
  const swayQ = new THREE.Quaternion();
  const settleTo = (v, goal, dt) => {
    if (reduced.matches) return goal;
    const n = v + (goal - v) * (1 - Math.exp(-dt * 2.5));
    return !goal && n < 1e-3 ? 0 : n;
  };
  // a mistake in a frame stops the view (with the reason shown) rather than failing again every frame
  renderer.setAnimationLoop(now => {
    try {
      frameAt(now);
    } catch (err) {
      stop('lost');
      throw err;
    }
  });
  function frameAt(now) {
    const gap = now - last, dt = Math.min(0.05, Math.max(0, gap) / 1000);
    last = now;
    // nothing was drawn for a while (the tab was hidden, or the page came back from the browser's cache) in the middle
    // of a move: it jumps on, and of the sounds it passed, plays only the last
    if (gap > 250 && timeline.busy) quiet = true;
    let draw = fit();
    draw = controls.update(dt, now) || draw;
    draw = timeline.update(now) || draw;

    if (state === 'closed') {
      box.quaternion.copy(controls.q);
      bob = settleTo(bob, controls.handled || reduced.matches ? 0 : 1, dt);
      const y = Math.sin(now / 1000 * 0.9) * 0.06 * bob;
      if (y !== holder.position.y) { holder.position.y = y; draw = true; }
    } else if (state === 'open') {
      sway = settleTo(sway, openTouched || reduced.matches ? 0 : 1, dt);
      const t = (now - openedAt) / 1000;
      let y = 0.035 * Math.sin(t * 2 * Math.PI * 0.7) * sway;
      if (hopAt >= 0) {
        const h = (now - hopAt) / 300;
        if (h >= 1) hopAt = -1;
        else y += 0.15 * Math.sin(Math.PI * h);
        draw = true;
      }
      caseGroup.quaternion.copy(controls.q);
      if (sway) {
        caseGroup.quaternion.premultiply(swayQ.setFromAxisAngle(UP, deg(2.5) * Math.sin(t * 2 * Math.PI * 0.18) * sway));
        draw = true;
      }
      caseGroup.position.copy(layout.slot);
      caseGroup.position.y += y;
    }
    hover();

    // the manual: where the moves put it, lifted a little under the mouse (and more as its page opens), and once, a peek
    const liftTo = toManual ? 0.4 : overManual ? 0.12 : 0;
    if (lift !== liftTo) {
      lift = Math.abs(liftTo - lift) < 1e-3 || reduced.matches ? liftTo : lift + (liftTo - lift) * (1 - Math.exp(-dt * 18));
      draw = true;
    }
    let peek = 0;
    if (peekAt && now >= peekAt) {
      const p = (now - peekAt) / 500;
      if (p >= 1) peekAt = 0;
      else peek = 0.18 * Math.sin(Math.PI * p);
      draw = true;
    }
    manual.position.y = MANUAL_AT.y + manualRise + lift + peek;
    pool.position.x = holder.position.x;

    if (!draw) return;
    aim();
    // Shut, the box hides what is in it (and its shadows fall inside it), so that is not drawn: but it is in the first
    // frame, which makes the programs for all of it (made only when the lid first lifted, they would stall the move).
    inside.visible = !drawn || lid.rotation.x !== 0;
    renderer.render(scene, camera);
    drawn = true;
  }

  hint.hidden = false;
  actions.hidden = false;
  // the sound button shows only now that it works (its click is listened to above); main.mjs hides it again if the
  // view stops
  soundButton.hidden = false;
  canvas.setAttribute('aria-label', TEXT.labelClosed);
  canvas.removeAttribute('aria-hidden');
  canvas.tabIndex = 0;
  document.body.classList.add('ready');
  // the picture of the front fades out under the 3D view; then it is gone for screen readers too
  setTimeout(() => { if (!failed) still.hidden = true; }, 700);
  return true;
}
