// The box as a 3D model, made as a card box is: one sheet of card, printed outside and plain gray inside, folded at the
// box's edges, so that they are a little round. The sizes are the package design's artboards (1 unit = 100 px of the
// design). The lid turns on the fold at the back of the top; its tuck flap, on a tighter fold at its front, goes down
// inside the front wall; the side walls' dust flaps fold in under the lid. Where the card is cut (the front wall's top,
// the lid's sides, the flaps' edges) its thickness shows, paler than its faces. The box holds no insert: view.mjs
// places the case and the manual in its `inside` group, the case lying on the floor across the box's width and the
// manual standing behind it.
import * as THREE from '../vendor/three/three.module.js';
import { geometry, seeded } from './mesh.mjs';

export const BOX = { w: 5.12, h: 9.3, d: 1.48 };

// the faces' pictures (box/tex/, rendered from the package design at 2x)
export const BOX_TEXTURES = {
  front: 'box-front.png', back: 'box-back.png', left: 'box-left.png', right: 'box-right.png', top: 'box-top.png', bottom: 'box-bottom.png',
};

// The card: its thickness; the outer radius of the folds at the box's edges and at the lid's hinge, and of the tighter
// fold at the lid's front (the tuck flap goes down from it just inside the front wall, GAP behind it).
export const WALL = 0.02;
const FOLD = 0.045, TUCK_FOLD = 0.026, GAP = 0.004;
// How finely the folds are drawn: STEPS steps round each face's half of a fold at the box's edges (so 2 * STEPS round
// the quarter where two faces meet), and STEPS round the whole of each of the lid's folds and of the side walls' top
// folds.
const STEPS = 6;
// the tuck flap's height and the dust flaps'
const FLAP = 0.62, DUST = 0.55;

// the print's ground where the card goes on past the pictures (the dust flaps and the folds they turn on, the tuck
// flap): the sides' dark, the top's navy
const SIDE_INK = 0x101828, TOP_INK = 0x182850;

// printed card under a clear coat: matt enough to read, glossy enough to catch the studio's soft boxes; under the
// print, the card's fine grain, as big on every face (size: the face's width and height)
const coat = { roughness: 0.55, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.3 };
const GRAIN_TILE = 0.8;
const print = (map, grain, [sw, sh]) => {
  const bumpMap = grain.clone();   // a clone is marked for upload already (Texture.copy sets needsUpdate)
  bumpMap.repeat.set(sw / GRAIN_TILE, sh / GRAIN_TILE);
  return new THREE.MeshPhysicalMaterial({ map, bumpMap, bumpScale: 0.35, ...coat });
};
const ink = color => new THREE.MeshPhysicalMaterial({ color, ...coat });
// the plain gray card, its fibres from a picture drawn once (its colour times the card's)
const plain = (color, fibre) => new THREE.MeshStandardMaterial({ color, map: fibre, roughness: 0.92, metalness: 0 });

