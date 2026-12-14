// What is in the box: the cartridge (its clear tray is tray.mjs's), and the manual. Sizes in the box's units (1 unit =
// 100 px of the package design); the cartridge is the 2D design (760 x 520 px) at about the size a cartridge has
// against its box: so wide that it goes in turned on its side, its tray filling the box's width.
import * as THREE from '../vendor/three/three.module.js';
import { geometry, seeded, smoothNormals } from './mesh.mjs';

export const CART = { w: 5.7, h: 3.9, d: 0.89 };
export const MANUAL = { w: 4.4, h: 6.42, d: 0.06 };   // the manual's pages are 340 x 496 px

const DESIGN = { w: 760, h: 520 };     // the 2D design's frame, in px: the cartridge's body
const PX = CART.w / DESIGN.w;          // one px of the 2D design, on the cartridge
// the round of the cartridge's corners: its top ones (44 px of the design), its bottom ones (10 px)
export const CORNER = { top: 44 * PX, bottom: 10 * PX };

// the pictures (box/tex/): the front of the cartridge with its label (the 2D design at 2x, transparent outside the
// outline), the sticker on its back, the manual's cover (page 表1 of manual.html at 2x)
export const CART_TEXTURES = { cartFront: 'cart-front.png', cartBack: 'cart-back.png', manual: 'manual-cover.png' };

// The shell is moulded as a cartridge is: its edges well rounded (BEVEL, their radius), so that the light runs round
// them; and stepped, its upper part (the label's) its full thickness, its lower part (the end that goes into the
// machine) STEP thinner at the front, from the line the design draws across it (at STEP_PX).
const BEVEL = 0.07, STEP_PX = 452, STEP = 0.1;
// The plastic: the design's body gray (BODY), a little darker and warmer. TINT multiplies the picture; PLASTIC is the
// picture's gray times it, for the parts that have no picture.
const BODY = 0xc4c6c8, TINT = 0xdcd8d0;
const PLASTIC = new THREE.Color(BODY).multiply(new THREE.Color(TINT));
// a point of the 2D design (px from its top left) on the cartridge's face
const at = (x, y) => [(x - DESIGN.w / 2) * PX, (DESIGN.h / 2 - y) * PX];
const W = CART.w / 2, H = CART.h / 2, Y_STEP = at(0, STEP_PX)[1];

// What the design shades as sunk in is sunk into the face: in the upper part the label's well and the grip's slots,
// in the lower part the two screws. Each is [left, top, right, bottom, corner radius] in the design's px, and how deep
// it goes.
const LABEL_WELL = [116, 48, 644, 336, 4];
const WELLS_UPPER = [
  { box: LABEL_WELL, depth: 0.024 },
  ...[36, 680].flatMap(x => [0, 1, 2, 3, 4, 5].map(i => ({ box: [x, 132 + 22 * i, x + 44, 140 + 22 * i, 3.5], depth: 0.016, deep: true }))),
];
const WELLS_LOWER = [34, 714].map(x => ({ box: [x, 494, x + 12, 506, 6], depth: 0.035, deep: true, screw: true }));
// The slot: the opening in the bottom edge (across, and up to its top), the dark slit the design draws in front of
// it, and the recess round it (wider, and up to its own top), RECESS deep. The plastic in front of the opening and
// behind it is LIP_T thick; the rest is open.
const SLOT = { x0: 100, x1: 660, top: 495, slit: 509 };
const RECESS_AT = { x0: 80, x1: 680, top: 480 };
const RECESS = 0.025, LIP_T = 0.26 * CART.d;

// How many segments each curve of an outline is cut into (three.js cuts an arc into twice as many). What is drawn
// along one outline must be cut alike, or its edges part: a part of the shell and the face on it, a well's hole in the
// face and the well's sides and floor, the shell's sides and the seam round them.
const CURVE = 12;

// The outlines, inset by the bevel (the extrusion's bevel brings them out again): the upper part's, from the step up,
// its top corners round (44 px); the lower part's, from its bottom (small round corners, 10 px, the recess cut up into
// it) up to top, past the step, under the upper part.
function upperOutline() {
  const w = W - BEVEL, h = H - BEVEL, r = CORNER.top - BEVEL, y0 = Y_STEP + BEVEL;
  const s = new THREE.Shape();
  s.moveTo(-w, y0);
  s.lineTo(w, y0);
  s.lineTo(w, h - r);
  s.quadraticCurveTo(w, h, w - r, h);
  s.lineTo(-w + r, h);
  s.quadraticCurveTo(-w, h, -w, h - r);
  s.lineTo(-w, y0);
  return s;
}
function lowerOutline(top) {
  const w = W - BEVEL, h = H - BEVEL, r = Math.max(0.004, CORNER.bottom - BEVEL);
  const [rx0, ry] = at(RECESS_AT.x0, RECESS_AT.top), [rx1] = at(RECESS_AT.x1, 0);
  const s = new THREE.Shape();
  s.moveTo(-w + r, -h);
  s.lineTo(rx0 - BEVEL, -h);
  s.lineTo(rx0 - BEVEL, ry + BEVEL);
  s.lineTo(rx1 + BEVEL, ry + BEVEL);
  s.lineTo(rx1 + BEVEL, -h);
  s.lineTo(w - r, -h);
  s.quadraticCurveTo(w, -h, w, -h + r);
  s.lineTo(w, top - BEVEL);
  s.lineTo(-w, top - BEVEL);
  s.lineTo(-w, -h + r);
  s.quadraticCurveTo(-w, -h, -w + r, -h);
  return s;
}
// The whole cartridge's outline, not inset: its sides, where the seam runs round them.
function wholeOutline() {
  const rt = CORNER.top, rb = CORNER.bottom;
  const [rx0, ry] = at(RECESS_AT.x0, RECESS_AT.top), [rx1] = at(RECESS_AT.x1, 0);
  const s = new THREE.Shape();
  s.moveTo(-W + rb, -H);
  s.lineTo(rx0, -H);
  s.lineTo(rx0, ry);
  s.lineTo(rx1, ry);
  s.lineTo(rx1, -H);
  s.lineTo(W - rb, -H);
  s.quadraticCurveTo(W, -H, W, -H + rb);
  s.lineTo(W, H - rt);
  s.quadraticCurveTo(W, H, W - rt, H);
  s.lineTo(-W + rt, H);
  s.quadraticCurveTo(-W, H, -W, H - rt);
  s.lineTo(-W, -H + rb);
  s.quadraticCurveTo(-W, -H, -W + rb, -H);
  return s;
}

