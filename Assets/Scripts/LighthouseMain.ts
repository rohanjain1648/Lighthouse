/**
 * LighthouseMain — orchestration for the Lighthouse practice Lens. Reads like a table:
 * head pose in → LighthouseSession (pure logic over the Core classes) → visuals, sound, UI out.
 *
 * Owns: the session lifecycle (waiting → running → missed → card → again/level), the head
 * source (the camera, or a test head pose set by LEAF scenarios), and placement of the
 * prompt. Expects every reference below wired by the scene bootstrap.
 * Must not: author text (UI modules do), build geometry (LighthouseTargets/Shapes do), or
 * reimplement Core logic.
 *
 * Test settings: `testTimeLimitSec` (0 = off) shortens the session for LEAF without changing
 * the 3-minute `timeLimitSec`; `setTestHead()` lets a scenario aim the head, since LEAF can't
 * move the preview camera. Both are off unless a test sets them.
 */
import { LighthouseSession, AimTarget, SessionSettings } from "./LighthouseSession";
import { SessionSummary } from "./Core/ScanScore";
import { LEVELS } from "./Core/TargetLayout";
import { LighthouseStandIn } from "./LighthouseStandIn";
import { LighthouseTargets } from "./LighthouseTargets";
import { LighthouseStartRing } from "./LighthouseStartRing";
import { LighthouseFocusRing } from "./LighthouseFocusRing";
import { LighthouseAudio } from "./LighthouseAudio";
import { LighthousePromptUI } from "./LighthousePromptUI";
import { LighthouseChevron } from "./LighthouseChevron";
import { LighthouseCues } from "./LighthouseCues";
import { LighthouseCard, CardButtonId } from "./LighthouseCard";

const LEVEL_ORDER = ["Gentle", "Standard", "Busy"];

/** Rotation whose +Z faces from `from` toward `to` (used to turn panels toward the head). */
export function faceToward(from: vec3, to: vec3): quat {
  const d = to.sub(from).normalize();
  const yaw = Math.atan2(d.x, d.z);
  const pitch = -Math.asin(Math.max(-1, Math.min(1, d.y)));
  return quat.angleAxis(yaw, vec3.up()).multiply(quat.angleAxis(pitch, vec3.right()));
}

/** Head rotation (camera looks down local -Z) from a look direction. */
export function rotFromLook(look: vec3): quat {
  const l = look.normalize();
  const yaw = Math.atan2(-l.x, -l.z);
  const pitch = Math.asin(Math.max(-1, Math.min(1, l.y)));
  return quat.angleAxis(yaw, vec3.up()).multiply(quat.angleAxis(pitch, vec3.right()));
}

