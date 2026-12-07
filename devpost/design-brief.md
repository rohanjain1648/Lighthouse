---
status: approved
---

# Design brief: Lighthouse

<!-- Filled in by plan-lens from the learner's interview. Use the learner's words. Mark any value they didn't choose as (default). -->

## The one spatial moment
A person with left spatial neglect after a right-hemisphere stroke sits at their kitchen table and searches for gold stars among grey distractor shapes on the table and the wall behind it, selecting each star by looking at it and holding still for 0.8 s. When they stop looking left, a chime from the far left, then an amber anchor bar on the table's left edge, then a lighthouse beam sweeping left bring their attention back. The cues fade as they start scanning left on their own.

This moves three paper occupational-therapy techniques onto the real table: the lighthouse strategy (sweep the head fully left to right like a lighthouse beam), a bright anchor line on the left edge, and cancellation tests (find all the small stars).

## Why it belongs on glasses
- Uses: shares your view (head direction is the attention measure) and draws in the world (stars sit on the table and wall at real size). It also leaves the body free: no hand is needed, because many of these patients have a weak left hand.
- Why it's better than the phone or laptop version: head direction is the attention measure, and the narrow display means things on the left are only visible if you actually turn left. On a phone or paper the whole sheet is in front of you at once; here the person has to physically scan, and the Lens can measure how far their head turned (for example −28° to +41°).

## Product or overlay
- Type: product. The practice task is the experience, placed on a real table.
- What the real version would sense: the real kitchen table and the wall behind it. On real SPECS, later, a carer would mark the table's left and right edges once with a pinch.
- Stand-in for the preview: a virtual table, 160 × 90 cm, with a wall band behind its far edge, placed at Lens start from the head's first forward direction. Everything after that (dwell, cues, scoring, card) works for real.

## Where things live
- Where the user is looking during the main task: across the table and the wall band, turning the head left and right. The 160 cm width spans much more than the ~32° view, so the left side is only seen by turning left. That is the point.
- Stand-in table: straight in front of the seated person, centred on the head's first forward direction. Near edge about 30 cm in front of the chest, table top about 45 cm below eye height. 160 cm wide, 90 cm deep (from `TargetLayout` defaults).
- Wall band: behind the table's far edge; wall items 20–70 cm above the table top (from `TargetLayout`).
- Stars and distractors: placed by the existing seeded `makeLayout` (Gentle 8 stars / 8 distractors, Standard 12 / 24, Busy 16 / 40; 25% on the wall; nothing within 8 cm of the midline, so every item is clearly left or right). Gold stars, grey distractors. Star size about 6 cm across (default).
- Start ring: one big glowing ring lying flat in the middle of the table, in the far half of the table so it's easy to see (about 95 cm out, about 25° below eye level). Diameter about 20 cm (default).
- Green dots: small flat green dots left where each found star was, on the table or wall, for the rest of the session.
- Amber anchor bar: along the table's left edge.
- Lighthouse beam: starts at the head's position in the world and sweeps toward the left across the table and wall. It is placed in the world, not stuck to the face.
- Result card: on the midline, not where the head points. Above the far edge of the table, against the wall band, at about eye level, about 100 cm away. About 36 cm wide, so the whole card fits inside the view (about 57 cm wide at that distance). Text left-aligned, light on a dark-but-not-black panel (default), with a thin amber anchor stripe along the card's left edge.
- Card buttons: Again on the left side of the card; Level on the right. Big look-and-hold targets, at least 10 cm wide (default).

