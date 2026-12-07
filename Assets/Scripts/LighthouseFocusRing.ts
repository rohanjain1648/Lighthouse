/**
 * LighthouseFocusRing — the thin gold ring that appears around whatever the head is resting on
 * (a star, the Start ring, or a card button), then fills as the look-and-hold completes.
 *
 * Owns: two shapes (dim full ring + bright fill arc) under its own SceneObject.
 * `showAt(worldPos, worldRot, diameter, progress)` places it; `hide()` hides it.
 * Expects: `baseMaterial` (unlit). Must not: decide what is focused (LighthouseSession does).
 */
import { arc } from "./LighthouseShapes";
import { makeShape, Shape } from "./LighthouseDraw";

@component
export class LighthouseFocusRing extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">LighthouseFocusRing – look-and-hold feedback</span>')
  @ui.separator
  @ui.group_start("References")
  @input
  @hint("Unlit material cloned for the ring")
  baseMaterial!: Material;
  @ui.group_end

  @ui.group_start("Settings")
  @input("vec4", "{1.0, 0.82, 0.3, 1.0}")
  @hint("Colour of the ring and its fill")
  @widget(new ColorWidget())
  ringColor: vec4 = new vec4(1.0, 0.82, 0.3, 1.0);
  @ui.group_end

  private track!: Shape;
  private fill!: Shape;
  private lastDiameter = -1;
  private visible = false;

  onAwake() {
    const root = this.getSceneObject();
    this.track = makeShape(root, "FocusTrack", arc(0.86, 1, 1), this.baseMaterial, this.ringColor);
    this.fill = makeShape(root, "FocusFill", arc(0.8, 1.06, 0), this.baseMaterial, this.ringColor, new vec3(0, 0, 0.05));
    this.hide();
  }

  get isVisible(): boolean {
    return this.visible;
  }

  showAt(worldPos: vec3, worldRot: quat, diameter: number, progress: number): void {
    const t = this.getSceneObject().getTransform();
    t.setWorldPosition(worldPos);
    t.setWorldRotation(worldRot);
    if (diameter !== this.lastDiameter) {
      t.setWorldScale(new vec3(diameter, diameter, 1));
      this.lastDiameter = diameter;
    }
    this.track.obj.enabled = true;
    this.fill.obj.enabled = true;
    this.track.mat.mainPass.baseColor = new vec4(this.ringColor.x * 0.45, this.ringColor.y * 0.45, this.ringColor.z * 0.45, 1);
    this.fill.rmv.mesh = arc(0.8, 1.06, progress);
    this.visible = true;
  }

  hide(): void {
    if (this.track) this.track.obj.enabled = false;
    if (this.fill) this.fill.obj.enabled = false;
    this.visible = false;
  }
}
