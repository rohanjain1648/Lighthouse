# Lighthouse

![Lighthouse Cover](cover.jpg)

**Turn your head like a lighthouse.** A Snap Spectacles Lens that helps people practise scanning to the left after a stroke, on their own kitchen table.

> Built for **Learn AR with SPECS (Round 2)**. Planned with the Devpost Learn `plan-lens` skill, built by Snap's **CLAD** agents in **Lens Studio 5.23.2** through the **Lens Studio MCP**, and tested with **LEAF** and Node. Runs in the Lens Studio preview; no Spectacles needed.

---

## Contents
- [The problem](#the-problem)
- [The idea](#the-idea)
- [Who it's for](#who-its-for)
- [Why it needs glasses](#why-it-needs-glasses)
- [A session, step by step](#a-session-step-by-step)
- [Design decisions](#design-decisions)
- [How it was built](#how-it-was-built)
- [Architecture](#architecture)
- [The numbers](#the-numbers)
- [Testing](#testing)
- [Run it yourself](#run-it-yourself)
- [Repository layout](#repository-layout)
- [What's next](#whats-next)

---

## The problem
After a stroke on the right side of the brain, many people develop **left spatial neglect**. Their eyes work, but their attention stops at the middle of the world:

- they eat only the right half of the plate,
- they read only the right half of the page,
- they bump into the left side of door frames.

It isn't a vision problem; it's an **attention** problem. Occupational therapists (OTs) train it with simple paper tools, but between therapy visits people practise alone, with nothing to tell them where their attention stopped.

## The idea
Lighthouse moves three established OT techniques off the paper and onto the person's **real kitchen table**:

| Paper technique | In Lighthouse |
|---|---|
| **Cancellation test:** find every small star on a sheet among other shapes | Gold stars among grey shapes, spread across the table and the wall behind it |
| **Anchoring:** a bright line on the left margin to start from | An amber **anchor bar** that lights up along the table's left edge |
| **The lighthouse strategy:** sweep your head fully left to right, like a beam | A **lighthouse beam** that sweeps left from the head |

Then it adds what paper can't: it **measures how far the head actually turned**, cues only when attention has stopped going left, and steps back as the person improves.

## Who it's for
- **The person practising:** someone in the months after a right-hemisphere stroke, sitting at their own table at home.
- **The occupational therapist:** sets the level and reads the result card (found on each side, turn range, cues used).

## Why it needs glasses
- **It shares your view.** Spectacles know where your head points, and head direction *is* the measure of attention. The Lens knows which stars you turned toward and which side you never visited.
- **It draws in the world.** Stars sit on the real table at real size, the anchor sits on the real table edge, and chimes come from real directions.
- **It leaves your body free.** Every choice is made by looking, so a weak left hand (common with left neglect) is never a barrier.
- **The narrow view is the therapy.** Spectacles show about 32° × 37°. For most Lenses that's a limit to design around. For Lighthouse, it's the point: what's on the left can only be seen by turning left. A phone or a paper sheet puts the whole task in front of you at once.

---

## A session, step by step

### 1. Start, hands-free
Before anything else there's only the table, one glowing **Start ring** lying flat in the middle, and one line of text: *"Look at the ring to begin."* The person looks at the ring and holds still for **0.8 s**: the ring fills, a soft chime plays, and the stars fade in. A right-hand pinch also works, for carers.

The **midline** (what counts as left or right) is computed from the **positions of the head and the table centre**, not from where the head happens to point. Someone whose head drifts right while starting, which is typical for neglect, still gets a correct left/right split.

### 2. Search by look-and-hold
Stars and grey distractors are spread over the table and the wall band behind it. To select a star, rest your view on it: a thin gold ring appears after a moment, fills over **0.8 s**, and the star **pops**, chimes **from its own position**, and leaves a **green dot**. There's no score popup and no text during the session. Over time the table becomes a **coverage map** of where you looked.

Grey distractors **don't respond at all**: no ring, no sound, no error.

### 3. The cue ladder
If the person stops looking left, cues come **from the left**, one step at a time:

| Time without a left look (yaw ≤ −20°) | Cue |
|---|---|
| 0–8 s | Nothing. Most of the time, only stars are visible |
| **8 s** | A **chime from the far left** (spatial audio) |
| **15 s** | The amber **anchor bar** lights up along the table's left edge |
| **25 s** | The **lighthouse beam** sweeps left from the head |

Turning more than 20° left **clears every cue** and restarts the timer. Once every left star is found, no cues play.

### 4. Cues fade as you improve
Every **3 left scans made with no cue showing** lower the highest cue by one and add **4 s** to each threshold. After the first step, the chime comes at 12 s, the anchor at 19 s, and the beam no longer appears. If the person needed the beam anyway, one step of support comes back. The goal is to need no cues at all.

### 5. See the gap
The session ends when every star is found or the time limit (3 minutes) runs out. If stars are left, the **missed stars pulse in place for 3 s**, each with a soft tone, so the person sees *exactly where* their attention didn't go. Against the green dots, the gap is unmistakable.

### 6. The result card
The card appears **on the midline** above the far edge of the table, about 100 cm away and 36 cm wide, so it fits fully inside the view. Text is left-aligned, with a thin **amber anchor stripe on its left edge**, the same anchoring technique as on paper:

```
Left 4/6 · Right 6/6
Turned −28° to +41°
First left find: 21.4 s
Cues: chime 1 · anchor 1 · beam 0
Time 3:00
Last time: Left 2/6
```

Two big look-and-hold buttons:
- **Again** (same level, new layout) sits on the **left** of the card, so starting over is one more look to the left.
- **Level** cycles **Gentle → Standard → Busy**.

If the card isn't in view within 3 s, a small chevron at the edge of the view and a tone from the card's position point to it.

---

## Design decisions

| Decision | Why |
|---|---|
| **Look-and-hold instead of pinch** | Left-side weakness often comes with left neglect; the Lens must work with no left hand |
| **Midline from positions, not head yaw** | A rightward drift at start would otherwise shift the whole left/right split |
| **Distractors never punish looking** | On paper, marking a distractor is an error. With look-and-hold, resting your eyes is scanning, the very behaviour to encourage |
| **Cues escalate slowly, then fade** | Cues that are always on stop working. The Lens shows nothing while scanning is healthy |
| **Missed stars pulse in place** | Turns a score into a place in the room, which a paper test can't do |
| **"Again" on the left of the card** | Even restarting trains one more left look |
| **Card on the midline, 36 cm wide** | A card placed where the head points (often to the right) could be half-missed by exactly these users |
| **Bright colours on a dark-grey panel** | The Spectacles display is additive: black renders as transparent |
| **Focus ring appears after 0.15 s** | Avoids flicker on every star the head sweeps past |

---

## How it was built

### 1. Planned with the Devpost Learn skill pack
The `plan-lens` skill interviewed me about the idea and checked it against AR design practice and the limits of the Lens Studio preview. It produced [`devpost/design-brief.md`](devpost/design-brief.md): the one spatial moment, where every element lives (in cm and degrees), what shows when, the input rules, and **five done criteria** that can be checked in the preview.

### 2. Built by CLAD through the Lens Studio MCP
Snap's CLAD agents read the approved brief and built the Lens in Lens Studio through the **Lens Studio MCP**:
- the stand-in table and wall, materials, and code-built flat meshes (stars, rings, polygons, the beam)
- the Start ring, targets, focus ring, cue visuals, missed-star pulse and result card (Spectacles UI Kit)
- generated sound effects: start chime, star chime, cue chime, attention tone, missed tone, button confirm
- the right-hand pinch through the **Spectacles Interaction Kit**
- the LEAF scenarios, one per done criterion

### 3. Logic first, in plain TypeScript
All behaviour comes from plain TypeScript in `Assets/Scripts/Core` with **no Lens Studio imports**. The same files run inside the Lens and in Node tests. CLAD **wired** this logic into the scene instead of rewriting it.

---

## Architecture

```
            ┌──────────────────────────── Lens Studio scene ────────────────────────────┐
 head pose ─▶ LighthouseMain  (session lifecycle: waiting → running → missed → card)   │
            │      │                                                                     │
            │      ▼                                                                     │
            │ LighthouseSession  (pure logic, no scene access)                           │
            │      │  uses Core:                                                         │
            │      ├── YawTracker     head yaw vs. midline, turn range, time per 10° bin │
            │      ├── DwellSelector  look-and-hold selection with hysteresis           │
            │      ├── CueLadder      8/15/25 s escalation + fading                      │
            │      ├── ScanScore      found L/R, laterality index, card lines            │
            │      └── TargetLayout   seeded star/distractor positions in cm             │
            │      │                                                                     │
            │      ▼  events                                                             │
            │ Views: StandIn · StartRing · Targets · FocusRing · Cues · Chevron ·        │
            │        PromptUI · Card · Audio (spatial)                                   │
            └────────────────────────────────────────────────────────────────────────────┘
```

| Script | Role |
|---|---|
| `LighthouseMain.ts` | Orchestration: the session lifecycle, the head pose each frame, placing views, the time limit, test hooks for LEAF |
| `LighthouseSession.ts` | One practice session as pure logic: feeds the Core modules and emits events |
| `LighthouseStandIn.ts` | Places the preview stand-in table and wall from the head's first forward direction |
| `LighthouseStartRing.ts` | The glowing Start ring, its fill arc, and a SIK Interactable for pinch |
| `LighthouseTargets.ts` | Spawns stars, distractors and green dots from the layout |
| `LighthouseFocusRing.ts` | The gold ring that fills during look-and-hold |
| `LighthouseCues.ts` | The anchor bar and the lighthouse beam, with fade in and out |
| `LighthouseChevron.ts` | Edge-of-view arrow toward things out of view (the only view-attached element) |
| `LighthousePromptUI.ts` | "Look at the ring to begin." (UI Kit) |
| `LighthouseCard.ts` | The result card (UI Kit), with Again and Level |
| `LighthouseAudio.ts` | Spatial audio: plays each sound from a point in the world |
| `LighthouseShapes.ts` / `LighthouseDraw.ts` | Code-built flat meshes (star, disc, ring, arc, polygon), cached and shared |

---

## The numbers

| Parameter | Value | Where |
|---|---|---|
| Stand-in table | 160 × 90 cm, near edge 30 cm in front of the chest, top 45 cm below the eyes | `LighthouseStandIn` / brief |
| Wall band | 20–70 cm above the table top | `TargetLayout` |
| Levels | Gentle 8 stars / 8 distractors · Standard 12 / 24 · Busy 16 / 40 | `TargetLayout.LEVELS` |
| Layout rules | 25% on the wall, nothing within 8 cm of the midline, ≥ 12 cm spacing, seeded | `TargetLayout` |
| Look-and-hold | 0.8 s; acquire within 6°, release beyond 9°, 0.15 s wobble grace | `DwellSelector` |
| Left look | smoothed yaw ≤ −20°; re-arms after returning past −10° | `CueLadder` |
| Cue thresholds | 8 / 15 / 25 s; +4 s per fade step; 3 unprompted scans per step | `CueLadder` |
| Laterality index | (pR − pL) / (pR + pL), where p is the share found on each side | `ScanScore` |
| Time limit | 3 minutes (tests use 12 s through a parameter) | `LighthouseMain` |
| Result card | about 100 cm away, 36 cm wide (fits the ~57 cm view at that distance) | brief |

---

## Testing

### Node unit tests (Core logic): 24 passing
```bash
npm test      # Node 22.6+, no install needed
```
These cover the yaw maths (wrapping across ±180°, smoothing, turn range), look-and-hold timing and hysteresis, every rung of the cue ladder and the fading rules, scoring and card text, and layout guarantees (same seed gives the same layout, no centre items, spacing, every level fits).

### LEAF scenarios (in the Lens Studio preview)
One scenario per done criterion in the brief, in `Assets/Scripts/Tests`:

| Scenario | Checks |
|---|---|
| `done1_start` | Holding on the Start ring for 0.8 s starts the session; nothing else is shown before |
| `done2_star_distractor` | Holding on the far-left star pops it with a chime and a green dot; holding on a distractor for 2 s does nothing |
| `done3_cue_ladder` | Looking right only: chime at 8 s, anchor at 15 s, beam at 25 s; a left look clears them |
| `done4_cue_fade` | Three unprompted left scans: next chime at 12 s, anchor at 19 s, no beam |
| `done5_end_card` | Time out with left stars missed: they pulse, then the card shows the right counts and turn range (±1°) |
| `card_buttons` | Again and Level work by look-and-hold |

LEAF can't turn the preview camera, so the scenarios aim a test head through `LighthouseMain.setTestHead()` / `aimAt()`, held at the design position the stand-in table expects.

---

## Run it yourself
1. Install **Lens Studio 5.23.2**.
2. Clone the repo and open `Lighthouse.esproj`.
3. In the **Preview** panel: click once inside it, **right-drag** to turn your head, and rest the view on the Start ring, then on stars. Look away from the left for a while to see the cue ladder.
4. To run the tests: `npm test` for the Core logic; **Window → LEAF** for the scenarios.

**Packages:** Spectacles Interaction Kit, Spectacles UI Kit, LEAF **2.0.0**. LEAF 4.0.0 expects `InteractionKit.lspkg` and doesn't compile with the Spectacles Interaction Kit that ships with the 5.23.2 template, so this project pins 2.0.0.

---

## Repository layout
```
Lighthouse/
├── Lighthouse.esproj          Lens Studio project
├── devpost/design-brief.md    the approved plan-lens design brief
├── Assets/
│   ├── Scene.scene
│   ├── Scripts/
│   │   ├── Core/              pure TypeScript logic (no Lens Studio imports)
│   │   ├── Lighthouse*.ts     scene wiring and views
│   │   └── Tests/             LEAF scenarios
│   ├── Lighthouse/            materials and meshes
│   └── GeneratedSFX/          generated sound effects
├── Packages/                  SIK, UI Kit, LEAF 2.0.0
├── tests/core.test.ts         24 Node tests
├── .claude/skills/plan-lens   Devpost Learn skill pack
└── cover.jpg
```

---

## What's next
- Try it on real Spectacles with occupational therapists and patients.
- Let a carer mark a real table's left and right edges once, replacing the stand-in.
- Keep results across days so the card shows a trend for the therapist.
- **Meal mode:** look at your plate, and the left half glows faintly until your head has crossed to the left.

---

*Lighthouse is a practice tool to support therapy at home. It does not diagnose.*