@component
export class LighthouseMain extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">LighthouseMain – session orchestration</span>')
  @ui.separator
  @ui.group_start("References")
  @input
  @hint("Stand-in table controller (StandIn_Table)")
  standIn!: LighthouseStandIn;
  @input
  @hint("Stars / distractors / dots (Targets)")
  targets!: LighthouseTargets;
  @input
  @hint("The Start ring (StartRing)")
  startRing!: LighthouseStartRing;
  @input
  @hint("Look-and-hold focus ring (FocusRing)")
  focusRing!: LighthouseFocusRing;
  @input
  @hint("Spatial SFX player (Audio)")
  audioPlayer!: LighthouseAudio;
  @input
  @hint("Pre-start instruction line (Prompt)")
  prompt!: LighthousePromptUI;
  @input
  @hint("Out-of-view pointer (Chevron)")
  chevron!: LighthouseChevron;
  @input
  @allowUndefined
  @hint("Anchor bar + beam (Cues)")
  cues!: LighthouseCues;
  @input
  @hint("End-of-session result card (Card)")
  card!: LighthouseCard;
  @ui.group_end

  @ui.separator
  @ui.group_start("Settings")
  @input
  @hint("Starting level")
  @widget(new ComboBoxWidget([new ComboBoxItem("Gentle", "Gentle"), new ComboBoxItem("Standard", "Standard"), new ComboBoxItem("Busy", "Busy")]))
  level: string = "Standard";

  @input
  @hint("Session time limit, seconds (brief: 3 minutes for every level)")
  @widget(new SliderWidget(30, 600, 10))
  timeLimitSec: number = 180;

  @input
  @hint("Layout seed for the first session; Again uses a new seed")
  firstSeed: number = 1;

  @input
  @hint("How long missed stars pulse before the card, seconds")
  @widget(new SliderWidget(1, 6, 0.5))
  missedPulseSec: number = 3;

  @input
  @hint("Head rests this long on a target before the gold ring shows, seconds")
  @widget(new SliderWidget(0, 0.5, 0.05))
  focusShowSec: number = 0.15;

  @input
  @hint("Repeat the attention tone while something is out of view, seconds")
  @widget(new SliderWidget(1, 10, 0.5))
  attentionRepeatSec: number = 3;
  @ui.group_end

  @ui.separator
  @ui.group_start("Test settings")
  @input
  @hint("LEAF only: overrides the time limit when > 0. Leave 0 in the Lens.")
  testTimeLimitSec: number = 0;
  @ui.group_end

  session: LighthouseSession | null = null;
  /** Cue events this session, with session time (s). Read by LEAF scenarios. */
  cueLog: { event: string; t: number; level: number }[] = [];
  readonly history: SessionSummary[] = [];
  seed = 1;
  /** Ring centre in table space: 95 cm out from the head (30 near-edge + 65), on the midline. */
  readonly ringV = 65;
  /** Card centre in table space: on the midline, 100 cm from the head (30 + 70), at eye height. */
  readonly cardV = 70;
  /** Seconds the card has been up (the chevron points to it if it is not in view after 3 s). */
  cardSec = 0;

  private testHeadPos: vec3 | null = null;
  private testHeadLook: vec3 | null = null;
  private attentionTimer = 0;
  private chevronWasShown = false;

  onAwake() {
    const missing: string[] = [];
    if (isNull(this.standIn)) missing.push("standIn");
    if (isNull(this.targets)) missing.push("targets");
    if (isNull(this.startRing)) missing.push("startRing");
    if (isNull(this.focusRing)) missing.push("focusRing");
    if (isNull(this.audioPlayer)) missing.push("audioPlayer");
    if (isNull(this.prompt)) missing.push("prompt");
    if (isNull(this.chevron)) missing.push("chevron");
    if (isNull(this.card)) missing.push("card");
    if (missing.length) {
      print("LighthouseMain: @input not wired: " + missing.join(", "));
      return;
    }
    this.seed = this.firstSeed;
    // Main sits on the root, so it wakes before its child components: call into them only
    // once every component is awake (OnStart).
    this.createEvent("OnStartEvent").bind(() => {
      this.prompt.hide();
      this.startRing.getSceneObject().enabled = false;
      this.startRing.onPinched.add(() => {
        if (this.session && this.session.phase === "waiting") this.doStart();
      });
      this.card.onPinched.add((id) => {
        if (this.session && this.session.phase === "card") this.chooseButton(id);
      });
      this.standIn.whenPlaced(() => this.newSession());
      this.createEvent("UpdateEvent").bind(() => this.tick(getDeltaTime()));
    });
  }

  // ---------- head source ----------

  headPos(): vec3 {
    return this.testHeadPos ?? this.standIn.headPosition();
  }

  headLook(): vec3 {
    return this.testHeadLook ?? this.standIn.headLook();
  }

  /** LEAF: aim the head (position, look direction). */
  setTestHead(pos: vec3, look: vec3): void {
    this.testHeadPos = pos;
    this.testHeadLook = look.normalize();
  }

  /** LEAF: aim the head at a world point from the current head position. */
  aimAt(worldPoint: vec3): void {
    const p = this.headPos();
    this.setTestHead(p, worldPoint.sub(p));
  }

  /** LEAF: aim at a yaw relative to the session midline (negative = left), level, at eye height. */
  aimYaw(relDeg: number, pitchDeg: number = -20): void {
    const mid = this.session ? this.session.midlineDeg : 0;
    const yaw = ((mid + relDeg) * Math.PI) / 180;
    const pitch = (pitchDeg * Math.PI) / 180;
    // yawFromForward(fx, fz) = atan2(fx, -fz): look = (sin yaw, *, -cos yaw)
    const look = new vec3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    this.setTestHead(this.headPos(), look);
  }

  clearTestHead(): void {
    this.testHeadPos = null;
    this.testHeadLook = null;
  }

  // ---------- session lifecycle ----------

  get phase(): string {
    return this.session ? this.session.phase : "none";
  }

  /** Start ring world position. */
  ringWorldPos(): vec3 {
    return this.startRing.getSceneObject().getTransform().getWorldPosition();
  }

  starWorldPos(id: string): vec3 {
    const s = this.session ? this.session.layout.find((i) => i.id === id) : undefined;
    return s ? this.targets.worldPos(s) : vec3.zero();
  }

  /** Begin a fresh session at the Start ring (also used by Again / Level and by tests). */
  newSession(): void {
    const settings: SessionSettings = {
      level: LEVELS[this.level] ? this.level : "Standard",
      seed: this.seed,
      timeLimitSec: this.testTimeLimitSec > 0 ? this.testTimeLimitSec : this.timeLimitSec,
      missedPulseSec: this.missedPulseSec,
      focusShowSec: this.focusShowSec,
    };
    const prev = this.history.length ? this.history[this.history.length - 1] : null;
    this.session = new LighthouseSession(settings, prev);
    this.targets.build(this.session.layout);
    this.focusRing.hide();
    this.chevron.hide();
    this.card.hide();
    this.chevronWasShown = false;
    this.startRing.getSceneObject().getTransform().setLocalPosition(new vec3(0, 0.4, -this.ringV));
    this.startRing.reset();
    this.placePrompt();
    this.prompt.show();
    this.onNewSession();
  }

  private placePrompt(): void {
    const pos = this.standIn.tablePoint(0, this.ringV + 15, 14);
    const t = this.prompt.getSceneObject().getTransform();
    t.setWorldPosition(pos);
    t.setWorldRotation(faceToward(pos, this.headPos()));
  }

  private doStart(): void {
    const s = this.session!;
    s.begin(this.headPos(), this.standIn.centre());
    this.startRing.complete();
    this.audioPlayer.playAt("StartChime", this.ringWorldPos());
    this.prompt.hide();
    this.chevron.hide();
    this.targets.fadeIn();
    this.onStarted();
  }

  // ---------- frame ----------

  private tick(dt: number): void {
    const s = this.session;
    if (!s || dt <= 0) return;
    const head = this.headPos();
    const look = this.headLook();

    if (s.phase === "waiting") {
      const ring = this.ringWorldPos();
      const f = s.update(dt, head, look, [{ id: "start", pos: ring }]);
      this.startRing.setProgress(f.showFocus ? f.progress : 0);
      this.updateChevron(head, look, ring, dt);
      if (f.selectedId === "start") this.doStart();
      return;
    }

    if (s.phase === "running") {
      const aims: AimTarget[] = s.stars.map((st) => ({ id: st.id, pos: this.targets.worldPos(st) }));
      const f = s.update(dt, head, look, aims);
      if (f.showFocus && f.focusId) {
        const st = s.stars.find((x) => x.id === f.focusId)!;
        const lift = st.surface === "table" ? new vec3(0, 0.15, 0) : this.targets.worldRot(st).multiplyVec3(new vec3(0, 0, 0.15));
        this.focusRing.showAt(this.targets.worldPos(st).add(lift), this.targets.worldRot(st), this.targets.starSizeCm * 1.9, f.progress);
      } else {
        this.focusRing.hide();
      }
      if (f.foundStar) {
        this.focusRing.hide();
        this.targets.pop(f.foundStar.id);
        this.audioPlayer.playAt("StarChime", this.targets.worldPos(f.foundStar));
      }
      if (f.cue) this.onCue(f.cue.event, f.cue.level, dt);
      if (this.hasCues()) this.cues.tick(dt, head, s.midlineDeg);
      if (f.ended) this.onEnded(f.cardReady);
      return;
    }

    if (s.phase === "missed") {
      const f = s.update(dt, head, look, []);
      if (f.cardReady) this.onCardReady();
      return;
    }

    if (s.phase === "card") this.tickCard(dt, head, look);
  }

  private updateChevron(head: vec3, look: vec3, target: vec3, dt: number): void {
    const out = this.chevron.pointTo(head, rotFromLook(look), target, dt);
    if (out) {
      this.attentionTimer -= dt;
      if (!this.chevronWasShown || this.attentionTimer <= 0) {
        this.audioPlayer.playAt("AttentionTone", target, 0.7);
        this.attentionTimer = this.attentionRepeatSec;
      }
    }
    this.chevronWasShown = out;
  }

  private onEnded(cardNow: boolean): void {
    const s = this.session!;
    this.focusRing.hide();
    if (this.hasCues()) this.cues.hideAll();
    this.history.push(s.summary!);
    if (s.phase === "missed") {
      const missed = s.unfoundStars();
      this.targets.pulse(missed.map((m) => m.id));
      missed.forEach((m, i) => {
        if (i < 8) this.audioPlayer.playAt("MissedTone", this.targets.worldPos(m), 0.6);
      });
    }
    if (cardNow) this.onCardReady();
  }

  // ---------- hooks extended by later layers ----------

  private hasCues(): boolean {
    return !isNull(this.cues) && this.cues !== undefined;
  }

  protected onNewSession(): void {
    this.cueLog = [];
    if (this.hasCues()) this.cues.hideAll();
  }

  protected onStarted(): void {}

  /** Current head yaw relative to the midline (negative = left), degrees. */
  headYawRel(): number {
    return this.session ? this.session.yaw.yawDeg : 0;
  }

  protected onCue(event: string | null, level: number, _dt: number): void {
    if (!event) return;
    const s = this.session!;
    this.cueLog.push({ event, t: s.elapsedSec, level });
    if (event === "chime") this.audioPlayer.playAt("CueChime", this.standIn.tablePoint(-100, 45, 10));
    if (this.hasCues()) this.cues.setLevel(level, this.headYawRel());
  }

  /** World position of the card centre: midline, above the far half of the table, eye height. */
  cardWorldPos(): vec3 {
    return this.standIn.tablePoint(0, this.cardV, this.standIn.belowEyeCm);
  }

  private onCardReady(): void {
    const s = this.session!;
    this.targets.fadeOut();
    this.focusRing.hide();
    const pos = this.cardWorldPos();
    const t = this.card.getSceneObject().getTransform();
    t.setWorldPosition(pos);
    // Face the head, but keep the card upright and square to the midline (not where the head points).
    t.setWorldRotation(faceToward(pos, this.standIn.tablePoint(0, -this.standIn.nearEdgeCm, this.standIn.belowEyeCm)));
    this.card.show(`${s.settings.level} session`, s.cardLines());
    s.resetDwell();
    this.cardSec = 0;
    this.chevronWasShown = false;
  }

  private tickCard(dt: number, head: vec3, look: vec3): void {
    const s = this.session!;
    this.cardSec += dt;
    const aims: AimTarget[] = [
      { id: "again", pos: this.card.buttonWorldPos("again") },
      { id: "level", pos: this.card.buttonWorldPos("level") },
    ];
    const f = s.update(dt, head, look, aims);
    this.card.setProgress(f.showFocus ? (f.focusId as CardButtonId) : null, f.progress);
    if (this.cardSec >= 3) this.updateChevron(head, look, this.cardWorldPos(), dt);
    if (f.selectedId === "again" || f.selectedId === "level") this.chooseButton(f.selectedId);
  }

  /** Again or Level chosen on the card (look-and-hold or pinch). */
  chooseButton(id: CardButtonId): void {
    this.audioPlayer.playAt("ButtonConfirm", this.card.buttonWorldPos(id));
    if (id === "again") this.again();
    else this.nextLevel();
  }

  /** LEAF / buttons: same level, new layout. */
  again(): void {
    this.seed += 1;
    this.newSession();
  }

  /** LEAF / buttons: next level (Gentle → Standard → Busy), new layout. */
  nextLevel(): void {
    const i = LEVEL_ORDER.indexOf(this.level);
    this.level = LEVEL_ORDER[(i + 1) % LEVEL_ORDER.length];
    this.seed += 1;
    this.newSession();
  }
}
