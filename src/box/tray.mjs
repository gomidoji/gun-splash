// The clear tray the cartridge lies in: a drawn plastic sheet with a pocket (a finger scoop at each end), a flange
// round its mouth, and a skirt rolled down from the flange to stand on. In the cartridge's space: its middle at the
// origin, its face toward +z.
import * as THREE from '../vendor/three/three.module.js';
import { CART, CORNER } from './cart.mjs';
import { geometry, seeded, smoothNormals } from './mesh.mjs';
import { SHEET_LAMPS } from './stage.mjs';

const POCKET = { w: CART.w + 0.08, h: CART.h + 0.08, top: CORNER.top + 0.04, bottom: CORNER.bottom + 0.04 };   // the mouth
const FLANGE = { w: 7.14, h: 4.74, r: 0.3 };   // the flange's outer edge
const SCOOP = 0.34, FILLET = 0.12;           // the scoops' radius; the round where they leave the side
const RIM_Z = 0.1, FLOOR_Z = -CART.d / 2 - 0.015;
// the mould's rounds (1 unit is about 22 mm): wide enough to catch the light as soft bands
const DRAFT = 0.02, ROUND_IN = 0.08, ROUND_OUT = 0.07, ROLL = 0.08, SKIRT_OUT = 0.03, FOOT = 0.03;
// the tray with the cartridge in it, as the page frames it and stands it in the box
export const CASE = {
  w: FLANGE.w + 2 * (ROLL + SKIRT_OUT + FOOT),
  h: FLANGE.h + 2 * (ROLL + SKIRT_OUT + FOOT),
  d: 2 * Math.max(-FLOOR_Z, CART.d / 2),
};

// How finely the sheet is cut: steps round an outline (TRAY_K round each corner), then rings from the middle out. The
// rounds are a few pixels wide on the page: more steps round them would only be more slivers to draw.
const TRAY_K = 8, SIDE_K = 14, END_K = 4, SCOOP_K = 14, FILLET_K = 5;
const FLOOR_K = 5, ROUND_K = 3, WALL_K = 3, FLANGE_K = 4, SKIRT_K = 3;

// An outline across z, anticlockwise: a rounded rectangle with a scoop out of each short side, grown by `out`. flat
// keeps the scoop's points on the straight side (for outlines with no scoop). Every outline has as many points, so
// any two join point for point.
function outline(hw, hh, rt, rb, scoop = 0, out = 0, flat = false) {
  const pts = [], add = (x, y) => pts.push(new THREE.Vector2(x, y));
  const corner = (cx, cy, r, from) => {
    for (let i = 0; i <= TRAY_K; i++) {
      const f = from + Math.PI / 2 * i / TRAY_K;
      add(cx + (r + out) * Math.cos(f), cy + (r + out) * Math.sin(f));
    }
  };
  // a straight run's points between its ends
  const run = (x0, y0, x1, y1, steps) => {
    for (let i = 1; i < steps; i++) add(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps);
  };
  // a scoop: an arc joined to the side by a round (FILLET) at each end; drawn for the left side, turned for the right
  const top = Math.sqrt(scoop * scoop + 2 * scoop * FILLET), turn = scoop > 0 ? Math.acos(FILLET / (scoop + FILLET)) : 0;
  const grow = flat ? 0 : out;
  const bulge = side => {
    const put = (x, y) => add(-side * (flat ? -hw - out : x), -side * y);
    for (let i = 0; i <= FILLET_K; i++) {
      const f = -turn * i / FILLET_K;
      put(-hw - FILLET + (FILLET - grow) * Math.cos(f), top + (FILLET - grow) * Math.sin(f));
    }
    for (let i = 1; i <= SCOOP_K; i++) {
      const f = turn * (1 - 2 * i / SCOOP_K);
      put(-hw - (scoop + grow) * Math.cos(f), (scoop + grow) * Math.sin(f));
    }
    for (let i = 1; i <= FILLET_K; i++) {
      const f = turn * (1 - i / FILLET_K);
      put(-hw - FILLET + (FILLET - grow) * Math.cos(f), -top + (FILLET - grow) * Math.sin(f));
    }
  };
  corner(hw - rt, hh - rt, rt, 0);
  run(hw - rt, hh + out, -hw + rt, hh + out, SIDE_K);
  corner(-hw + rt, hh - rt, rt, Math.PI / 2);
  run(-hw - out, hh - rt, -hw - out, top, END_K);
  bulge(-1);
  run(-hw - out, -top, -hw - out, -hh + rb, END_K);
  corner(-hw + rb, -hh + rb, rb, Math.PI);
  run(-hw + rb, -hh - out, hw - rb, -hh - out, SIDE_K);
  corner(hw - rb, -hh + rb, rb, Math.PI * 1.5);
  run(hw + out, -hh + rb, hw + out, -top, END_K);
  bulge(1);
  run(hw + out, top, hw + out, hh - rt, END_K);
  return pts;
}

