/**
 * LighthouseTestKit — shared helpers for the Lighthouse LEAF scenarios.
 *
 * LEAF cannot turn the preview camera, so the scenarios aim a test head through
 * LighthouseMain.setTestHead()/aimAt(). The head is held at the design position the stand-in
 * table was built around (30 cm behind the near edge, 45 cm above the table top), so every run
 * sees the same geometry whatever the preview camera is doing.
 * Must not: ship behaviour. Nothing here runs unless a LEAF scenario calls it.
 */
import { LighthouseMain } from "../LighthouseMain";
import { yawFromForward } from "../Core/YawTracker";
import { findSceneObjectByName, nextFrame, sleep } from "Leaf.lspkg/Utils/common/Utils";
import { ScenarioConfig } from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig";

export function getMain(): LighthouseMain {
  const obj = findSceneObjectByName("Lighthouse");
  if (!obj) throw new Error("No 'Lighthouse' SceneObject in the scene");
  const main = obj.getComponent(LighthouseMain.getTypeName()) as LighthouseMain;
  if (!main) throw new Error("No LighthouseMain on 'Lighthouse'");
  return main;
}

export function num(config: ScenarioConfig | undefined, key: string, dflt: number): number {
  const v = config ? config.getNumber(key) : undefined;
  return v === undefined ? dflt : v;
}

export async function frames(n: number): Promise<void> {
  for (let i = 0; i < n; i++) await nextFrame();
}

/** Wait until `cond()` is true, checking every frame. Throws with `what` after `timeoutMs`. */
export async function waitUntil(cond: () => boolean, timeoutMs: number, what: string): Promise<void> {
  const start = getTime();
  while (!cond()) {
    if ((getTime() - start) * 1000 > timeoutMs) throw new Error(`Timed out after ${timeoutMs} ms waiting for: ${what}`);
    await nextFrame();
  }
}

/** Hold for `ms`, calling `each()` every frame (to check that something never happens). */
export async function holdFor(ms: number, each?: () => void): Promise<void> {
  const start = getTime();
  while ((getTime() - start) * 1000 < ms) {
    if (each) each();
    await nextFrame();
  }
}

export { sleep };

/** The head position the stand-in table was placed around. */
export function designHead(main: LighthouseMain): vec3 {
  return main.standIn.tablePoint(0, -main.standIn.nearEdgeCm, main.standIn.belowEyeCm);
}

/** Yaw of a world point seen from the design head, relative to the session midline (negative = left). */
export function relYawOf(main: LighthouseMain, p: vec3): number {
  const d = p.sub(designHead(main));
  let y = yawFromForward(d.x, d.z) - (main.session ? main.session.midlineDeg : 0);
  while (y > 180) y -= 360;
  while (y <= -180) y += 360;
  return y;
}

/** Angle (degrees) between two world points as seen from the design head. */
export function angleBetweenFromHead(main: LighthouseMain, a: vec3, b: vec3): number {
  const h = designHead(main);
  const da = a.sub(h).normalize();
  const db = b.sub(h).normalize();
  return (Math.acos(Math.max(-1, Math.min(1, da.dot(db)))) * 180) / Math.PI;
}

export interface FreshOptions {
  level?: string;
  seed?: number;
  testTimeLimitSec?: number;
}

/**
 * Fresh session at the Start ring, test head at the design position looking to the right
 * of the ring (so nothing is being looked at yet).
 */
export async function freshSession(main: LighthouseMain, opts: FreshOptions = {}): Promise<void> {
  await waitUntil(() => main.standIn.isPlaced && main.session !== null, 5000, "table placed and first session made");
  main.level = opts.level ?? "Standard";
  main.seed = opts.seed ?? 1;
  main.testTimeLimitSec = opts.testTimeLimitSec ?? 0;
  main.history.length = 0;
  main.setTestHead(designHead(main), new vec3(0, 0, -1));
  main.aimAt(main.standIn.tablePoint(70, 20, 40));
  main.newSession();
  await frames(3);
  if (main.phase !== "waiting") throw new Error(`Expected phase 'waiting' after newSession, got '${main.phase}'`);
}

/** Look at the Start ring until the session starts. */
export async function startSession(main: LighthouseMain): Promise<void> {
  main.aimAt(main.ringWorldPos());
  await waitUntil(() => main.phase === "running", 3000, "session running after look-and-hold on the Start ring");
  await sleep(900); // let the stars finish fading in
}

/** Aim at a yaw relative to the midline, looking down at the table (pitch in degrees). */
export function aimRel(main: LighthouseMain, relDeg: number, pitchDeg: number = -10): void {
  main.setTestHead(designHead(main), new vec3(0, 0, -1));
  main.aimYaw(relDeg, pitchDeg);
}

/** Put the Lens back to normal after a scenario: real head, real time limit. */
export function release(main: LighthouseMain): void {
  main.clearTestHead();
  main.testTimeLimitSec = 0;
}

export function log(msg: string): void {
  print("[LighthouseLEAF] " + msg);
}