// A part of the shell: the outline extruded from z0 to z1, its edges rounded, its face left open (a face with the
// wells in it goes there).
function shellPart(shape, z0, z1) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: z1 - z0 - 2 * BEVEL, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL, bevelSegments: 6,
    curveSegments: CURVE,
  });
  g.translate(0, 0, z0 + BEVEL);
  // ExtrudeGeometry draws both its caps in its first group (the back first, then the face) and its sides in the second
  const [caps, sides] = g.groups;
  g.clearGroups();
  g.addGroup(caps.start, caps.count / 2, 0);
  g.addGroup(sides.start, sides.count, 0);
  return wearUV(planarUV(smoothNormals(g)));
}

// The plastic's finish is laid on in units, from the side each face looks to: where two parts of the shell meet in
// one plane, it is the same on both.
function planarUV(g) {
  const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i));
    if (nz >= nx && nz >= ny) uv.setXY(i, pos.getX(i), pos.getY(i));
    else if (nx >= ny) uv.setXY(i, pos.getZ(i), pos.getY(i));
    else uv.setXY(i, pos.getX(i), pos.getZ(i));
  }
  uv.needsUpdate = true;
  return g;
}

// a rounded rectangle of the design ([left, top, right, bottom, radius] in px) as a path on the face, anticlockwise
function wellPath([l, t, r, b, rad], path = new THREE.Path()) {
  const [x0, y1] = at(l, t), [x1, y0] = at(r, b), k = rad * PX;
  path.moveTo(x0 + k, y0);
  path.lineTo(x1 - k, y0);
  path.absarc(x1 - k, y0 + k, k, -Math.PI / 2, 0);
  path.lineTo(x1, y1 - k);
  path.absarc(x1 - k, y1 - k, k, 0, Math.PI / 2);
  path.lineTo(x0 + k, y1);
  path.absarc(x0 + k, y1 - k, k, Math.PI / 2, Math.PI);
  path.lineTo(x0, y0 + k);
  path.absarc(x0 + k, y0 + k, k, Math.PI, Math.PI * 1.5);
  return path;
}

// the picture spans the cartridge's whole outline, bevel included: u, v from x, y
function mapToOutline(geometry) {
  const pos = geometry.attributes.position, uv = geometry.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / CART.w + 0.5, pos.getY(i) / CART.h + 0.5);
  uv.needsUpdate = true;
  return geometry;
}

// The face's picture with its lettering moulded, and the face's bump. The design prints the lettering under the label
// (GS-SPL, 16ビット カセット) dark on the plastic; on the shell it stands up from the plastic, a shade darker than it.
// The bump is the plastic's fine finish (faint noise, the same each time: a fixed seed) with the letters raised on it.
function mouldedFace(image) {
  const w = image.width, h = image.height, sx = w / DESIGN.w, sy = h / DESIGN.h;
  const make = () => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };
  const picture = make(), pg = picture.getContext('2d');
  pg.drawImage(image, 0, 0);
  const img = pg.getImageData(0, 0, w, h), d = img.data;
  // the letters: how dark each pixel is on the plastic (BODY, as red, green, blue), in the row under the label
  const x0 = Math.round(100 * sx), x1 = Math.round(660 * sx), y0 = Math.round(370 * sy), y1 = Math.round(416 * sy);
  const mask = new Float32Array(w * h), PLAIN = [(BODY >> 16) & 255, (BODY >> 8) & 255, BODY & 255];
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = y * w + x, m = THREE.MathUtils.clamp((PLAIN[0] - d[i * 4]) / 120, 0, 1);
      mask[i] = m;
      for (let k = 0; k < 3; k++) d[i * 4 + k] = PLAIN[k] - 26 * m;
    }
  }
  pg.putImageData(img, 0, 0);
  const bump = make(), bg = bump.getContext('2d'), height = bg.createImageData(w, h), e = height.data;
  const rnd = seeded(11);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      let raised = 0;
      if (y > y0 && y < y1 - 1 && x > x0 && x < x1 - 1) {   // the letters, softened a pixel round (their edges' draft)
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) raised += mask[i + dy * w + dx];
        raised /= 9;
      }
      const v = 110 + rnd() * 36 + 90 * raised;
      e[i * 4] = e[i * 4 + 1] = e[i * 4 + 2] = v;
      e[i * 4 + 3] = 255;
    }
  }
  bg.putImageData(height, 0, 0);
  const map = new THREE.CanvasTexture(picture);
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bump: new THREE.CanvasTexture(bump) };
}

