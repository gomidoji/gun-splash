// The studio around the box: the reflections its glossy print picks up, the lights, and a floor that shows only the
// shadows on it (the page's own background shows through).
import * as THREE from '../vendor/three/three.module.js';

// where the floor lies: lower than the box reaches however it is turned (half its diagonal is 5.4)
export const FLOOR_Y = -5.9;
// The case's lamp: a small, weak lamp a little under and left of the line the camera looks along, where the shell's
// worn places glance it back (the key, high above, shows next to nothing of them). Only the shell's plastic sees it
// (cart.mjs): it is not a light of the scene. Where it stands from the case's middle; where it aims from there (low,
// at the hand's wear); how far it reaches; its cone's half angle (soft to its rim); and its strength with the case at
// its slot.
const CASE_LAMP = {
  from: new THREE.Vector3(-0.4, -0.63, 6), aim: new THREE.Vector3(0, -1, 0), reach: 9.2, angle: 0.57, strength: 24,
};

// The lamps of the tray's room that are known by their shape: a window of six panes and two soft boxes. They are not
// in the room's map (see below), which is too small to show an edge: the tray's material draws them itself
// (tray.mjs), sharp where the sheet is smooth. Each is a card, or a grid of cards, that faces the room's middle: where
// its middle is, how many panes it has across and up, a pane's width and height, the bar between two panes, the
// panes' corner radius, its colour and its strength.
export const SHEET_LAMPS = [
  { at: [7.92, 4.12, 9.44], panes: [3, 2], pane: [1.27, 2.3], bar: 0.4, corner: 0.12, color: 0xe4f0ff, strength: 2 },   // the window: daylight, in front on the right, above the eye
  { at: [-7.49, 4.03, 6.98], panes: [1, 1], pane: [5.9, 4.5], bar: 0, corner: 0.6, color: 0xfff2e2, strength: 2.5 },    // a warm soft box, high on the left in front
  { at: [9.02, 1.56, -4.02], panes: [1, 1], pane: [2.8, 7.7], bar: 0, corner: 0.5, color: 0xd8ecff, strength: 2 },      // a cool one, tall, behind on the right
];