// a slow unevenness, between -1 and 1: a few long waves running every way (a fixed seed)
function waves(seed, shortest, longest) {
  const rnd = seeded(seed), terms = [];
  let total = 0;
  for (let i = 0; i < 5; i++) {
    const length = shortest + (longest - shortest) * rnd(), way = Math.PI * 2 * rnd(), k = Math.PI * 2 / length;
    terms.push([k * Math.cos(way), k * Math.sin(way), Math.PI * 2 * rnd(), length]);
    total += length;
  }
  return (x, y) => terms.reduce((sum, [kx, ky, phase, height]) => sum + height * Math.sin(kx * x + ky * y + phase), 0) / total;
}

// The sheet is never flat (in units). GAUGE: its thickness, THIN of it at the floor and UNEVEN from place to place, so
// its two surfaces' reflections part a little. WARP, CROWN: the flange waves (slowly, so what it mirrors sways and
// does not wrinkle) and is drawn down at its edges. SAG and the other warps: the floor sags, the walls and the skirt
// bow, each only as far as the cartridge and the box leave room. FLOOR caps what the floor mirrors, so that the
// cartridge's back label stays easy to read through it.
const GAUGE = 0.015, THIN = 0.55, UNEVEN = 0.06;
const WARP = 0.034, CROWN = 0.005, CROWN_W = 0.22, SAG = 0.018, FLOOR_WARP = 0.014, WALL_WARP = 0.012, SKIRT_WARP = 0.008;
const FLOOR = 1.2;
// The wear's texture: turned on the floor and the flange (so no scratch repeats along a straight strip), and drawn out
// DRAWN times down the wall and the skirt, where it shows as the mould's fine drag marks.
const WEAR_TILE = 6.4, WEAR_TURN = 0.6, DRAWN = 8;

