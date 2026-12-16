export interface Position {
  x: number;
  y: number;
}

export interface Player {
  id: string;
  side: "us" | "them";
  role: PlayerRole;
  number: number;
  x: number;
  y: number;
  px: number;
  py: number;
  face: number;
  gk?: boolean;
  isUser?: boolean;
  backoff?: number;
  holdT?: number;
  frozenTimer?: number;
  // Frames the restart taker should HOLD their position after taking a throw-in /
  // kick-in, so they play from where they took it instead of instantly snapping
  // back to their formation spot. Decrements each frame; ignored once carrying.
  restartHoldTimer?: number;
  home: RoleConfig;
  // Roam target inside the player's zone box (engine-managed), so they use the
  // whole box instead of pinning to an edge. Re-rolled on arrival / timeout.
  roamX?: number;
  roamY?: number;
  roamTimer?: number;
  // While carrying the ball inside a zone box: the width-lane (screen X) the
  // player is driving up, re-chosen toward open space periodically or when
  // blocked — so they don't hug the inside line. Engine-managed.
  carryLaneX?: number;
  carryTimer?: number;
  // Post-steal escape: a carry direction committed once in winBall() and held
  // for a short window, so a steal turns into one clean carry out of the crowd
  // instead of a per-frame direction fight. Engine-managed.
  escapeAng?: number;
  escapeTimer?: number;
  turnAwayT?: number;   // frames left shielding/turning away from a tight defender
  turnAwayAng?: number;
  // Committed heading while the carrier backs out of congestion, held for a
  // beat so it doesn't flip with whichever defender is momentarily closest.
  evadeAng?: number;
  evadeTimer?: number;
  // ---- Smooth steering (engine-managed) ----
  // Velocity (px/frame): AI players accelerate / ease into spots instead of
  // snapping speed and direction every frame.
  vx?: number;
  vy?: number;
  // Low-passed movement target, so a target that hops a few px frame-to-frame
  // doesn't make the player wobble.
  tgx?: number;
  tgy?: number;
  // Carrier dribble speed (smoothed) and committed dodge side (+1 / -1).
  cspd?: number;
  dodgeSide?: number;
  // Defender's current mark (player id) — sticky so marks don't flip-flop.
  markId?: string;
  // Support-run slot (angle index) + re-evaluation countdown.
  supA?: number;
  supT?: number;
  // Shape-holder has arrived and is standing; only re-starts when the spot has
  // moved meaningfully (stand-then-jog instead of a constant slow creep).
  settled?: boolean;
  shadowT?: number; // frames spent shoulder-to-shoulder with the carrier (side tackle)
}

export type PlayerRole =
  | "you" | "lw" | "rw" | "hold" | "fwd" | "gk"
  | "am" | "lcb" | "rcb" | "lcm" | "rcm";

export interface RoleConfig {
  fx: number;
  fy: number;
  role: "mid" | "wide" | "hold" | "fwd" | "gk" | "am" | "def";
}

export interface Ball {
  x: number;
  y: number;
  owner: Player | null;
  flying: boolean;
  tx: number;
  ty: number;
  kind?: "pass" | "shot";
  targetPlayer?: Player | null;
  lastTouch: "us" | "them";
  // The player who last kicked the ball into flight. `owner` is nulled the
  // instant a pass/shot launches, so this preserves "who lost it" for the
  // turnover freeze when an interception or loose ball flips possession.
  launchedBy?: Player | null;
  onArrive: (() => void) | null;
  // Where a shot was struck from (set on launch for kind === "shot"). Lets the
  // keeper weigh save odds by shot distance and angle, not just placement.
  shotFrom?: { x: number; y: number } | null;
  // Shot in flight: frames until the keeper starts the dive, and whether the
  // keeper has already been beaten (so it isn't re-checked every frame).
  gkReact?: number;
  gkBeaten?: boolean;
  // Intended target of a pass (before accuracy error is applied).
  // Keeper holding the ball in their hands (gathered from the opponents): can't be tackled.
  inHands?: boolean;
  // Lofted ball (cross): flies over players; start point and length for its arc.
  lofted?: boolean;
  loftSX?: number;
  loftSY?: number;
  loftLen?: number;
  aimX?: number;
  aimY?: number;
}

export type GameState = "live" | "dead" | "celebrate";
export type Possession = "us" | "them";