// The sides of a well, from the face (z0) down by depth: a band round the path's points, facing in toward its middle.
function wellSides(points, z0, depth) {
  const pts = points.filter((p, i) => i === 0 || p.distanceTo(points[i - 1]) > 1e-6);
  if (pts[0].distanceTo(pts.at(-1)) < 1e-6) pts.pop();
  if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
  const n = pts.length, position = [], normal = [], uv = [], index = [];
  pts.forEach((p, i) => {
    // the way in: across the two edges that meet here (for an anticlockwise path, left of the way it goes)
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const d1 = new THREE.Vector2().subVectors(p, a).normalize(), d2 = new THREE.Vector2().subVectors(b, p).normalize();
    const m = new THREE.Vector2(-(d1.y + d2.y), d1.x + d2.x).normalize();
    for (const z of [z0, z0 - depth]) {
      position.push(p.x, p.y, z);
      normal.push(m.x, m.y, 0);
      uv.push(0, 0);
    }
  });
  for (let i = 0; i < n; i++) {
    const a = 2 * i, b = 2 * ((i + 1) % n);
    index.push(a, b, a + 1, b, b + 1, a + 1);
  }
  return mapToOutline(geometry(position, normal, uv, index));
}

// The plastic's fine texture (its moulded matt finish): faint noise, the same each time (a fixed seed), tiled.
function finishTexture() {
  const N = 128, c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N);
  const rnd = seeded(7);
  for (let i = 0; i < N * N; i++) {
    const v = 110 + rnd() * 70;
    img.data.set([v, v, v, 255], i * 4);
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Random numbers between 0 and 1 that change smoothly from place to place (one for each whole-numbered point of
// space, blended between them), the same on every visit: for what is never quite even.
function smoothNoise(seed) {
  const n = 16, values = Float32Array.from({ length: n * n * n }, seeded(seed));
  const value = (i, j, k) => values[((i & 15) * n + (j & 15)) * n + (k & 15)];
  const ease = t => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
  return (x, y, z) => {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = ease(x - i), v = ease(y - j), w = ease(z - k);
    return mix(
      mix(mix(value(i, j, k), value(i + 1, j, k), u), mix(value(i, j + 1, k), value(i + 1, j + 1, k), u), v),
      mix(mix(value(i, j, k + 1), value(i + 1, j, k + 1), u), mix(value(i, j + 1, k + 1), value(i + 1, j + 1, k + 1), u), v), w);
  };
}

// Where the shell was handled its matt finish is rubbed a little smoother, and glossier: nothing that shows as
// colour, only in the sheen, where light glances off. How much of the plastic's roughness each kind of wear takes
// away (and all of them together, at most): the raised edges; the end that goes into the machine, polished along the
// way it goes in by the slot's mouth; and the moulding itself, never quite even. FLATTEN: how much of the finish's
// fine bump is left where the wear is at its most.
const WEAR = { edge: 0.5, slot: 0.3, uneven: 0.16, most: 0.62 };
const FLATTEN = 0.12;
// The hand's wear is a right hand's, with a little of a left's: no two marks alike, none the mirror of another. The
// two ends, where the fingers hold the cartridge by the slots and the ribs, and the lower corners: for each end, the
// grip as [how much it takes, how far in from the end it reaches, its middle's y, half its height] and the corner as
// [how much, how far from the corner].
const HELD = {
  right: { grip: [0.4, 1.2, 0.2, 1.3], corner: [0.3, 1.1] },
  left: { grip: [0.34, 0.8, 0.8, 0.8], corner: [0.24, 0.6] },
};
// Where a thumb or a finger rubbed on the flats, each [x, y, half its length, half its width, its turn, how much it
// takes, how soft its rim is (near 0: a clean edge; 1: fading all the way from its middle)]. On the face, under the
// label: the right thumb's pad, wide, and where it bore hardest; a faint band along the label's lower edge; a long
// narrow rub on the left. On the back (x as on the face: seen from behind, the right hand is on the left): three
// fingers fanned out, one over the next, and the heel of a left hand, wide and faint, with one fingertip above it.
const RUBS_FRONT = [
  [1.9, -0.95, 1.1, 0.5, 0.25, 0.56, 0.85], [2.05, -0.8, 0.6, 0.22, 0.9, 0.3, 0.7],
  [0.1, -0.78, 1.3, 0.2, 0.03, 0.36, 1], [-1.75, -0.85, 1.1, 0.32, -0.1, 0.56, 0.75],
];
const RUBS_BACK = [
  [1.9, 0.8, 0.55, 0.36, 0.5, 0.4, 0.7], [1.45, 0, 0.7, 0.45, 0.3, 0.5, 0.8], [1.8, -0.95, 0.6, 0.4, 0.1, 0.46, 1],
  [-1.2, -1.0, 1.2, 0.5, -0.2, 0.36, 1], [-2.05, 0.5, 0.4, 0.5, -0.3, 0.36, 0.8],
];

// The wear map's two sheets, one above the other. The lower one is the shell unfolded round its front: a point's x
// and y, spread out by how far behind the lower part's face it lies, so that the sides fold out round the face and
// the sheet has no edge anywhere but at the back's rim. The upper one is the back, flat. (Sizes in units; m: the
// margin round each.) What the map holds is worked out from where a point is on the cartridge, so the wear runs on
// across the back's rim too.
const UNFOLD = { z0: CART.d / 2 - STEP, far: 1 + (CART.d - STEP) / W, m: 0.08 };
const SHEET = { w: 2 * W * UNFOLD.far + 2 * UNFOLD.m, h: 2 * H * UNFOLD.far + 2 * H + 3 * UNFOLD.m, back: 2 * H * UNFOLD.far + 2 * UNFOLD.m };

// the length of a step of a across and b up (Math.hypot is several times slower, and the wear map asks this for
// every one of its points)
const span = (a, b) => Math.sqrt(a * a + b * b);
// how far a point lies outside the cartridge's outline (inside it: negative), its corners round (CORNER)
function outside(x, y) {
  const r = y > 0 ? CORNER.top : CORNER.bottom, qx = Math.abs(x) - W + r, qy = Math.abs(y) - H + r;
  return Math.min(Math.max(qx, qy), 0) + span(Math.max(qx, 0), Math.max(qy, 0)) - r;
}

// Gives a geometry of the shell its place on the wear map (uv1), from where its points lie on the cartridge. The
// back's flat (the triangles that lie wholly in it) is on the upper sheet, all the rest on the lower one.
function wearUV(g) {
  const pos = g.attributes.position, back = -CART.d / 2, uv = new Float32Array(pos.count * 2);
  const flat = new Uint8Array(pos.count).fill(1);
  const corner = i => (g.index ? g.index.getX(i) : i), corners = g.index ? g.index.count : pos.count;
  for (let i = 0; i < corners; i += 3) {
    const tri = [corner(i), corner(i + 1), corner(i + 2)];
    if (tri.some(c => pos.getZ(c) > back + 1e-5)) for (const c of tri) flat[c] = 0;
  }
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), s = flat[i] ? 1 : 1 + Math.max(0, UNFOLD.z0 - pos.getZ(i)) / W;
    uv[2 * i] = (x * s + SHEET.w / 2) / SHEET.w;
    uv[2 * i + 1] = (flat[i] ? y + H + SHEET.back : y * s + H * UNFOLD.far + UNFOLD.m) / SHEET.h;
  }
  g.setAttribute('uv1', new THREE.BufferAttribute(uv, 2));
  return g;
}

