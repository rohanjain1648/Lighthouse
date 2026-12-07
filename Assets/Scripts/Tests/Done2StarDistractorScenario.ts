/**
 * Done2StarDistractorScenario — LEAF scenario for Done 2: finding a star, ignoring a distractor (see devpost/design-brief.md, Done criteria).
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
export class Done2StarDistractorScenario extends Scenario {
  async run(_config?: ScenarioConfig): Promise<void> {
    const main = getMain();
    try {
      await freshSession(main);
      await startSession(main);
      const s = main.session!;

      // Far-left star.
      const farLeft = s.stars.reduce((a, b) => (b.x < a.x ? b : a));
      const starPos = main.starWorldPos(farLeft.id);
      log(`far-left star ${farLeft.id} at x=${farLeft.x.toFixed(1)} cm (${farLeft.surface}), yaw ${relYawOf(main, starPos).toFixed(1)}°`);
      const t0 = getTime();
      main.aimAt(starPos);
      await waitUntil(() => s.found.has(farLeft.id), 3000, "far-left star found");
      const held = getTime() - t0;
      expect(held >= 0.75 && held <= 1.4, `hold time ${held.toFixed(2)} s should be about 0.8 s`).toBe(true);
      const chime = main.audioPlayer.last("StarChime");
      expect(chime !== null && chime.time >= t0, "star chime played").toBe(true);
      expect(chime!.pos.distance(starPos) < 1, `chime plays from the star (off by ${chime!.pos.distance(starPos).toFixed(2)} cm)`).toBe(true);
      expect(main.targets.state(farLeft.id) === "pop" || main.targets.state(farLeft.id) === "gone", "star pops").toBe(true);
      expect(main.targets.dotCount()).toBe(1);
      expect(main.targets.dotWorldPos(0).distance(starPos) < 1, "green dot where the star was").toBe(true);
      await sleep(800);
      expect(main.targets.state(farLeft.id), "star shrinks away").toBe("gone");
      expect(main.targets.dotCount(), "green dot stays").toBe(1);

      // A distractor well away from every remaining star (outside the 9° release cone).
      const remaining = s.stars.filter((st) => !s.found.has(st.id));
      const distractors = s.layout.filter((i) => i.kind !== "star");
      let pick = null as (typeof distractors)[number] | null;
      let best = -1;
      for (const d of distractors) {
        const dp = main.targets.worldPos(d);
        const nearest = Math.min(...remaining.map((st) => angleBetweenFromHead(main, dp, main.targets.worldPos(st))));
        if (nearest > best) {
          best = nearest;
          pick = d;
        }
      }
      expect(pick !== null && best > 9, `need a distractor > 9° from every star (best ${best.toFixed(1)}°)`).toBe(true);
      log(`distractor ${pick!.id}: nearest star ${best.toFixed(1)}° away`);
      const foundBefore = s.found.size;
      const t1 = getTime();
      main.aimAt(main.targets.worldPos(pick!));
      await holdFor(2000, () => {
        expect(main.focusRing.isVisible, "no focus ring on a distractor").toBe(false);
        expect(s.found.size, "nothing found while resting on a distractor").toBe(foundBefore);
      });
      expect(main.audioPlayer.countSince("StarChime", t1), "no chime from a distractor").toBe(0);
      expect(main.targets.isShown(pick!.id), "distractor still there").toBe(true);
    } finally {
      release(main);
    }
  }
}