export interface Restart {
  type: "kickoff" | "throwin" | "goalkick" | "corner" | "goal" | "freekick";
  team: "us" | "them";
  x: number;
  y: number;
  taker?: Player;
  _pending?: boolean;
}

export interface Score {
  us: number;
  them: number;
}

export type DefensivePressure = "low" | "medium" | "high" | "full";

// A rectangle in ENGINE pitch coords (W×H). Used by receive-in-zone objectives.
export interface EngineRect { x: number; y: number; w: number; h: number }

// What the player must accomplish in a live "Scenario" lesson step. Tracked by
// engine/scenarioObjective.ts off the engine's possession/goal/state events.
export type ScenarioObjective =
  // fromRole: only passes made BY that role count (and restarts are served to it).
  // carryLineY: the passer (you) must have dribbled past this engine-y line (we
  // attack toward y=0) during this possession before the pass counts.
  // drawWithin: an opponent must be within this many px of the passer when the
  // pass is played (you drew him in / committed him).
  | { type: "passCount"; label: string; target: number; toRole?: string; toRoles?: string[]; fromRole?: string; consecutive?: boolean; carryLineY?: number; drawWithin?: number }
  | { type: "receiveInZone"; label: string; role: string; zone: EngineRect; target?: number; fromRole?: string }
  | { type: "score"; label: string; target: number }
  // carryLineY: the clock only runs once you have dribbled past this line
  // (engine y) in the current spell of possession.
  | { type: "keepPossession"; label: string; seconds: number; carryLineY?: number }
  | { type: "winBack"; label: string; withinSeconds: number; reps?: number };

// Constrained setup for a Scenario step (boundaries/rules ride on zoneRules).
export interface ScenarioSetup {
  forcedRestart?: "throwin" | "goalkick" | "kickoff" | "corner";
  restartTeam?: "us" | "them";
  // Where the restart is taken (engine coords). When set, the forced restart
  // happens here instead of where the ball went out.
  restartX?: number;
  restartY?: number;
  // Rep-based drilling: each rep plays for this many seconds, then the scenario
  // auto-resets to a fresh configured restart and runs again — repeating until
  // the objective's target count is reached. A successful rep resets early.
  // Omitted/0 = single continuous run (no auto-reset).
  repSeconds?: number;
  // Seconds the ball waits at the restart spot BEFORE it's taken — a "get set"
  // window so the player can move into position first. You can move during it.
  // Omitted = the engine's default throw-in pause.
  restartDelaySec?: number;
  // What ends the "get set" pause and starts play:
  //   • "timer"      (default) — the ball is taken when restartDelaySec elapses.
  //   • "enter-zone"           — the ball is held until the player you control
  //                              steps into the objective's receive zone, so the
  //                              rep only starts once you've shown for it. The
  //                              restartDelaySec then acts as a safety cap (if you
  //                              never enter, the rep resets so it can't hang).
  // "enter-zone" requires a receiveInZone objective (it needs a zone to watch).
  startTrigger?: "timer" | "enter-zone";
  // Box to step into for "enter-zone" when the objective has no zone of its own
  // (e.g. passCount / keepPossession drills that start with "get into shape").
  startZone?: EngineRect;
  // Authored starting positions, overriding the formation default for the players
  // you've placed. Keyed "us:<role>" / "them:<role>" (role includes "gk"); value
  // is fractional spawn coords { fx: flank 0..1, fy: depth 0..1 } in the same
  // space the engine's formation uses. Undragged players keep their formation
  // spot. Applied on every kickoff/rep reset so each rep starts identically.
  startPositions?: Record<string, { fx: number; fy: number }>;
  // Who an AI-taken restart is played to (role key, e.g. "lcb"), overriding the objective's role,
  // so a drill can start properly (goal kick → #3 → you) instead of straight to you.
  restartTo?: string;
  // Who takes the restart (role key) instead of the default taker, e.g. "lcb"
  // takes our goal kick and taps it to the keeper (restartTo: "gk"). With
  // restartTo "gk" the keeper then looks to play it back out to YOU.
  restartTaker?: string;
  // Only these opponent roles press the ball (e.g. ["am"]: LOW pressure, just
  // their #10). Everyone else holds their shape: no second presser or cover.
  pressRoles?: string[];
  // Possession support shape: while WE have the ball in our own third, teammates
  // come short to give angles (back two split wide, #6 drops in, near winger
  // shows low, #10 comes to the edge of the middle third).
  possessionShape?: boolean;
  // "gk": the player the restart is played to (restartTo) plays it BACK to the
  // keeper once pressed (or after ~1s), and the keeper switches it to YOU.
  switchVia?: "gk";
}

