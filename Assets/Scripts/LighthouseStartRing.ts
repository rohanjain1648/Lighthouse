/**
 * LighthouseStartRing — the big glowing ring lying flat on the table that starts a session.
 *
 * Owns: the ring visual (glow halo + bright ring + gold fill arc), its completion flash, and a
 * SIK Interactable + collider so a right-hand pinch (or mouse click in the preview) also starts.
 * Look-and-hold is decided by LighthouseSession; this component only shows the fill.
 * Expects: authored on `StartRing` under `StandIn_Table`, laid flat; `baseMaterial` (unlit).
 * Emits: `onPinched`. Must not: start the session itself.
 */
import { Interactable } from "SpectaclesInteractionKit.lspkg/Components/Interaction/Interactable/Interactable";
import { InteractorInputType } from "SpectaclesInteractionKit.lspkg/Core/Interactor/Interactor";
import Event, { PublicApi } from "SpectaclesInteractionKit.lspkg/Utils/Event";
import { arc, disc } from "./LighthouseShapes";
import { makeShape, setBrightness, Shape as DrawShape, easeOut } from "./LighthouseDraw";

@component
export class LighthouseStartRing extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">LighthouseStartRing – look at it (or pinch) to begin</span>')
  @ui.separator
  @ui.group_start("References")
  @input
  @hint("Unlit material cloned for the ring")
  baseMaterial!: Material;
  @ui.group_end

  @ui.group_start("Settings")
  @input
  @hint("Ring diameter, cm (brief default: about 20 cm)")
  @widget(new SliderWidget(10, 40, 1))
  diameterCm: number = 20;

  @input("vec4", "{0.55, 0.9, 1.0, 1.0}")
  @hint("Glow colour of the ring")
  @widget(new ColorWidget())
  glowColor: vec4 = new vec4(0.55, 0.9, 1.0, 1.0);

  @input("vec4", "{1.0, 0.82, 0.3, 1.0}")
  @hint("Colour of the fill as the look-and-hold completes")
  @widget(new ColorWidget())
  fillColor: vec4 = new vec4(1.0, 0.82, 0.3, 1.0);
  @ui.group_end

  private halo!: DrawShape;
  private ring!: DrawShape;
  private fill!: DrawShape;
  private centreDot!: DrawShape;
  private visualRoot!: SceneObject;
  private interactable: Interactable | null = null;
  private t = 0;
  private flashT = -1;
  private _onPinched = new Event<void>();
  get onPinched(): PublicApi<void> {
    return this._onPinched.publicApi();
  }

  onAwake() {
    const d = this.diameterCm;
    this.visualRoot = global.scene.createSceneObject("RingVisual");
    this.visualRoot.setParent(this.getSceneObject());
    this.halo = makeShape(this.visualRoot, "Halo", arc(d * 1.0, d * 1.35, 1), this.baseMaterial, this.glowColor);
    this.ring = makeShape(this.visualRoot, "Ring", arc(d * 0.82, d, 1), this.baseMaterial, this.glowColor, new vec3(0, 0, 0.05));
    this.fill = makeShape(this.visualRoot, "Fill", arc(d * 0.82, d, 0), this.baseMaterial, this.fillColor, new vec3(0, 0, 0.1));
    this.centreDot = makeShape(this.visualRoot, "Centre", disc(d * 0.12), this.baseMaterial, this.glowColor, new vec3(0, 0, 0.05));

    // Pinch alternative (carers, or anyone who prefers it). Collider sits on this object.
    const collider = this.getSceneObject().createComponent("Physics.ColliderComponent") as ColliderComponent;
    const box = Shape.createBoxShape();
    box.size = new vec3(d * 1.3, d * 1.3, 6);
    collider.shape = box;
    this.interactable = this.getSceneObject().createComponent(Interactable.getTypeName()) as Interactable;
    this.interactable.onTriggerEnd.add((e) => {
      if (!this.getSceneObject().enabled) return;
      if (e.interactor && e.interactor.inputType === InteractorInputType.LeftHand) return; // right hand / mouse only
      this._onPinched.invoke();
    });

    this.createEvent("UpdateEvent").bind(() => this.tick(getDeltaTime()));
  }

  /** Show the ring at rest (before start). */
  reset(): void {
    this.getSceneObject().enabled = true;
    this.flashT = -1;
    this.setProgress(0);
    this.visualRoot.getTransform().setLocalScale(vec3.one());
  }

  setProgress(p: number): void {
    this.fill.rmv.mesh = arc(this.diameterCm * 0.82, this.diameterCm, p);
  }

  /** Ring completes: it fills, flashes, then hides itself. */
  complete(): void {
    this.setProgress(1);
    this.flashT = 0;
  }

  private tick(dt: number): void {
    this.t += dt;
    if (this.flashT >= 0) {
      this.flashT += dt;
      const k = this.flashT / 0.6;
      const s = 1 + 0.25 * easeOut(k);
      this.visualRoot.getTransform().setLocalScale(new vec3(s, s, 1));
      const b = 1 - easeOut(k);
      for (const sh of [this.halo, this.ring, this.fill, this.centreDot]) setBrightness(sh, b * 1.4);
      if (k >= 1) {
        this.flashT = -1;
        this.getSceneObject().enabled = false;
      }
      return;
    }
    // Gentle breathing glow so the ring reads as "alive" on the see-through display.
    const g = 0.75 + 0.25 * Math.sin(this.t * 2.4);
    setBrightness(this.halo, g * 0.45);
    setBrightness(this.ring, 0.8 + 0.2 * g);
    setBrightness(this.centreDot, 0.6 * g);
    setBrightness(this.fill, 1);
  }
}
