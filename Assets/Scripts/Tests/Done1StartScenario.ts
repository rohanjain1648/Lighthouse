/**
 * Done1StartScenario — LEAF scenario for Done 1: Start (see devpost/design-brief.md, Done criteria).
 * Registered by LighthouseScenarioIndex. Drives a test head; releases it at the end.
 */
import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { ScenarioConfig } from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import {
  getMain,
  num,
  frames,
  waitUntil,
  holdFor,
  sleep,
  freshSession,
  startSession,
  aimRel,
  relYawOf,
  angleBetweenFromHead,
  designHead,
  release,
  log,
} from "./LighthouseTestKit";

@component
export class Done1StartScenario extends Scenario {
  async run(_config?: ScenarioConfig): Promise<void> {
    const main = getMain();
    try {
      await freshSession(main);
      const s = main.session!;
      // Before start: only the table, the ring and one line of text.
      await holdFor(500, () => {
        for (const item of s.layout) expect(main.targets.isShown(item.id), `item ${item.id} shown before start`).toBe(false);
      });
      expect(main.startRing.getSceneObject().enabled, "Start ring shown before start").toBe(true);
      expect(main.prompt.isShown, "prompt shown before start").toBe(true);
      expect(main.prompt.currentText).toBe("Look at the ring to begin.");
      expect(main.card.isShown, "card hidden before start").toBe(false);

      // Look-and-hold on the ring.
      const t0 = getTime();
      main.aimAt(main.ringWorldPos());
      await sleep(500);
      expect(main.phase, "ring not complete before 0.8 s").toBe("waiting");
      await waitUntil(() => main.phase === "running", 3000, "session starts from the ring");
      const held = getTime() - t0;
      log(`ring completed after ${held.toFixed(2)} s`);
      expect(held >= 0.75 && held <= 1.3, `hold time ${held.toFixed(2)} s should be about 0.8 s`).toBe(true);
      expect(main.audioPlayer.countSince("StartChime", t0), "start chime played").toBeGreaterThan(0);
      expect(main.prompt.isShown, "prompt hidden after start").toBe(false);

      // Stars and distractors fade in on the table and the wall.
      await sleep(1000);
      let table = 0;
      let wall = 0;
      for (const item of s.layout) {
        expect(main.targets.isShown(item.id), `item ${item.id} shown after start`).toBe(true);
        if (item.surface === "table") table++;
        else wall++;
      }
      log(`after start: ${s.stars.length} stars, ${s.layout.length - s.stars.length} distractors; ${table} on the table, ${wall} on the wall`);
      expect(table).toBeGreaterThan(0);
      expect(wall).toBeGreaterThan(0);
      expect(main.startRing.getSceneObject().enabled, "ring hides after its completion flash").toBe(false);
    } finally {
      release(main);
    }
  }
}