// tex: the THREE.Texture of each BOX_TEXTURES key. Returns { group, faces, lid, bend, flap, dust, inside }: the group
// to turn; its printed faces (for picking); the lid; bend(angle), to call with the lid's angle whenever lid.rotation.x
// changes (it bends the back fold to match); the tuck flap on the lid's front; the two dust flaps ([left, right]: each
// turns on z, 0 standing up); inside, a group in the box's own space for what is packed in it.
export function buildBox(tex) {
  const { w, h, d } = BOX;
  const a = w / 2, b = h / 2, c = d / 2;
  const group = new THREE.Group();
  group.name = 'box';
  const faces = [];
  const fibre = fibreTexture(), grain = grainTexture();
  const lining = plain(0x84848a, fibre), grayCard = plain(0x9a9a9e, fibre), core = plain(0xc8c6c0, fibre);
  const sideInk = ink(SIDE_INK);
  const mesh = (parent, geometry, material, { cast = true, take = true } = {}) => {
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = cast;
    m.receiveShadow = take;
    parent.add(m);
    return m;
  };
  const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  const neg = v => v.clone().negate();

  // The outside: five faces folded into each other, open at the top. Each picture reads upright as its face is seen:
  // the front and back from the front and back, a side from that side (its left edge is the corner nearer the viewer's
  // left), the bottom from below with the front edge at the picture's top. The walls stop short of the top: the front
  // at the lid's underside (its cut edge shows in front of the lid's front fold), the back where the fold into the lid
  // begins, the sides under their dust flaps.
  const wall = (map, n, u, along, top) => {
    const half = n.x ? c : a;   // half the wall's width: a side wall is as wide as the box is deep
    const m = mesh(group, foldedFace({
      n, u, v: Y, at: along, us: [-half, half], vs: [-b, top], round: [FOLD, FOLD, FOLD, 0], pic: [-half, half, -b, b],
    }), print(map, grain, [2 * half, h]));
    faces.push(m);
  };
  wall(tex.front, Z, X, c, b - WALL);
  wall(tex.back, neg(Z), neg(X), c, b - FOLD);
  wall(tex.left, neg(X), Z, a, b - 2 * WALL);
  wall(tex.right, X, neg(Z), a, b - 2 * WALL);
  faces.push(mesh(group, foldedFace({
    n: neg(Y), u: X, v: Z, at: b, us: [-a, a], vs: [-c, c], round: [FOLD, FOLD, FOLD, FOLD], pic: [-a, a, -c, c],
  }), print(tex.bottom, grain, [w, d])));

  // The front wall's cut top, from its face to the lining, and on round each front corner to the side wall: the dust
  // flap's fold stops short of the corner, and there the side wall comes up as high as the front, so that the corner
  // is closed.
  {
    const s = new THREE.Shape();
    // in the box's x and -z (it is turned to lie flat below)
    s.moveTo(-a + WALL, -(c - FOLD));
    for (let i = 0; i <= 2 * STEPS; i++) {
      const f = Math.PI / 2 * i / (2 * STEPS);
      s.lineTo(-a + FOLD - FOLD * Math.cos(f), -(c - FOLD + FOLD * Math.sin(f)));
    }
    for (let i = 2 * STEPS; i >= 0; i--) {
      const f = Math.PI / 2 * i / (2 * STEPS);
      s.lineTo(a - FOLD + FOLD * Math.cos(f), -(c - FOLD + FOLD * Math.sin(f)));
    }
    s.lineTo(a - WALL, -(c - FOLD));
    s.lineTo(a - WALL, -(c - WALL));
    s.lineTo(-a + WALL, -(c - WALL));
    const g = cardUV(new THREE.ShapeGeometry(s));
    g.rotateX(-Math.PI / 2);   // its y is the box's -z
    g.translate(0, b - WALL, 0);
    mesh(group, g, core);
  }
  // The side wall's half of each top corner's fold comes up as high as the front's, front and back; at the back, the
  // corner is closed above it too (the lid's fold covers it when shut).
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const points = [];
      for (let i = 0; i <= STEPS; i++) {
        const f = Math.PI / 4 * i / STEPS, n = new THREE.Vector3(side * Math.cos(f), 0, end * Math.sin(f));
        points.push({ p: new THREE.Vector3(side * (a - FOLD), b - 2 * WALL, end * (c - FOLD)).addScaledVector(n, FOLD), n });
      }
      mesh(group, strip(points, new THREE.Vector3(0, WALL, 0)), sideInk);
      if (end > 0) continue;
      // in the box's x and -z, as the front's top above; xz(x, z) puts a point given for the right side on this side
      // (the fold's points are on it already)
      const s = new THREE.Shape(), xz = (x, z) => new THREE.Vector2(side * x, -z);
      const fold = points.map(({ p }) => new THREE.Vector2(p.x, -p.z));
      s.setFromPoints([xz(a - WALL, -(c - FOLD)), ...fold, xz(a - WALL, -(c - WALL))]);
      const g = cardUV(new THREE.ShapeGeometry(s));
      g.rotateX(-Math.PI / 2);
      g.translate(0, b - WALL, 0);
      mesh(group, g, core);
    }
  }
  // the folds at the side walls' tops, round into the dust flaps (open, the flap stands over the fold and hides it)
  for (const side of [-1, 1]) {
    const points = [];
    for (let i = 0; i <= STEPS; i++) {
      const f = Math.PI / 2 * i / STEPS, n = new THREE.Vector3(side * Math.cos(f), Math.sin(f), 0);
      points.push({ p: new THREE.Vector3(side * (a - WALL), b - 2 * WALL, -(c - FOLD)).addScaledVector(n, WALL), n });
    }
    mesh(group, strip(points, new THREE.Vector3(0, 0, 2 * (c - FOLD))), sideInk);
  }

  // The card inside, facing in, the card's thickness inside the printed faces: seen only once the lid is open. It takes
  // no shadow (the printed face just behind it casts one, which would speckle it).
  const inner = (width, height, at, turn) => {
    const m = mesh(group, cardUV(new THREE.PlaneGeometry(width, height)), lining, { cast: false, take: false });
    m.position.set(...at);
    m.rotation.set(turn[0], turn[1], 0);
  };
  inner(2 * (a - WALL), 2 * (b - WALL), [0, 0, c - WALL], [0, Math.PI]);
  inner(2 * (a - WALL), 2 * b - WALL - FOLD, [0, (WALL - FOLD) / 2, -c + WALL], [0, 0]);
  inner(2 * (c - WALL), 2 * b - 3 * WALL, [-a + WALL, -WALL / 2, 0], [0, Math.PI / 2]);
  inner(2 * (c - WALL), 2 * b - 3 * WALL, [a - WALL, -WALL / 2, 0], [0, -Math.PI / 2]);
  inner(2 * (a - WALL), 2 * (c - WALL), [0, -b + WALL, 0], [-Math.PI / 2, 0]);

  // The lid: it turns on the middle of the fold at its back (rotation.x below 0 lifts its front). In its space, y is up
  // from the fold's middle and z forward. Its face: round over the back fold, flat, and round down the front fold;
  // under it the gray card, the same but for the card's thickness; at its sides the card's cut edges. The back fold
  // bends as the lid turns (bend, below): one end of it stays on the back wall and the other on the lid's flat part,
  // so the round between them gets shorter as the lid lifts, to nothing once the lid stands straight up (turned
  // whole, it would swing down into the box).
  const lid = new THREE.Group();
  lid.name = 'lid';
  lid.position.set(0, b - FOLD, -c + FOLD);
  group.add(lid);
  const frontZ = c - WALL - GAP - TUCK_FOLD + c - FOLD, frontY = FOLD - TUCK_FOLD;   // the front fold's middle, in the lid's space
  const arc = (cz, cy, r, from, to, inward = false) => {
    const out = [];
    for (let i = 0; i <= STEPS; i++) {
      const f = from + (to - from) * i / STEPS, n = new THREE.Vector3(0, Math.sin(f), Math.cos(f));
      out.push({ p: new THREE.Vector3(0, cy + r * Math.sin(f), cz + r * Math.cos(f)), n: inward ? n.negate() : n });
    }
    return out;
  };
  // the back fold at radius r, in the lid's space, with the lid lifted `open` (radians): from the back wall's end of it
  // to the lid's flat part
  const backFold = (r, open, inward) => arc(0, 0, r, Math.PI - Math.min(open, Math.PI / 2), Math.PI / 2, inward);
  // What bend() moves: geometries whose first 2 (STEPS + 1) points lie on the back fold, two to a step, and where
  // those go for an opening: [first, second, normal (or none, to keep it)] for each step.
  const bent = [];
  {
    const outside = [...backFold(FOLD, 0), ...arc(frontZ, frontY, TUCK_FOLD, Math.PI / 2, 0)];
    // the top's picture: across the box, and from its back (v 1) to its front (v 0), where the box's are
    const top = outside.map(({ p, n }) => ({ p: p.clone().setX(-a), n, v: THREE.MathUtils.clamp((c - (p.z - c + FOLD)) / d, 0, 1) }));
    const topGeometry = strip(top, new THREE.Vector3(w, 0, 0));
    faces.push(mesh(lid, topGeometry, print(tex.top, grain, [w, d])));
    const across = (r, inward) => open => backFold(r, open, inward).map(({ p, n }) => [p.clone().setX(-a), p.clone().setX(a), n]);
    bent.push({ geometry: topGeometry, rows: across(FOLD) });
    const underside = [...backFold(FOLD - WALL, 0, true),
      { p: new THREE.Vector3(0, FOLD - WALL, frontZ + TUCK_FOLD - WALL), n: neg(Y) }];
    const underGeometry = cardUV(strip(underside.map(({ p, n }) => ({ p: p.clone().setX(-a), n })), new THREE.Vector3(w, 0, 0)));
    mesh(lid, underGeometry, grayCard, { take: false });
    bent.push({ geometry: underGeometry, rows: across(FOLD - WALL, true) });
    // the cut edges: the card's section. Round the back fold, a band from the outside to the inside, a step at a time
    // (bent with it); from there to the front, a flat shape, outside then inside.
    const section = [...outside.slice(STEPS).map(o => o.p),
      new THREE.Vector3(0, frontY, frontZ + TUCK_FOLD - WALL), new THREE.Vector3(0, FOLD - WALL, frontZ + TUCK_FOLD - WALL),
      underside[STEPS].p];
    for (const side of [-1, 1]) {
      const rows = open => {
        const o = backFold(FOLD, open), i = backFold(FOLD - WALL, open);
        return o.map((_, j) => [o[j].p.clone().setX(side * a), i[j].p.clone().setX(side * a)]);
      };
      const position = [], normal = [], index = [];
      for (const [p, q] of rows(0)) position.push(p.x, p.y, p.z, q.x, q.y, q.z), normal.push(side, 0, 0, side, 0, 0);
      // its triangles' fronts to the side: which way round outside, inside, next outside go
      const [[o0, i0], [o1]] = rows(0);
      const out = i0.clone().sub(o0).cross(o1.clone().sub(o0)).x * side > 0;
      for (let k = 0; k < 2 * STEPS; k += 2) index.push(...(out ? [k, k + 1, k + 3, k, k + 3, k + 2] : [k, k + 3, k + 1, k, k + 2, k + 3]));
      const band = cardUV(geometry(position, normal, new Array(position.length / 3 * 2).fill(0), index));
      mesh(lid, band, core);
      bent.push({ geometry: band, rows });
      // the rest drawn in the shape's own plane (x: z, mirrored for the right side so that it faces out), then turned
      // to face the side
      const s = new THREE.Shape(section.map(p => new THREE.Vector2(-side * p.z, p.y)));
      const g = cardUV(new THREE.ShapeGeometry(s, 4));
      g.rotateY(side * Math.PI / 2);
      g.translate(side * a, 0, 0);
      mesh(lid, g, core);
    }
  }
  // Bends the back fold for the lid's angle (rotation.x; the page calls it as it turns the lid).
  let bentFor = 0;
  const bend = angle => {
    const open = THREE.MathUtils.clamp(-angle, 0, Math.PI / 2);
    if (open === bentFor) return;
    bentFor = open;
    for (const { geometry: g, rows } of bent) {
      const position = g.attributes.position, normal = g.attributes.normal;
      rows(open).forEach(([p, q, n], j) => {
        position.setXYZ(2 * j, p.x, p.y, p.z);
        position.setXYZ(2 * j + 1, q.x, q.y, q.z);
        if (n) for (const k of [2 * j, 2 * j + 1]) normal.setXYZ(k, n.x, n.y, n.z);
      });
      position.needsUpdate = normal.needsUpdate = true;
    }
  };
  // The tuck flap, round-cornered, on the front fold: it turns on the fold's middle. Shut, it hangs down just inside
  // the front wall, printed side out; as the lid opens the page turns it (flap.rotation.x) so that it stays upright
  // until it is clear of the wall, then swings it back. It casts a shadow but takes none (it is thin, and would shade
  // itself).
  const flap = new THREE.Group();
  flap.name = 'flap';
  flap.position.set(0, frontY, frontZ);
  lid.add(flap);
  {
    const half = a - WALL - 0.03, r = 0.22, top = TUCK_FOLD - WALL;
    const s = new THREE.Shape();
    s.moveTo(-half, top);
    s.lineTo(-half, -FLAP + r);
    s.quadraticCurveTo(-half, -FLAP, -half + r, -FLAP);
    s.lineTo(half - r, -FLAP);
    s.quadraticCurveTo(half, -FLAP, half, -FLAP + r);
    s.lineTo(half, top);
    const g = cardUV(cardPiece(s, WALL));
    g.translate(0, 0, TUCK_FOLD - WALL);
    mesh(flap, g, [ink(TOP_INK), grayCard, core], { take: false });
  }

  // The dust flaps on the side walls' tops: each turns on the middle of its fold (rotation.z: 0 stands it up over its
  // wall, a quarter turn lays it in under the lid). Cut short of the front, clear of the tuck flap, with a round
  // corner there and a slope at the back, clear of the lid's hinge. Printed side out.
  const dust = [-1, 1].map(side => {
    const g0 = new THREE.Group();
    g0.name = side < 0 ? 'dust-left' : 'dust-right';
    g0.position.set(side * (a - WALL), b - 2 * WALL - 0.002, 0);
    group.add(g0);
    const z0 = -(c - FOLD), z1 = c - 0.22, r = 0.2;
    const pts = [[z0, 0], [z1, 0], [z1, DUST - r], [z1, DUST, z1 - r, DUST], [z0 + 0.32, DUST], [z0, 0.02]];
    const s = new THREE.Shape();
    // x: the box's z (mirrored on the right, so that its printed side turns out), y: up the flap
    s.moveTo(-side * pts[0][0], pts[0][1]);
    for (const p of pts.slice(1)) {
      if (p.length === 4) s.quadraticCurveTo(-side * p[0], p[1], -side * p[2], p[3]);
      else s.lineTo(-side * p[0], p[1]);
    }
    const g = cardUV(cardPiece(s, WALL));
    g.rotateY(side * Math.PI / 2);
    mesh(g0, g, [sideInk, grayCard, core], { take: false });
    return g0;
  });

  const inside = new THREE.Group();
  inside.name = 'inside';
  group.add(inside);
  return { group, faces, lid, bend, flap, dust, inside };
}

