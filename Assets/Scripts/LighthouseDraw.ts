/**
 * LighthouseDraw — tiny helpers for flat coloured shapes (no state).
 *
 * Owns: making a child SceneObject with a RenderMeshVisual + its own clone of an unlit
 * material, and setting its colour/brightness. The display is additive (black = see-through),
 * so "fading" a shape = scaling its colour toward black.
 * Must not: decide layout or timing.
 */
export interface Shape {
  obj: SceneObject;
  rmv: RenderMeshVisual;
  mat: Material;
  color: vec4;
}

/** Rotation that lays a +Z-facing shape flat on the table, facing up (+Y). */
export const FLAT_ON_TABLE = quat.angleAxis(-Math.PI / 2, vec3.right());

export function makeShape(
  parent: SceneObject,
  name: string,
  mesh: RenderMesh,
  baseMat: Material,
  color: vec4,
  localPos: vec3 = vec3.zero(),
  localRot: quat = quat.quatIdentity(),
): Shape {
  const obj = global.scene.createSceneObject(name);
  obj.setParent(parent);
  const t = obj.getTransform();
  t.setLocalPosition(localPos);
  t.setLocalRotation(localRot);
  const rmv = obj.createComponent("Component.RenderMeshVisual") as RenderMeshVisual;
  rmv.mesh = mesh;
  const mat = baseMat.clone();
  rmv.mainMaterial = mat;
  const shape: Shape = { obj, rmv, mat, color };
  setBrightness(shape, 1);
  return shape;
}

/** 0 = invisible on the additive display, 1 = full colour. */
export function setBrightness(s: Shape, k: number): void {
  const c = s.color;
  const kk = Math.max(0, k);
  s.mat.mainPass.baseColor = new vec4(Math.min(1, c.x * kk), Math.min(1, c.y * kk), Math.min(1, c.z * kk), c.w);
}

export function setColor(s: Shape, color: vec4, k: number = 1): void {
  s.color = color;
  setBrightness(s, k);
}

export function easeOut(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - (1 - c) * (1 - c);
}
