/**
 * LighthousePromptUI — the one short line shown before start: "Look at the ring to begin."
 *
 * UI module (UIKit BackPlate + FlexLayout + one text row). Passive view: LighthouseMain places
 * it and calls show()/hide()/setMessage(). Light text on the dark-but-not-black plate.
 */
import { FlexLayout } from "SpectaclesUIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexLayout";
import { FlexItem } from "SpectaclesUIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexItem";
import { FlexAlign, FlexDirection, FlexJustify } from "SpectaclesUIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexTypes";
import { BackPlate } from "SpectaclesUIKit.lspkg/Scripts/BackPlate";

// ── Type scale — single source of truth (CLAD specs-build-ui → patterns.md → Typography)
const FONT_SIZE_SCALE = 1.0;
type TextRole = "Title1" | "Title2" | "HeadlineXL" | "Headline1" | "Headline2" | "Subheadline" | "Button" | "Callout" | "Body" | "Caption";
const TYPE_SCALE: Record<TextRole, { size: number; weight: number }> = {
  Title1: { size: 105, weight: 700 }, Title2: { size: 93, weight: 700 },
  HeadlineXL: { size: 62, weight: 700 }, Headline1: { size: 54, weight: 700 },
  Headline2: { size: 48, weight: 700 }, Subheadline: { size: 41, weight: 700 },
  Button: { size: 39, weight: 500 }, Callout: { size: 39, weight: 700 },
  Body: { size: 39, weight: 500 }, Caption: { size: 38, weight: 500 },
};
function roleSize(role: TextRole, distanceCm: number = 110): number {
  return TYPE_SCALE[role].size * FONT_SIZE_SCALE * (distanceCm / 110);
}
function applyTextRole(t: Text, role: TextRole, distanceCm: number = 110): void {
  t.size = roleSize(role, distanceCm);
  (t as Text & { weight?: number }).weight = TYPE_SCALE[role].weight;
}

const PAD_X = 1.6;
const PAD_Y = 1.0;

@component
export class LighthousePromptUI extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">LighthousePromptUI – pre-start instruction line</span>')
  @ui.separator
  @ui.group_start("Settings")
  @input
  @hint("The instruction shown before start")
  message: string = "Look at the ring to begin.";

  @input
  @hint("Width of the text line, cm")
  @widget(new SliderWidget(10, 40, 0.5))
  lineWidthCm: number = 22;

  @input
  @hint("Distance the prompt is read from, cm (scales the text)")
  @widget(new SliderWidget(50, 150, 1))
  readDistanceCm: number = 100;

  @input("vec4", "{1.0, 1.0, 1.0, 1.0}")
  @hint("Text colour (keep light: the display is additive)")
  @widget(new ColorWidget())
  textColor: vec4 = new vec4(1, 1, 1, 1);
  @ui.group_end

  private text!: Text;

  onAwake() {
    this.sceneObject.createComponent("Component.Canvas");
    const backPlate = this.sceneObject.createComponent(BackPlate.getTypeName()) as BackPlate;

    const content = global.scene.createSceneObject("Content");
    content.setParent(this.sceneObject);
    content.getTransform().setLocalPosition(new vec3(0, 0, 0.6));

    const flex = content.createComponent(FlexLayout.getTypeName()) as FlexLayout;
    flex.direction = FlexDirection.Column;
    flex.alignItems = FlexAlign.Stretch;
    flex.justifyContent = FlexJustify.Center;
    flex.width = this.lineWidthCm + PAD_X * 2;
    flex.height = -1;
    flex.paddingTop = PAD_Y;
    flex.paddingBottom = PAD_Y;
    flex.paddingLeft = PAD_X;
    flex.paddingRight = PAD_X;
    flex.onLayoutComplete.add((r) => {
      backPlate.size = new vec2(r.containerWidth, r.containerHeight);
    });

    const row = global.scene.createSceneObject("PromptText");
    row.setParent(content);
    const t = row.createComponent("Component.Text") as Text;
    t.text = this.message;
    t.depthTest = true;
    applyTextRole(t, "Subheadline", this.readDistanceCm);
    t.textFill.color = this.textColor;
    t.horizontalAlignment = HorizontalAlignment.Center;
    t.verticalAlignment = VerticalAlignment.Center;
    t.horizontalOverflow = HorizontalOverflow.Overflow;
    t.verticalOverflow = VerticalOverflow.Overflow;
    t.layoutRect = Rect.create(-this.lineWidthCm / 2, this.lineWidthCm / 2, -1.2, 1.2);
    const item = row.createComponent(FlexItem.getTypeName()) as FlexItem;
    item.overrideHeight = 2.4; // auto-discovered by the FlexLayout on start (autoDiscoverItemsOnStart)
    this.text = t;
  }

  setMessage(msg: string): void {
    if (this.text) this.text.text = msg;
  }

  get currentText(): string {
    return this.text ? this.text.text : "";
  }

  show(): void {
    this.sceneObject.enabled = true;
  }

  hide(): void {
    this.sceneObject.enabled = false;
  }

  get isShown(): boolean {
    return this.sceneObject.enabled;
  }
}
