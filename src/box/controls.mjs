// Turning the box in the hand: drag (mouse, pen or one finger) turns it about the screen's axes, wherever it ends
// up; the wheel, a trackpad pinch or two fingers bring it nearer; the arrow keys turn it by steps. Until the visitor
// first touches it, it turns slowly on the spot by itself (and never again after that, so it holds still while they
// read it). Nothing here draws: update() moves the numbers, the page draws them.
import * as THREE from '../vendor/three/three.module.js';

const Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
const STEP = THREE.MathUtils.degToRad(15);   // one arrow key press
const ZOOM_MIN = 0.55, ZOOM_MAX = 1.6;        // camera distance, as a share of the distance that frames the box
const ATTRACT_MS = 2500;                      // untouched this long after it appears, it starts to turn by itself
const SPIN = 0.22;                            // radians a second when it turns by itself
const TAP_PX = 6, TAP_MS = 450;               // a press that moves less and lasts less is a tap, not a drag
const FLICK_MS = 90;                          // the last moments of a drag that set the spin it leaves
const SPIN_MAX = 4;                           // the fastest that spin may be, radians a second (it adds 45° at most)
const TILT_MAX = THREE.MathUtils.degToRad(30); // standing (the cartridge out of the box): how far it may tip

// the pose it starts in and comes back to: turned on its own upright axis to show the spine with the title, then
// tipped toward the viewer (about the screen's horizontal, so its upright edges stay upright on the screen)
export const HOME = { yaw: THREE.MathUtils.degToRad(24), pitch: THREE.MathUtils.degToRad(8) };
export const pose = (yaw, pitch) => new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'XYZ'));

export class Turntable {
  // el: the canvas. reduced: a MediaQueryList for prefers-reduced-motion (read each time, so a change applies at once).
  // onTap(clientX, clientY, byKey, event): a click or tap that was not a drag, or Enter / Space on the canvas (byKey
  // true, at its centre); event is the pointerup that ended the tap, or the keydown, so that the page can see which
  // modifier keys were held (a Ctrl-click may mean a new tab).
  // onInput(): any input at all (the page hides its hint).
  constructor(el, { reduced, onTap = () => {}, onInput = () => {} }) {
    this.el = el; this.reduced = reduced; this.onTap = onTap; this.onInput = onInput;
    this.q = pose(HOME.yaw, HOME.pitch);   // the box's orientation now
    this.goal = this.q.clone();             // where keys and the reset are taking it
    this.vel = new THREE.Vector2();         // spin left over from a drag: radians a second about Y (x) and X (y)
    this.zoom = 1; this.zoomGoal = 1;
    this.handled = false;                   // true from the first input on: no more turning by itself
    this.shown = performance.now();
    this.attractYaw = HOME.yaw;
    this.pointers = new Map();
    this.drag = null; this.pinch = null; this.gesture = null;
    this.dirty = true;
    this.home = pose(HOME.yaw, HOME.pitch);   // where reset() takes it: the thing being turned can change
    this.enabled = true;                      // false while the page moves things itself: input is ignored
    // Standing: the thing turned stands upright and turns on its own vertical axis as far as it likes, but only tips
    // forward or back so far (the cartridge out of the box: it never swings into the box or the manual). Its pose is
    // then two angles, { yaw, pitch }, with the goal { gy, gp } and home { hy, hp }; null: it turns freely.
    this.stand = null;
    this.listen();
  }

  get still() { return this.reduced.matches; }

  // Stops listening to the hand (and lets go of anything it holds), or starts again.
  setEnabled(on) {
    this.enabled = on;
    if (on) return;
    for (const id of this.pointers.keys()) if (this.el.hasPointerCapture(id)) this.el.releasePointerCapture(id);
    this.pointers.clear();
    this.drag = null; this.pinch = null; this.gesture = null;
    this.el.classList.remove('dragging');
    this.hold();
  }

  // whatever a key, the reset or a flick was still doing stops where it is
  hold() {
    this.vel.set(0, 0);
    this.goal.copy(this.q);
    const s = this.stand;
    if (s) { s.gy = s.yaw; s.gp = s.pitch; }
  }

  // From now on the hand turns something else: q is its orientation now, home where reset() takes it. The distance
  // goes back to the one that frames it.
  retarget(q, home) {
    this.handled = true;   // it never turns by itself again
    this.stand = null;
    this.q.copy(q);
    this.goal.copy(q);
    this.home.copy(home);
    this.vel.set(0, 0);
    this.zoomGoal = 1;
    this.dirty = true;
  }

  // The same, for a thing that stands (see stand above): it starts at home, { yaw, pitch }.
  retargetStanding(home) {
    this.handled = true;
    this.stand = { yaw: home.yaw, pitch: home.pitch, gy: home.yaw, gp: home.pitch, hy: home.yaw, hp: home.pitch };
    this.q.copy(pose(home.yaw, home.pitch));
    this.goal.copy(this.q);
    this.home.copy(this.q);
    this.vel.set(0, 0);
    this.zoomGoal = 1;
    this.dirty = true;
  }

