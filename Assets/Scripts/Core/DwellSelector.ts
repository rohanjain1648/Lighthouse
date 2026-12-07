/**
 * DwellSelector: select a target by pointing the head at it and holding still.
 *
 * Built for people with a weak left hand: no pinch needed. A ring fills over `dwellSec`.
 * Hysteresis: a target is picked up inside `acquireDeg` and kept until the head leaves
 * `releaseDeg`. A short wobble outside the release cone (under `graceSec`) does not reset the fill.
 * Pure TypeScript, no Lens Studio imports.
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Angle between two direction vectors, degrees. Returns 180 for a zero vector. */
export function angleBetweenDeg(a: Vec3, b: Vec3): number {
  const la = Math.hypot(a.x, a.y, a.z);
  const lb = Math.hypot(b.x, b.y, b.z);
  if (la === 0 || lb === 0) return 180;
  let c = (a.x * b.x + a.y * b.y + a.z * b.z) / (la * lb);
  c = Math.min(1, Math.max(-1, c));
  return (Math.acos(c) * 180) / Math.PI;
}

/** One target the head could be pointing at, with its angular offset from the head ray. */
export interface DwellCandidate {
  id: string;
  angleDeg: number;
}

export interface DwellState {
  /** Target currently being filled, or null. */
  focusedId: string | null;
  /** 0..1 fill of the focus ring. */
  progress: number;
  /** Set on the single frame a target completes its dwell. */
  selectedId: string | null;
}

export class DwellSelector {
  readonly dwellSec: number;
  readonly acquireDeg: number;
  readonly releaseDeg: number;
  readonly graceSec: number;

  private focusedId: string | null = null;
  private held = 0;
  private outside = 0;

  constructor(dwellSec = 0.8, acquireDeg = 6, releaseDeg = 9, graceSec = 0.15) {
    this.dwellSec = dwellSec;
    this.acquireDeg = acquireDeg;
    this.releaseDeg = releaseDeg;
    this.graceSec = graceSec;
  }

  reset(): void {
    this.focusedId = null;
    this.held = 0;
    this.outside = 0;
  }

  /**
   * Feed one frame. `candidates` are the targets still selectable (found ones removed by the caller).
   */
  update(dt: number, candidates: DwellCandidate[]): DwellState {
    let current: DwellCandidate | undefined;
    if (this.focusedId !== null) {
      current = candidates.find((c) => c.id === this.focusedId);
    }

    if (current && current.angleDeg <= this.releaseDeg) {
      this.outside = 0;
      this.held += dt;
    } else if (current && this.outside + dt < this.graceSec) {
      // Brief wobble: keep the fill but do not add to it.
      this.outside += dt;
    } else {
      // Lost focus (or never had it): look for the nearest target inside the acquire cone.
      this.focusedId = null;
      this.held = 0;
      this.outside = 0;
      let best: DwellCandidate | null = null;
      for (const c of candidates) {
        if (c.angleDeg <= this.acquireDeg && (best === null || c.angleDeg < best.angleDeg)) best = c;
      }
      if (best) {
        this.focusedId = best.id;
        this.held = 0;
      }
    }

    if (this.focusedId !== null && this.held >= this.dwellSec) {
      const done = this.focusedId;
      this.reset();
      return { focusedId: null, progress: 0, selectedId: done };
    }

    return {
      focusedId: this.focusedId,
      progress: this.focusedId === null ? 0 : Math.min(1, this.held / this.dwellSec),
      selectedId: null,
    };
  }
}
