/**
 * LighthouseTargets — the stars, grey distractors and green "found" dots on the table and wall.
 *
 * Owns: spawning one SceneObject per LayoutItem under the authored `Targets` root (which sits
 * in table space under `StandIn_Table`), and their animations: fade-in, star pop, green dot,
 * missed-star pulse, fade-out. Positions come from Core `makeLayout` (via LighthouseSession).
 * Runtime-built because count and positions depend on the seed and level.
 * Expects: `baseMaterial` (unlit). Must not: decide which star is found or play sounds.
 */
import { LayoutItem } from "./Core/TargetLayout";
import { star, disc, polygon, cross } from "./LighthouseShapes";
import { makeShape, setBrightness, Shape, easeOut, FLAT_ON_TABLE } from "./LighthouseDraw";

interface ItemView {
  item: LayoutItem;
  shape: Shape;
  state: "hidden" | "fadeIn" | "idle" | "pop" | "gone" | "pulse" | "fadeOut";
  t: number;
}

/** Wall face sits at table-space z = -90.5 (WallBand box is 1 cm thick at z = -91). */
const WALL_Z = -90.3;
const TABLE_LIFT = 0.25;

@component
export class LighthouseTargets extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">LighthouseTargets – stars, distractors, green dots</span>')
  @ui.separator
  @ui.group_start("References")
  @input
  @hint("Unlit material cloned for every shape")
  baseMaterial!: Material;
  @ui.group_end

  @ui.group_start("Settings")
  @input
  @hint("Star size across, cm (brief default: about 6 cm)")
  @widget(new SliderWidget(3, 12, 0.5))
  starSizeCm: number = 6;

  @input("vec4", "{1.0, 0.8, 0.2, 1.0}")
  @hint("Star colour (gold)")
  @widget(new ColorWidget())
  starColor: vec4 = new vec4(1.0, 0.8, 0.2, 1.0);

  @input("vec4", "{0.55, 0.57, 0.6, 1.0}")
  @hint("Distractor colour (grey)")
  @widget(new ColorWidget())
  distractorColor: vec4 = new vec4(0.55, 0.57, 0.6, 1.0);

  @input("vec4", "{0.3, 0.95, 0.45, 1.0}")
  @hint("Colour of the dot left where a star was found")
  @widget(new ColorWidget())
  dotColor: vec4 = new vec4(0.3, 0.95, 0.45, 1.0);

  @input
  @hint("Seconds for stars and distractors to fade in")
  @widget(new SliderWidget(0.1, 3, 0.1))
  fadeInSec: number = 0.8;
  @ui.group_end

  private views: ItemView[] = [];
  private dots: Shape[] = [];

  onAwake() {
    this.createEvent("UpdateEvent").bind(() => this.tick(getDeltaTime()));
  }

  /** Table-space local position of an item (Targets root = table-space origin). */
  localPos(item: LayoutItem): vec3 {
    return item.surface === "table" ? new vec3(item.x, TABLE_LIFT, -item.v) : new vec3(item.x, item.v, WALL_Z);
  }

  localRot(item: LayoutItem): quat {
    return item.surface === "table" ? FLAT_ON_TABLE : quat.quatIdentity();
  }

  /** World position of an item (live). */
  worldPos(item: LayoutItem): vec3 {
    const t = this.getSceneObject().getTransform();
    return t.getWorldPosition().add(t.getWorldRotation().multiplyVec3(this.localPos(item)));
  }

  worldRot(item: LayoutItem): quat {
    return this.getSceneObject().getTransform().getWorldRotation().multiply(this.localRot(item));
  }

  /** Remove everything (new session). */
  clear(): void {
    for (const v of this.views) v.shape.obj.destroy();
    for (const d of this.dots) d.obj.destroy();
    this.views = [];
    this.dots = [];
  }

  /** Build the layout, hidden. Call `fadeIn()` to show it. */
  build(layout: LayoutItem[]): void {
    this.clear();
    const root = this.getSceneObject();
    let n = 0;
    for (const item of layout) {
      let mesh: RenderMesh;
      let color: vec4;
      if (item.kind === "star") {
        mesh = star(this.starSizeCm);
        color = this.starColor;
      } else {
        const k = n++ % 4;
        const s = this.starSizeCm * 0.85;
        mesh = k === 0 ? disc(s, 20) : k === 1 ? polygon(4, s * 1.2) : k === 2 ? polygon(3, s * 1.15) : cross(s);
        color = this.distractorColor;
      }
      const shape = makeShape(root, item.id, mesh, this.baseMaterial, color, this.localPos(item), this.localRot(item));
      setBrightness(shape, 0);
      shape.obj.enabled = false;
      this.views.push({ item, shape, state: "hidden", t: 0 });
    }
  }

  fadeIn(): void {
    for (const v of this.views) {
      v.shape.obj.enabled = true;
      v.state = "fadeIn";
      v.t = 0;
    }
  }

  /** Star found: pop, then leave a green dot in its place. */
  pop(id: string): void {
    const v = this.views.find((w) => w.item.id === id);
    if (!v) return;
    v.state = "pop";
    v.t = 0;
    const item = v.item;
    const dot = makeShape(this.getSceneObject(), "Dot_" + id, disc(this.starSizeCm * 0.4, 20), this.baseMaterial, this.dotColor, this.localPos(item).add(item.surface === "table" ? new vec3(0, -0.05, 0) : new vec3(0, 0, -0.05)), this.localRot(item));
    this.dots.push(dot);
  }

  /** Missed stars pulse gently in place. */
  pulse(ids: string[]): void {
    for (const v of this.views) {
      if (ids.indexOf(v.item.id) >= 0) {
        v.state = "pulse";
        v.t = 0;
      }
    }
  }

  /** Stars and distractors fade away (dots stay until the next session). */
  fadeOut(): void {
    for (const v of this.views) {
      if (v.state !== "gone" && v.state !== "hidden") {
        v.state = "fadeOut";
        v.t = 0;
      }
    }
  }

  /** For tests and the chevron: is the item currently shown? */
  isShown(id: string): boolean {
    const v = this.views.find((w) => w.item.id === id);
    return !!v && v.shape.obj.enabled && v.state !== "gone";
  }

  state(id: string): string {
    const v = this.views.find((w) => w.item.id === id);
    return v ? v.state : "none";
  }

  dotCount(): number {
    return this.dots.length;
  }

  dotWorldPos(i: number): vec3 {
    return this.dots[i].obj.getTransform().getWorldPosition();
  }

  /** Item SceneObject by id (tests read its scale/enabled state). */
  objectFor(id: string): SceneObject | null {
    const v = this.views.find((w) => w.item.id === id);
    return v ? v.shape.obj : null;
  }

  private tick(dt: number): void {
    for (const v of this.views) {
      const tr = v.shape.obj.getTransform();
      switch (v.state) {
        case "fadeIn": {
          v.t += dt;
          setBrightness(v.shape, easeOut(v.t / this.fadeInSec));
          if (v.t >= this.fadeInSec) v.state = "idle";
          break;
        }
        case "pop": {
          v.t += dt;
          const up = 0.12;
          const down = 0.28;
          let s: number;
          if (v.t < up) s = 1 + 0.4 * (v.t / up);
          else s = 1.4 * (1 - easeOut((v.t - up) / down));
          setBrightness(v.shape, 1.3);
          tr.setLocalScale(new vec3(Math.max(0.001, s), Math.max(0.001, s), 1));
          if (v.t >= up + down) {
            v.state = "gone";
            v.shape.obj.enabled = false;
          }
          break;
        }
        case "pulse": {
          v.t += dt;
          const w = 0.5 + 0.5 * Math.sin(v.t * Math.PI * 2 * 1.2);
          const s = 1 + 0.3 * w;
          tr.setLocalScale(new vec3(s, s, 1));
          setBrightness(v.shape, 0.7 + 0.6 * w);
          break;
        }
        case "fadeOut": {
          v.t += dt;
          setBrightness(v.shape, 1 - easeOut(v.t / 0.6));
          if (v.t >= 0.6) {
            v.state = "gone";
            v.shape.obj.enabled = false;
          }
          break;
        }
      }
    }
  }
}