// ---- the pieces

// Where a face's grid lies along one of its ways, from lo to hi: flat between its folds, and STEPS steps round its
// half of each fold (rLo, rHi: the folds' radii at its two ends, 0 where it is cut), evenly by angle.
function stops(lo, hi, rLo, rHi) {
  const out = [];
  if (rLo) for (let i = STEPS; i > 0; i--) out.push(lo + rLo - rLo * Math.tan(Math.PI / 4 * i / STEPS));
  out.push(lo + rLo, hi - rHi);
  if (rHi) for (let i = 1; i <= STEPS; i++) out.push(hi - rHi + rHi * Math.tan(Math.PI / 4 * i / STEPS));
  return out;
}

// One face of the box, its edges bent round by the folds it shares with the next faces. n: the way it faces; u, v: the
// ways its picture's u and v run (u x v = n); at: how far out along n it lies; us, vs: its extent along u and v; round:
// the fold's radius at each edge (at us[0], us[1], vs[0], vs[1]; 0 where the card is cut); pic: the extent its picture
// spans (the whole face, even where the card stops short of it). Near a fold the grid is bent onto the quarter round
// it shares with the next face, its own half of it, so the two meet on the fold's middle without a seam; at a corner
// between two folds, onto a ball.
function foldedFace({ n, u, v, at, us, vs, round: [ru0, ru1, rv0, rv1], pic }) {
  const su = stops(us[0], us[1], ru0, ru1), sv = stops(vs[0], vs[1], rv0, rv1);
  const position = [], normal = [], uv = [], index = [];
  const p = new THREE.Vector3(), o = new THREE.Vector3();
  for (const t of sv) {
    for (const s of su) {
      const du = s < us[0] + ru0 ? s - us[0] - ru0 : s > us[1] - ru1 ? s - us[1] + ru1 : 0;
      const dv = t < vs[0] + rv0 ? t - vs[0] - rv0 : t > vs[1] - rv1 ? t - vs[1] + rv1 : 0;
      const r = du < 0 ? ru0 : du > 0 ? ru1 : dv < 0 ? rv0 : dv > 0 ? rv1 : 0;
      // from the fold's middle line out to the face
      p.copy(n).multiplyScalar(at - r).addScaledVector(u, s - du).addScaledVector(v, t - dv);
      if (r) o.copy(u).multiplyScalar(du).addScaledVector(v, dv).addScaledVector(n, r).normalize();
      else o.copy(n);
      p.addScaledVector(o, r);
      position.push(p.x, p.y, p.z);
      normal.push(o.x, o.y, o.z);
      uv.push((s - pic[0]) / (pic[1] - pic[0]), (t - pic[2]) / (pic[3] - pic[2]));
    }
  }
  const nu = su.length;
  for (let j = 0; j < sv.length - 1; j++) {
    for (let i = 0; i < nu - 1; i++) {
      const k = j * nu + i;
      index.push(k, k + 1, k + nu + 1, k, k + nu + 1, k + nu);
    }
  }
  return geometry(position, normal, uv, index);
}

