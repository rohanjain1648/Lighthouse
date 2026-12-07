/**
 * YawTracker: head yaw relative to the body midline set at setup.
 *
 * Convention: degrees, negative = left of the midline, positive = right.
 * Pure TypeScript, no Lens Studio imports: the Lens and the Node tests run this same file.
 */

/** Wrap any angle to the range (-180, 180]. */
export function wrapDeg(a: number): number {
  let r = a % 360;
  if (r <= -180) r += 360;
  if (r > 180) r -= 360;
  return r;
}

/**
 * Yaw of a forward vector, in degrees. Lens Studio cameras look down -Z with +X to the right,
 * so looking straight ahead gives 0 and looking right gives +90.
 */
export function yawFromForward(fx: number, fz: number): number {
  return (Math.atan2(fx, -fz) * 180) / Math.PI;
}

export class YawTracker {
  /** Width of one histogram bin, degrees. */
  readonly binSizeDeg: number;
  /** Time constant of the smoothing filter, seconds. 0 = no smoothing. */
  readonly smoothingSec: number;

  private midlineDeg = 0;
  private smoothed = 0;
  private hasSample = false;

  /** Furthest turn reached in this session (relative degrees). */
  minYawDeg = 0;
  maxYawDeg = 0;

  /** Seconds spent in each bin, keyed by bin index (floor(yaw / binSize)). */
  readonly binSeconds: Map<number, number> = new Map();
  leftSeconds = 0;
  rightSeconds = 0;

  constructor(binSizeDeg = 10, smoothingSec = 0.1) {
    this.binSizeDeg = binSizeDeg;
    this.smoothingSec = smoothingSec;
  }

  /** Set the midline from the raw yaw the head has while facing the middle of the table. */
  setMidline(rawYawDeg: number): void {
    this.midlineDeg = rawYawDeg;
    this.reset();
  }

  get midline(): number {
    return this.midlineDeg;
  }

  /** Current smoothed yaw relative to the midline. */
  get yawDeg(): number {
    return this.smoothed;
  }

  reset(): void {
    this.smoothed = 0;
    this.hasSample = false;
    this.minYawDeg = 0;
    this.maxYawDeg = 0;
    this.binSeconds.clear();
    this.leftSeconds = 0;
    this.rightSeconds = 0;
  }

  /** Feed one frame. Returns the smoothed relative yaw. */
  update(rawYawDeg: number, dt: number): number {
    const rel = wrapDeg(rawYawDeg - this.midlineDeg);
    if (!this.hasSample || this.smoothingSec <= 0) {
      this.smoothed = rel;
      this.hasSample = true;
    } else {
      const alpha = 1 - Math.exp(-Math.max(dt, 0) / this.smoothingSec);
      // Smooth the wrapped difference so crossing ±180 never jumps.
      this.smoothed = wrapDeg(this.smoothed + alpha * wrapDeg(rel - this.smoothed));
    }

    const y = this.smoothed;
    if (y < this.minYawDeg) this.minYawDeg = y;
    if (y > this.maxYawDeg) this.maxYawDeg = y;

    if (dt > 0) {
      const bin = Math.floor(y / this.binSizeDeg);
      this.binSeconds.set(bin, (this.binSeconds.get(bin) ?? 0) + dt);
      if (y < 0) this.leftSeconds += dt;
      else this.rightSeconds += dt;
    }
    return y;
  }
}
