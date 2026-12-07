// The studio around the box: the reflections its glossy print picks up, the lights, and a floor that shows only the
// shadows on it (the page's own background shows through).
import * as THREE from '../vendor/three/three.module.js';

// where the floor lies: lower than the box reaches however it is turned (half its diagonal is 5.4)
export const FLOOR_Y = -5.9;

// A dark room with three soft boxes, baked once into the environment map: a print with a clear coat needs something
// to reflect, or it looks like matt paper.
function studioEnvironment(renderer) {
  const room = new THREE.Scene();
  const owned = [];
  const add = (geometry, material) => { const m = new THREE.Mesh(geometry, material); owned.push(geometry, material); room.add(m); return m; };
  add(new THREE.BoxGeometry(24, 14, 24), new THREE.MeshBasicMaterial({ color: 0x141a28, side: THREE.BackSide }));
  const softbox = (w, h, color, strength, [x, y, z]) => {
    const m = add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
  };
  softbox(7, 5, 0xfff2e2, 5, [-7, 4, 7]);     // the key, warm, high on the left in front
  softbox(3, 9, 0xd8ecff, 3, [8, 1, -4]);      // a cool strip behind on the right
  softbox(12, 2.5, 0xffffff, 1.2, [0, 6.8, 0]); // a long one overhead
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(room, 0.04).texture;
  pmrem.dispose();
  for (const o of owned) o.dispose();
  return env;
}

// Returns the lights (the page moves the key with what it looks at, and dims the others for the launch) and the floor
// with its pool of shade (they follow the box when it moves aside).
export function buildStudio(renderer, scene) {
  scene.environment = studioEnvironment(renderer);
  scene.environmentIntensity = 0.5;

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
  return { key, fill, rim, sky, floor, pool };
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
