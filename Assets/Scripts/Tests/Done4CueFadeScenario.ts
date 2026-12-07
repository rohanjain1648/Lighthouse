/**
 * Done4CueFadeScenario — LEAF scenario for Done 4: cues fade with progress (see devpost/design-brief.md, Done criteria).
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
export class Done4CueFadeScenario extends Scenario {
  async run(_config?: ScenarioConfig): Promise<void> {
    const main = getMain();
    try {
      await freshSession(main);
      await startSession(main);
      const s = main.session!;

      // Three unprompted left scans: right, then past 20° left, before any cue.
      for (let i = 0; i < 3; i++) {
        aimRel(main, 20);
        await sleep(500);
        aimRel(main, -30);
        await sleep(500);
      }
      expect(main.cueLog.length, "no cue before the scans finished").toBe(0);
      expect(s.cues.unpromptedScans).toBe(3);
      expect(s.cues.maxLevel, "support stepped down one level").toBe(2);

      // The next long wait.
      aimRel(main, 30);
      await waitUntil(() => s.yaw.yawDeg > -20, 1000, "yaw back right of -20°");
      const t0 = s.elapsedSec - s.cues.sinceLeftSec;
      const at = (ev: string) => main.cueLog.find((c) => c.event === ev);

      await waitUntil(() => !!at("chime"), 16000, "chime after the scans");
      const chimeDt = at("chime")!.t - t0;
      log(`chime ${chimeDt.toFixed(2)} s after the last left look`);
      expect(Math.abs(chimeDt - 12) < 0.3, `chime after ${chimeDt.toFixed(2)} s, expected 12 s`).toBe(true);

      await waitUntil(() => !!at("anchor"), 10000, "anchor after the scans");
      const anchorDt = at("anchor")!.t - t0;
      log(`anchor ${anchorDt.toFixed(2)} s after the last left look`);
      expect(Math.abs(anchorDt - 19) < 0.3, `anchor after ${anchorDt.toFixed(2)} s, expected 19 s`).toBe(true);

      // Past 29 s (where a faded beam would be) and still no beam.
      await waitUntil(() => s.elapsedSec - t0 >= 31, 14000, "31 s after the last left look");
      expect(!!at("beam"), "no beam after three unprompted scans").toBe(false);
      expect(main.cues.beamShown, "beam not shown").toBe(false);
      expect(main.cues.anchorShown, "anchor still lit").toBe(true);
    } finally {
      release(main);
    }
  }
}