// The wear map: how much of its roughness the plastic has kept at each point of the shell (it multiplies the
// plastic's roughness: three.js reads a roughness map's green).
function wearTexture() {
  const N = 256, c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N), data = img.data, noise = smoothNoise(23);
  const front = CART.d / 2, back = -front;
  const fade = (d, from, to) => 1 - THREE.MathUtils.smoothstep(d, from, to);
  // each rub as [x, y, what turns a step from its middle into how far out toward its rim that is (along it, then
  // across), how much it takes, where its rim's fade begins, a number of its own]
  const turned = rubs => rubs.map(([x, y, a, b, turn, takes, soft], i) => [x, y, Math.cos(turn) / a, Math.sin(turn) / a, Math.cos(turn) / b, Math.sin(turn) / b, takes, 1 - soft, 3.7 * i + x]);
  const onFront = turned(RUBS_FRONT), onBack = turned(RUBS_BACK), onSides = [];
  // how much of its roughness the plastic has lost at a point of the shell, with the rubs of the side it is on
  const wearAt = (x, y, z, rubs) => {
    const uneven = noise(x * 0.9 + 7, y * 0.9 + 3, z * 0.9 + 5);
    // the raised edges: round the front (the upper part's, and the lower part's a step behind it), round the back,
    // and along the step
    const inset = Math.abs(outside(x, y));
    let edge = Math.min(span(inset, (y >= Y_STEP ? front : UNFOLD.z0) - z), span(inset, z - back));
    if (z > UNFOLD.z0) edge = Math.min(edge, y - Y_STEP);
    // a hand's marks have no clean outline, and nothing that was rubbed is even
    const patchy = noise(x * 2.6, y * 2.6 + 9, z * 2.6), ragged = 0.7 + 0.4 * patchy + 0.2 * noise(x * 7 + 2, y * 7, z * 7 + 4);
    const hand = x > 0 ? HELD.right : HELD.left, end = W - Math.abs(x);
    const held = hand.grip[0] * fade(span(end / hand.grip[1], (y - hand.grip[2]) / hand.grip[3]) * ragged, 0.3, 1)
      + hand.corner[0] * fade(span(end, y + H) * ragged, 0.1, hand.corner[1]);
    let worn = WEAR.uneven * uneven + WEAR.edge * fade(edge, 0.05, 0.16) * (0.3 + 0.7 * uneven + 1.4 * held) + held * (0.7 + 0.3 * patchy);
    // the end that goes into the machine: more toward its edge, in streaks the way it goes in
    if (y < Y_STEP) worn += WEAR.slot * fade(y + H, 0.1, Y_STEP + H + 0.1) * (0.4 + 0.6 * noise(x * 5 + 1, y * 0.5, z + 8));
    for (const r of rubs) {
      // across the rub and along it, in halves of its width and its length; it is burnished in streaks the way the
      // finger went, each rub's its own (r[8])
      const dx = x - r[0], dy = y - r[1], along = dx * r[2] + dy * r[3], across = dy * r[4] - dx * r[5];
      const rub = fade(span(along, across) * ragged, r[7], 1);
      if (rub > 0) worn += r[6] * rub * (0.6 + 0.4 * noise(along * 1.2 + r[8], across * 2.8, r[8]));
    }
    return Math.min(WEAR.most, worn);
  };
  for (let row = 0; row < N; row++) {
    const t = (1 - (row + 0.5) / N) * SHEET.h;
    for (let col = 0; col < N; col++) {
      // where this point of the map is on the cartridge: on the back; or on the face (inside the outline) or as far
      // behind it as the outline has spread to here (found for a plain box, then brought in round the corners)
      const u = (col + 0.5) / N * SHEET.w - SHEET.w / 2;
      let x = u, y = t - SHEET.back - H, z = back, rubs = onBack;
      if (t < SHEET.back - UNFOLD.m / 2) {
        const v = t - H * UNFOLD.far - UNFOLD.m;
        let s = Math.max(1, Math.abs(u) / W, Math.abs(v) / H);
        for (let i = 0; i < 3 && s > 1; i++) s += outside(u / s, v / s) * s * s / span(u, v);
        s = Math.min(s, UNFOLD.far);
        x = u / s;
        y = v / s;
        z = s > 1 ? UNFOLD.z0 - W * (s - 1) : y >= Y_STEP ? front : UNFOLD.z0;
        rubs = s > 1 ? onSides : onFront;
      }
      const i = (row * N + col) * 4;
      data[i] = data[i + 1] = data[i + 2] = 255 * (1 - wearAt(x, y, z, rubs));
      data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.channel = 1;
  return t;
}

// The shell's plastic where hands have been. Moulded, it is a little rougher (MOULDED) than where no hand reaches
// (UNTOUCHED: the floors of its deep wells), and the wear map takes some of that away everywhere; where it is worn
// most, its fine bump is flatter too (FLATTEN). It glints: it sees the case's own small lamp (stage.mjs,
// lightCase()), which the page leaves with the scene (scene.userData.caseLamp). That is not a light of the scene:
// the shell's plastic alone sees it, and only as a sheen (what its worn places glance back), so it lights nothing
// else (the label, the clear tray, the box, the manual) and lifts the shell itself no more than that. Each frame it
// is placed in the camera's space, as three.js places a spot light. Returns the options of a material of it, the same
// for all of them (one wear map, one program).
const MOULDED = 0.66, UNTOUCHED = 0.62;
function wornPlastic() {
  const glint = { at: { value: new THREE.Vector3() }, way: { value: new THREE.Vector3() }, color: { value: new THREE.Color() }, cone: { value: new THREE.Vector2() }, reach: { value: 1 } };
  return {
    roughness: MOULDED,
    roughnessMap: wearTexture(),
    onBeforeCompile: shader => {
      Object.assign(shader.uniforms, { glintAt: glint.at, glintWay: glint.way, glintColor: glint.color, glintCone: glint.cone, glintReach: glint.reach });
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
uniform vec3 glintAt, glintWay, glintColor;
uniform vec2 glintCone;
uniform float glintReach;`)
        .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace(
          'dHdxy_fwd()', `dHdxy_fwd() * mix( ${FLATTEN.toFixed(3)}, 1.0, smoothstep( ${(1 - WEAR.most).toFixed(3)}, 1.0, texelRoughness.g ) )`))
        .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
{
  vec3 toGlint = glintAt - geometryPosition;
  float glintFar = length( toGlint );
  vec3 glintDir = toGlint / glintFar;
  float glintShare = getSpotAttenuation( glintCone.x, glintCone.y, dot( glintDir, glintWay ) ) * getDistanceAttenuation( glintFar, glintReach, 2.0 );
  reflectedLight.directSpecular += saturate( dot( geometryNormal, glintDir ) ) * glintShare * glintColor * BRDF_GGX( glintDir, geometryViewDir, geometryNormal, material );
}`);
    },
    onBeforeRender: (renderer, scene, camera) => {
      const lamp = scene.userData.caseLamp;
      if (!lamp) return void glint.color.value.setRGB(0, 0, 0);
      glint.at.value.copy(lamp.position).applyMatrix4(camera.matrixWorldInverse);
      glint.way.value.copy(lamp.position).sub(lamp.target).transformDirection(camera.matrixWorldInverse);
      glint.color.value.copy(lamp.color).multiplyScalar(lamp.intensity);
      glint.cone.value.set(Math.cos(lamp.angle), 1);
      glint.reach.value = lamp.distance;
    },
  };
}

