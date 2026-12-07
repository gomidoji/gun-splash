// Two small helpers that the box (model.mjs) and the cartridge (cart.mjs) both build with: random numbers that come
// out the same on every visit, for the noise drawn into their textures, and a geometry from plain arrays.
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
