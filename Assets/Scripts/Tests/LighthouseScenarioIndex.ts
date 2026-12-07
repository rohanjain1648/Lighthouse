/**
 * LighthouseScenarios — LEAF scenarios, one per done criterion in devpost/design-brief.md,
 * plus the card buttons (Again / Level / "Last time").
 *
 *   done1_start          Start ring look-and-hold → chime, stars fade in; nothing before.
 *   done2_star_distractor Far-left star found (pop, chime at the star, green dot); 2 s on a
 *                         distractor does nothing.
 *   done3_cue_ladder     Chime at 8 s, anchor at 15 s, beam at 25 s; a left look clears all.
 *   done4_cue_fade       3 unprompted left scans → chime at 12 s, anchor at 19 s, no beam.
 *   done5_end_card       Time runs out → missed stars pulse 3 s → card on the midline with the
 *                         right counts and turn range (within 1°), Again on the left.
 *   card_buttons         Again (same level, new layout), "Last time" line, Level cycles.
 *
 * Every scenario drives a test head (LEAF cannot turn the preview camera) and releases it at
 * the end. Must not: change the Lens defaults (3-minute limit stays; tests use testTimeLimitSec).
 */
import { ScenarioMetadata } from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata";
import { scenariosIndex } from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator";
import { Done1StartScenario } from "./Done1StartScenario";
import { Done2StarDistractorScenario } from "./Done2StarDistractorScenario";
import { Done3CueLadderScenario } from "./Done3CueLadderScenario";
import { Done4CueFadeScenario } from "./Done4CueFadeScenario";
import { Done5EndCardScenario } from "./Done5EndCardScenario";
import { CardButtonsScenario } from "./CardButtonsScenario";

@component
export class LighthouseScenarioIndex extends BaseScriptComponent {
  @scenariosIndex
  static scenarios: ScenarioMetadata[] = [
    { id: "done1_start", typename: Done1StartScenario.getTypeName() },
    { id: "done2_star_distractor", typename: Done2StarDistractorScenario.getTypeName() },
    { id: "done3_cue_ladder", typename: Done3CueLadderScenario.getTypeName(), parameters: { leaveCuesOn: "0" } },
    { id: "done4_cue_fade", typename: Done4CueFadeScenario.getTypeName() },
    { id: "done5_end_card", typename: Done5EndCardScenario.getTypeName(), parameters: { timeLimitSec: "12" } },
    { id: "card_buttons", typename: CardButtonsScenario.getTypeName(), parameters: { timeLimitSec: "4" } },
  ];
}