// The label's laminate: glossy, but for a few hairlines and a duller patch or two where it was rubbed, which show only
// in what it reflects. It lies across the label alone (the picture lies across the whole face). What the map holds
// multiplies the clear coat's roughness (three.js reads its green): LAMINATE.dull where it is at its dullest,
// LAMINATE.gloss everywhere else.
const LAMINATE = { gloss: 0.2, dull: 0.45 };
function laminateTexture(anisotropy) {
  const w = 512, h = 256, c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d'), rnd = seeded(31), base = Math.round(255 * LAMINATE.gloss / LAMINATE.dull);
  g.fillStyle = `rgb(${base},${base},${base})`;
  g.fillRect(0, 0, w, h);
  // the patches: soft ovals, each [x, y, radius, how flat, how dull]; the last two at the label's lower corners, where
  // a thumb comes onto it
  for (const [x, y, r, flat, dull] of [[350, 170, 90, 0.7, 0.45], [120, 80, 60, 1.3, 0.3], [440, 234, 90, 0.6, 0.32], [58, 240, 70, 0.5, 0.28]]) {
    g.save();
    g.translate(x, y);
    g.scale(1, flat);
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, r);
    for (const [stop, part] of [[0, 1], [0.3, 0.85], [0.6, 0.4], [0.85, 0.08], [1, 0]]) grad.addColorStop(stop, `rgba(255,255,255,${dull * part})`);
    g.fillStyle = grad;
    g.fillRect(-r, -r, 2 * r, 2 * r);
    g.restore();
  }
  // A hairline: thin, a little bent, its middle at x, y; half its length is dx across and dy down, and its middle is
  // bent aside by `bend` of that. One stroke, so that it is unbroken, fading out toward its ends and never quite
  // even along its length.
  const hairline = (x, y, dx, dy, bend, deep) => {
    const along = g.createLinearGradient(x - dx, y - dy, x + dx, y + dy), wave = 6 * rnd();
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      along.addColorStop(t, `rgba(255,255,255,${deep * Math.sin(Math.PI * t) ** 0.6 * (0.8 + 0.2 * Math.sin(wave + 9 * t))})`);
    }
    g.strokeStyle = along;
    g.lineWidth = 1.1 + 0.7 * rnd();
    g.beginPath();
    g.moveTo(x - dx, y - dy);
    g.quadraticCurveTo(x - 2 * bend * dy, y + 2 * bend * dx, x + dx, y + dy);
    g.stroke();
  };
  // three in from the label's lower corners, where a thumb comes onto it (two on the right, one on the left); the
  // rest wherever they fell, most of them the way the cartridge goes in and out
  for (const [x, y, dx, dy, bend] of [[452, 188, 52, 38, 0.22], [428, 196, 10, 58, -0.15], [66, 214, 56, 26, -0.2]]) hairline(x, y, dx, dy, bend, 0.9);
  for (let i = 0; i < 10; i++) {
    const x = rnd() * w, y = rnd() * h, turn = (i % 3 ? Math.PI / 2 : 0) + (rnd() - 0.5) * 0.9, half = 30 + rnd() * 80;
    hairline(x, y, Math.cos(turn) * half, Math.sin(turn) * half, (rnd() - 0.5) * 0.4, 0.6 + 0.4 * rnd());
  }
  const t = new THREE.CanvasTexture(c);
  // the label is seen from the side as often as from in front: the lines must not blur away there
  t.anisotropy = anisotropy;
  // the label's well, less the 8 px the label stands in from its edges
  const [l, top, r, b] = LABEL_WELL, across = DESIGN.w / (r - l - 16), up = DESIGN.h / (b - top - 16);
  t.repeat.set(across, up);
  t.offset.set(-(l + 8) / DESIGN.w * across, -(DESIGN.h - b + 8) / DESIGN.h * up);
  return t;
}

