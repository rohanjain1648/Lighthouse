/**
 * Done5EndCardScenario — LEAF scenario for Done 5: the end (see devpost/design-brief.md, Done criteria).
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

function parseTurned(line: string): [number, number] | null {
  const m = line.replace(/−/g, "-").match(/Turned ([-+]?\d+)° to ([-+]?\d+)°/);
  if (!m) {
    const z = line.replace(/−/g, "-").match(/Turned ([-+]?\d+|0)°? to ([-+]?\d+|0)°?/);
    return z ? [Number(z[1]), Number(z[2])] : null;
  }
  return [Number(m[1]), Number(m[2])];
}

@component
export class Done5EndCardScenario extends Scenario {
  async run(config?: ScenarioConfig): Promise<void> {
    const main = getMain();
    const limit = num(config, "timeLimitSec", 12);
    try {
      await freshSession(main, { testTimeLimitSec: limit });
      await startSession(main);
      const s = main.session!;
      let minYaw = 0; // the ring is on the midline
      let maxYaw = 0;
      const findStar = async (id: string) => {
        const p = main.starWorldPos(id);
        const y = relYawOf(main, p);
        minYaw = Math.min(minYaw, y);
        maxYaw = Math.max(maxYaw, y);
        main.aimAt(p);
        await waitUntil(() => s.found.has(id), 3000, `star ${id} found`);
      };
      // One left star (the nearest to the middle) and two right stars, then look right.
      const lefts = s.stars.filter((x) => x.side === "L").sort((a, b) => b.x - a.x);
      const rights = s.stars.filter((x) => x.side === "R").sort((a, b) => a.x - b.x);
      await findStar(lefts[0].id);
      await findStar(rights[0].id);
      await findStar(rights[1].id);
      aimRel(main, 35, 15); // up and right, above the table: rests on nothing
      maxYaw = Math.max(maxYaw, 35);

      await waitUntil(() => main.phase === "missed", (limit + 2) * 1000, "time runs out");
      const tEnd = getTime();
      const unfound = s.unfoundStars();
      expect(unfound.length).toBeGreaterThan(0);
      for (const u of unfound) expect(main.targets.state(u.id), `missed star ${u.id} pulses`).toBe("pulse");
      expect(main.audioPlayer.countSince("MissedTone", tEnd - 0.2), "soft tone from missed stars").toBeGreaterThan(0);
      expect(main.card.isShown, "card waits for the pulse").toBe(false);

      await waitUntil(() => main.phase === "card", 5000, "card after the pulse");
      const pulse = getTime() - tEnd;
      log(`missed stars pulsed for ${pulse.toFixed(2)} s`);
      expect(Math.abs(pulse - 3) < 0.3, `pulse lasted ${pulse.toFixed(2)} s, expected 3 s`).toBe(true);
      await frames(2);
      expect(main.card.isShown, "card shown").toBe(true);

      const lines = main.card.currentLines;
      log("card: " + lines.join(" | "));
      const totalL = s.stars.filter((x) => x.side === "L").length;
      const totalR = s.stars.length - totalL;
      expect(lines[1]).toBe(`Left 1/${totalL} · Right 2/${totalR}`);
      const turned = parseTurned(lines[2]);
      expect(turned !== null, `turn line readable: "${lines[2]}"`).toBe(true);
      log(`turned: card ${turned![0]}..${turned![1]}, summary ${s.summary!.minYawDeg.toFixed(2)}..${s.summary!.maxYawDeg.toFixed(2)}, aimed ${minYaw.toFixed(2)}..${maxYaw.toFixed(2)}`);
      expect(Math.abs(s.summary!.minYawDeg - minYaw) <= 1, `left turn ${s.summary!.minYawDeg.toFixed(2)}° vs ${minYaw.toFixed(2)}°`).toBe(true);
      expect(Math.abs(s.summary!.maxYawDeg - maxYaw) <= 1, `right turn ${s.summary!.maxYawDeg.toFixed(2)}° vs ${maxYaw.toFixed(2)}°`).toBe(true);
      expect(Math.abs(turned![0] - minYaw) <= 1, "card left turn within 1°").toBe(true);
      expect(Math.abs(turned![1] - maxYaw) <= 1, "card right turn within 1°").toBe(true);

      // On the midline, above the table, about 100 cm away, at about eye level.
      const cardPos = main.card.getSceneObject().getTransform().getWorldPosition();
      const head = designHead(main);
      const cardYaw = relYawOf(main, cardPos);
      const dist = cardPos.sub(head).length;
      const tableTopY = main.standIn.tablePoint(0, 0).y;
      log(`card yaw ${cardYaw.toFixed(2)}°, ${dist.toFixed(0)} cm away, ${(cardPos.y - tableTopY).toFixed(0)} cm above the table`);
      expect(Math.abs(cardYaw) < 1, `card on the midline (${cardYaw.toFixed(2)}°)`).toBe(true);
      expect(Math.abs(dist - 100) < 10, `card about 100 cm away (${dist.toFixed(0)} cm)`).toBe(true);
      expect(Math.abs(cardPos.y - head.y) < 5, "card at about eye level").toBe(true);
      expect(main.card.buttonLocalPos("again").x < 0, "Again on the card's left").toBe(true);
      expect(relYawOf(main, main.card.buttonWorldPos("again")) < relYawOf(main, main.card.buttonWorldPos("level")), "Again left of Level in the world").toBe(true);
      expect(main.card.isShown, "card stays").toBe(true);
    } finally {
      release(main);
    }
  }
}