export interface MatchConfig {
  duration: number; // ms
  format: "3v3" | "5v5" | "7v7" | "9v9" | "11v11";
  speed: number;
  aiDifficulty: "easy" | "medium" | "hard" | "elite";
  defensivePressure?: DefensivePressure;
  buildoutLines?: boolean;
  // Offside rule on/off (off by default), and whether the offside line is drawn
  // (a dotted yellow line level with the second-to-last defender, GK included).
  offside?: boolean;
  offsideLine?: boolean;
  userRole?: string;
  tacticId?: string;     // YOUR team's tactic
  oppTacticId?: string;  // opponent's tactic
  zoneRules?: ZoneRule[];
  // Set on live "Scenario" steps — the objective to complete + dead-ball setup.
  objective?: ScenarioObjective;
  scenarioSetup?: ScenarioSetup;
  // When a lesson's final "play" step launches the match, this skips the /play
  // setup screen and drops straight into the configured game.
  fromLesson?: boolean;
  // Carried so the game's "Full time" overlay can route back to the lesson's
  // feedback/rating summary (every completed lesson should be able to rate,
  // including ones that end in the live game).
  lessonReturn?: {
    id: string;
    title: string;
    score: number;
    total: number;
    pct: number;
  };
}

// Goalkick defensive setups — where the opposition positions on our goalkick
export interface GoalkickSetup {
  id: string;
  name: string;
  positions: { role: string; fx: number; fy: number }[];
}


export interface DrillConfig {
  id: string;
  name: string;
  description: string;
  category: DrillCategory;
  difficulty: 1 | 2 | 3 | 4 | 5;
  format: "3v3" | "5v5" | "7v7" | "9v9" | "11v11";
  objectives: DrillObjective[];
  timeLimit: number;
  setup: DrillSetup;
  coaching: CoachingTip[];
  xpReward: number;
}

export type DrillCategory =
  | "passing"
  | "movement"
  | "defending"
  | "shooting"
  | "positioning"
  | "transition"
  | "set-pieces";

export interface DrillObjective {
  id: string;
  label: string;
  description: string;
  target: number;
  metric: "passes_completed" | "goals" | "interceptions" | "space_found" | "time_in_zone" | "possession_pct";
}

export interface DrillSetup {
  playerPositions: Record<string, Position>;
  ballStart: Position;
  zones?: Zone[];
  cones?: Position[];
}

export interface Zone {
  x: number;
  y: number;
  w: number;
  h: number;
  type: "target" | "danger" | "scoring";
  label?: string;
}

export interface CoachingTip {
  trigger: string;
  message: string;
  priority: number;
}

export interface PlayerProgress {
  level: number;
  xp: number;
  xpToNext: number;
  totalXp: number;
  skills: SkillRatings;
  drillsCompleted: CompletedDrill[];
  matchesPlayed: number;
  achievements: Achievement[];
  completedLessons: string[]; // lesson ids finished in the Learn flow
  lessonScores?: Record<string, number>; // best % score per lesson id
  lessonDates?: Record<string, { first: string; last: string }>; // ISO times a lesson was first / last completed
}

export interface SkillRatings {
  passing: number;
  movement: number;
  defending: number;
  shooting: number;
  positioning: number;
  gameReading: number;
}

export interface CompletedDrill {
  drillId: string;
  completedAt: string;
  score: number;
  stars: 1 | 2 | 3;
  xpEarned: number;
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  unlockedAt: string;
}

export interface WingerBounds {
  lw: { min: number; max: number };
  rw: { min: number; max: number };
}

// When a zone rule is active. Rules with no condition (or "always") apply every
// frame — backward-compatible with the original always-on behavior. The others
// let you layer different boundaries on the same player depending on who has the
// ball and where it is.
export type ZoneCondition =
  | "always"         // applies every frame (default)
  | "attacking"      // this rule's team has possession
  | "defending"      // this rule's team does NOT have possession
  | "ball_own_half"  // ball is in this team's defensive half
  | "ball_opp_half"  // ball is in this team's attacking half
  | "carrier_is";    // a specific player (carrierTeam + carrierRole) has the ball