// A strip swept straight along `along` (its length is the strip's) through a section across it: points { p, n, v }
// (where, the way out, and the picture's v there; its u runs along). It faces the way the normals do.
function strip(points, along) {
  const position = [], normal = [], uv = [], index = [];
  for (const { p, n, v = 0 } of points) {
    for (const k of [0, 1]) {
      position.push(p.x + along.x * k, p.y + along.y * k, p.z + along.z * k);
      normal.push(n.x, n.y, n.z);
      uv.push(k, v);
    }
  }
  // which way round its triangles go, for their fronts to face out
  const step = points[1].p.clone().sub(points[0].p);
  const out = along.clone().cross(step).dot(points[0].n) + along.clone().cross(step).dot(points[1].n) > 0;
  for (let j = 0; j < points.length - 1; j++) {
    const k = 2 * j;
    if (out) index.push(k, k + 1, k + 3, k, k + 3, k + 2);
    else index.push(k, k + 3, k + 1, k, k + 2, k + 3);
  }
  return geometry(position, normal, uv, index);
}

// A flat piece of card cut to a shape, t thick: its face at z = t, its back at z = 0, its cut edges round it. Three
// groups, for three materials: the face, the back, the edges.
function cardPiece(shape, t) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false, curveSegments: 10 });
  const [caps, sides] = g.groups;
  g.clearGroups();
  // ExtrudeGeometry draws both its caps in its first group: the back (z = 0) first, then the face
  g.addGroup(caps.start + caps.count / 2, caps.count / 2, 0);
  g.addGroup(caps.start, caps.count / 2, 1);
  g.addGroup(sides.start, sides.count, 2);
  return g;
}