## Hands and input
- Select a star: look at it and hold still for 0.8 s (head-ray look-and-hold, the existing `DwellSelector`: acquire within 6°, release beyond 9°, 0.15 s grace). No pinch needed.
- Start, Again, Level: the same look-and-hold, and they also accept a right-hand pinch (SIK) for carers or anyone who prefers it.
- Distractors are not selectable at all: only stars are passed to the dwell selector. Resting the eyes on a distractor does nothing.
- Targets are big and highlight when aimed at: a thin gold ring appears around a star once the head has rested on it for about 0.15 s (so it doesn't flicker on every star passed while scanning), then fills over 0.8 s.
- Voice: none.

## When things show
- Before start: only the table, the Start ring and one short line of text, "Look at the ring to begin." No stars, no distractors.
- Start ring: completes after 0.8 s look-and-hold → ring fills, a soft chime plays, the midline is set, and the stars and distractors fade in.
- Midline: set when the Start ring completes, computed as the direction from the head position to the table centre (from positions), not the head's yaw at that moment. So a head drifting right while starting (typical for neglect) still gets a correct midline and the left/right split of the stars stays correct.
- Star found: it pops (grows a little and then shrinks away), a bright chime plays from the star's own position, and a green dot stays in its place. No text and no score popup during the session.
- Cue ladder (existing `CueLadder`): with no left look (smoothed yaw at or past −20°) for 8 s, a chime plays from the far left; at 15 s the amber anchor bar lights up on the table's left edge; at 25 s the beam sweeps left from the head. Any left look clears all cues. Every three unprompted left scans lowers the highest level by one and adds 4 s to each threshold; needing the beam gives one step of support back. No cues once every left star is found.
- Session end: every star is found, or the time limit runs out (3 minutes for Standard; Gentle and Busy use the same). There is no Finish button during the session; the only things on the table are the stars.
- Missed stars: if time runs out with stars unfound, they pulse gently in place for 3 s with a soft tone from each, so the person sees exactly where their attention didn't go. Then the stars fade and the card appears.
- Result card: shows the lines from `summaryLines`: Left 4/6 · Right 6/6, Turned −28° to +41°, first left find, cues used, and time. If there was an earlier session in this run, one more line compares with it, for example "Last time: Left 2/6". The card stays until Again or Level is chosen, so a therapist can read it later.
- Again: same level, new layout (new seed). Level: cycles Gentle → Standard → Busy.
- If something needs attention out of view: a small chevron at the edge of the view points to it, plus a quiet tone from its position. Used for the Start ring when it's out of view at the beginning and for the card if it isn't in view within 3 s.

## Done criteria
Each one can be checked in Lens Studio's preview. In the preview, turning the head means looking around with the mouse, and look-and-hold means keeping the view still on a target.
1. **Start:** if I look at the Start ring and hold still for 0.8 s, it fills, a chime plays, and the stars and distractors fade in on the table and the wall. Before that, nothing else is shown.
2. **Finding a star, ignoring a distractor:** if I hold on the far-left star for 0.8 s, it pops, a chime plays from its position, and a green dot stays where it was. If I hold on a grey distractor for 2 s, nothing happens: no ring, no sound.
3. **The cue ladder:** if I keep looking right of centre and never turn left, a chime plays from the far left at 8 s, the amber anchor bar lights up along the table's left edge at 15 s, and the beam sweeps left at 25 s. As soon as I turn more than 20° left, all cues disappear.
4. **Cues fade with progress:** if I make three left scans on my own (look right, then turn past 20° left, before any cue appears), the support steps down. On the next long wait, the chime comes later (12 s instead of 8 s), the anchor at 19 s, and the beam doesn't appear at all.
5. **The end:** if I let the time run out with some left stars unfound, those stars pulse in place for 3 s, then the card appears on the midline above the table. It shows the right counts (for example Left 4/6 · Right 6/6) and how far I turned, within 1°, with Again on the left side of the card.

## Out of scope
- Finding the real kitchen table. The preview uses the virtual stand-in table; on real SPECS a carer would later mark the table's left and right edges once with a pinch.
- Keeping sessions across days. "Last time" compares only sessions within this run of the Lens; storing results between runs is a later step for SPECS.
- Counting distractors as errors. On paper, marking a distractor is an error, but with look-and-hold, resting your eyes on things is just scanning, which is the behaviour to encourage. Distractors only make the search harder.
- A Finish button during the session.
- Voice input.

## Risks and open questions
- Look-and-hold with the head is the main input, which goes beyond the standard SIK interactions. It works in the preview through mouse look, and the existing `DwellSelector` logic is unit-tested, but how steadily stroke patients can hold their heads on real glasses is still unproven (feel unproven).
- The 3-minute time limit makes done criterion 5 slow to check by hand. LEAF tests may use a shorter time limit through a test setting, without changing the 3 minutes in the Lens (default).
- How cues feel (chime volume, beam brightness against a real kitchen) and comfort over a full session can only be judged on real glasses.
- This is a practice tool, not a clinical assessment. The card's numbers support a therapist; they are not a diagnosis (default framing).

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.
- Reuse the existing pure-TypeScript logic in `Assets/Scripts/Core` (`YawTracker`, `DwellSelector`, `CueLadder`, `ScanScore`, `TargetLayout`) and its 24 Node tests; wire it into the scene rather than rewriting it. Head look-and-hold is the primary input; SIK right-hand pinch is the alternative on Start, Again and Level.

## After the build: judge it
This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the step card 15 cm lower and next to the pan. Make the Next button twice as big. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit.** Record a video under 3 minutes of your Lens in the preview, public on YouTube. Make your repo public with your Lens Studio project and this `devpost/` folder. Details are on the hackathon site: https://learn-specs.devpost.com/resources
