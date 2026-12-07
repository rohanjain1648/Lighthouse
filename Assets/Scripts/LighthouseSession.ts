/**
 * LighthouseSession — one practice session, as pure logic. No scene access.
 *
 * Owns: the session phase (waiting → running → missed → card), and wires the existing,
 * unit-tested Core classes together: YawTracker (midline + turn range), DwellSelector
 * (look-and-hold), CueLadder (chime → anchor → beam), ScanScore (left/right counts, card
 * lines) and TargetLayout (seeded star/distractor layout). It does not reimplement any of them.
 * Must not: touch SceneObjects, audio or UI. LighthouseMain feeds it head pose + target
 * positions each frame and turns the returned events into visuals and sound.
 */
import { YawTracker, yawFromForward } from "./Core/YawTracker";
import { DwellSelector, angleBetweenDeg, Vec3 } from "./Core/DwellSelector";
import { CueLadder, CueUpdate } from "./Core/CueLadder";
import { ScanScore, SessionSummary, summaryLines } from "./Core/ScanScore";
import { makeLayout, LEVELS, LayoutItem } from "./Core/TargetLayout";

export type Phase = "waiting" | "running" | "missed" | "card";

export interface SessionSettings {
  level: string;
  seed: number;
  timeLimitSec: number;
  missedPulseSec: number;
  /** Seconds of steady aim before the gold focus ring appears (so it does not flicker while scanning). */
  focusShowSec: number;
}

export interface AimTarget {
  id: string;
  pos: Vec3;
}

export interface SessionFrame {
  /** Target the head is resting on, if any. */
  focusId: string | null;
  /** 0..1 fill of the focus ring. */
  progress: number;
  /** True once the head has rested on the focus long enough to show the ring. */
  showFocus: boolean;
  /** Set on the frame a look-and-hold completes ("start", a star id, "again" or "level"). */
  selectedId: string | null;
  /** Star found this frame (also in selectedId). */
  foundStar: LayoutItem | null;
  /** Cue ladder output while running. */
  cue: CueUpdate | null;
  /** True on the frame the running phase ends. */
  ended: boolean;
  /** True on the frame the card should appear. */
  cardReady: boolean;
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export class LighthouseSession {
  readonly settings: SessionSettings;
  readonly layout: LayoutItem[];
  readonly stars: LayoutItem[];
  readonly previous: SessionSummary | null;

  phase: Phase = "waiting";
  readonly yaw = new YawTracker();
  readonly dwell = new DwellSelector();
  readonly cues = new CueLadder();
  readonly score: ScanScore;

  elapsedSec = 0;
  missedSec = 0;
  /** Midline yaw (raw degrees) set when Start completes. */
  midlineDeg = 0;
  readonly found = new Set<string>();
  summary: SessionSummary | null = null;

  constructor(settings: SessionSettings, previous: SessionSummary | null = null) {
    this.settings = settings;
    this.previous = previous;
    const levelCfg = LEVELS[settings.level] ?? LEVELS.Standard;
    this.layout = makeLayout({ ...levelCfg, seed: settings.seed });
    this.stars = this.layout.filter((i) => i.kind === "star");
    const totalL = this.stars.filter((s) => s.side === "L").length;
    this.score = new ScanScore(totalL, this.stars.length - totalL);
  }

  /** Raw head yaw (world) from a look direction. */
  static rawYaw(look: Vec3): number {
    return yawFromForward(look.x, look.z);
  }

  /**
   * Start the session. The midline is the direction from the head to the table centre, from
   * positions, not the head's yaw at this moment (a head drifting right still gets the right split).
   */
  begin(headPos: Vec3, tableCentre: Vec3): void {
    const d = sub(tableCentre, headPos);
    this.midlineDeg = yawFromForward(d.x, d.z);
    this.yaw.setMidline(this.midlineDeg);
    this.cues.reset(false);
    this.dwell.reset();
    this.elapsedSec = 0;
    this.phase = "running";
  }

  leftStarsRemaining(): number {
    return this.stars.filter((s) => s.side === "L" && !this.found.has(s.id)).length;
  }

  unfoundStars(): LayoutItem[] {
    return this.stars.filter((s) => !this.found.has(s.id));
  }

  /** Card lines: the Core summary lines plus a comparison with the previous session in this run. */
  cardLines(): string[] {
    if (!this.summary) return [];
    const lines = summaryLines(this.summary);
    if (this.previous) lines.push(`Last time: Left ${this.previous.foundL}/${this.previous.totalL}`);
    return lines;
  }

  /**
   * Feed one frame. `targets` are the selectable things for the current phase:
   * waiting → the Start ring; running → star positions (found ones are filtered here);
   * card → the Again / Level buttons. Distractors are never passed in.
   */
  update(dt: number, headPos: Vec3, headLook: Vec3, targets: AimTarget[]): SessionFrame {
    const out: SessionFrame = {
      focusId: null,
      progress: 0,
      showFocus: false,
      selectedId: null,
      foundStar: null,
      cue: null,
      ended: false,
      cardReady: false,
    };

    if (this.phase === "running") {
      this.elapsedSec += dt;
      this.yaw.update(LighthouseSession.rawYaw(headLook), dt);
    } else if (this.phase === "missed") {
      this.missedSec += dt;
      if (this.missedSec >= this.settings.missedPulseSec) {
        this.phase = "card";
        out.cardReady = true;
      }
      return out;
    }

    const live = this.phase === "running" ? targets.filter((t) => !this.found.has(t.id)) : targets;
    const candidates = live.map((t) => ({ id: t.id, angleDeg: angleBetweenDeg(headLook, sub(t.pos, headPos)) }));
    const st = this.dwell.update(dt, candidates);
    out.focusId = st.focusedId;
    out.progress = st.progress;
    out.showFocus = st.focusedId !== null && st.progress * this.dwell.dwellSec >= this.settings.focusShowSec;
    out.selectedId = st.selectedId;

    if (this.phase === "running") {
      if (st.selectedId) {
        const star = this.stars.find((s) => s.id === st.selectedId) ?? null;
        if (star && this.score.record(star.id, star.side, this.elapsedSec)) {
          this.found.add(star.id);
          out.foundStar = star;
        }
      }
      out.cue = this.cues.update(dt, this.yaw.yawDeg, this.leftStarsRemaining() > 0);

      const allFound = this.found.size >= this.stars.length;
      if (allFound || this.elapsedSec >= this.settings.timeLimitSec) {
        this.finish();
        out.ended = true;
        if ((this.phase as Phase) === "card") out.cardReady = true;
      }
    }
    return out;
  }

  /** End the running phase now (time up or all found). */
  finish(): void {
    const duration = Math.min(this.elapsedSec, this.settings.timeLimitSec);
    this.summary = this.score.summarize(duration, this.yaw.minYawDeg, this.yaw.maxYawDeg, this.cues.levelReached);
    this.dwell.reset();
    this.missedSec = 0;
    this.phase = this.found.size < this.stars.length ? "missed" : "card";
  }

  /** Switch to taking button input on the card. */
  resetDwell(): void {
    this.dwell.reset();
  }
}
