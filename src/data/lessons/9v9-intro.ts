// 9v9 Intro (2-5-1): one #6 holding, the #8 and #10 ahead of it, wingers wide, one #9.
// Boards: attackDir "right" (our goal at x 0), y = flank (small y = OUR left).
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
    id, format: "9v9-2-5-1" as const, type: "decision" as const, difficulty: "beginner" as const, youAre: "home" as const, attackDir: "right" as const,
    question, ...(instruction ? { instruction } : {}), optimalNote, explanation, nudge,
    answer: { mode: "choice" as const, objectId: null },
    choices: choices.map(([text, correct]) => ({ text, correct })),
    board: { objects },
  },
});
const video = (title: string, name: string) => ({ kind: "video" as const, title, src: `builtin/${name}.mp4`, poster: `builtin/${name}.jpg` });

// Our 2-5-1 on a board (fx across, fy depth → board x = depth, y = flank).
const AT = (fx: number, fy: number): [number, number] => [Math.round(fy * 1000), Math.round(fx * 620)];
const US: Record<string, [number, number]> = {
  "1": [45, 310], "3": AT(0.36, 0.16), "2": AT(0.64, 0.16), "6": AT(0.5, 0.3), "8": AT(0.33, 0.42), "10": AT(0.67, 0.42),
  "11": AT(0.08, 0.44), "7": AT(0.92, 0.44), "9": AT(0.5, 0.6),
};
const team = (over: Record<string, [number, number]> = {}) => Object.entries({ ...US, ...over }).map(([n, [x, y]]) => P(`h${n}`, "home", n, x, y));
const red = (n: string, fx: number, fy: number) => { const [x, y] = AT(1 - fx, fy); return P(`r${n}`, "away", n, x, y); };
const GAME = { format: "9v9" as const, aiDifficulty: "medium" as const, buildoutLines: true, offside: true, offsideLine: true };

