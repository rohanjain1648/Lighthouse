/**
 * LighthouseChevron — a small arrow at the edge of the view pointing to something that needs
 * attention but is out of view (the Start ring at the beginning, or the card).
 *
 * Owns: one chevron shape kept near the edge of the view (the only view-attached element, by
 * design in the brief). `pointTo(headPos, headRot, target)` shows/aims it, returns whether the
 * target is out of view. Expects `baseMaterial`. Must not: play sounds (Main plays the tone).
 */
import { chevron } from "./LighthouseShapes";
import { makeShape, setBrightness, Shape } from "./LighthouseDraw";

@component
export class LighthouseChevron extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">LighthouseChevron – points to things out of view</span>')
  @ui.separator
  @ui.group_start("References")
  @input
  @hint("Unlit material cloned for the chevron")
  baseMaterial!: Material;
  @ui.group_end

  @ui.group_start("Settings")
  @input
  @hint("A target further than this from the view centre counts as out of view, degrees")
  @widget(new SliderWidget(5, 30, 0.5))
  outOfViewDeg: number = 14;

  @input("vec4", "{1.0, 0.85, 0.4, 1.0}")
  @hint("Chevron colour")
  @widget(new ColorWidget())
  color: vec4 = new vec4(1.0, 0.85, 0.4, 1.0);
  @ui.group_end

  private shape!: Shape;
  private t = 0;
  private _shown = false;

  onAwake() {
    this.shape = makeShape(this.getSceneObject(), "Arrow", chevron(2.2), this.baseMaterial, this.color);
    this.hide();
  }

  get isShown(): boolean {
    return this._shown;
  }

  hide(): void {
    this.shape.obj.enabled = false;
    this._shown = false;
  }

  /** Returns true if the target is out of view (and the chevron is showing). */
  pointTo(headPos: vec3, headRot: quat, target: vec3, dt: number): boolean {
    const local = headRot.invert().multiplyVec3(target.sub(headPos));
    const len = local.length;
    const ang = len > 0 ? (Math.acos(Math.max(-1, Math.min(1, -local.z / len))) * 180) / Math.PI : 0;
    if (ang <= this.outOfViewDeg) {
      this.hide();
      return false;
    }
    let dx = local.x;
    let dy = local.y;
    const m = Math.hypot(dx, dy);
    if (m < 1e-4) {
      dx = -1;
      dy = 0;
    } else {
      dx /= m;
      dy /= m;
    }
    const dist = 60;
    const p = new vec3(dx * 12, dy * 8, -dist);
    const roll = quat.angleAxis(Math.atan2(dy, dx), vec3.forward());
    const t = this.getSceneObject().getTransform();
    t.setWorldPosition(headPos.add(headRot.multiplyVec3(p)));
    t.setWorldRotation(headRot.multiply(roll));
    this.t += dt;
    setBrightness(this.shape, 0.7 + 0.3 * Math.sin(this.t * 5));
    this.shape.obj.enabled = true;
    this._shown = true;
    return true;
  }
}
