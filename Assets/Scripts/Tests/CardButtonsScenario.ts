/**
 * CardButtonsScenario — LEAF scenario for Card buttons (see devpost/design-brief.md, Done criteria).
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
import { LighthouseMain } from "../LighthouseMain";

async function quickSessionToCard(main: LighthouseMain, limit: number): Promise<void> {
  await startSession(main);
  aimRel(main, 35, 15);
  await waitUntil(() => main.phase === "card", (limit + 6) * 1000, "card");
  await frames(2);
}

@component
export class CardButtonsScenario extends Scenario {
  async run(config?: ScenarioConfig): Promise<void> {
    const main = getMain();
    const limit = num(config, "timeLimitSec", 4);
    try {
      await freshSession(main, { testTimeLimitSec: limit, level: "Gentle" });
      await quickSessionToCard(main, limit);
      const firstLayout = main.session!.layout.map((i) => `${i.x.toFixed(1)},${i.v.toFixed(1)}`).join(";");
      expect(main.card.currentLines.some((l) => l.indexOf("Last time") === 0), "no 'Last time' on the first card").toBe(false);

      // Look-and-hold on Again.
      const t0 = getTime();
      main.aimAt(main.card.buttonWorldPos("again"));
      await waitUntil(() => main.phase === "waiting", 3000, "Again starts a new session");
      expect(getTime() - t0 >= 0.75, "Again needs the 0.8 s hold").toBe(true);
      expect(main.card.isShown, "card hidden after Again").toBe(false);
      expect(main.level, "Again keeps the level").toBe("Gentle");
      const secondLayout = main.session!.layout.map((i) => `${i.x.toFixed(1)},${i.v.toFixed(1)}`).join(";");
      expect(secondLayout !== firstLayout, "Again gives a new layout").toBe(true);
      expect(main.audioPlayer.countSince("ButtonConfirm", t0)).toBeGreaterThan(0);

      // Second session: the card compares with the first.
      await quickSessionToCard(main, limit);
      const lines = main.card.currentLines;
      log("second card: " + lines.join(" | "));
      expect(lines[lines.length - 1].indexOf("Last time: Left 0/"), "'Last time' line on the second card").toBe(0);

      // Level cycles Gentle → Standard.
      main.aimAt(main.card.buttonWorldPos("level"));
      await waitUntil(() => main.phase === "waiting", 3000, "Level starts a new session");
      expect(main.level, "Level moves on").toBe("Standard");
      expect(main.session!.stars.length, "Standard has 12 stars").toBe(12);
    } finally {
      release(main);
      main.level = "Standard";
      main.history.length = 0;
      main.newSession();
    }
  }
}