// How a player uses their zone box when they have no active job (not chasing
// the ball, pressing, or making a run). Omitted = "roam" (the default).
//  - roam:   drift to random points inside the box → uses the whole space
//  - center: ease toward the middle of the box
//  - free:   no roaming; the box is only a boundary, AI tactic/ball logic moves them
export type ZoneMovement = "roam" | "center" | "free";

// On-the-ball tendency for a carrier inside this zone — what they prefer to DO,
// as opposed to `movement` (where they stand when off the ball). Omitted/"default"
// = the normal carrier AI (dribble/pass/shoot by situation).
//  - cross:   wide attacker whips an early ball to a teammate in the box
//  - shoot:   bias toward shooting whenever there's any sight of goal
//  - dribble: prefer to drive with the ball rather than release it early
//  - recycle: keep possession with safe square/back passes
export type ZoneAction = "default" | "cross" | "shoot" | "dribble" | "recycle";

// Off-the-ball tendency for a player inside this zone when a TEAMMATE has the
// ball (they're not the carrier, chaser, or presser). Layers on top of
// `movement`, which only governs idle roaming. Omitted/"default" = normal shape.
//  - hold_width: stay pinned to the wide edge of the box to stretch the defense
//  - drop_deep:  come short toward the ball to offer a link-up / receive option
export type ZoneOffBall = "default" | "hold_width" | "drop_deep";

export interface ZoneRule {
  id: string;
  team: "us" | "them";
  role: string;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  label: string;
  color: string;
  when?: ZoneCondition; // omitted = "always"
  // Only used when when === "carrier_is": which player must hold the ball for
  // this rule to be active.
  carrierTeam?: "us" | "them";
  carrierRole?: string;
  // How the player moves inside the box. Omitted = "roam".
  movement?: ZoneMovement;
  // What the player tends to DO with the ball in this zone. Omitted = "default".
  action?: ZoneAction;
  // What the player tends to do OFF the ball (teammate has it) in this zone.
  // Omitted = "default".
  offBall?: ZoneOffBall;
}

export interface RulePreset {
  id: string;
  name: string;
  description: string;
  builtin?: boolean;
  rules: Omit<ZoneRule, "id">[];
  // Optional full game setup saved with the preset ("Game Setup"). Loading the
  // preset applies these too, in Play Match and in lesson Scenario/Game steps.
  // Older presets have no setup and only carry zone rules.
  setup?: PresetSetup;
}

export interface PresetSetup {
  format: "3v3" | "5v5" | "7v7" | "9v9" | "11v11";
  userRole?: string;
  oppTacticId?: string;
  duration?: number;
  aiDifficulty?: "easy" | "medium" | "hard" | "elite";
  offside?: boolean;
  offsideLine?: boolean;
  buildoutLines?: boolean;
  startPositions?: Record<string, { fx: number; fy: number }>;
}

// One-line summary of a setup for preset descriptions ("5v5 · #6 · build-out lines").
export function describeSetup(setup: PresetSetup | undefined, ruleCount: number): string {
  const parts: string[] = [];
  if (setup) {
    parts.push(setup.format);
    const num: Record<string, number> = { gk: 1, hold: 6, lw: 11, rw: 7, fwd: 10, am: 10, lcb: 5, rcb: 4, lcm: 8, rcm: 10 };
    if (setup.userRole) parts.push(`you: #${num[setup.userRole] ?? setup.userRole}`);
    if (setup.aiDifficulty) parts.push(setup.aiDifficulty);
    if (setup.buildoutLines) parts.push("build-out lines");
    if (setup.offside) parts.push("offside");
    const np = setup.startPositions ? Object.keys(setup.startPositions).length : 0;
    if (np) parts.push(`${np} placed`);
  }
  parts.push(ruleCount ? `${ruleCount} zone rule${ruleCount !== 1 ? "s" : ""}` : "no zone rules");
  return parts.join(" · ");
}

export type GameMode = "match" | "drill" | "free-play";

export interface JoystickVector {
  x: number;
  y: number;
  active: boolean;
}

export interface PillState {
  text: string;
  type: "att" | "def" | "dead";
}
