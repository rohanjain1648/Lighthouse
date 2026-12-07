/**
 * CueLadder: when the person has not looked left for a while, cues step up one at a time,
 * and they fade away as the person starts scanning left on their own.
 *
 *   Level 0  nothing (most of the time)
 *   Level 1  a chime from the far left (spatial audio)
 *   Level 2  the amber anchor bar on the table's left edge
 *   Level 3  the lighthouse beam sweeps from the head toward the left
 *
 * A "left look" is the smoothed yaw reaching `leftLookDeg` (default -20). Any left look resets
 * the timer and drops the cue back to 0.
 *
 * Fading: every `scansPerFade` left scans made while no cue was showing (unprompted) lowers
 * `maxLevel` by one, so the ladder can climb less high and starts later. If the person
 * needed the top cue anyway, support comes back by one step.
 *
 * Pure TypeScript, no Lens Studio imports.
 */

export interface CueLadderConfig {
  /** Yaw at or beyond which a look counts as "left" (negative degrees). */
  leftLookDeg: number;
  /** Yaw the head must come back past (toward centre) before another left scan counts. */
  rearmDeg: number;
  /** Seconds without a left look before levels 1, 2 and 3. */
  thresholdsSec: [number, number, number];
  /** Extra seconds added to every threshold per fade step. */
  fadeDelaySec: number;
  /** Unprompted left scans needed for one fade step. */
  scansPerFade: number;
}

export const DEFAULT_CUE_CONFIG: CueLadderConfig = {
  leftLookDeg: -20,
  rearmDeg: -10,
  thresholdsSec: [8, 15, 25],
  fadeDelaySec: 4,
  scansPerFade: 3,
};

export type CueEvent = "chime" | "anchor" | "beam" | "clear" | null;

export interface CueUpdate {
  level: number;
  /** Event fired on this frame when the level changed. */
  event: CueEvent;
  /** True on the frame a left scan was counted. */
  scanned: boolean;
  /** True if that scan happened with no cue showing. */
  unprompted: boolean;
}

const EVENT_FOR_LEVEL: CueEvent[] = ["clear", "chime", "anchor", "beam"];

export class CueLadder {
  readonly cfg: CueLadderConfig;

  level = 0;
  /** Highest level the ladder may reach now. Starts at 3 (full support). */
  maxLevel = 3;
  /** Seconds since the last left look. */
  sinceLeftSec = 0;
  /** Unprompted scans counted toward the next fade step. */
  unpromptedStreak = 0;

  /** Session stats for the result card. */
  totalScans = 0;
  unpromptedScans = 0;
  /** How many times each level (1..3) was reached. Index 0 unused. */
  readonly levelReached = [0, 0, 0, 0];

  private armed = true;
  private peakSinceScan = 0;

  constructor(cfg: Partial<CueLadderConfig> = {}) {
    this.cfg = { ...DEFAULT_CUE_CONFIG, ...cfg };
  }

  /** Thresholds (s) currently in force, after fading. */
  currentThresholds(): number[] {
    const fade = 3 - this.maxLevel;
    return this.cfg.thresholdsSec.map((t) => t + fade * this.cfg.fadeDelaySec);
  }

  reset(keepFade = true): void {
    this.level = 0;
    this.sinceLeftSec = 0;
    this.armed = true;
    this.peakSinceScan = 0;
    if (!keepFade) {
      this.maxLevel = 3;
      this.unpromptedStreak = 0;
    }
  }

  /**
   * Feed one frame.
   * @param yawDeg smoothed yaw relative to the midline (negative = left)
   * @param leftTargetsRemain false once every left target is found: then no cue is needed.
   */
  update(dt: number, yawDeg: number, leftTargetsRemain = true): CueUpdate {
    const before = this.level;
    let scanned = false;
    let unprompted = false;

    const isLeft = yawDeg <= this.cfg.leftLookDeg;
    if (yawDeg > this.cfg.rearmDeg) this.armed = true;

    if (isLeft) {
      if (this.armed) {
        scanned = true;
        this.armed = false;
        this.totalScans++;
        unprompted = this.peakSinceScan === 0;
        if (unprompted) {
          this.unpromptedScans++;
          this.unpromptedStreak++;
          if (this.unpromptedStreak >= this.cfg.scansPerFade && this.maxLevel > 0) {
            this.maxLevel--;
            this.unpromptedStreak = 0;
          }
        } else {
          this.unpromptedStreak = 0;
          // Needed the strongest cue to get there: give one step of support back.
          if (this.peakSinceScan >= 3 && this.maxLevel < 3) this.maxLevel++;
        }
        this.peakSinceScan = 0;
      }
      this.sinceLeftSec = 0;
      this.level = 0;
    } else if (!leftTargetsRemain) {
      this.sinceLeftSec = 0;
      this.level = 0;
    } else {
      this.sinceLeftSec += dt;
      const th = this.currentThresholds();
      let target = 0;
      for (let i = 0; i < 3; i++) if (this.sinceLeftSec >= th[i]) target = i + 1;
      target = Math.min(target, this.maxLevel);
      if (target > this.level) {
        this.level = target;
        this.levelReached[target]++;
        if (target > this.peakSinceScan) this.peakSinceScan = target;
      }
    }

    const event: CueEvent = this.level !== before ? EVENT_FOR_LEVEL[this.level] : null;
    return { level: this.level, event, scanned, unprompted };
  }
}
