import { test } from "node:test";
import assert from "node:assert/strict";

import { YawTracker, wrapDeg, yawFromForward } from "../Assets/Scripts/Core/YawTracker.ts";
import { DwellSelector, angleBetweenDeg } from "../Assets/Scripts/Core/DwellSelector.ts";
import { CueLadder } from "../Assets/Scripts/Core/CueLadder.ts";
import { ScanScore, summaryLines, formatDeg } from "../Assets/Scripts/Core/ScanScore.ts";
import { makeLayout, LEVELS } from "../Assets/Scripts/Core/TargetLayout.ts";

const DT = 1 / 60;

/** Run `fn` every frame for `sec` seconds. */
function run(sec: number, fn: (t: number) => void): void {
  const n = Math.round(sec / DT);
  for (let i = 0; i < n; i++) fn(i * DT);
}

// ---------- YawTracker ----------

test("wrapDeg keeps angles in (-180, 180]", () => {
  assert.equal(wrapDeg(190), -170);
  assert.equal(wrapDeg(-190), 170);
  assert.equal(wrapDeg(180), 180);
  assert.equal(wrapDeg(-180), 180);
  assert.equal(wrapDeg(720 + 10), 10);
});

test("yawFromForward: ahead is 0, right is +90, left is -90", () => {
  assert.ok(Math.abs(yawFromForward(0, -1)) < 1e-9);
  assert.ok(Math.abs(yawFromForward(1, 0) - 90) < 1e-9);
  assert.ok(Math.abs(yawFromForward(-1, 0) + 90) < 1e-9);
});

test("YawTracker is relative to the midline and records the turn range", () => {
  const t = new YawTracker(10, 0);
  t.setMidline(30); // facing the table centre means raw yaw 30
  t.update(30, DT);
  assert.equal(t.yawDeg, 0);
  t.update(2, DT); // 28 deg to the left
  t.update(71, DT); // 41 deg to the right
  assert.equal(Math.round(t.minYawDeg), -28);
  assert.equal(Math.round(t.maxYawDeg), 41);
});

test("YawTracker smoothing does not jump across ±180", () => {
  const t = new YawTracker(10, 0.1);
  t.setMidline(0);
  t.update(179, DT);
  t.update(-179, DT); // 2 deg further, across the seam
  assert.ok(Math.abs(t.yawDeg) > 170, `got ${t.yawDeg}`);
});

test("YawTracker splits time left and right", () => {
  const t = new YawTracker(10, 0);
  run(2, () => t.update(-30, DT));
  run(1, () => t.update(15, DT));
  assert.ok(Math.abs(t.leftSeconds - 2) < 0.02);
  assert.ok(Math.abs(t.rightSeconds - 1) < 0.02);
  assert.ok((t.binSeconds.get(-3) ?? 0) > 1.9);
});

// ---------- DwellSelector ----------

test("angleBetweenDeg", () => {
  assert.ok(Math.abs(angleBetweenDeg({ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }) - 90) < 1e-9);
  assert.equal(angleBetweenDeg({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }), 180);
});

test("Done 1: holding the head on a star for 0.8 s selects it, not before", () => {
  const d = new DwellSelector();
  const cands = [{ id: "star1", angleDeg: 3 }];
  let selectedAt = -1;
  run(1.2, (t) => {
    const s = d.update(DT, cands);
    if (s.selectedId && selectedAt < 0) selectedAt = t + DT;
  });
  assert.ok(selectedAt >= 0.8 - 1e-6 && selectedAt < 0.8 + 2 * DT, `selected at ${selectedAt}`);
});

test("Dwell picks the nearest target inside the acquire cone, ignores ones outside", () => {
  const d = new DwellSelector();
  let s = d.update(DT, [
    { id: "a", angleDeg: 5 },
    { id: "b", angleDeg: 2 },
    { id: "c", angleDeg: 7 },
  ]);
  assert.equal(s.focusedId, "b");
  d.reset();
  s = d.update(DT, [{ id: "far", angleDeg: 7 }]);
  assert.equal(s.focusedId, null);
});

test("Dwell hysteresis: drifting to 8 deg keeps the fill; a short wobble past 9 deg does too", () => {
  const d = new DwellSelector();
  run(0.4, () => d.update(DT, [{ id: "a", angleDeg: 3 }]));
  const mid = d.update(DT, [{ id: "a", angleDeg: 8 }]);
  assert.equal(mid.focusedId, "a");
  const wobble = d.update(DT, [{ id: "a", angleDeg: 12 }]); // 1 frame outside
  assert.equal(wobble.focusedId, "a");
  assert.ok(wobble.progress > 0.45);
});

