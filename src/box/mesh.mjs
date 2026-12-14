// Small helpers that the box (model.mjs), the cartridge (cart.mjs) and its tray (tray.mjs) build with: random numbers
// that come out the same on every visit, for the noise drawn into their textures, a geometry from plain arrays, and
// normals smoothed across the gentler edges.
import * as THREE from '../vendor/three/three.module.js';

// Random numbers between 0 and 1, the same run of them for the same seed every time (Park and Miller's generator), so
// that a texture drawn with them is the same on every visit. The seed is a whole number from 1 to 2147483646; each
// product stays far inside the whole numbers a double holds exactly, so every browser gives the same numbers.
export function seeded(seed) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647;
}

// A geometry from flat arrays: per point its position (x, y, z), its normal (x, y, z) and its u, v; and its triangles,
// three points' numbers each.
export function geometry(position, normal, uv, index) {
  const g = new THREE.BufferGeometry();
  g.setIndex(index);
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

// ExtrudeGeometry shades each of its strips flat: the normals are smoothed across the edges that turn less than the
// crease, so that the rounded edges shade round and the sharp ones stay sharp.
export function smoothNormals(g, crease = Math.PI / 3) {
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