// A dark room with three soft boxes and four fill cards, baked once into the environment map: a print with a clear coat
// needs something to reflect, or it looks like matt paper. The same room is then fitted out for the clear tray and
// baked again: a sheet of clear plastic shows as little but what it mirrors, and it mirrors like a window pane: a small
// part of the room, large and sharp. So the room gets walls about as dark as the page's ground and near its colour: a
// sheet that mirrors nothing but them is all but unseen from in front. The wall behind is paler, a lit backdrop: what
// is seen edge-on mirrors what is behind it, and there the sheet is all mirror, so its walls and its skirt stand out
// pale, and never darker than the page behind them. And it gets strip lights: thin ones leaning on the walls in front
// and behind, whose bending in the sheet shows that the sheet is not flat, and three long bright tubes, one overhead
// and one at each side, which every bend along the tray's edges gathers into a bright line. Its lamps with a shape are
// SHEET_LAMPS, which the map leaves out. Returns the two maps: the studio's, and the one the tray's sheet mirrors.
function studioEnvironments(renderer) {
  const room = new THREE.Scene();
  const owned = [];
  const add = (geometry, material) => { const m = new THREE.Mesh(geometry, material); owned.push(geometry, material); room.add(m); return m; };
  add(new THREE.BoxGeometry(24, 14, 24), new THREE.MeshBasicMaterial({ color: 0x141a28, side: THREE.BackSide }));
  // a lit card that faces the room's middle: its width and height, its colour times its strength, where it hangs
  const card = (w, h, color, strength, [x, y, z]) => {
    const m = add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    return m;
  };
  const boxes = [
    card(7, 5, 0xfff2e2, 5, [-7, 4, 7]),       // the key, warm, high on the left in front
    card(3, 9, 0xd8ecff, 3, [8, 1, -4]),        // a cool strip behind on the right
    card(12, 2.5, 0xffffff, 1.2, [0, 6.8, 0]),   // a long one overhead
  ];
  // A fill card: a long narrow pale board low in front, 10 from the box (the soft boxes hang 7 to 11 away), its
  // middle `bearing` degrees round from straight in front (to the right: more than 0) and `height` degrees up (below
  // the box: less than 0), going up to the right by `slope` degrees, and fading out toward its two ends. The print's
  // coat mirrors it as a soft band of sheen, which slides up or down the face as the box turns.
  const fill = (w, color, strength, [bearing, height], slope) => {
    const g = new THREE.PlaneGeometry(w, 0.8, 16, 1), at = g.attributes.position, colors = [];
    const full = new THREE.Color(color).multiplyScalar(strength);
    for (let i = 0; i < at.count; i++) {
      const k = THREE.MathUtils.smoothstep((0.5 - Math.abs(at.getX(i) / w)) / 0.3, 0, 1);
      colors.push(full.r * k, full.g * k, full.b * k);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const m = add(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    const a = THREE.MathUtils.degToRad(bearing), e = THREE.MathUtils.degToRad(height);
    m.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(10);
    m.lookAt(0, 0, 0);
    m.rotateZ(THREE.MathUtils.degToRad(-slope));
    return m;
  };
  // Four in a zigzag, from the far left (warm, as the key is) to the right of the front (cool, as the strip is): at
  // any turn from about 50 degrees to the left to 30 to the right, the front mirrors a part of one, across the sky of
  // its picture or near it. They are narrow and no stronger than this: all of them together light the cartridge too.
  // None stands further to the right: seen from its side, the cartridge's label would mirror it as a veil over its
  // print.
  const fills = [
    fill(9, 0xf6f0ea, 3.2, [-84, -22], 12),
    fill(9, 0xf2f0ee, 3.3, [-36, -21], -12),
    fill(8, 0xeef0f6, 3.3, [10, -21], 12),
    fill(6, 0xdce8ff, 3.3, [38, -19], -12),
  ];
  const pmrem = new THREE.PMREMGenerator(renderer);
  const studio = pmrem.fromScene(room, 0.04).texture;
  // the fill cards are the studio's alone: the tray mirrors a room of its own
  for (const m of fills) room.remove(m);

  // The tray's room. The soft boxes come down. Every light in it fades out toward its edges (glow): the map is small
  // (256 px to a quarter turn) and the sheet shows it many times enlarged, so a hard edge would show as steps.
  const glow = (() => {
    const N = 32, c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d'), img = g.createImageData(N, N);
    const rise = t => THREE.MathUtils.smoothstep(2 * Math.min(t, 1 - t), 0, 1);
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const v = 255 * rise((x + 0.5) / N) * rise((y + 0.5) / N);
        img.data.set([v, v, v, 255], (y * N + x) * 4);
      }
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    owned.push(t);
    return t;
  })();
  // a card, from here on fading out toward its edges
  const soften = m => {
    Object.assign(m.material, { alphaMap: glow, transparent: true, depthWrite: false });
    m.material.needsUpdate = true;
    return m;
  };
  for (const box of boxes) box.visible = false;
  // the walls, paler toward the ceiling (each wall's four corners a shade of WALL)
  const WALL = 0xb2caff, shade = v => new THREE.Color(WALL).multiplyScalar(v);
  const wall = (w, h, low, high, [x, y, z], [rx, ry]) => {
    const g = new THREE.PlaneGeometry(w, h), colors = [];
    for (const v of [high, high, low, low]) colors.push(...shade(v).toArray());   // PlaneGeometry: its top two points first
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const m = add(g, new THREE.MeshBasicMaterial({ vertexColors: true }));
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
  };
  const R = 11.5, T = 6.9;   // just inside the dark room
  wall(2 * R, 2 * T, 0.07, 0.12, [0, 0, -R], [0, 0]);
  wall(2 * R, 2 * T, 0.02, 0.045, [0, 0, R], [0, Math.PI]);
  wall(2 * R, 2 * T, 0.02, 0.045, [-R, 0, 0], [0, Math.PI / 2]);
  wall(2 * R, 2 * T, 0.02, 0.045, [R, 0, 0], [0, -Math.PI / 2]);
  wall(2 * R, 2 * R, 0.05, 0.05, [0, T, 0], [Math.PI / 2, 0]);
  wall(2 * R, 2 * R, 0.02, 0.02, [0, -T, 0], [-Math.PI / 2, 0]);
  // a strip light: a narrow card (its length), turned from upright by `lean`
  const strip = (length, color, strength, at, lean) => soften(card(0.5, length, color, strength, at)).rotateZ(lean);
  strip(7, 0xfff6e8, 3, [-3.9, 0.3, 10.8], 0.57);
  strip(7, 0xfff6e8, 3, [-2.5, 2, 11.3], -0.6);
  strip(7, 0xfff6e8, 3, [2.4, 1.2, 11.3], 0.5);
  strip(7, 0xe8f2ff, 2.2, [2.4, -1.2, -11.2], 0.5);
  strip(7, 0xe8f2ff, 2.2, [-4, 0.5, -10.8], -0.5);
  strip(14, 0xffffff, 8, [0, 6.8, 3.5], Math.PI / 2);
  strip(10, 0xe8f2ff, 8, [-11.2, 0.8, -2], 0.12);
  strip(10, 0xe8f2ff, 6, [11.2, 0.3, 1.5], -0.1);
  const sheet = pmrem.fromScene(room).texture;
  pmrem.dispose();
  for (const o of owned) o.dispose();
  return { studio, sheet };
}

// Returns the lights (the page moves the key with what it looks at and the case's lamp, by lightCase(), with the case,
// and dims the others for the launch) and the floor with its pool of shade (they follow the box when it moves aside).
// The tray's own environment map is left with the scene (scene.userData.sheetEnvironment), where the tray's material
// finds it (tray.mjs).
export function buildStudio(renderer, scene) {
  const { studio, sheet } = studioEnvironments(renderer);
  scene.environment = studio;
  scene.environmentIntensity = 0.5;
  scene.userData.sheetEnvironment = sheet;

  // the key light, a spot high in front and a little to the right, on the front the box shows at the start; it alone
  // casts the shadow, which falls short behind the box
  const key = new THREE.SpotLight(0xfff1e0, 1100, 0, 0.5, 0.7, 2);
  key.position.set(4, 13, 12);
  key.target.position.set(0, -1, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 6;
  key.shadow.camera.far = 40;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 5;
  scene.add(key, key.target);

  // a softer fill from the left, for the spine with the title
  const fill = new THREE.DirectionalLight(0xffe8d0, 1.1);
  fill.position.set(-9, 3, 5);
  scene.add(fill);

  // a cool rim from behind on the right, so the edges stand off the dark background
  const rim = new THREE.DirectionalLight(0xa8d4ff, 1.6);
  rim.position.set(7, 5, -9);
  scene.add(rim);

  // the case's lamp (lightCase() places it and turns it up; off while the case is down in the box), left with the
  // scene, where the shell's material finds it (cart.mjs)
  const caseLamp = { position: new THREE.Vector3(), target: new THREE.Vector3(), color: new THREE.Color(0xfff6ea), intensity: 0, distance: CASE_LAMP.reach, angle: CASE_LAMP.angle };
  scene.userData.caseLamp = caseLamp;

  // a little light from everywhere, so no face goes black
  const sky = new THREE.HemisphereLight(0xc8d4ff, 0x201820, 0.7);
  scene.add(sky);

  // the floor: only its shadows show
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.45 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR_Y;
  floor.receiveShadow = true;
  scene.add(floor);

  // and a soft dark pool right under the box, whatever the light does: it sits on the floor, not in the air
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: poolTexture(), transparent: true, depthWrite: false, toneMapped: false }));
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = FLOOR_Y + 0.01;
  scene.add(pool);
  return { key, fill, rim, sky, caseLamp, floor, pool };
}

// Places the case's lamp for a case whose middle is at the world position `at`, and sets its strength for k: how far
// the case is out of the box (0: down in it, the lamp off; 1: at its slot).
export function lightCase(studio, at, k) {
  const { caseLamp } = studio;
  caseLamp.position.copy(at).add(CASE_LAMP.from);
  caseLamp.target.copy(at).add(CASE_LAMP.aim);
  caseLamp.intensity = CASE_LAMP.strength * k;
}

// a radial fade from 40% black to clear, drawn once
function poolTexture() {
  const size = 128, c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d'), grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.42)');
  grad.addColorStop(0.45, 'rgba(0,0,0,0.2)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
