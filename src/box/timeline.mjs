// A few moves on one clock, for the box's openings and closings: each beat takes something from where it is when
// the beat starts to where it goes, eased, between two moments. Nothing here draws: update() moves things and says
// whether anything moved; the page draws.

export const ease = {
  linear: k => k,
  in: k => k * k * k,
  out: k => 1 - (1 - k) ** 3,
  inOut: k => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2),
  // overshoots a little and settles: a lid that swings open, a case that lands
  back: k => { const c = 1.4; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; },
};

export class Timeline {
  constructor() {
    this.beats = [];
    this.start = 0;
    this.speed = 1;
    this.resolve = null;
  }

  get busy() { return this.beats.length > 0; }

  // beats: [{ at, dur, ease, begin(), step(k), end() }], at and dur in seconds; begin() runs when the beat starts
  // (read the from-values there), step(k) with k eased from 0 to 1, end() once after the last step.
  // speed: Infinity runs every beat to its end at the next update (reduced motion), in order.
  // Resolves when the last beat has ended; a new play() first ends the beats still running, at their ends.
  play(beats, now, speed = 1) {
    this.finish();
    this.beats = beats.map(b => ({ ease: ease.inOut, dur: 0, at: 0, ...b, started: false }))
      .sort((a, b) => a.at - b.at);
    this.start = now;
    this.speed = speed;
    return new Promise(res => { this.resolve = res; });
  }

  // Moves every beat on to the time now; true when something moved.
  update(now) {
    if (!this.beats.length) return false;
    const t = this.speed === Infinity ? Infinity : (now - this.start) / 1000 * this.speed;
    for (const b of this.beats) {
      if (t < b.at) break;
      if (!b.started) { b.started = true; b.begin?.(); }
      const k = b.dur > 0 ? Math.min(1, (t - b.at) / b.dur) : 1;
      b.step?.(b.ease(k));
      if (k >= 1) { b.done = true; b.end?.(); }
    }
    this.beats = this.beats.filter(b => !b.done);
    if (!this.beats.length) this.settle();
    return true;
  }

  // From now on the clock runs `factor` times faster (a tap during a move hurries it along): where it is stays put.
  speedUp(now, factor) {
    if (!this.beats.length || this.speed === Infinity) return;
    const t = (now - this.start) / 1000 * this.speed;
    this.speed *= factor;
    this.start = now - t / this.speed * 1000;
  }

  // Drops the beats still to come without running them; the caller puts things where they belong.
  cancel() {
    this.beats = [];
    this.resolve = null;
  }

  // Ends every beat at once, at its end (nothing is left half-way).
  finish() {
    for (const b of this.beats) {
      if (!b.started) { b.started = true; b.begin?.(); }
      b.step?.(b.ease(1));
      b.end?.();
    }
    this.beats = [];
    this.settle();
  }

  settle() {
    const res = this.resolve;
    this.resolve = null;
    res?.();
  }
}
