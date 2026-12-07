/**
 * LighthouseStandIn — the PREVIEW STAND-IN for the real kitchen table.
 *
 * Owns: placing the authored `StandIn_Table` root once, on the first frame, from the head's
 * first forward direction (yaw only, so the table stays level). Table space: origin at the
 * middle of the near edge on the table top; x across (negative = left), local -Z away from
 * the person, +Y up. Wall items use y = height above the table top.
 * Expects: `headCamera` (the Camera Object). Children `TableTop` / `WallBand` are authored.
 * Must not: hold session state or know about stars. On real SPECS this would be replaced by
 * a carer marking the table edges once with a pinch (out of scope for this build).
 */
@component
export class LighthouseStandIn extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">LighthouseStandIn – virtual table for the preview</span>')
  @ui.separator
  @input
  @hint("The Camera Object; its first forward direction sets where the table goes")
  headCamera!: SceneObject;

  @ui.group_start("Settings")
  @input
  @hint("Distance from the head to the table's near edge, cm (brief: about 30 cm in front of the chest)")
  @widget(new SliderWidget(10, 80, 1))
  nearEdgeCm: number = 30;

  @input
  @hint("How far the table top sits below eye height, cm")
  @widget(new SliderWidget(20, 80, 1))
  belowEyeCm: number = 45;
  @ui.group_end

  readonly tableWidthCm = 160;
  readonly tableDepthCm = 90;

  private placed = false;
  private placedCallbacks: (() => void)[] = [];

  onAwake() {
    if (isNull(this.headCamera)) {
      print("LighthouseStandIn: headCamera @input not wired.");
      return;
    }
    this.createEvent("UpdateEvent").bind(() => {
      if (!this.placed) this.place();
    });
  }

  get isPlaced(): boolean {
    return this.placed;
  }

  /** Run `cb` once the table has been placed (immediately if it already is). */
  whenPlaced(cb: () => void): void {
    if (this.placed) cb();
    else this.placedCallbacks.push(cb);
  }

  /** Head position in world space. */
  headPosition(): vec3 {
    return this.headCamera.getTransform().getWorldPosition();
  }

  /** Direction the head looks, world space (camera looks down its local -Z). */
  headLook(): vec3 {
    return this.headCamera.getTransform().getWorldRotation().multiplyVec3(new vec3(0, 0, -1));
  }

  /** Place the table from the head's current pose. */
  place(): void {
    const look = this.headLook();
    const flat = new vec3(look.x, 0, look.z);
    if (flat.length < 1e-3) return; // looking straight up/down: wait for a usable frame
    const dir = flat.normalize();
    const head = this.headPosition();
    const t = this.getSceneObject().getTransform();
    // Rotate the root about Y so its local -Z points along `dir`.
    const yaw = Math.atan2(-dir.x, -dir.z);
    t.setWorldRotation(quat.angleAxis(yaw, vec3.up()));
    t.setWorldPosition(head.add(dir.uniformScale(this.nearEdgeCm)).add(new vec3(0, -this.belowEyeCm, 0)));
    this.placed = true;
    const cbs = this.placedCallbacks;
    this.placedCallbacks = [];
    for (const cb of cbs) cb();
  }

  /** World position of a point on the table top: x across (cm, negative = left), v away from the near edge. */
  tablePoint(x: number, v: number, lift: number = 0): vec3 {
    return this.toWorld(new vec3(x, lift, -v));
  }

  /** World position of a point on the wall band face: x across, h above the table top. */
  wallPoint(x: number, h: number, standOff: number = 0.6): vec3 {
    return this.toWorld(new vec3(x, h, -(this.tableDepthCm + 1) + standOff));
  }

  /** Table-space local point → world. */
  toWorld(local: vec3): vec3 {
    const t = this.getSceneObject().getTransform();
    return t.getWorldPosition().add(t.getWorldRotation().multiplyVec3(local));
  }

  /** World rotation of the table root. */
  rotation(): quat {
    return this.getSceneObject().getTransform().getWorldRotation();
  }

  /** World position of the table centre (table top). */
  centre(): vec3 {
    return this.tablePoint(0, this.tableDepthCm / 2);
  }
}
