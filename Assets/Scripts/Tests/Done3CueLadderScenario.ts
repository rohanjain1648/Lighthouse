/**
 * Done3CueLadderScenario — LEAF scenario for Done 3: the cue ladder (see devpost/design-brief.md, Done criteria).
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
export class Done3CueLadderScenario extends Scenario {
  async run(config?: ScenarioConfig): Promise<void> {
    const main = getMain();
    const leaveCuesOn = num(config, "leaveCuesOn", 0) === 1;
    let keep = false;
    try {
      await freshSession(main);
      await startSession(main);
      const s = main.session!;
      aimRel(main, 30); // keep looking right of centre, never left

      const at = (ev: string) => main.cueLog.find((c) => c.event === ev);
      await waitUntil(() => !!at("chime"), 12000, "chime cue");
      const chimeT = at("chime")!.t;
      const far = main.audioPlayer.last("CueChime");
      expect(far !== null, "cue chime played").toBe(true);
      const farYaw = relYawOf(main, far!.pos);
      log(`chime at ${chimeT.toFixed(2)} s from ${farYaw.toFixed(0)}°`);
      expect(Math.abs(chimeT - 8) < 0.3, `chime at ${chimeT.toFixed(2)} s, expected 8 s`).toBe(true);
      expect(farYaw < -45, `chime comes from the far left (${farYaw.toFixed(0)}°)`).toBe(true);
      expect(main.cues.anchorShown, "anchor not yet at the chime").toBe(false);

      await waitUntil(() => !!at("anchor"), 10000, "anchor cue");
      const anchorT = at("anchor")!.t;
      await frames(3);
      log(`anchor at ${anchorT.toFixed(2)} s`);
      expect(Math.abs(anchorT - 15) < 0.3, `anchor at ${anchorT.toFixed(2)} s, expected 15 s`).toBe(true);
      expect(main.cues.anchorShown, "anchor bar lit").toBe(true);
      expect(main.cues.beamShown, "beam not yet at the anchor").toBe(false);

      await waitUntil(() => !!at("beam"), 13000, "beam cue");
      const beamT = at("beam")!.t;
      await frames(3);
      log(`beam at ${beamT.toFixed(2)} s`);
      expect(Math.abs(beamT - 25) < 0.3, `beam at ${beamT.toFixed(2)} s, expected 25 s`).toBe(true);
      expect(main.cues.beamShown, "beam sweeping").toBe(true);
      expect(main.cues.anchorShown, "anchor stays with the beam").toBe(true);

      if (leaveCuesOn) {
        keep = true; // leave the head looking right so the cues stay on for a screenshot
        return;
      }

      // Turn more than 20° left: every cue clears.
      aimRel(main, -30);
      await waitUntil(() => s.yaw.yawDeg <= -20, 1000, "smoothed yaw past -20°");
      await frames(2);
      expect(s.cues.level, "cue level back to 0").toBe(0);
      expect(!!at("clear"), "clear event").toBe(true);
      await sleep(450); // 0.35 s fade-out
      expect(main.cues.anchorShown, "anchor gone after a left look").toBe(false);
      expect(main.cues.beamShown, "beam gone after a left look").toBe(false);
    } finally {
      if (!keep) release(main);
    }
  }
}