// The gray card's u, v in units of size, so that its fibres are the same size on every piece: from where each point
// is, across the plane it faces.
const FIBRE_TILE = 1.6;   // the size of the fibres' picture on the card
function cardUV(g) {
  const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i));
    const [s, t] = nx >= ny && nx >= nz ? [pos.getZ(i), pos.getY(i)] : ny >= nz ? [pos.getX(i), pos.getZ(i)] : [pos.getX(i), pos.getY(i)];
    uv.setXY(i, s / FIBRE_TILE, t / FIBRE_TILE);
  }
  uv.needsUpdate = true;
  return g;
}

// The gray card's fibres: short strokes, paler and darker, on a light gray, drawn once (always the same: a fixed
// seed) and repeated (each stroke also drawn a picture's width and height over, so the picture tiles without a seam).
function fibreTexture() {
  const size = 256, cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d');
  g.fillStyle = '#e6e6e6';
  g.fillRect(0, 0, size, size);
  const rnd = seeded(20251);
  for (let i = 0; i < 2400; i++) {
    const x = rnd() * size, y = rnd() * size, turn = rnd() * Math.PI, len = 2 + rnd() * 8;
    const light = rnd() < 0.55;
    g.strokeStyle = light ? `rgba(255,255,255,${(0.15 + 0.25 * rnd()).toFixed(2)})` : `rgba(70,70,72,${(0.06 + 0.12 * rnd()).toFixed(2)})`;
    g.lineWidth = 0.5 + rnd() * 0.6;
    const dx = Math.cos(turn) * len, dy = Math.sin(turn) * len;
    for (const ox of [0, -size]) {
      for (const oy of [0, -size]) {
        g.beginPath();
        g.moveTo(x + ox, y + oy);
        g.lineTo(x + ox + dx, y + oy + dy);
        g.stroke();
      }
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// The card's grain under the print: a fine mottle of heights, drawn once (the same each time), repeated.
function grainTexture() {
  const size = 128, cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d'), img = g.createImageData(size, size);
  const rnd = seeded(4099);
  for (let i = 0; i < size * size; i++) {
    const v = 128 + Math.round((rnd() + rnd() - 1) * 40);
    img.data.set([v, v, v, 255], i * 4);
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