  listen() {
    const el = this.el;
    el.addEventListener('pointerdown', e => this.down(e));
    el.addEventListener('pointermove', e => this.move(e));
    el.addEventListener('pointerup', e => this.up(e, true));
    el.addEventListener('pointercancel', e => this.up(e, false));
    el.addEventListener('lostpointercapture', e => this.up(e, false));
    el.addEventListener('wheel', e => this.wheel(e), { passive: false });
    el.addEventListener('keydown', e => this.key(e));
    el.addEventListener('contextmenu', e => e.preventDefault());
    // Safari on a Mac sends a trackpad pinch as gesture events, not as a ctrl + wheel; on iOS the same events come
    // with a two-finger touch pinch, which the pointer events already handle
    el.addEventListener('gesturestart', e => { e.preventDefault(); this.gesture = this.zoomGoal; });
    el.addEventListener('gesturechange', e => {
      e.preventDefault();
      if (this.gesture === null || this.pointers.size || !this.enabled) return;
      this.zoomGoal = THREE.MathUtils.clamp(this.gesture / (e.scale || 1), ZOOM_MIN, ZOOM_MAX);
      this.touched();
    });
    el.addEventListener('gestureend', e => { e.preventDefault(); this.gesture = null; });
  }

  touched() {
    this.handled = true;
    this.dirty = true;
    this.onInput();
  }

  // turn by (ax about the screen's vertical, ay about its horizontal), in radians, right now
  turn(ax, ay) {
    const s = this.stand;
    if (s) {
      s.yaw += ax;
      s.pitch = THREE.MathUtils.clamp(s.pitch + ay, -TILT_MAX, TILT_MAX);
      s.gy = s.yaw; s.gp = s.pitch;
      this.q.copy(pose(s.yaw, s.pitch));
      this.goal.copy(this.q);
      this.dirty = true;
      return;
    }
    const r = new THREE.Quaternion().setFromAxisAngle(Y, ax).multiply(new THREE.Quaternion().setFromAxisAngle(X, ay));
    this.q.premultiply(r).normalize();
    this.goal.premultiply(r).normalize();
    this.dirty = true;
  }

  // radians per pixel: dragging across the canvas's height turns it about half a turn
  get perPx() { return Math.PI / Math.max(320, this.el.clientHeight) * 1.1; }

