// 7v7: Around the Press (intermediate). Course 1 of the Around / Through / Over series:
// playing around pressure with the #1, #2 and #3. Lessons come in pairs: LEARN the
// concept, then APPLY it in a game situation.
// Boards: attackDir "right" (our goal at x 0), y = flank (small y = OUR left, where the #3 is).
// The reds face the other way, so THEIR right (#2, #7) is at small y.
// Live steps use ENGINE coords (900×650, our goal at the BOTTOM).
import type { Lesson } from "@/types/lessons";

type Obj = { id: string; type: "player" | "ball" | "arrow"; x: number; y: number; team?: "home" | "away"; label?: string; x1?: number; y1?: number; x2?: number; y2?: number; color?: string; style?: "pass" | "run" };
const P = (id: string, team: "home" | "away", label: string, x: number, y: number): Obj => ({ id, type: "player", x, y, team, label });
const BALL = (x: number, y: number): Obj => ({ id: "ball", type: "ball", x, y });
const ARROW = (id: string, x1: number, y1: number, x2: number, y2: number, style: "pass" | "run" = "run", color = "#FFFFFF"): Obj =>
  ({ id, type: "arrow", x: x1, y: y1, x1, y1, x2, y2, color, style });
const choice = (id: string, question: string, choices: [string, boolean][], optimalNote: string, explanation: string, nudge: string, objects: Obj[], instruction?: string) => ({
  kind: "scenario" as const,
  scenario: {
    id, format: "7v7-2-3-1" as const, type: "decision" as const, difficulty: "intermediate" as const, youAre: "home" as const, attackDir: "right" as const,
    question, ...(instruction ? { instruction } : {}), optimalNote, explanation, nudge,
    answer: { mode: "choice" as const, objectId: null },
    choices: choices.map(([text, correct]) => ({ text, correct })),
    board: { objects },
  },
});
const video = (title: string, name: string) => ({ kind: "video" as const, title, src: `builtin/${name}.mp4`, poster: `builtin/${name}.jpg` });

// Goal-kick picture: keeper on the ball, #3 and #2 split wide level with the edge of the box.
const GK = P("gk", "home", "1", 55, 310);
const D3W = P("d3", "home", "3", 160, 70);
const D2W = P("d2", "home", "2", 160, 550);
const REST = [P("m6", "home", "6", 300, 310), P("m11", "home", "11", 470, 60), P("m7", "home", "7", 470, 560), P("s10", "home", "10", 620, 310)];
const RED_GK_SHAPE = [P("r10", "away", "10", 345, 310), P("r7", "away", "7", 400, 150), P("r11", "away", "11", 400, 470), P("r6", "away", "6", 520, 310)];

// Live zones (engine coords): wide, level with the edge of the box.
const ZONE_LEFT = { x: 18, y: 500, w: 170, h: 110 };
const ZONE_RIGHT = { x: 712, y: 500, w: 170, h: 110 };