// The sheet: rings lofted from the floor's middle out to the skirt's foot, then warped. Besides position, normal and
// uv it has under (the under surface's normal), edge (1 on the cut edge) and capped (1 on the floor).
function trayGeometry() {
  const pw = POCKET.w / 2, ph = POCKET.h / 2, ew = FLANGE.w / 2, eh = FLANGE.h / 2, er = FLANGE.r;
  const { clamp, lerp } = THREE.MathUtils;
  const quarter = i => Math.PI / 2 * i / ROUND_K;
  // the scoops slope up from the floor to their full size at the mouth
  const scoopAt = z => SCOOP * clamp((z - FLOOR_Z) / (RIM_Z - FLOOR_Z), 0, 1);
  const pocket = (inset, z) => outline(pw - inset, ph - inset, POCKET.top - inset, POCKET.bottom - inset, scoopAt(z));
  // Each ring: its outline, height, thickness (a share of GAUGE) and how it warps (sag, follow the flange, across the
  // flange, bow). Each part runs from one ring to another; a wall's `along` is its ring at the flange.
  const rings = [], parts = [];
  const ring = (pts, z, gauge, how) => rings.push({ pts, z, gauge, sag: 0, follow: 0, across: 0, bow: 0, capped: 0, ...how });
  // the floor: its edge drawn in toward a line along its middle
  const floorEdge = pocket(DRAFT + ROUND_IN, FLOOR_Z), half = pw - ph;
  for (let k = 0; k < FLOOR_K; k++) {
    const t = k / FLOOR_K;
    ring(floorEdge.map(p => new THREE.Vector2(clamp(p.x, -half, half), 0).lerp(p, t)), FLOOR_Z, THIN + 0.15, { sag: (1 - t * t) ** 2, capped: 1 });
  }
  parts.push({ from: 0, to: rings.length });
  // the floor's edge, round up into the wall; up the wall, which leans out by DRAFT; round the mouth onto the flange
  const wallFoot = FLOOR_Z + ROUND_IN, wallTop = RIM_Z - ROUND_OUT;
  for (let i = 0; i <= ROUND_K; i++) {
    const z = FLOOR_Z + ROUND_IN * (1 - Math.cos(quarter(i)));
    ring(pocket(DRAFT + ROUND_IN * (1 - Math.sin(quarter(i))), z), z, THIN, {});
  }
  for (let k = 1; k < WALL_K; k++) {
    const h = k / WALL_K, z = lerp(wallFoot, wallTop, h);
    ring(pocket(DRAFT * (1 - h), z), z, lerp(THIN, 1, h * h), { follow: h, bow: Math.sin(Math.PI * h) });
  }
  for (let i = 0; i <= ROUND_K; i++) {
    const z = wallTop + ROUND_OUT * Math.sin(quarter(i));
    ring(outline(pw, ph, POCKET.top, POCKET.bottom, scoopAt(z), ROUND_OUT * (1 - Math.cos(quarter(i)))), z, 1, { follow: 1 });
  }
  parts.push({ from: parts.at(-1).to, to: rings.length - 1, along: rings.length - 1 });
  // across the flange (the rings closer at its ends, where it is drawn down)
  const mouth = rings.at(-1).pts, rim = outline(ew, eh, er, er, SCOOP, 0, true);
  for (let k = 1; k <= FLANGE_K; k++) {
    const t = (1 - Math.cos(Math.PI * k / FLANGE_K)) / 2;
    ring(mouth.map((p, i) => p.clone().lerp(rim[i], t)), RIM_Z, 1, { follow: 1, across: t });
  }
  parts.push({ from: parts.at(-1).to, to: rings.length - 1 });
  // round the roll, down the skirt (which leans out by SKIRT_OUT), out at the foot
  const skirtTop = RIM_Z - ROLL, skirtFoot = FLOOR_Z + 0.04;
  for (let i = 1; i <= ROUND_K; i++) {
    ring(outline(ew, eh, er, er, SCOOP, ROLL * Math.sin(quarter(i)), true), RIM_Z - ROLL * (1 - Math.cos(quarter(i))), 1, { follow: 1, across: 1 });
  }
  for (let k = 1; k <= SKIRT_K; k++) {
    const h = 1 - k / SKIRT_K;
    ring(outline(ew, eh, er, er, SCOOP, ROLL + SKIRT_OUT * (1 - h), true), lerp(skirtFoot, skirtTop, h), 0.9, { follow: h, across: 1, bow: Math.sin(Math.PI * h) });
  }
  ring(outline(ew, eh, er, er, SCOOP, ROLL + SKIRT_OUT + FOOT, true), FLOOR_Z, 0.9, { across: 1 });
  parts.push({ from: parts.at(-1).to, to: rings.length - 1, along: parts.at(-1).to });

  // the warp: each ring's points to where the sheet is
  const n = mouth.length, lie = waves(3, 4, 9), hang = waves(5, 3, 7), lean = waves(9, 2.5, 6), thick = waves(13, 2.5, 6);
  const width = mouth.map((p, i) => p.distanceTo(rim[i]));   // the flange's, at each point round it
  const sheet = rings.map(({ pts, z, sag, follow, across, bow }) => pts.map((p, i) => {
    const crown = Math.exp(-across * width[i] / CROWN_W) + Math.exp(-(1 - across) * width[i] / CROWN_W);
    const at = new THREE.Vector3(p.x, p.y, z - sag * (SAG + FLOOR_WARP * (0.5 + 0.5 * hang(p.x, p.y))) + follow * (WARP * lie(p.x, p.y) - CROWN * crown));
    if (bow) {
      // out: square to the outline here
      const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], out = new THREE.Vector2(b.y - a.y, a.x - b.x).normalize();
      const far = bow * (across ? SKIRT_WARP * lean(p.x, p.y) : WALL_WARP * (0.5 + 0.5 * lean(p.x, p.y)));
      at.x += out.x * far;
      at.y += out.y * far;
    }
    return at;
  }));

  // each part as a grid of its rings, each ring closed by its first point again (the texture's seam)
  const turn = [Math.cos(WEAR_TURN) / WEAR_TILE, Math.sin(WEAR_TURN) / WEAR_TILE];
  const position = [], uv = [], gauge = [], capped = [], index = [];
  for (const { from, to, along } of parts) {
    const first = position.length / 3;
    // on a wall the texture runs round by the ring `along`, and down from the part's first ring
    const round = [0], down = sheet[from].map(() => 0);
    if (along) for (let i = 0; i < n; i++) round.push(round[i] + sheet[along][i].distanceTo(sheet[along][(i + 1) % n]));
    for (let j = from; j <= to; j++) {
      for (let i = 0; i <= n; i++) {
        const p = sheet[j][i % n];
        if (j > from && i < n) down[i] += p.distanceTo(sheet[j - 1][i]);
        position.push(p.x, p.y, p.z);
        if (along) uv.push(round[i] / WEAR_TILE, down[i % n] / (DRAWN * WEAR_TILE));
        else uv.push(p.x * turn[0] - p.y * turn[1], p.x * turn[1] + p.y * turn[0]);
        gauge.push(GAUGE * rings[j].gauge * (1 + UNEVEN * thick(p.x, p.y)));
        capped.push(rings[j].capped);
      }
    }
    for (let j = 0; j < to - from; j++) {
      for (let i = 0; i < n; i++) {
        const a = first + j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
        index.push(b, a, c, b, c, d);
      }
    }
  }
  const count = position.length / 3;
  // smooth normals, the same where points meet; each triangle counts by its angle, not its size (by size, a normal
  // leans where the spacing changes, which kinks what a bend mirrors)
  const normalsOf = at => {
    const sum = new Float32Array(at.length), corner = [0, 1, 2].map(() => new THREE.Vector3());
    const one = new THREE.Vector3(), other = new THREE.Vector3(), face = new THREE.Vector3();
    for (let t = 0; t < index.length; t += 3) {
      corner.forEach((p, k) => p.fromArray(at, 3 * index[t + k]));
      face.crossVectors(one.subVectors(corner[1], corner[0]), other.subVectors(corner[2], corner[0]));
      if (face.lengthSq() < 1e-16) continue;
      face.normalize();
      for (let k = 0; k < 3; k++) {
        const angle = one.subVectors(corner[(k + 1) % 3], corner[k]).angleTo(other.subVectors(corner[(k + 2) % 3], corner[k]));
        for (let c = 0; c < 3; c++) sum[3 * index[t + k] + c] += angle * face.getComponent(c);
      }
    }
    for (let i = 0; i < sum.length; i += 3) one.fromArray(sum, i).normalize().toArray(sum, i);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(sum, 3));
    return smoothNormals(g).attributes.normal.array;
  };
  // the under surface, the sheet's thickness below: not drawn, but its normals give its reflection
  const normal = [...normalsOf(position)];
  const under = [...normalsOf(position.map((v, i) => v - gauge[Math.floor(i / 3)] * normal[i]))];
  // the cut edge: a band from the upper surface's last ring down to the under one's, facing out
  const edge = new Array(count).fill(0), foot = rings.at(-1).pts;
  for (const below of [0, 1]) {
    for (let i = 0; i <= n; i++) {
      const at = count - n - 1 + i, a = foot[(i + n - 1) % n], b = foot[(i + 1) % n], out = new THREE.Vector2(b.y - a.y, a.x - b.x).normalize();
      for (let k = 0; k < 3; k++) position.push(position[3 * at + k] - below * gauge[at] * normal[3 * at + k]);
      normal.push(out.x, out.y, 0);
      under.push(out.x, out.y, 0);
      uv.push(uv[2 * at], uv[2 * at + 1]);
      edge.push(1);
      capped.push(0);
    }
  }
  for (let i = 0; i < n; i++) {
    const a = count + i, b = a + 1, c = a + n + 1, d = c + 1;
    index.push(b, a, c, b, c, d);
  }
  const g = geometry(position, normal, uv, index);
  g.setAttribute('under', new THREE.Float32BufferAttribute(under, 3));
  g.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 1));
  g.setAttribute('capped', new THREE.Float32BufferAttribute(capped, 1));
  return g;
}