// The board's edge: green, its contacts in a row of gold fingers along its bottom.
function boardTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#1f4a34';
  g.fillRect(0, 0, 512, 64);
  for (let i = 0; i < 46; i++) {
    g.fillStyle = '#c99a3c';
    g.fillRect(6 + i * 11, 22, 7, 42);
    g.fillStyle = '#e8c56a';
    g.fillRect(6 + i * 11, 22, 2, 42);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// tex: the THREE.Texture of each CART_TEXTURES key; slot: a THREE.Plane that cuts off what is below it (the launch
// moves it; until then it cuts nothing), given to the cartridge's materials now, so that moving it later costs
// nothing. Returns { group, body, pick }: the group holds the cartridge (its origin at the cartridge's middle; the page
// puts its clear tray, tray.mjs, in it too); body the upper part of the cartridge's shell, the one part of the
// cartridge that casts a shadow; pick the meshes a tap can hit (body the first of them).
export function buildCart(tex, slot) {
  const cut = { clippingPlanes: [slot], clipShadows: true };
  const group = new THREE.Group();
  group.name = 'cart-in-case';
  const cart = new THREE.Group();
  cart.name = 'cart';
  group.add(cart);
  const add = (geometry, material, { shadow = false } = {}) => {
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = shadow;
    m.receiveShadow = true;
    cart.add(m);
    return m;
  };
  const back = -CART.d / 2, front = CART.d / 2, lowerFront = front - STEP, recessFront = lowerFront - RECESS;

  // The plastic: matt, its fine finish in units (0.25 a tile). The face has the picture (its lettering moulded) and
  // its own finish across it; where the plastic is sunk in (the narrow slots, the screws' wells) it is darker, and the
  // sides of the wells darker still, as the light reaches less far in. The label is printed paper, glossier.
  const finish = finishTexture();
  finish.repeat.set(4, 4);
  // the shell where hands have been (its face and its sides; not the floors of its deep wells)
  const worn = wornPlastic();
  const plastic = new THREE.MeshStandardMaterial({ color: PLASTIC, metalness: 0, bumpMap: finish, bumpScale: 0.35, ...worn, ...cut });
  const face = mouldedFace(tex.cartFront.image);
  face.map.anisotropy = tex.cartFront.anisotropy;
  const shade = (color, wear) => new THREE.MeshStandardMaterial({
    map: face.map, color, roughness: UNTOUCHED, metalness: 0, bumpMap: face.bump, bumpScale: 0.6, ...wear, ...cut,
  });
  const faceMaterial = shade(TINT, worn), deepMaterial = shade(0xb4b0a8);
  const wellMaterial = new THREE.MeshStandardMaterial({ map: face.map, color: 0x8e8a84, roughness: 0.75, metalness: 0, ...cut });
  const labelMaterial = new THREE.MeshPhysicalMaterial({
    map: tex.cartFront, roughness: 0.32, metalness: 0, clearcoat: 0.6,
    clearcoatRoughness: LAMINATE.dull, clearcoatRoughnessMap: laminateTexture(tex.cartFront.anisotropy), ...cut,
  });
  const paper = new THREE.MeshStandardMaterial({ color: 0xf0ece2, roughness: 0.85, metalness: 0, ...cut });
  const screwMaterial = new THREE.MeshStandardMaterial({ color: 0x8c9096, roughness: 0.35, metalness: 0.7, ...cut });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.9, ...cut });

  // The shell: the upper part its full thickness; the lower part STEP thinner at the front, reaching up under the
  // upper part (where the two meet in one plane, at the back and the sides, they are the same plastic).
  const upper = add(shellPart(upperOutline(), back, front), [plastic], { shadow: true });
  const lowerTop = Y_STEP + 0.15;
  const lower = add(shellPart(lowerOutline(lowerTop), back, lowerFront), [plastic]);
  const pick = [upper, lower];

  // Each part's face: the picture, a hole for each of its wells, and in each well its sides and its floor. Under each
  // face, deeper than its deepest well, the picture again: a face's long thin triangles round the wells can leave a
  // pixel open here and there along their edges, and through it the shell is hollow.
  const faceOf = (shape, wells, z) => {
    const plate = wearUV(mapToOutline(new THREE.ShapeGeometry(shape(), CURVE)));
    plate.translate(0, 0, z - 0.05);
    add(plate, faceMaterial);
    // each well's outline, and its points, cut as the face cuts the hole (CURVE), so that the well's sides and floor
    // meet the hole's edge point for point
    const sunk = wells.map(well => {
      const path = wellPath(well.box);
      return { ...well, path, points: path.getPoints(CURVE) };
    });
    const s = shape();
    for (const { path } of sunk) s.holes.push(path);
    const g = mapToOutline(new THREE.ShapeGeometry(s, CURVE));
    g.translate(0, 0, z);
    pick.push(add(wearUV(g), faceMaterial));
    for (const { box, depth, deep, screw, points } of sunk) {
      add(wellSides(points, z, depth), wellMaterial);
      const floor = mapToOutline(new THREE.ShapeGeometry(new THREE.Shape(points), CURVE));
      floor.translate(0, 0, z - depth);
      pick.push(add(deep ? floor : wearUV(floor), deep ? deepMaterial : faceMaterial));
      if (screw) {
        // a round head in the well, a cross in it
        const [cx, cy] = at((box[0] + box[2]) / 2, (box[1] + box[3]) / 2);
        const head = add(new THREE.CylinderGeometry(4.4 * PX, 4.8 * PX, 0.014, 20), screwMaterial);
        head.rotation.x = Math.PI / 2;
        head.position.set(cx, cy, z - depth + 0.007);
        for (const turn of [Math.PI / 4, -Math.PI / 4]) {
          const bar = add(new THREE.BoxGeometry(6 * PX, 1.2 * PX, 0.002), dark);
          bar.position.set(cx, cy, z - depth + 0.0145);
          bar.rotation.z = turn;
        }
      }
    }
  };
  faceOf(upperOutline, WELLS_UPPER, front);
  faceOf(() => lowerOutline(lowerTop), WELLS_LOWER, lowerFront);

  // The label: a printed sheet on the floor of its well (its 8 px margin plastic), its edges paper.
  {
    const depth = WELLS_UPPER[0].depth, [l, t, r, b] = LABEL_WELL, [x0, y1] = at(l + 8, t + 8), [x1, y0] = at(r - 8, b - 8);
    const sheet = new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.006);
    sheet.translate((x0 + x1) / 2, (y0 + y1) / 2, front - depth + 0.003);
    // BoxGeometry's faces: +x, -x, +y, -y, +z (the print), -z
    pick.push(add(mapToOutline(sheet), [paper, paper, paper, paper, labelMaterial, paper]));
  }

  // Grip ribs on the shell's two ends, by the slots on its face, where the fingers hold it.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const rib = new THREE.BoxGeometry(0.014, 0.022, CART.d - 2 * BEVEL - 0.06);
      rib.translate(side * (W + 0.005), at(0, 146 + 16 * i)[1], 0);
      add(wearUV(rib), plastic);
    }
  }

  // The slot and the recess round it. The recess's floor, sunk RECESS into the lower part's face, goes round the
  // opening (above it and at its two sides); in the opening: the plastic in front of it below the slit (its top edge
  // chamfered) and behind it, dark inside (only its inner sides drawn, so it is open where it is seen into), and the
  // board's edge in its middle, its gold contacts toward the opening. The floor's pieces reach a little into the shell
  // round them, so that no gap shows along its rounded edge.
  const [sx0, sTop] = at(SLOT.x0, SLOT.top), [sx1, sSlit] = at(SLOT.x1, SLOT.slit), bottom = -H;
  const [rx0, rTop] = at(RECESS_AT.x0, RECESS_AT.top), [rx1] = at(RECESS_AT.x1, 0);
  const block = (x0, x1, y0, y1) => {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, recessFront - back);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (recessFront + back) / 2);
    return add(wearUV(mapToOutline(g)), faceMaterial);
  };
  const over = 0.03;
  pick.push(block(rx0 - over, rx1 + over, sTop - 0.001, rTop + over), block(rx0 - over, sx0, bottom, sTop), block(sx1, rx1 + over, bottom, sTop));
  {
    // the lip's side profile (z across, y up), its top front edge chamfered, run across the opening
    const c = 0.022, z0 = recessFront - LIP_T, profile = new THREE.Shape();
    profile.moveTo(z0, bottom);
    profile.lineTo(recessFront, bottom);
    profile.lineTo(recessFront, sSlit - c);
    profile.lineTo(recessFront - c, sSlit);
    profile.lineTo(z0, sSlit);
    const g = new THREE.ExtrudeGeometry(profile, { depth: sx1 - sx0, bevelEnabled: false });
    g.rotateY(-Math.PI / 2);   // the profile's x to z; its extrusion runs toward -x
    g.translate(sx1, 0, 0);
    pick.push(add(wearUV(mapToOutline(g)), faceMaterial));
  }
  const sw = sx1 - sx0, mid = (sx0 + sx1) / 2;
  const behind = new THREE.BoxGeometry(sw, sTop - bottom, LIP_T);
  behind.translate(mid, (sTop + bottom) / 2, back + LIP_T / 2);
  add(wearUV(behind), plastic);
  const hollow = recessFront - back - 2 * LIP_T;
  const inner = add(new THREE.BoxGeometry(sw - 0.006, sTop - bottom - 0.004, recessFront - back - LIP_T - 0.002),
    new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.9, side: THREE.BackSide, ...cut }));
  inner.position.set(mid, (sTop + bottom) / 2 - 0.002, (recessFront + back + LIP_T + 0.002) / 2);
  const boardEdge = new THREE.MeshStandardMaterial({ color: 0x1f4a34, roughness: 0.6, ...cut });
  const contacts = new THREE.MeshStandardMaterial({ map: boardTexture(), roughness: 0.35, metalness: 0.5, ...cut });
  const board = add(new THREE.BoxGeometry(sw - 16 * PX, sTop - bottom - 0.02, Math.min(0.026, hollow / 3)),
    [boardEdge, boardEdge, boardEdge, boardEdge, contacts, contacts]);
  board.position.set(mid, (sTop + bottom) / 2 + 0.008, back + LIP_T + hollow / 2);

  // the seam where the front and back halves of the shell meet, round its sides (not across the recess)
  {
    const zs = back + 0.36 * CART.d, pts = wholeOutline().getPoints(CURVE);
    if (pts[0].distanceTo(pts.at(-1)) < 1e-6) pts.pop();
    const n = pts.length, position = [], index = [];
    const inRecess = p => p.x > rx0 - 1e-4 && p.x < rx1 + 1e-4 && p.y < rTop + 1e-4;
    pts.forEach((p, i) => {
      const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
      const d1 = new THREE.Vector2().subVectors(p, a).normalize(), d2 = new THREE.Vector2().subVectors(b, p).normalize();
      const out = new THREE.Vector2(d1.y + d2.y, -(d1.x + d2.x)).normalize().multiplyScalar(0.0012);
      for (const z of [zs - 0.004, zs + 0.004]) position.push(p.x + out.x, p.y + out.y, z);
    });
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (inRecess(pts[i]) && inRecess(pts[j])) continue;
      index.push(2 * i, 2 * j, 2 * i + 1, 2 * j, 2 * j + 1, 2 * i + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setIndex(index);
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.computeVertexNormals();
    add(g, new THREE.MeshStandardMaterial({ color: 0x5c5a56, roughness: 0.8, side: THREE.DoubleSide, ...cut }));
  }

  // the back: the caution sticker (400 x 220 px), upright as the back is seen, in its upper half
  const sticker = add(new THREE.PlaneGeometry(400 * PX, 220 * PX),
    new THREE.MeshPhysicalMaterial({ map: tex.cartBack, roughness: 0.6, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.4, ...cut }));
  sticker.position.set(0, 0.09 * CART.h, back - 0.002);
  sticker.rotation.y = Math.PI;
  pick.push(sticker);

  return { group, body: upper, pick };
}

