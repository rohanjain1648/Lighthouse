/**
 * ScanScore: the result of one session, in the terms an occupational therapist uses for a
 * cancellation test: targets found on each side, and how lopsided the finding was.
 *
 * Laterality index = (pR - pL) / (pR + pL), where pL and pR are the share of targets found
 * on each side. 0 = even; +1 = only right-side targets found; -1 = only left.
 * Pure TypeScript, no Lens Studio imports.
 */

export type Side = "L" | "R";

export interface Find {
  id: string;
  side: Side;
  timeSec: number;
}

export interface SessionSummary {
  foundL: number;
  totalL: number;
  foundR: number;
  totalR: number;
  lateralityIndex: number;
  firstLeftFindSec: number | null;
  durationSec: number;
  minYawDeg: number;
  maxYawDeg: number;
  cueLevelsReached: number[];
}

export class ScanScore {
  readonly totalL: number;
  readonly totalR: number;
  readonly finds: Find[] = [];

  constructor(totalL: number, totalR: number) {
    this.totalL = totalL;
    this.totalR = totalR;
  }

  record(id: string, side: Side, timeSec: number): boolean {
    if (this.finds.some((f) => f.id === id)) return false;
    this.finds.push({ id, side, timeSec });
    return true;
  }

  count(side: Side): number {
    return this.finds.filter((f) => f.side === side).length;
  }

  leftRemaining(): number {
    return this.totalL - this.count("L");
  }

  lateralityIndex(): number {
    const pL = this.totalL > 0 ? this.count("L") / this.totalL : 0;
    const pR = this.totalR > 0 ? this.count("R") / this.totalR : 0;
    return pL + pR === 0 ? 0 : (pR - pL) / (pR + pL);
  }

  firstLeftFindSec(): number | null {
    const left = this.finds.filter((f) => f.side === "L");
    return left.length ? Math.min(...left.map((f) => f.timeSec)) : null;
  }

  summarize(durationSec: number, minYawDeg: number, maxYawDeg: number, cueLevelsReached: number[]): SessionSummary {
    return {
      foundL: this.count("L"),
      totalL: this.totalL,
      foundR: this.count("R"),
      totalR: this.totalR,
      lateralityIndex: this.lateralityIndex(),
      firstLeftFindSec: this.firstLeftFindSec(),
      durationSec,
      minYawDeg,
      maxYawDeg,
      cueLevelsReached: cueLevelsReached.slice(),
    };
  }
}

/** Format a signed angle the way the card shows it: "−28°", "+41°". Uses a real minus sign. */
export function formatDeg(d: number): string {
  const r = Math.round(d);
  if (r === 0) return "0°";
  return (r < 0 ? "−" : "+") + Math.abs(r) + "°";
}

/** Lines for the result card: short, one glance each. */
export function summaryLines(s: SessionSummary): string[] {
  const mins = Math.floor(s.durationSec / 60);
  const secs = Math.round(s.durationSec % 60);
  const lines = [
    `Left ${s.foundL}/${s.totalL} · Right ${s.foundR}/${s.totalR}`,
    `Turned ${formatDeg(s.minYawDeg)} to ${formatDeg(s.maxYawDeg)}`,
    s.firstLeftFindSec === null ? "First left find: none" : `First left find: ${s.firstLeftFindSec.toFixed(1)} s`,
    `Cues: chime ${s.cueLevelsReached[1] ?? 0} · anchor ${s.cueLevelsReached[2] ?? 0} · beam ${s.cueLevelsReached[3] ?? 0}`,
    `Time ${mins}:${secs.toString().padStart(2, "0")}`,
  ];
  return lines;
}
