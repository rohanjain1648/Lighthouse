# Lighthouse

![Lighthouse Cover](cover.jpg)

**Turn your head like a lighthouse.** A Snap Spectacles Lens for practising left-side scanning after a stroke.

After a stroke on the right side of the brain, many people develop **left spatial neglect**: their eyes work, but their attention stops at the middle. They eat only the right half of the plate and miss things on their left. Lighthouse moves three paper occupational-therapy techniques onto the person's real kitchen table:

- **Cancellation tests:** find every small gold star among grey shapes on the table and the wall behind it.
- **Anchoring:** a bright amber bar on the table's left edge.
- **The lighthouse strategy:** a beam that sweeps left from the head.

Planned with the Devpost Learn `plan-lens` skill ([`devpost/design-brief.md`](devpost/design-brief.md)). Built by Snap's CLAD agents in Lens Studio 5.23.2 through the Lens Studio MCP. Runs in the Lens Studio preview; no Spectacles needed.

## How it works
1. **Start:** look at the Start ring and hold still for 0.8 s. The midline is computed from the head and table-centre positions, so a head drifting right while starting can't skew the left/right split.
2. **Search:** select stars by **look-and-hold** (0.8 s; no hand needed, since many patients have a weak left hand). Each find chimes from the star's position and leaves a green dot. Grey distractors are not selectable: resting your eyes on things is scanning, and it's never punished.
3. **Cue ladder:** no look past −20° for **8 s** → a chime from the far left. **15 s** → an amber anchor bar. **25 s** → the lighthouse beam. Any left look clears every cue.
4. **Cues fade:** every 3 left scans made with no cue showing lower the top cue by one and add 4 s to each threshold (8/15/25 → 12/19, no beam). Needing the beam gives one step of support back.
5. **End:** all stars found or time up. Missed stars **pulse in place** for 3 s, then a card on the midline shows Left x/6 · Right y/6, how far the head turned (for example −28° to +41°), first left find, cues used, and a comparison with the last session in this run. **Again** sits on the left of the card; **Level** cycles Gentle, Standard, Busy.

## Project layout
| Path | What |
|---|---|
| `devpost/design-brief.md` | The approved design brief from the plan-lens interview |
| `Assets/Scripts/Core/` | Pure TypeScript logic with no Lens Studio imports: `YawTracker`, `DwellSelector`, `CueLadder`, `ScanScore`, `TargetLayout` |
| `Assets/Scripts/Lighthouse*.ts` | Scene wiring: stand-in table, Start ring, targets, cues, audio, card |
| `Assets/Scripts/Tests/` | LEAF scenarios, one per done criterion, plus the card buttons |
| `tests/core.test.ts` | 24 Node tests for the Core logic |

## Run it
- **Lens:** open `Lighthouse.esproj` in Lens Studio 5.23.2 and use the Preview panel. Right-drag to turn your head; hold the view still on a star to select it.
- **Core tests:** `npm test` (Node 22.6+, no install). Result: 24 passing.
- **LEAF:** open Window → LEAF and run the scenarios in `Assets/Scripts/Tests`. Done 5 uses a 12 s time limit through a test parameter; the Lens itself uses 3 minutes.

## Honest limits
- The preview has no real table, so a stand-in 160 × 90 cm table and wall are placed from the head's first forward direction. On real Spectacles, a carer would mark the table edges once.
- "Last time" compares sessions within one run of the Lens only.
- How steady head-holding is for stroke patients, and how the cues feel, can only be judged on real glasses with real patients.
- It's a practice tool, not a clinical assessment; the card supports a therapist and is not a diagnosis.

## Packages
Spectacles Interaction Kit, Spectacles UI Kit and LEAF 2.0.0. LEAF 4.0.0 expects `InteractionKit.lspkg` and doesn't compile with this SIK on Lens Studio 5.23.2.
