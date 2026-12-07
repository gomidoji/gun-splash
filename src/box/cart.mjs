// What is in the box: the cartridge in its clear tray, and the manual. Sizes in the box's units (1 unit = 100 px of
// the package design); the cartridge is the 2D design (760 x 520 px) at about the size a cartridge has against its
// box: so wide that it goes in turned on its side, its tray filling the box's width.
import * as THREE from '../vendor/three/three.module.js';
import { geometry, seeded } from './mesh.mjs';

export const CART = { w: 5.7, h: 3.9, d: 0.89 };
export const MANUAL = { w: 4.4, h: 6.42, d: 0.06 };   // the manual's pages are 340 x 496 px

// The clear tray the cartridge lies in, face up: a sheet of clear plastic pressed into a pocket a hair larger than the
// cartridge, with a finger scoop at each end of it (to lift the cartridge out by its ends), a wide flat flange round
// its mouth, and the flange's edge rolled over into a skirt that goes down to the pocket's floor, so that the tray
// stands on it like a shallow box. In the cartridge's space: its middle at the origin, its face toward +z, proud of
// the flange.
const DESIGN = { w: 760, h: 520 };     // the 2D design's frame, in px: the cartridge's body
const PX = CART.w / DESIGN.w;          // one px of the 2D design, on the cartridge
const POCKET = { w: CART.w + 0.08, h: CART.h + 0.08, top: 44 * PX + 0.04, bottom: 10 * PX + 0.04 };   // its mouth, its corners' radii
const FLANGE = { w: 7.2, h: 4.8, r: 0.3 };   // the flange's outer edge, where it rolls over
const SCOOP = 0.34;                          // the finger scoops' radius at the pocket's mouth
const RIM_Z = 0.1, FLOOR_Z = -CART.d / 2 - 0.015;
const DRAFT = 0.02, ROUND_IN = 0.05, ROUND_OUT = 0.04, ROLL = 0.05, SKIRT_OUT = 0.03, FOOT = 0.03;
// what the page frames and stands in the box: the tray, the cartridge in it (around the cartridge's middle)
export const CASE = {
  w: FLANGE.w + 2 * (ROLL + SKIRT_OUT + FOOT),
  h: FLANGE.h + 2 * (ROLL + SKIRT_OUT + FOOT),
  d: 2 * Math.max(-FLOOR_Z, CART.d / 2),
};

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
  const w = W - BEVEL, h = H - BEVEL, r = 44 * PX - BEVEL, y0 = Y_STEP + BEVEL;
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
  const w = W - BEVEL, h = H - BEVEL, r = Math.max(0.004, 10 * PX - BEVEL);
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
  const rt = 44 * PX, rb = 10 * PX;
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
  return planarUV(smoothNormals(g));
}