export const NINE_V_NINE_LESSONS: Lesson[] = [
  // ───────────────────────────── 1 · WELCOME TO 9v9 ─────────────────────────────
  {
    id: "9v9-welcome",
    title: "Welcome to 9v9",
    description: "Two more players, a bigger field and a new shape: the 2-5-1. The build-out line is still here, and offside counts. Find your spot in the new team.",
    difficulty: "beginner",
    category: "positioning",
    steps: [
      video("Watch first", "9v9-welcome"),
      choice("9v9-choice-six",
        "You're the #6 in our 2-5-1. Where's your spot?",
        [["In the middle, just in front of the back two", true], ["Up front next to the #9", false], ["Out by the sideline", false]],
        "In the middle, in front of the back two.",
        "The #6 is the one holding midfielder. Sitting just in front of the #3 and #2 gives them a pass into the middle and protects them when we lose the ball. The #8 and #10 are the ones who go higher.",
        "Who are you protecting?",
        team({ "6": AT(0.5, 0.3) }), "You're the #6."),
      choice("9v9-choice-buildout",
        "It's our goal kick. Where do their players have to wait?",
        [["Behind the build-out line, until the ball is played", true], ["Anywhere they want", false], ["On the halfway line", false]],
        "Behind the build-out line.",
        "9v9 keeps the build-out line. On our goal kick (and when our keeper has it in their hands) they have to stay behind it until the ball is played, which gives us time to play out.",
        "What's the yellow line for?",
        [...team(), red("9", 0.5, 0.37), red("8", 0.33, 0.5), red("10", 0.67, 0.5), red("7", 0.2, 0.38), red("11", 0.8, 0.38), BALL(70, 310)]),
      choice("9v9-choice-offside",
        "Our #9 is already past their last defender when the #10 passes to them. What happens?",
        [["Offside: a free kick to them", true], ["Goal kick", false], ["Nothing, play on", false]],
        "Offside.",
        "In 9v9 offside counts. The #9 has to stay level with (or behind) their last defender until the pass is played, then make the run.",
        "Where was the #9 when the pass was played?",
        [...team({ "9": AT(0.52, 0.8), "10": AT(0.62, 0.55) }), red("3", 0.38, 0.74), red("2", 0.62, 0.74), BALL(565, 390), ARROW("pass", 560, 385, 790, 325, "pass")]),
      {
        kind: "live-scenario",
        title: "Show for the goal kick, live",
        body: "Our goal kick in 9v9. You're the #6. Get into your spot in the middle, in front of the back two, inside the highlighted area. The keeper plays it to you. Receive it there 3 times.",
        matchConfig: { ...GAME, userRole: "hold", duration: 180000, aiDifficulty: "easy", zoneRules: [] },
        scenarioSetup: { forcedRestart: "goalkick", restartTeam: "us", restartX: 450, restartY: 600, repSeconds: 12, startTrigger: "enter-zone", restartDelaySec: 2, restartTo: "hold", startPositions: { "us:hold": { fx: 0.5, fy: 0.42 } } },
        objective: { type: "receiveInZone", label: "#6 receives in the middle", role: "hold", zone: { x: 300, y: 420, w: 300, h: 130 }, target: 3 },
      },
      { kind: "play", title: "Now play a 9v9 game", body: "Full 9v9. You're the #6. Stay in the middle, in front of the back two, and give them a pass every time.", matchConfig: { ...GAME, userRole: "hold", duration: 240000 } },
    ],
  },
  // ───────────────────────────── 2 · THE 2-5-1 SHAPE ─────────────────────────────
  {
    id: "9v9-shape",
    title: "The 2-5-1 Shape",
    description: "Every line of the 2-5-1 has a job: the back two, the #6 anchor, the #8 and #10 linking, the wingers stretching, the #9 up top. With the ball the shape gets big; without it, compact.",
    difficulty: "beginner",
    category: "positioning",
    steps: [
      video("Watch first", "9v9-shape"),
      choice("9v9-choice-big",
        "We've just won the ball. What should our shape do?",
        [["Get big: wide and tall", true], ["Stay close together", false], ["Everyone run to the ball", false]],
        "Get big.",
        "With the ball, spread out: the wingers to the sidelines, the #9 high, the back two wide. A big shape makes their defenders cover more ground and opens the gaps.",
        "Where is the space when we spread out?",
        team({ "3": AT(0.18, 0.14), "2": AT(0.82, 0.14), "11": AT(0.05, 0.55), "7": AT(0.95, 0.55), "9": AT(0.5, 0.72) })),
      choice("9v9-choice-compact",
        "They have the ball in the middle of the field. What should our shape do?",
        [["Get compact and squeeze the middle", true], ["Stay spread out wide", false], ["Everyone chase the ball", false]],
        "Get compact.",
        "Without the ball, close the gaps: the wingers tuck in, the #8 and #10 drop next to the #6. A compact shape makes it hard for them to play through the middle.",
        "Where are they trying to play?",
        [...team({ "11": AT(0.22, 0.36), "7": AT(0.78, 0.36), "8": AT(0.38, 0.32), "10": AT(0.62, 0.32), "6": AT(0.5, 0.24), "9": AT(0.5, 0.46) }), red("9", 0.5, 0.6), BALL(600, 310)]),
      choice("9v9-choice-eight",
        "You're the #8. Our #6 has the ball. Where should you be?",
        [["Between their midfield and defense, in a window", true], ["Right next to the #6", false], ["Out on the sideline", false]],
        "Between their lines, in a window.",
        "The #8 and #10 are the link. Standing between their midfielders and defenders, in a gap the ball can reach, lets you receive and turn. Next to the #6 you take away their space.",
        "Where can you receive and turn?",
        [...team({ "8": AT(0.38, 0.52) }), red("6", 0.5, 0.45), red("8", 0.35, 0.42), red("10", 0.65, 0.42), red("3", 0.4, 0.7), red("2", 0.6, 0.7), BALL(320, 310)], "You're the #8."),
      {
        kind: "live-scenario",
        title: "Keep it as a team, live",
        body: "Our goal kick in 9v9. You're the #8. Hold your spot in the shape, give a pass, and keep the ball as a team for 20 seconds.",
        matchConfig: { ...GAME, userRole: "lcm", duration: 180000, aiDifficulty: "easy", zoneRules: [] },
        scenarioSetup: { forcedRestart: "goalkick", restartTeam: "us", restartX: 450, restartY: 600, repSeconds: 26, restartDelaySec: 2 },
        objective: { type: "keepPossession", label: "Keep it for 20 seconds", seconds: 20 },
      },
      {
        kind: "live-scenario",
        title: "Squeeze the middle, live",
        body: "They kick off. You're the #10. Get compact with your team, squeeze the middle, and win the ball back within 12 seconds, 3 times.",
        matchConfig: { ...GAME, userRole: "rcm", duration: 180000, aiDifficulty: "easy", zoneRules: [] },
        scenarioSetup: { forcedRestart: "kickoff", restartTeam: "them", repSeconds: 14, restartDelaySec: 2 },
        objective: { type: "winBack", label: "Win it back in 12s", withinSeconds: 12, reps: 3 },
      },
      { kind: "play", title: "Now play a 9v9 game", body: "Full 9v9. You're the #8. Big with the ball, compact without it.", matchConfig: { ...GAME, userRole: "lcm", duration: 240000 } },
    ],
  },
];
