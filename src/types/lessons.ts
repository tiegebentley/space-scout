// Lesson / scenario model — ported from the soccer-iq-lab teaching app
// (originally a single vanilla-JS index.html). The scenario DATA shape is lifted
// verbatim so existing lab content can be dropped in; the grader and board are
// reimplemented natively (see engine/scenarioGrader.ts, components/lessons/).
import type { MatchConfig, ScenarioObjective, ScenarioSetup } from "./game";

// The lab pitch is a fixed 1000x620 coordinate space; all board/zone/optimal
// coordinates below are in those units. The board component scales to fit.
export const LAB_PITCH = { w: 1000, h: 620 } as const;

// A token on the scenario board — a player, the ball, or an arrow (pass/run line).
export interface BoardObject {
  id: string;
  type: "player" | "ball" | "arrow";
  x: number;
  y: number;
  team?: "home" | "away"; // home = the user's team (blue), away = opponent (red)
  label?: string;         // jersey number, e.g. "6" / "11"
  // Arrow endpoints (lab coords). type==="arrow" only.
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  color?: string;
  style?: "pass" | "run"; // pass = solid, run = dashed
}

// A short role description shown when a player is tapped in an `info` scenario.
export interface InfoCard {
  title?: string;
  text: string;
}

// A rectangular target zone (lab coords). A dragged player satisfies its zone
// constraint if it lands inside ANY of the zones listed for its id.
export interface Zone {
  x: number;
  y: number;
  w: number;
  h: number;
}

// A positional constraint of one player relative to another. Mirrors the 10
// cases the lab grader supports (index.html checkRelation). `relativeTo` is the
// id of the other board object the rule is measured against.
export type RelationRule =
  | { type: "minDistX"; relativeTo: string; min?: number }
  | { type: "minDistY"; relativeTo: string; min?: number }
  | { type: "mustBeAhead"; relativeTo: string; margin?: number }
  | { type: "mustBeBehind"; relativeTo: string; margin?: number }
  | { type: "oppositeSideY"; relativeTo: string }
  | { type: "sameSideY"; relativeTo: string }
  | { type: "widerThan"; relativeTo: string; margin?: number }
  | { type: "minDist"; relativeTo: string; min?: number }
  | { type: "maxDist"; relativeTo: string; max?: number }
  | { type: "relativeZone"; relativeTo: string; rect?: Zone };

// A multiple-choice option (used by `choice`-mode scenarios).
export interface Choice {
  text: string;
  correct: boolean;
}

// One graded teaching scenario. Two answer modes:
//  - move:   the user drags the players named in answer.objectIds; each must
//            satisfy its zones (any-of) AND all of its relations to pass.
//  - choice: the user picks an option from `choices`.
export interface Scenario {
  id: string;
  format: string;       // e.g. "5v5-1-2-1" (informational; board carries positions)
  type?: string;        // "positioning" | "decision" | ...
  difficulty?: "beginner" | "intermediate" | "advanced";
  youAre?: "home" | "away";
  attackDir?: "left" | "right";
  // 7v7: draw the two build-out lines (on the thirds) on the board.
  buildoutLines?: boolean;
  question: string;
  instruction?: string;
  optimalNote?: string; // shown when the answer is revealed/correct
  explanation: string;
  // Escalating hints shown on successive wrong attempts (index clamps to last).
  // `nudge` is a single-hint shorthand. Falls back to optimalNote if neither set.
  nudges?: string[];
  nudge?: string;
  answer:
    | { mode: "move"; objectIds: string[] }
    | { mode: "choice"; objectId?: string | null }
    // arrow: user drags the named arrow's tip into the target `zone`.
    | { mode: "arrow"; objectId: string }
    // info: user taps each named player to reveal its role card; done = all seen.
    | { mode: "info"; objectIds: string[] };
  zones?: Record<string, Zone | Zone[]>;       // by player id (any-of)
  relations?: Record<string, RelationRule[]>;  // by player id (all-of)
  optimals?: Record<string, { x: number; y: number }>;
  optimal?: { x1: number; y1: number; x2: number; y2: number } | null; // arrow optimal
  zone?: Zone | null;          // arrow target zone (the tip must land inside)
  choices?: Choice[] | null;
  infoCards?: Record<string, InfoCard>; // by player id (info mode)
  board: { objects: BoardObject[] };
}