export const AROUND_PRESS_LESSONS: Lesson[] = [
  // ───────────────────────── 1 · LEARN: THE BACK TRIANGLE ─────────────────────────
  {
    id: "7v7-ap-back-triangle",
    title: "The Back Triangle",
    description:
      "Playing around the press starts with shape. On our goal kick the #3 and #2 split wide, level with the edge of the box, and the keeper sits behind them as the point of a triangle. One striker can't cover all three.",
    difficulty: "intermediate",
    category: "positioning",
    steps: [
      video("Watch first", "7v7-ap-intro"),
      video("Split wide", "7v7-ap-shape"),
      choice("7v7-ap-choice-wide",
        "Our goal kick. You're the #3. Where should you stand?",
        [["Wide, level with the edge of the box", true], ["Right next to the keeper", false], ["Up by the build-out line", false]],
        "Wide, level with the edge of the box.",
        "When you and the #2 split wide, their striker has to pick one of you, and the other one is free. Stand next to the keeper and one striker can press you both. Stand up by the build-out line and the pass is long and easy to cut out.",
        "Can one striker press you AND the keeper if you're wide?",
        [GK, P("d3", "home", "3", 120, 250), D2W, ...REST, ...RED_GK_SHAPE, BALL(78, 318), ARROW("wide", 125, 235, 160, 90)],
        "You're the #3, the left back."),
      choice("7v7-ap-choice-shape",
        "Which shape makes it hardest for their striker to press us?",
        [["A triangle: #3 and #2 wide and level, keeper behind them", true], ["A straight line: #3, keeper and #2 side by side", false], ["All three close together in the middle", false]],
        "A triangle, with the keeper behind.",
        "In a straight line, a striker standing in front of the keeper blocks the passes both ways. In a triangle, the keeper is behind you, so there's always a pass back to them and another pass across to the far side.",
        "In which shape can the striker block two passes at once?",
        [GK, D3W, D2W, ...REST, ...RED_GK_SHAPE, BALL(78, 318)]),
      {
        kind: "live-scenario",
        title: "Split wide, live",
        body:
          "Our goal kick, and you've drifted in next to the keeper. You're the #3: split wide into the highlighted area, level with the edge of the box. The keeper will play it to you. Receive it in the area 3 times.",
        matchConfig: { format: "7v7", userRole: "lcb", duration: 180000, aiDifficulty: "easy", oppTacticId: "possession", buildoutLines: true, zoneRules: [] },
        scenarioSetup: { forcedRestart: "goalkick", restartTeam: "us", restartX: 450, restartY: 600, repSeconds: 10, startTrigger: "enter-zone", restartDelaySec: 2, restartTo: "lcb", startPositions: { "us:lcb": { fx: 0.42, fy: 0.1 }, "us:rcb": { fx: 0.86, fy: 0.14 } } },
        objective: { type: "receiveInZone", label: "#3 receives wide", role: "lcb", zone: ZONE_LEFT, target: 3 },
      },
      video("The keeper is the point", "7v7-ap-keeper"),
      choice("7v7-ap-choice-back",
        "You've got it wide and their striker is sprinting at you. What's your safest pass?",
        [["Back to the keeper, behind you", true], ["A long ball up the middle", false], ["Try to dribble past the striker", false]],
        "Back to the keeper.",
        "That's why the keeper sits behind you. The striker is running at you, so the pass back is open, and now the striker is on the wrong side of the field.",
        "Who is behind you and free?",
        [P("gk", "home", "1", 55, 330), P("d3", "home", "3", 170, 75), D2W, ...REST, P("r10", "away", "10", 235, 150), P("r7", "away", "7", 390, 140), P("r11", "away", "11", 400, 470), P("r6", "away", "6", 520, 310),
          BALL(188, 84), ARROW("press", 300, 250, 215, 135)]),
      choice("7v7-ap-choice-switch",
        "You passed it back to the keeper. Their striker is still on your side. Where should the keeper play it?",
        [["Out to the #2 on the far side", true], ["Straight back to you", false], ["Up the middle, past the striker", false]],
        "Out to the #2 on the far side.",
        "The striker can't be on both sides at once. One pass back and one pass across moves the ball around the pressure, and your #2 gets it with time and space to step forward.",
        "Which side is the striker NOT on?",
        [P("gk", "home", "1", 55, 330), P("d3", "home", "3", 170, 75), D2W, ...REST, P("r10", "away", "10", 160, 170), P("r7", "away", "7", 390, 140), P("r11", "away", "11", 400, 470), P("r6", "away", "6", 520, 310),
          BALL(78, 338), ARROW("switch", 80, 345, 150, 530, "pass")]),
      {
        kind: "live-scenario",
        title: "Use the keeper, live",
        body:
          "Our goal kick against a pressing team. You're the #3. Get wide into the highlighted area and take the pass. When their striker comes at you, play around them: back to the keeper, or across to the #2. Do it 3 times.",
        matchConfig: { format: "7v7", userRole: "lcb", duration: 180000, aiDifficulty: "medium", oppTacticId: "high-press", buildoutLines: true, zoneRules: [] },
        scenarioSetup: { forcedRestart: "goalkick", restartTeam: "us", restartX: 450, restartY: 600, repSeconds: 12, startTrigger: "enter-zone", startZone: ZONE_LEFT, restartDelaySec: 2, restartTo: "lcb", startPositions: { "us:lcb": { fx: 0.42, fy: 0.1 }, "us:rcb": { fx: 0.86, fy: 0.14 } } },
        objective: { type: "passCount", label: "#3 plays it around: keeper or #2", fromRole: "lcb", toRoles: ["gk", "rcb"], target: 3 },
      },
      {
        kind: "play",
        title: "Now play a 7v7 game",
        body: "Full 7v7 against a pressing team. You're the #3. On every goal kick, split wide and level with the edge of the box. When the striker comes, use the keeper behind you.",
        matchConfig: { format: "7v7", userRole: "lcb", duration: 240000, aiDifficulty: "medium", oppTacticId: "high-press", buildoutLines: true, offside: true, offsideLine: true },
      },
    ],
  },

  // ───────────────────────── 2 · APPLY: GOAL KICK REPS ─────────────────────────
  {
    id: "7v7-ap-goal-kick-reps",
    title: "Goal Kick Reps",
    description:
      "Now use the back triangle against a team that presses. Rep after rep of our goal kick from both sides: get into shape, read where their striker is, take it from the keeper and keep the ball.",
    difficulty: "intermediate",
    category: "positioning",
    steps: [
      video("Game situation", "7v7-ap-gk-reps"),
      {
        kind: "live-scenario",
        title: "Rep 1: the left side",
        body:
          "You're the #3. Split wide into the highlighted area. The keeper plays it to you; take it and find a teammate before their striker gets to you. Do it 3 times.",
        matchConfig: { format: "7v7", userRole: "lcb", duration: 180000, aiDifficulty: "medium", oppTacticId: "high-press", buildoutLines: true, zoneRules: [] },
        scenarioSetup: { forcedRestart: "goalkick", restartTeam: "us", restartX: 450, restartY: 600, repSeconds: 12, startTrigger: "enter-zone", startZone: ZONE_LEFT, restartDelaySec: 2, restartTo: "lcb", startPositions: { "us:lcb": { fx: 0.42, fy: 0.1 }, "us:rcb": { fx: 0.86, fy: 0.14 } } },
        objective: { type: "passCount", label: "#3 receives and finds a teammate", fromRole: "lcb", target: 3 },
      },
      choice("7v7-ap-choice-free-side",
        "Our goal kick. Their striker is standing right in front of our #3. Where should the keeper play it?",
        [["To the #2, on the free side", true], ["To the #3 anyway", false], ["A long kick up the middle", false]],
        "To the #2, on the free side.",
        "Watch where the striker stands before the kick. Whichever side they pick, the other side is free. Playing into the striker just gives the ball away near our goal.",
        "Which of our defenders has nobody near them?",
        [GK, D3W, D2W, ...REST, P("r10", "away", "10", 250, 120), P("r7", "away", "7", 400, 150), P("r11", "away", "11", 400, 470), P("r6", "away", "6", 520, 310), BALL(78, 318)],
        "You're the keeper on this one."),
      {
        kind: "live-scenario",
        title: "Rep 2: the right side",
        body:
          "Now you're the #2, on the right. Split wide into the highlighted area, take the keeper's pass, and find a teammate before their striker gets to you. Do it 3 times.",
        matchConfig: { format: "7v7", userRole: "rcb", duration: 180000, aiDifficulty: "medium", oppTacticId: "high-press", buildoutLines: true, zoneRules: [] },
        scenarioSetup: { forcedRestart: "goalkick", restartTeam: "us", restartX: 450, restartY: 600, repSeconds: 12, startTrigger: "enter-zone", startZone: ZONE_RIGHT, restartDelaySec: 2, restartTo: "rcb", startPositions: { "us:rcb": { fx: 0.58, fy: 0.1 }, "us:lcb": { fx: 0.14, fy: 0.14 } } },
        objective: { type: "passCount", label: "#2 receives and finds a teammate", fromRole: "rcb", target: 3 },
      },
      choice("7v7-ap-choice-touch",
        "You're the #3, wide. The keeper passes to you and their striker is closing in from the middle. Where should your first touch go?",
        [["Away from the striker, toward the sideline and forward", true], ["Inside, toward the middle", false], ["Stop it dead and look up", false]],
        "Away from the striker, out and forward.",
        "The striker is coming from the inside, so the space is outside and in front of you. A first touch that way buys you a second to look up. A touch inside goes straight to them.",
        "Where is the striker coming from, and where's the space?",
        [P("gk", "home", "1", 55, 330), P("d3", "home", "3", 165, 80), D2W, ...REST, P("r10", "away", "10", 260, 190), P("r7", "away", "7", 400, 150), P("r11", "away", "11", 400, 470), P("r6", "away", "6", 520, 310),
          BALL(150, 100), ARROW("press", 300, 240, 230, 160), ARROW("touch", 185, 75, 250, 40)]),
      {
        kind: "live-scenario",
        title: "Keep it in the back",
        body:
          "Our goal kick against a pressing team. You're the #3. Use the triangle: get wide into the highlighted area, take it, play back to the keeper or across when the striker comes, and keep the ball for 15 seconds.",
        matchConfig: { format: "7v7", userRole: "lcb", duration: 180000, aiDifficulty: "medium", oppTacticId: "high-press", buildoutLines: true, zoneRules: [] },
        scenarioSetup: { forcedRestart: "goalkick", restartTeam: "us", restartX: 450, restartY: 600, startTrigger: "enter-zone", startZone: ZONE_LEFT, restartDelaySec: 2, restartTo: "lcb", startPositions: { "us:lcb": { fx: 0.42, fy: 0.1 }, "us:rcb": { fx: 0.86, fy: 0.14 } } },
        objective: { type: "keepPossession", label: "Keep it for 15 seconds", seconds: 15 },
      },
      {
        kind: "play",
        title: "Now play a 7v7 game",
        body: "Full 7v7 against a pressing team. You're the #3. Every goal kick: split wide, read where their striker is, and play around them.",
        matchConfig: { format: "7v7", userRole: "lcb", duration: 240000, aiDifficulty: "medium", oppTacticId: "high-press", buildoutLines: true, offside: true, offsideLine: true },
      },
    ],
  },
];
