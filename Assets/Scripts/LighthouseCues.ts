/**
 * LighthouseCues — the visible rungs of the cue ladder: the amber anchor bar on the table's
 * left edge (level 2) and the lighthouse beam sweeping left from the head (level 3).
 * The level 1 chime is a sound; LighthouseMain plays it from the far left.
 *
 * Owns: the anchor bar and the beam (runtime-built flat shapes), their fade in/out and the
 * beam sweep. `setLevel(level)` says which rungs show; `tick(...)` animates them.
 * Expects: authored on `Cues` under `StandIn_Table` (table space); `baseMaterial` (unlit).
 * Must not: decide when cues fire (Core CueLadder does, via LighthouseSession).
 */
import { wedge } from "./LighthouseShapes";
import { makeShape, setBrightness, Shape, easeOut, FLAT_ON_TABLE } from "./LighthouseDraw";

@component
export class LighthouseCues extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">LighthouseCues – anchor bar and beam</span>')
  @ui.separator
  @ui.group_start("References")
  @input
  @hint("Unlit material cloned for the anchor and beam")
  baseMaterial!: Material;
  @ui.group_end

  @ui.group_start("Settings")
  @input("vec4", "{1.0, 0.62, 0.15, 1.0}")
  @hint("Anchor bar colour (amber)")
  @widget(new ColorWidget())
  anchorColor: vec4 = new vec4(1.0, 0.62, 0.15, 1.0);

  @input("vec4", "{1.0, 0.9, 0.6, 1.0}")
  @hint("Beam colour")
  @widget(new ColorWidget())
  beamColor: vec4 = new vec4(1.0, 0.9, 0.6, 1.0);

  @input
  @hint("Beam starts this far below the eyes so it is not seen edge-on, cm")
  @widget(new SliderWidget(5, 40, 1))
  beamDropCm: number = 22;

  @input
  @hint("Beam length, cm")
  @widget(new SliderWidget(40, 160, 1))
  beamLengthCm: number = 95;

  @input
  @hint("How far left the beam sweeps, degrees from the midline")
  @widget(new SliderWidget(30, 90, 1))
  beamSweepToDeg: number = 70;

  @input
  @hint("Seconds for one beam sweep")
  @widget(new SliderWidget(0.5, 6, 0.1))
  beamSweepSec: number = 2.5;
  @ui.group_end

  private anchor!: Shape;
  private beam!: Shape;
  private beamRoot!: SceneObject;
  private level = 0;
  private anchorK = 0;
  private beamK = 0;
  private sweepT = 0;
  private sweepFromDeg = 0;

  onAwake() {
    const root = this.getSceneObject();
    // Anchor: a thin amber strip lying on the table's left edge, full depth.
    const strip = global.scene.createSceneObject("AnchorBar");
    strip.setParent(root);
    strip.getTransform().setLocalPosition(new vec3(-77, 0.35, -45));
    strip.getTransform().setLocalRotation(FLAT_ON_TABLE);
    this.anchor = makeShape(strip, "AnchorShape", this.stripMesh(4, 88), this.baseMaterial, this.anchorColor);
    // Beam: a wedge whose apex follows the head (world placed each frame).
    this.beamRoot = global.scene.createSceneObject("Beam");
    this.beamRoot.setParent(root);
    this.beam = makeShape(this.beamRoot, "BeamShape", wedge(this.beamLengthCm, 26), this.baseMaterial, this.beamColor);
    this.anchor.obj.enabled = false;
    this.beam.obj.enabled = false;
  }

  private stripMesh(w: number, h: number): RenderMesh {
    const mb = new MeshBuilder([
      { name: "position", components: 3 },
      { name: "normal", components: 3 },
      { name: "texture0", components: 2 },
    ]);
    mb.topology = MeshTopology.Triangles;
    mb.indexType = MeshIndexType.UInt16;
    const x = w / 2;
    const y = h / 2;
    mb.appendVerticesInterleaved([-x, -y, 0, 0, 0, 1, 0, 0, x, -y, 0, 0, 0, 1, 1, 0, x, y, 0, 0, 0, 1, 1, 1, -x, y, 0, 0, 0, 1, 0, 1]);
    mb.appendIndices([0, 1, 2, 0, 2, 3]);
    mb.updateMesh();
    return mb.getMesh();
  }

  get anchorShown(): boolean {
    return this.anchor.obj.enabled;
  }

  get beamShown(): boolean {
    return this.beam.obj.enabled;
  }

  get currentLevel(): number {
    return this.level;
  }

  /** 0 = nothing, 2+ = anchor, 3 = beam. `headYawRelDeg` starts the sweep where the head points. */
  setLevel(level: number, headYawRelDeg: number = 0): void {
    if (level >= 3 && this.level < 3) {
      this.sweepT = 0;
      this.sweepFromDeg = Math.max(-this.beamSweepToDeg + 10, Math.min(40, headYawRelDeg));
    }
    this.level = level;
  }

  /** Hide everything at once (session end / new session). */
  hideAll(): void {
    this.level = 0;
    this.anchorK = 0;
    this.beamK = 0;
    this.anchor.obj.enabled = false;
    this.beam.obj.enabled = false;
  }

  /** Animate. `midlineDeg` is the session midline as raw yaw (yawFromForward convention). */
  tick(dt: number, headPos: vec3, midlineDeg: number): void {
    const step = dt / 0.35;
    this.anchorK = Math.max(0, Math.min(1, this.anchorK + (this.level >= 2 ? step : -step)));
    this.beamK = Math.max(0, Math.min(1, this.beamK + (this.level >= 3 ? step : -step)));

    this.anchor.obj.enabled = this.anchorK > 0;
    if (this.anchorK > 0) {
      const t = getTime();
      setBrightness(this.anchor, easeOut(this.anchorK) * (0.8 + 0.2 * Math.sin(t * 3)));
    }

    this.beam.obj.enabled = this.beamK > 0;
    if (this.beamK > 0) {
      this.sweepT += dt;
      const k = (this.sweepT % this.beamSweepSec) / this.beamSweepSec;
      const rel = this.sweepFromDeg + (-this.beamSweepToDeg - this.sweepFromDeg) * easeOut(k);
      // yawFromForward(fx, fz) = atan2(fx, -fz) → direction (sin y, 0, -cos y).
      const y = ((midlineDeg + rel) * Math.PI) / 180;
      const yawQ = quat.angleAxis(Math.atan2(-Math.sin(y), Math.cos(y)), vec3.up());
      const pitchDown = quat.angleAxis((-15 * Math.PI) / 180, vec3.right());
      const t = this.beamRoot.getTransform();
      t.setWorldPosition(headPos.add(new vec3(0, -this.beamDropCm, 0)));
      t.setWorldRotation(yawQ.multiply(pitchDown).multiply(FLAT_ON_TABLE));
      // Brighter near the end of each sweep, so the eye follows it to the left.
      setBrightness(this.beam, easeOut(this.beamK) * (0.55 + 0.45 * k));
    }
  }
}
