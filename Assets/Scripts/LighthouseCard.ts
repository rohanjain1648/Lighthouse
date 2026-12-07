/**
 * LighthouseCard — the result card shown at the end of a session.
 *
 * UI module (UIKit BackPlate panel + one Text per line, left-aligned, light on dark-not-black,
 * thin amber anchor stripe on the card's left edge). Two big buttons: Again (left) and Level
 * (right). Each is a look-and-hold target (LighthouseSession decides the dwell; this view only
 * shows the fill) and also takes a right-hand pinch / mouse click through SIK.
 * Passive view: LighthouseMain places it and calls show()/hide()/setProgress().
 * Emits: `onPinched(id)` with "again" or "level". Must not: change session state itself.
 */
import { Interactable } from "SpectaclesInteractionKit.lspkg/Components/Interaction/Interactable/Interactable";
import { InteractorInputType } from "SpectaclesInteractionKit.lspkg/Core/Interactor/Interactor";
import Event, { PublicApi } from "SpectaclesInteractionKit.lspkg/Utils/Event";
import { BackPlate } from "SpectaclesUIKit.lspkg/Scripts/BackPlate";
import { rect } from "./LighthouseShapes";
import { makeShape, setBrightness, Shape as DrawShape } from "./LighthouseDraw";

export type CardButtonId = "again" | "level";

/** Text size for a line `lineCm` tall (matches LighthousePromptUI: 37.3 ≈ a 2.4 cm row). */
function sizeForLine(lineCm: number): number {
  return (37.3 / 2.4) * lineCm * 1.15;
}

interface ButtonView {
  id: CardButtonId;
  root: SceneObject;
  label: Text;
  fill: DrawShape;
  ring: DrawShape;
}