// Scenario objective + setup types live in game.ts (so MatchConfig can carry
// them without a circular import); re-exported for convenience.
export type { ScenarioObjective, ScenarioSetup } from "./game";
import type { SsgConfig } from "@/engine/ssg/types";

/** What a Rondo / Small-Sided step asks of the player before they can move on. */
export type SsgGoal =
  | { type: "finish" }                                  // just play the game out
  | { type: "points" | "streak" | "winBack"; target: number };

// A lesson is an ordered list of steps. Three authoring modes:
//  - Instructional: explain cards + static graded boards ("explain" / "scenario").
//  - Scenario ("live-scenario"): the live engine, constrained by a setup, with an
//    objective to complete.
//  - Game ("play"): free live play, preconfigured.
export type LessonStep =
  | { kind: "explain"; title: string; body: string }
  | { kind: "scenario"; scenario: Scenario }
  | {
      kind: "live-scenario";
      title: string;
      body: string;
      matchConfig: Partial<MatchConfig>;
      objective: ScenarioObjective;
      scenarioSetup?: ScenarioSetup;
    }
  | { kind: "play"; title: string; body: string; matchConfig: Partial<MatchConfig> }
  // Rondo / possession game in a box (small-sided games engine).
  | { kind: "small-sided"; title: string; body: string; config: SsgConfig; goal: SsgGoal }
  // A teaching video (vertical, captions burned in). `src` is a full URL or a
  // path inside the public "lesson-videos" storage bucket (see videoUrl()).
  // `alt` is an optional second version of the same lesson (e.g. Coach Marcus
  // filmed in person); players toggle between `label` (default "AI Coach") and
  // `alt.label`. Watching either one unlocks Next.
  | { kind: "video"; title: string; body?: string; src: string; poster?: string; label?: string; alt?: VideoAlt; decision?: VideoDecision };

export interface VideoAlt { label: string; src: string; poster?: string }

/** Freeze and decide: the clip pauses at `pauseAt` seconds, the player answers, then it plays on
 *  to show what happened. Counts toward the lesson score like a scenario question. */
export interface VideoDecision {
  id: string;
  pauseAt: number;
  question: string;
  choices: { text: string; correct: boolean }[];
  explanation: string;
  nudge?: string;
}

// Resolve a video step's src/poster: full URLs pass through; bare paths point at
// the public Supabase "lesson-videos" bucket.
export function videoUrl(src: string | undefined): string | undefined {
  if (!src) return undefined;
  if (/^https?:\/\//.test(src)) return src;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/lesson-videos/${src.replace(/^\/+/, "")}`;
}

export interface Lesson {
  id: string;
  title: string;
  description: string;
  difficulty?: "beginner" | "intermediate" | "advanced";
  category?: string;
  // Custom lessons only: which Learn group (3v3, 5v5, 7v7, Positions) lists it.
  learnCategory?: CourseCategory;
  steps: LessonStep[];
}

export type CourseCategory = "3v3" | "5v5" | "7v7" | "9v9" | "11v11" | "positions";

export interface Course {
  id: string;
  title: string;
  // Which group the course is listed under on the Learn page.
  category: CourseCategory;
  icon: string;
  level: "beginner" | "intermediate" | "advanced";
  description: string;
  lessonIds: string[];
  // When true the course is shown greyed out with a "Coming Soon" badge and is
  // not clickable. Only the Pilot Course is live for now.
  comingSoon?: boolean;
}