test("Dwell resets when the head leaves for longer than the grace time", () => {
  const d = new DwellSelector();
  run(0.5, () => d.update(DT, [{ id: "a", angleDeg: 3 }]));
  let s = d.update(DT, [{ id: "a", angleDeg: 20 }]);
  run(0.3, () => (s = d.update(DT, [{ id: "a", angleDeg: 20 }])));
  assert.equal(s.focusedId, null);
  assert.equal(s.progress, 0);
});

// ---------- CueLadder ----------

test("Done 2: no left look for 8 s brings the chime, within 0.5 s", () => {
  const c = new CueLadder();
  let chimeAt = -1;
  run(10, (t) => {
    const u = c.update(DT, 10);
    if (u.event === "chime" && chimeAt < 0) chimeAt = t + DT;
  });
  assert.ok(chimeAt >= 8 - 1e-6 && chimeAt <= 8.5, `chime at ${chimeAt}`);
});

test("Done 3: still no left look at 15 s shows the anchor; at 25 s the beam", () => {
  const c = new CueLadder();
  const events: [string, number][] = [];
  run(26, (t) => {
    const u = c.update(DT, 5);
    if (u.event) events.push([u.event, t + DT]);
  });
  const anchor = events.find((e) => e[0] === "anchor");
  const beam = events.find((e) => e[0] === "beam");
  assert.ok(anchor && Math.abs(anchor[1] - 15) < 0.05, JSON.stringify(events));
  assert.ok(beam && Math.abs(beam[1] - 25) < 0.05, JSON.stringify(events));
  assert.equal(c.level, 3);
});

test("Looking left clears the cue and restarts the timer", () => {
  const c = new CueLadder();
  run(16, () => c.update(DT, 5));
  assert.equal(c.level, 2);
  const u = c.update(DT, -25);
  assert.equal(u.level, 0);
  assert.equal(u.event, "clear");
  assert.equal(u.scanned, true);
  assert.equal(u.unprompted, false);
  assert.equal(c.sinceLeftSec, 0);
});

/** One unprompted scan: look right briefly, then left, then back to centre. */
function scanLeft(c: CueLadder): void {
  run(1, () => c.update(DT, 10));
  run(0.5, () => c.update(DT, -30));
  run(0.5, () => c.update(DT, 0));
}

test("Done 4: three unprompted left scans drop the cue ceiling by one", () => {
  const c = new CueLadder();
  assert.equal(c.maxLevel, 3);
  scanLeft(c);
  scanLeft(c);
  assert.equal(c.maxLevel, 3);
  scanLeft(c);
  assert.equal(c.maxLevel, 2);
  assert.equal(c.unpromptedScans, 3);
  // The ceiling holds: now the beam can't come, and the thresholds start later.
  run(40, () => c.update(DT, 5));
  assert.equal(c.level, 2);
  assert.deepEqual(c.currentThresholds(), [12, 19, 29]);
});

test("Staying left does not count as many scans; re-arming needs a return past -10", () => {
  const c = new CueLadder();
  run(3, () => c.update(DT, -30));
  assert.equal(c.totalScans, 1);
  run(0.2, () => c.update(DT, -15)); // not back past -10
  run(0.2, () => c.update(DT, -30));
  assert.equal(c.totalScans, 1);
  run(0.2, () => c.update(DT, 0));
  run(0.2, () => c.update(DT, -30));
  assert.equal(c.totalScans, 2);
});

test("Needing the beam gives back one step of support", () => {
  const c = new CueLadder();
  for (let i = 0; i < 3; i++) scanLeft(c);
  assert.equal(c.maxLevel, 2);
  // Ceiling is 2 now, so the beam can't show; set maxLevel 3 path: fade only drops it.
  const c2 = new CueLadder();
  c2.maxLevel = 2;
  run(30, () => c2.update(DT, 5)); // reaches level 2 (anchor), not 3
  c2.update(DT, -30);
  assert.equal(c2.maxLevel, 2); // anchor-prompted scan: no change
  const c3 = new CueLadder();
  run(26, () => c3.update(DT, 5)); // reaches the beam
  c3.maxLevel = 2; // pretend it had faded
  c3.update(DT, -30);
  assert.equal(c3.maxLevel, 3);
});