@component
export class LighthouseCard extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">LighthouseCard – end-of-session result card</span>')
  @ui.separator
  @ui.group_start("References")
  @input
  @hint("Unlit material cloned for the anchor stripe and button fills")
  baseMaterial!: Material;
  @ui.group_end

  @ui.group_start("Settings")
  @input
  @hint("Card width, cm (brief: about 36 cm so it fits the ~57 cm view at 100 cm)")
  @widget(new SliderWidget(24, 50, 1))
  widthCm: number = 36;

  @input
  @hint("Height of one text line, cm")
  @widget(new SliderWidget(1.5, 4, 0.1))
  lineCm: number = 2.6;

  @input
  @hint("Button width, cm (brief: at least 10 cm)")
  @widget(new SliderWidget(10, 18, 0.5))
  buttonWidthCm: number = 14;

  @input
  @hint("Button height, cm")
  @widget(new SliderWidget(4, 9, 0.5))
  buttonHeightCm: number = 6;

  @input("vec4", "{0.95, 0.95, 0.92, 1.0}")
  @hint("Text colour (keep light: the display is additive)")
  @widget(new ColorWidget())
  textColor: vec4 = new vec4(0.95, 0.95, 0.92, 1);

  @input("vec4", "{1.0, 0.62, 0.15, 1.0}")
  @hint("Anchor stripe colour (amber)")
  @widget(new ColorWidget())
  anchorColor: vec4 = new vec4(1.0, 0.62, 0.15, 1.0);

  @input("vec4", "{1.0, 0.82, 0.3, 1.0}")
  @hint("Button look-and-hold fill colour")
  @widget(new ColorWidget())
  fillColor: vec4 = new vec4(1.0, 0.82, 0.3, 1.0);
  @ui.group_end

  private static readonly MAX_LINES = 8;
  private static readonly PAD = 2;

  private plate!: BackPlate;
  private content!: SceneObject;
  private lineTexts: Text[] = [];
  private stripe!: DrawShape;
  private buttons: ButtonView[] = [];
  private lines: string[] = [];
  private heightCm = 30;
  private _onPinched = new Event<CardButtonId>();
  get onPinched(): PublicApi<CardButtonId> {
    return this._onPinched.publicApi();
  }

  onAwake() {
    this.sceneObject.createComponent("Component.Canvas");
    this.plate = this.sceneObject.createComponent(BackPlate.getTypeName()) as BackPlate;

    this.content = global.scene.createSceneObject("CardContent");
    this.content.setParent(this.sceneObject);
    this.content.getTransform().setLocalPosition(new vec3(0, 0, 0.6));

    for (let i = 0; i < LighthouseCard.MAX_LINES; i++) {
      const o = global.scene.createSceneObject("Line" + i);
      o.setParent(this.content);
      const t = o.createComponent("Component.Text") as Text;
      t.depthTest = true;
      t.textFill.color = this.textColor;
      t.horizontalAlignment = HorizontalAlignment.Left;
      t.verticalAlignment = VerticalAlignment.Center;
      t.horizontalOverflow = HorizontalOverflow.Overflow;
      t.verticalOverflow = VerticalOverflow.Overflow;
      t.text = "";
      this.lineTexts.push(t);
    }

    this.stripe = makeShape(this.content, "AnchorStripe", rect(0.8, 1), this.baseMaterial, this.anchorColor);
    this.buttons = [this.makeButton("again", "Again"), this.makeButton("level", "Level")];
    this.layout(6);
    this.sceneObject.enabled = false;
  }

  private makeButton(id: CardButtonId, label: string): ButtonView {
    const root = global.scene.createSceneObject("Button_" + label);
    root.setParent(this.content);
    const w = this.buttonWidthCm;
    const h = this.buttonHeightCm;

    const plateObj = global.scene.createSceneObject("ButtonPlate");
    plateObj.setParent(root);
    const bp = plateObj.createComponent(BackPlate.getTypeName()) as BackPlate;
    bp.size = new vec2(w, h);

    // Gold outline (a slightly larger rect behind the plate) so the button reads as a target.
    const ring = makeShape(root, "Outline", rect(w + 0.6, h + 0.6), this.baseMaterial, this.fillColor, new vec3(0, 0, -0.05));
    setBrightness(ring, 0.35);

    // Fill bar along the bottom of the button, grows left → right with the look-and-hold.
    const fill = makeShape(root, "Fill", rect(w - 1, 0.7), this.baseMaterial, this.fillColor, new vec3(0, -h / 2 + 0.9, 0.7));
    fill.obj.enabled = false;

    const labelObj = global.scene.createSceneObject("Label");
    labelObj.setParent(root);
    labelObj.getTransform().setLocalPosition(new vec3(0, 0.4, 0.7));
    const t = labelObj.createComponent("Component.Text") as Text;
    t.text = label;
    t.depthTest = true;
    t.size = sizeForLine(this.lineCm * 1.1);
    t.textFill.color = this.textColor;
    t.horizontalAlignment = HorizontalAlignment.Center;
    t.verticalAlignment = VerticalAlignment.Center;
    t.horizontalOverflow = HorizontalOverflow.Overflow;
    t.verticalOverflow = VerticalOverflow.Overflow;
    t.layoutRect = Rect.create(-w / 2, w / 2, -h / 2, h / 2);

    // Pinch / mouse click alternative.
    const collider = root.createComponent("Physics.ColliderComponent") as ColliderComponent;
    const box = Shape.createBoxShape();
    box.size = new vec3(w, h, 2);
    collider.shape = box;
    const inter = root.createComponent(Interactable.getTypeName()) as Interactable;
    inter.onTriggerEnd.add((e) => {
      if (!this.sceneObject.enabled) return;
      if (e.interactor && e.interactor.inputType === InteractorInputType.LeftHand) return; // right hand / mouse only
      this._onPinched.invoke(id);
    });

    return { id, root, label: t, fill, ring };
  }

  /** Lay out `n` text lines, the stripe, the buttons and the plate. */
  private layout(n: number): void {
    const P = LighthouseCard.PAD;
    const L = this.lineCm;
    const W = this.widthCm;
    const titleH = L * 1.3;
    const textH = titleH + (n - 1) * L;
    const H = P + textH + 1.5 + this.buttonHeightCm + P;
    this.heightCm = H;
    const top = H / 2;
    const left = -W / 2 + P + 0.6;
    const right = W / 2 - P;

    let y = top - P;
    for (let i = 0; i < this.lineTexts.length; i++) {
      const t = this.lineTexts[i];
      const h = i === 0 ? titleH : L;
      const cy = y - h / 2;
      t.getSceneObject().getTransform().setLocalPosition(new vec3(0, cy, 0));
      t.layoutRect = Rect.create(left, right, -h / 2, h / 2);
      t.size = sizeForLine(h);
      t.getSceneObject().enabled = i < n;
      y -= h;
    }

    const by = -H / 2 + P + this.buttonHeightCm / 2;
    const bx = (W - 2 * P) / 2 - this.buttonWidthCm / 2;
    this.buttons[0].root.getTransform().setLocalPosition(new vec3(-bx, by, 0));
    this.buttons[1].root.getTransform().setLocalPosition(new vec3(bx, by, 0));

    this.stripe.rmv.mesh = rect(0.8, H - 1.2);
    this.stripe.obj.getTransform().setLocalPosition(new vec3(-W / 2 + 0.9, 0, 0.05));
    this.plate.size = new vec2(W, H);
  }

  /** Show the card with a title and its lines (from LighthouseSession.cardLines()). */
  show(title: string, lines: string[]): void {
    const all = [title, ...lines].slice(0, LighthouseCard.MAX_LINES);
    this.lines = all;
    for (let i = 0; i < this.lineTexts.length; i++) this.lineTexts[i].text = i < all.length ? all[i] : "";
    this.layout(all.length);
    this.setProgress(null, 0);
    this.sceneObject.enabled = true;
  }

  hide(): void {
    this.sceneObject.enabled = false;
  }

  get isShown(): boolean {
    return this.sceneObject.enabled;
  }

  /** Lines currently on the card (title first). */
  get currentLines(): string[] {
    return this.lines.slice();
  }

  get height(): number {
    return this.heightCm;
  }

  /** World position of a button's centre (the look-and-hold target). */
  buttonWorldPos(id: CardButtonId): vec3 {
    const b = this.buttons.find((x) => x.id === id)!;
    return b.root.getTransform().getWorldPosition();
  }

  /** Button centre in card-local space (x < 0 is the card's left side). */
  buttonLocalPos(id: CardButtonId): vec3 {
    const b = this.buttons.find((x) => x.id === id)!;
    return b.root.getTransform().getLocalPosition();
  }

  /** Show the look-and-hold fill on one button (null = none). */
  setProgress(id: CardButtonId | null, p: number): void {
    const w = this.buttonWidthCm - 1;
    for (const b of this.buttons) {
      const on = b.id === id && p > 0;
      b.fill.obj.enabled = on;
      setBrightness(b.ring, on ? 1 : 0.35);
      if (on) {
        const k = Math.max(0.02, Math.min(1, p));
        const t = b.fill.obj.getTransform();
        t.setLocalScale(new vec3(k, 1, 1));
        t.setLocalPosition(new vec3(-w / 2 + (w * k) / 2, -this.buttonHeightCm / 2 + 0.9, 0.7));
      }
    }
  }
}