// The sheet's wear, as its roughness: mirror smooth but for a few hairline scratches and two faint scuffs. It tiles.
function sheetWearTexture() {
  const N = 512, c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d'), rnd = seeded(23);
  g.fillStyle = '#060606';
  g.fillRect(0, 0, N, N);
  g.lineCap = 'round';
  // a stroke: its way, length, bend and roughness (0 to 1); wider than a pixel, to stay a line seen close by
  const stroke = (x, y, way, length, bend, rough) => {
    const dx = Math.cos(way) * length, dy = Math.sin(way) * length;
    g.lineWidth = 1.6;
    g.strokeStyle = `rgba(255,255,255,${rough})`;
    // the tiles it reaches into (it stays within `span` of where it starts)
    const span = length + g.lineWidth, shifts = at => [-N, 0, N].filter(o => at + o + span > 0 && at + o - span < N);
    for (const ox of shifts(x)) {
      for (const oy of shifts(y)) {
        g.beginPath();
        g.moveTo(x + ox, y + oy);
        g.quadraticCurveTo(x + ox + dx / 2 - dy * bend, y + oy + dy / 2 + dx * bend, x + ox + dx, y + oy + dy);
        g.stroke();
      }
    }
  };
  for (let s = 0; s < 2; s++) {
    const cx = rnd() * N, cy = rnd() * N, way = rnd() * Math.PI, reach = 30 + 40 * rnd();
    for (let i = 0; i < 22; i++) {
      const r = reach * Math.sqrt(rnd()), f = rnd() * Math.PI * 2;
      stroke(cx + r * Math.cos(f), cy + r * Math.sin(f), way + 0.9 * (rnd() - 0.5), 14 + 40 * rnd(), 0.15 * (rnd() - 0.5), 0.012 + 0.016 * rnd());
    }
  }
  for (let i = 0; i < 9; i++) {
    stroke(rnd() * N, rnd() * N, rnd() * Math.PI * 2, 30 + 230 * rnd() * rnd(), 0.3 * (rnd() - 0.5), 0.07 + 0.18 * rnd());
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// The shaped lamps (SHEET_LAMPS) in GLSL: lamps( way, across, down, scatter ) is their light along `way`, blurred by
// how far `way` turns over the pixel (across, down: much on a bend) and by the wear (scatter). Blurred wider than its
// bars, a window shows as one dimmer lamp.
const LAMP_EDGE = 0.1;
function lampsShader() {
  const f = v => v.toFixed(4), vec = v => `vec${v.length}( ${v.map(f).join(', ')} )`;
  const each = SHEET_LAMPS.map(({ at, panes, pane, bar, corner, color, strength }) => {
    // the card's middle, and across it and up it
    const toward = new THREE.Vector3(...at).normalize(), across = new THREE.Vector3(0, 1, 0).cross(toward).normalize(), up = toward.clone().cross(across);
    const reach = pane.map(v => v / 2), pitch = pane.map(v => v + bar), whole = panes.map((k, i) => (k * pitch[i] - bar) / 2);
    const fill = panes[0] * panes[1] * reach[0] * reach[1] / (whole[0] * whole[1]);
    // the pane nearest to the place; blurred wider than the bars, the whole grid, dimmer by its bars
    const nearest = `clamp( floor( at / ${vec(pitch)} + ${vec(panes.map(k => k / 2))} ), vec2( 0.0 ), ${vec(panes.map(k => k - 1))} ) - ${vec(panes.map(k => (k - 1) / 2))}`;
    const share = fill === 1 ? `lampShare( at, ${vec(reach)}, ${f(corner)}, soft )`
      : `mix( lampShare( at - ( ${nearest} ) * ${vec(pitch)}, ${vec(reach)}, ${f(corner)}, soft ), ${f(fill)} * lampShare( at, ${vec(whole)}, ${f(corner)}, soft ), smoothstep( ${f(bar / 2)}, ${f(pitch[0])}, max( soft.x, soft.y ) ) )`;
    return `
      toward = dot( way, ${vec(toward.toArray())} );
      if ( toward > 0.1 ) {
        away = ${f(Math.hypot(...at))} / toward;
        at = away * vec2( dot( way, ${vec(across.toArray())} ), dot( way, ${vec(up.toArray())} ) );
        soft = ${f(LAMP_EDGE)} + away * ( scatter + 0.5 * ( abs( vec2( dot( across, ${vec(across.toArray())} ), dot( across, ${vec(up.toArray())} ) ) ) + abs( vec2( dot( down, ${vec(across.toArray())} ), dot( down, ${vec(up.toArray())} ) ) ) ) );
        // further from the card than its soft edge reaches, it shows nothing of it: skip the work
        if ( all( lessThan( abs( at ), ${vec(whole)} + soft ) ) ) {
          light += ${vec(new THREE.Color(color).multiplyScalar(strength).toArray())} * smoothstep( 0.1, 0.4, toward ) * ${share};
        }
      }`;
  });
  return `
    // how much of a card (how far it reaches from its middle, its corners' radius) the place at sees, soft wide
    float lampShare( vec2 at, vec2 reach, float corner, vec2 soft ) {
      vec2 q = ( abs( at ) - reach + corner ) / soft;
      float d = length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - corner / max( soft.x, soft.y );
      vec2 spread = min( reach / soft, 1.0 );
      return clamp( 0.5 - 0.5 * d, 0.0, 1.0 ) * spread.x * spread.y;
    }
    vec3 lamps( vec3 way, vec3 across, vec3 down, float scatter ) {
      vec3 light = vec3( 0.0 );
      float toward, away;
      vec2 at, soft;${each.join('')}
      return light;
    }
  `;
}

// The tray: returns { tray, trayGlass }, a group in the cartridge's space and its sheet's material (the page fades it
// by its opacity, and sets how much it mirrors by its envMapIntensity).
export function buildTray() {
  // The sheet only mirrors: black and unlit, it lays over what is behind it what it mirrors of its own room (the map
  // scene.userData.sheetEnvironment, as bright as SHINE, and the shaped lamps). Only its upper surface is drawn; it
  // adds the under one's reflection by that one's normal, looked up only where the two part by more than PARTED (the
  // lamps, the costly part, count once for both). It mirrors more toward a grazing view, and there hides up to HIDE of
  // what is behind; that share is its alpha too, so it looks the same over the page's background. Its wear is in its
  // roughness, so it shows only against something bright; across a bend a pixel is as rough as the bend. The cut edge
  // mirrors EDGE, lit from all through the sheet. Its light is given the values it would add to a ground of GROUND
  // (else a faint light over the dark shows as a grey film). Not tone mapped (that would crush the faint reflections),
  // both sides drawn in one pass, and no shadow.
  const SHINE = 1, HIDE = 0.7, EDGE = 0.35, PARTED = 1e-6, GROUND = 0.012;
  const tray = new THREE.Group();
  tray.name = 'tray';
  const trayGlass = new THREE.MeshStandardMaterial({
    color: 0x000000, roughness: 1, roughnessMap: sheetWearTexture(), metalness: 0, envMapIntensity: SHINE,
    side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false, toneMapped: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  trayGlass.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute vec3 under;\nattribute float edge;\nattribute float capped;\nvarying vec3 vUnder;\nvarying float vEdge;\nvarying float vCapped;\n'
      + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvUnder = normalMatrix * under;\nvEdge = edge;\nvCapped = capped;');
    // the material's own lighting is left out, all four parts of it; what the sheet mirrors goes in its place
    shader.fragmentShader = 'varying vec3 vUnder;\nvarying float vEdge;\nvarying float vCapped;\n' + lampsShader() + shader.fragmentShader
      .replace('#include <lights_physical_fragment>', '')
      .replace('#include <lights_fragment_maps>', '')
      .replace('#include <lights_fragment_end>', '')
      .replace('#include <lights_fragment_begin>', `
        float aslant = 0.0;
        #ifdef USE_ENVMAP
          vec3 toEye = normalize( vViewPosition );
          vec3 lower = normalize( vUnder ) * faceDirection;
          float facing = saturate( dot( normal, toEye ) );
          aslant = pow( 1.0 - facing, 5.0 );
          vec3 way = transformDirectionByInverseViewMatrix( reflect( - toEye, normal ), viewMatrix );
          vec3 across = dFdx( way ), down = dFdy( way );
          float wear = roughnessFactor * facing, scatter = 1.3 * wear * wear;
          float rough = mix( min( max( wear, sqrt( max( length( across ), length( down ) ) / 2.6 ) ), 1.0 ), 0.85, vEdge );
          vec3 lit = envMapIntensity * lamps( way, across, down, scatter );
          vec3 mirrored = getIBLRadiance( toEye, normal, rough ) + lit;
          vec3 apart = lower - normal;
          if ( dot( apart, apart ) > ${PARTED.toExponential(1)} ) {
            mirrored += getIBLRadiance( toEye, lower, rough ) + lit;
          } else {
            mirrored *= 2.0;
          }
          float share = 0.04 + 0.96 * aslant;
          mirrored = mix( mirrored, min( mirrored, vec3( ${(2 * FLOOR).toFixed(3)} * envMapIntensity ) ), vCapped );
          reflectedLight.indirectSpecular = mirrored * mix( share / ( 1.0 + share ), ${EDGE.toFixed(3)}, vEdge );
        #endif`)
      .replace('#include <colorspace_fragment>', `
        gl_FragColor.rgb = linearToOutputTexel( vec4( gl_FragColor.rgb + ${GROUND.toFixed(4)}, 1.0 ) ).rgb
          - linearToOutputTexel( vec4( vec3( ${GROUND.toFixed(4)} ), 1.0 ) ).rgb;`)
      .replace('#include <premultiplied_alpha_fragment>', `
        gl_FragColor.rgb *= opacity;
        gl_FragColor.a = max( max( gl_FragColor.r, max( gl_FragColor.g, gl_FragColor.b ) ), opacity * ${HIDE.toFixed(3)} * aslant );`);
  };
  const glass = new THREE.Mesh(trayGeometry(), trayGlass);
  glass.renderOrder = 1;
  glass.onBeforeRender = (renderer, scene) => { trayGlass.envMap = scene.userData.sheetEnvironment || null; };
  tray.add(glass);
  return { tray, trayGlass };
}