test("No cues once every left target is found", () => {
  const c = new CueLadder();
  run(30, () => c.update(DT, 10, false));
  assert.equal(c.level, 0);
  assert.equal(c.levelReached[1], 0);
});

// ---------- ScanScore ----------

test("Laterality index and first left find", () => {
  const s = new ScanScore(6, 6);
  for (let i = 1; i <= 6; i++) s.record("r" + i, "R", i);
  s.record("l1", "L", 21.4);
  s.record("l2", "L", 30);
  assert.equal(s.record("l1", "L", 40), false, "no double counting");
  // pR = 1, pL = 1/3 -> (1 - 1/3) / (1 + 1/3) = 0.5
  assert.ok(Math.abs(s.lateralityIndex() - 0.5) < 1e-9);
  assert.equal(s.firstLeftFindSec(), 21.4);
  assert.equal(s.leftRemaining(), 4);
});

test("Done 5: a scripted session gives the card's counts and yaw range", () => {
  const yaw = new YawTracker(10, 0);
  yaw.setMidline(0);
  const cue = new CueLadder();
  const score = new ScanScore(6, 6);
  let t = 0;
  const step = (sec: number, rawYaw: number) =>
    run(sec, () => {
      t += DT;
      cue.update(DT, yaw.update(rawYaw, DT), score.leftRemaining() > 0);
    });

  step(3, 20); // finds right stars
  for (let i = 1; i <= 6; i++) score.record("r" + i, "R", t);
  step(9, 41); // stays right: chime at 8 s
  step(2, -28); // turns left
  for (let i = 1; i <= 4; i++) score.record("l" + i, "L", t);
  step(1, 0);

  const sum = score.summarize(t, yaw.minYawDeg, yaw.maxYawDeg, cue.levelReached);
  const lines = summaryLines(sum);
  assert.equal(lines[0], "Left 4/6 · Right 6/6");
  assert.equal(lines[1], "Turned −28° to +41°");
  assert.equal(sum.cueLevelsReached[1], 1);
  assert.equal(sum.cueLevelsReached[2], 0);
});

test("formatDeg", () => {
  assert.equal(formatDeg(-27.6), "−28°");
  assert.equal(formatDeg(0.2), "0°");
  assert.equal(formatDeg(5), "+5°");
});

// ---------- TargetLayout ----------

test("Layout: same seed, same layout; counts and sides as asked", () => {
  const a = makeLayout({ seed: 7 });
  const b = makeLayout({ seed: 7 });
  assert.deepEqual(a, b);
  const stars = a.filter((i) => i.kind === "star");
  assert.equal(stars.length, 12);
  assert.equal(stars.filter((s) => s.side === "L").length, 6);
  assert.equal(a.filter((i) => i.kind === "distractor").length, 24);
});

test("Layout: nothing in the centre band, inside the table, spaced apart, left items at negative x", () => {
  for (const seed of [1, 2, 3, 42]) {
    const items = makeLayout({ ...LEVELS.Busy, seed });
    for (const it of items) {
      assert.ok(Math.abs(it.x) >= 8, `centre band ${it.x}`);
      assert.ok(Math.abs(it.x) <= 80 - 8 + 1e-9);
      assert.equal(it.side === "L", it.x < 0);
      if (it.surface === "table") assert.ok(it.v >= 8 && it.v <= 82);
      else assert.ok(it.v >= 20 && it.v <= 70);
    }
    for (let i = 0; i < items.length; i++)
      for (let j = i + 1; j < items.length; j++)
        if (items[i].surface === items[j].surface)
          assert.ok(Math.hypot(items[i].x - items[j].x, items[i].v - items[j].v) >= 12);
  }
});

test("Layout: every level places all its items (no silent drops)", () => {
  for (const l of Object.values(LEVELS))
    for (const seed of [1, 2, 3, 42, 99])
      assert.equal(makeLayout({ ...l, seed }).length, (l.stars ?? 0) + (l.distractors ?? 0));
});

test("Layout: left share 0.75 puts 9 of 12 stars on the left", () => {
  const items = makeLayout({ leftShare: 0.75, seed: 3 });
  assert.equal(items.filter((i) => i.kind === "star" && i.side === "L").length, 9);
});