  down(e) {
    if (!this.enabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    this.el.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    // the hand takes the box as it is: whatever a key or the reset was still doing stops here
    this.hold();
    this.touched();
    if (this.pointers.size === 1) {
      this.drag = { x0: e.clientX, y0: e.clientY, t0: performance.now(), moved: 0, last: performance.now(), moves: [] };
      this.el.classList.add('dragging');
    } else {
      this.drag = null;   // two fingers or more: a pinch, never a tap
      this.pinch = { d0: this.spread(), zoom0: this.zoomGoal };
    }
  }

  // the distance between the first two fingers down
  spread() {
    const [a, b] = [...this.pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y) || 1;
  }

  move(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (this.pinch && this.pointers.size >= 2) {
      this.zoomGoal = THREE.MathUtils.clamp(this.pinch.zoom0 * this.pinch.d0 / this.spread(), ZOOM_MIN, ZOOM_MAX);
      this.touched();
      return;
    }
    if (!this.drag) return;
    this.drag.moved = Math.max(this.drag.moved, Math.hypot(e.clientX - this.drag.x0, e.clientY - this.drag.y0));
    const k = this.perPx, ax = dx * k, ay = dy * k;
    this.turn(ax, ay);
    // the moves of the last moment, for the spin that is left when the finger lifts (events can come a millisecond
    // apart, so one move's own speed means nothing)
    const now = performance.now();
    this.drag.last = now;
    this.drag.moves.push({ t: now, ax, ay });
    while (this.drag.moves.length && now - this.drag.moves[0].t > FLICK_MS) this.drag.moves.shift();
    this.touched();
  }

  up(e, ended) {
    if (!this.pointers.has(e.pointerId)) return;
    this.pointers.delete(e.pointerId);
    if (this.el.hasPointerCapture(e.pointerId)) this.el.releasePointerCapture(e.pointerId);
    const drag = this.drag;
    // a pinch measures between the first two fingers: when one of them lifts, measure again from here
    this.pinch = this.pointers.size >= 2 ? { d0: this.spread(), zoom0: this.zoomGoal } : null;
    if (this.pointers.size === 0) {
      this.drag = null;
      this.el.classList.remove('dragging');
      const now = performance.now();
      this.vel.set(0, 0);
      if (ended && drag && drag.moved < TAP_PX && now - drag.t0 < TAP_MS) {
        this.onTap(e.clientX, e.clientY, false, e);
      } else if (ended && drag && !this.still && now - drag.last < FLICK_MS) {
        // a flick: the turn of its last moments, spread over at least a frame's time, and never wild
        const recent = drag.moves.filter(m => now - m.t <= FLICK_MS);
        if (recent.length) {
          const span = Math.max(1 / 30, (now - recent[0].t) / 1000);
          for (const m of recent) this.vel.x += m.ax, this.vel.y += m.ay;
          this.vel.divideScalar(span);
          if (this.stand) this.vel.y = 0;   // standing, a flick only spins it
          if (this.vel.length() > SPIN_MAX) this.vel.setLength(SPIN_MAX);
        }
      }
    } else if (this.pointers.size === 1 && !this.drag) {
      // one finger of a pinch lifted: the other goes on turning from where it is
      const [p] = this.pointers.values();
      this.drag = { x0: p.x, y0: p.y, t0: 0, moved: TAP_PX, last: performance.now(), moves: [] };
    }
    this.touched();
  }

  wheel(e) {
    e.preventDefault();
    if (!this.enabled) return;
    const lines = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    // a trackpad pinch comes as small wheel steps with ctrlKey (Chrome, Firefox): it zooms as far as a touch pinch.
    // One step is held to ±0.3, so a ctrl + mouse wheel notch does not jump.
    const s = THREE.MathUtils.clamp(e.deltaY * lines * (e.ctrlKey ? 0.01 : 0.0012), -0.3, 0.3);
    this.zoomGoal = THREE.MathUtils.clamp(this.zoomGoal * Math.exp(s), ZOOM_MIN, ZOOM_MAX);
    this.touched();
  }

  key(e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (!this.enabled) {
      // the keys it would take do nothing meanwhile (and do not scroll or press anything else)
      if (/^(?:Arrow|Home$|Enter$| $|[0+=_-]$)/.test(e.key)) e.preventDefault();
      return;
    }
    const s = this.stand;
    const turnGoal = (axis, a) => {
      if (!s) { this.goal.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, a)).normalize(); return; }
      if (axis === Y) s.gy += a;
      else s.gp = THREE.MathUtils.clamp(s.gp + a, -TILT_MAX, TILT_MAX);
    };
    switch (e.key) {
      case 'ArrowLeft': turnGoal(Y, -STEP); break;
      case 'ArrowRight': turnGoal(Y, STEP); break;
      case 'ArrowUp': turnGoal(X, -STEP); break;
      case 'ArrowDown': turnGoal(X, STEP); break;
      case '+': case '=': this.zoomGoal = Math.max(ZOOM_MIN, this.zoomGoal / 1.15); break;
      case '-': case '_': this.zoomGoal = Math.min(ZOOM_MAX, this.zoomGoal * 1.15); break;
      case 'Home': case '0': this.reset(); break;
      case 'Enter': case ' ': {
        // once per press: a held key repeats, a tap does not
        if (!e.repeat) {
          const r = this.el.getBoundingClientRect();
          this.onTap(r.left + r.width / 2, r.top + r.height / 2, true, e);
        }
        break;
      }
      default: return;
    }
    e.preventDefault();
    this.vel.set(0, 0);
    this.touched();
  }

  // back to the starting pose and distance
  reset() {
    if (!this.enabled) return;
    const s = this.stand;
    // standing: back to the home angle by the shorter way round, however many turns it has made
    if (s) { s.gy = s.hy + Math.round((s.yaw - s.hy) / (2 * Math.PI)) * 2 * Math.PI; s.gp = s.hp; }
    this.goal.copy(this.home);
    this.zoomGoal = 1;
    this.vel.set(0, 0);
    this.touched();
  }

  // Moves the numbers on by dt seconds; true when the picture changed and needs drawing.
  update(dt, now) {
    const before = this.q.clone(), zoomBefore = this.zoom;
    if (!this.handled) {
      // untouched: after a moment it starts to turn, easing in over a second and a half
      const t = now - this.shown - ATTRACT_MS;
      if (t > 0 && !this.still) {
        this.attractYaw += SPIN * Math.min(1, t / 1500) * dt;
        this.q.copy(pose(this.attractYaw, HOME.pitch));
        this.goal.copy(this.q);
      }
    } else if (this.stand) {
      const s = this.stand;
      if (!this.drag && !this.pinch) {
        if (Math.abs(this.vel.x) > 1e-3 && !this.still) {
          s.yaw += this.vel.x * dt;
          s.gy = s.yaw;
          this.vel.x *= Math.exp(-dt * 5);
        } else {
          this.vel.set(0, 0);
        }
        const k = this.still ? 1 : 1 - Math.exp(-dt * 9);
        s.yaw += (s.gy - s.yaw) * k;
        s.pitch += (s.gp - s.pitch) * k;
      }
      this.q.copy(pose(s.yaw, s.pitch));
    } else if (!this.drag && !this.pinch) {
      if (this.vel.lengthSq() > 1e-6 && !this.still) {
        this.turn(this.vel.x * dt, this.vel.y * dt);
        this.vel.multiplyScalar(Math.exp(-dt * 5));
      } else {
        this.vel.set(0, 0);
      }
      this.q.slerp(this.goal, this.still ? 1 : 1 - Math.exp(-dt * 9));
    }
    this.zoom += (this.zoomGoal - this.zoom) * (this.still ? 1 : 1 - Math.exp(-dt * 10));
    const changed = this.dirty || before.angleTo(this.q) > 1e-5 || Math.abs(zoomBefore - this.zoom) > 1e-5;
    this.dirty = false;
    return changed;
  }
}