// ExtrudeGeometry shades each of its strips flat: the normals are smoothed across the edges that turn less than the
// crease, so that the rounded edges shade round and the sharp ones stay sharp.
function smoothNormals(g, crease = Math.PI / 3) {
  const pos = g.attributes.position, nor = g.attributes.normal, limit = Math.cos(crease);
  const flat = [], byPlace = new Map();
  for (let i = 0; i < pos.count; i++) {
    flat.push(new THREE.Vector3().fromBufferAttribute(nor, i));
    const k = `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
    if (!byPlace.has(k)) byPlace.set(k, []);
    byPlace.get(k).push(i);
  }
  const n = new THREE.Vector3();
  for (const list of byPlace.values()) {
    for (const i of list) {
      n.set(0, 0, 0);
      for (const j of list) if (flat[i].dot(flat[j]) >= limit) n.add(flat[j]);
      if (n.lengthSq() > 0) nor.setXYZ(i, ...n.normalize().toArray());
    }
  }
  nor.needsUpdate = true;
  return g;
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

// A rounded rectangle across z at depth z: its half width and half height, its top corners' radius and its bottom
// ones', and the finger scoops' radius at the middle of its left and right sides (0: none, the points all at one
// place). TRAY_K + 1 points round each corner and SCOOP_K + 1 down each scoop, so that any two rings match point for
// point. TRAY_K must be even: trayGeometry also takes each of its rounds in TRAY_K steps, and draws the line where a
// round catches the light along its middle ring (TRAY_K / 2).
const TRAY_K = 6, SCOOP_K = 8;
function ring(hw, hh, rt, rb, z, scoop = 0) {
  const pts = [];
  const corner = (cx, cy, r, from) => {
    for (let i = 0; i <= TRAY_K; i++) {
      const f = from + Math.PI / 2 * i / TRAY_K;
      pts.push(new THREE.Vector3(cx + r * Math.cos(f), cy + r * Math.sin(f), z));
    }
  };
  // a scoop: a half round out of the side, from above its middle to below it (side -1, the left) or the other way
  const bulge = side => {
    for (let i = 0; i <= SCOOP_K; i++) {
      const f = Math.PI / 2 - Math.PI * i / SCOOP_K;
      pts.push(new THREE.Vector3(side * (hw + scoop * Math.cos(f)), -side * scoop * Math.sin(f), z));
    }
  };
  corner(hw - rt, hh - rt, rt, 0);
  corner(-hw + rt, hh - rt, rt, Math.PI / 2);
  bulge(-1);
  corner(-hw + rb, -hh + rb, rb, Math.PI);
  corner(hw - rb, -hh + rb, rb, Math.PI * 1.5);
  bulge(1);
  return pts;
}

// The tray's sheet, as rings from the middle of its floor out over the flange and down the skirt to its foot, the
// floor filled in. Returns the surface, and the lines where its bends catch the light (the floor's edge, the pocket's
// mouth, the flange's roll, the foot).
function trayGeometry() {
  const pw = POCKET.w / 2, ph = POCKET.h / 2;
  const rings = [], quarter = i => Math.PI / 2 * i / TRAY_K;
  // the scoops slope up from the floor to their full size at the mouth
  const scoopAt = z => SCOOP * THREE.MathUtils.clamp((z - FLOOR_Z) / (RIM_Z - FLOOR_Z), 0, 1);
  // the floor's edge, round up into the wall
  for (let i = 0; i <= TRAY_K; i++) {
    const inset = DRAFT + ROUND_IN * (1 - Math.sin(quarter(i))), z = FLOOR_Z + ROUND_IN * (1 - Math.cos(quarter(i)));
    rings.push(ring(pw - inset, ph - inset, POCKET.top - inset, POCKET.bottom - inset, z, scoopAt(z)));
  }
  // up the wall to the mouth (the step from the last ring to the next), round onto the flange
  for (let i = 0; i <= TRAY_K; i++) {
    const o = ROUND_OUT * (1 - Math.cos(quarter(i))), z = RIM_Z - ROUND_OUT + ROUND_OUT * Math.sin(quarter(i));
    rings.push(ring(pw + o, ph + o, POCKET.top + o, POCKET.bottom + o, z, scoopAt(z)));
  }
  // across the flange to its edge, round over and down the skirt, out a little at its foot
  const ew = FLANGE.w / 2, eh = FLANGE.h / 2, er = FLANGE.r;
  for (let i = 0; i <= TRAY_K; i++) {
    const o = ROLL * Math.sin(quarter(i));
    rings.push(ring(ew + o, eh + o, er + o, er + o, RIM_Z - ROLL * (1 - Math.cos(quarter(i)))));
  }
  const skirt = ROLL + SKIRT_OUT;
  rings.push(ring(ew + skirt, eh + skirt, er + skirt, er + skirt, FLOOR_Z + 0.04));
  rings.push(ring(ew + skirt + FOOT, eh + skirt + FOOT, er + skirt + FOOT, er + skirt + FOOT, FLOOR_Z));

  const n = rings[0].length, position = [0, 0, FLOOR_Z], index = [];
  for (const r of rings) for (const p of r) position.push(p.x, p.y, p.z);
  // the floor: a fan from its middle; then each ring to the next, the same way round
  for (let i = 0; i < n; i++) index.push(0, 1 + i, 1 + (i + 1) % n);
  for (let j = 0; j < rings.length - 1; j++) {
    for (let i = 0; i < n; i++) {
      const a = 1 + j * n + i, b = 1 + j * n + (i + 1) % n, c = a + n, d = b + n;
      index.push(b, a, c, b, c, d);
    }
  }
  const surface = new THREE.BufferGeometry();
  surface.setIndex(index);
  surface.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  surface.computeVertexNormals();

  const line = [];
  for (const r of [rings[TRAY_K / 2], rings[TRAY_K + 1 + TRAY_K / 2], rings[2 * TRAY_K + 2 + TRAY_K / 2], rings.at(-1)]) {
    r.forEach((p, i) => {
      const q = r[(i + 1) % n];
      if (p.distanceTo(q) > 1e-6) line.push(p.x, p.y, p.z, q.x, q.y, q.z);
    });
  }
  const lines = new THREE.BufferGeometry();
  lines.setAttribute('position', new THREE.Float32BufferAttribute(line, 3));
  return { surface, lines };
}

// tex: the THREE.Texture of each CART_TEXTURES key; slot: a THREE.Plane that cuts off what is below it (the launch
// moves it; until then it cuts nothing), given to the cartridge's materials now, so that moving it later costs
// nothing. Returns { group, tray, trayGlass, body, pick }: the group is the tray with the cartridge in it (its origin
// at the cartridge's middle); tray the clear tray alone (a group, without the cartridge); trayGlass its sheet's
// material; body the upper part of the cartridge's shell, the one part of the cartridge that casts a shadow; pick the
// meshes a tap can hit (body the first of them).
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
  const plastic = new THREE.MeshStandardMaterial({ color: PLASTIC, roughness: 0.62, metalness: 0, bumpMap: finish, bumpScale: 0.35, ...cut });
  const face = mouldedFace(tex.cartFront.image);
  face.map.anisotropy = tex.cartFront.anisotropy;
  const shade = color => new THREE.MeshStandardMaterial({ map: face.map, color, roughness: 0.62, metalness: 0, bumpMap: face.bump, bumpScale: 0.6, ...cut });
  const faceMaterial = shade(TINT), deepMaterial = shade(0xb4b0a8);
  const wellMaterial = new THREE.MeshStandardMaterial({ map: face.map, color: 0x8e8a84, roughness: 0.75, metalness: 0, ...cut });
  const labelMaterial = new THREE.MeshPhysicalMaterial({
    map: tex.cartFront, roughness: 0.32, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.2, ...cut,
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
    const plate = mapToOutline(new THREE.ShapeGeometry(shape(), CURVE));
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
    pick.push(add(g, faceMaterial));
    for (const { box, depth, deep, screw, points } of sunk) {
      add(wellSides(points, z, depth), wellMaterial);
      const floor = mapToOutline(new THREE.ShapeGeometry(new THREE.Shape(points), CURVE));
      floor.translate(0, 0, z - depth);
      pick.push(add(floor, deep ? deepMaterial : faceMaterial));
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
      const rib = add(new THREE.BoxGeometry(0.014, 0.022, CART.d - 2 * BEVEL - 0.06), plastic);
      rib.position.set(side * (W + 0.005), at(0, 146 + 16 * i)[1], 0);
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
    return add(mapToOutline(g), faceMaterial);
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
    pick.push(add(mapToOutline(g), faceMaterial));
  }
  const sw = sx1 - sx0, mid = (sx0 + sx1) / 2;
  const behind = add(new THREE.BoxGeometry(sw, sTop - bottom, LIP_T), plastic);
  behind.position.set(mid, (sTop + bottom) / 2, back + LIP_T / 2);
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

  // The clear tray: plastic that only adds light. Its colour is black and what it reflects (the studio's soft boxes)
  // is added to what is behind it, so it darkens nothing and the order it is drawn in does not matter. Its alpha is
  // how bright it is, so that over the page's own background (the canvas is see-through) it shows as light, not as a
  // dark pane. Both its sides reflect (a sheet has two). It casts no shadow (a shadow would be a solid block).
  const { surface, lines } = trayGeometry();
  const tray = new THREE.Group();
  tray.name = 'tray';
  const trayGlass = new THREE.MeshStandardMaterial({
    color: 0x000000, roughness: 0.06, metalness: 0, envMapIntensity: 3, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  trayGlass.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <premultiplied_alpha_fragment>',
      'gl_FragColor.rgb *= opacity;\ngl_FragColor.a = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b));');
  };
  const glass = new THREE.Mesh(surface, trayGlass);
  glass.renderOrder = 1;
  const edges = new THREE.LineSegments(lines, new THREE.LineBasicMaterial({
    color: 0xcfe6ff, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  edges.renderOrder = 2;
  tray.add(glass, edges);
  group.add(tray);

  return { group, tray, trayGlass, body: upper, pick };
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