// The manual: a thin booklet, its cover on the front, paper on its edges, the ink of the cover's bands on its back.
export function buildManual(tex) {
  const paper = new THREE.MeshStandardMaterial({ color: 0xf0e8d0, roughness: 0.9 });
  const back = new THREE.MeshStandardMaterial({ color: 0x203848, roughness: 0.8 });
  const cover = new THREE.MeshPhysicalMaterial({ map: tex.manual, roughness: 0.55, metalness: 0, clearcoat: 0.4, clearcoatRoughness: 0.35 });
  // BoxGeometry's faces: +x, -x, +y, -y, +z (the cover), -z
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(MANUAL.w, MANUAL.h, MANUAL.d), [paper, paper, paper, paper, cover, back]);
  mesh.name = 'manual';
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// Where the cartridge goes in at the launch, without drawing a machine: a thin pale lip, and a dark band above it that
// the cartridge sinks behind (the slot plane cuts it off at the lip). Its origin is on the lip, at the middle, a hair
// in front of the cartridge; it is faded in by the opacity of its materials (the lip, the band, the mouth).
export function buildSlot() {
  const group = new THREE.Group();
  group.name = 'slot';
  const lip = new THREE.Mesh(new THREE.PlaneGeometry(CART.w + 0.6, 0.03), new THREE.MeshBasicMaterial({
    color: 0x9fb8d8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  const c = document.createElement('canvas');
  c.width = 4; c.height = 64;
  const g = c.getContext('2d'), grad = g.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 64);
  const shade = new THREE.CanvasTexture(c);
  const bandHeight = 0.55;   // the band stands on the lip: its middle half its height above it
  const band = new THREE.Mesh(new THREE.PlaneGeometry(CART.w + 0.4, bandHeight), new THREE.MeshBasicMaterial({
    map: shade, transparent: true, opacity: 0, depthWrite: false, toneMapped: false,
  }));
  band.position.y = bandHeight / 2;
  // the slot's mouth: a dark card lying at the lip around the cartridge, over the open cut the plane leaves in it
  const mouth = new THREE.Mesh(new THREE.PlaneGeometry(CART.w + 0.3, CART.d + 0.3), new THREE.MeshBasicMaterial({
    color: 0x000000, transparent: true, opacity: 0, depthWrite: false,
  }));
  mouth.rotation.x = -Math.PI / 2;
  mouth.position.z = -(CART.d / 2 + 0.03);
  lip.renderOrder = band.renderOrder = mouth.renderOrder = 3;
  group.add(mouth, band, lip);
  // drawn (unseen) from the first frame, so that nothing is compiled or uploaded in the middle of the launch
  return { group, materials: [lip.material, band.material, mouth.material] };
}
