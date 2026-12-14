// 11v11 Intro (4-3-3): back four (#3 #5 #4 #2), one #6 holding, the #8 and #10,
// front three (#11 #9 #7). No build-out line; offside everywhere.
// Boards: attackDir "right" (our goal at x 0), y = flank (small y = OUR left).
import type { Lesson } from "@/types/lessons";

type Obj = { id: string; type: "player" | "ball" | "arrow"; x: number; y: number; team?: "home" | "away"; label?: string; x1?: number; y1?: number; x2?: number; y2?: number; color?: string; style?: "pass" | "run" };
const P = (id: string, team: "home" | "away", label: string, x: number, y: number): Obj => ({ id, type: "player", x, y, team, label });
const BALL = (x: number, y: number): Obj => ({ id: "ball", type: "ball", x, y });
const choice = (id: string, question: string, choices: [string, boolean][], optimalNote: string, explanation: string, nudge: string, objects: Obj[], instruction?: string) => ({
  kind: "scenario" as const,
  scenario: {
    id, format: "11v11-4-3-3" as const, type: "decision" as const, difficulty: "beginner" as const, youAre: "home" as const, attackDir: "right" as const,
    question, ...(instruction ? { instruction } : {}), optimalNote, explanation, nudge,
    answer: { mode: "choice" as const, objectId: null },
    choices: choices.map(([text, correct]) => ({ text, correct })),
    board: { objects },
  },
});
const video = (title: string, name: string) => ({ kind: "video" as const, title, src: `builtin/${name}.mp4`, poster: `builtin/${name}.jpg` });
const AT = (fx: number, fy: number): [number, number] => [Math.round(fy * 1000), Math.round(fx * 620)];
const US: Record<string, [number, number]> = {
  "1": [45, 310], "5": AT(0.4, 0.15), "4": AT(0.6, 0.15), "3": AT(0.12, 0.2), "2": AT(0.88, 0.2), "6": AT(0.5, 0.3),
  "8": AT(0.34, 0.42), "10": AT(0.66, 0.42), "11": AT(0.1, 0.58), "7": AT(0.9, 0.58), "9": AT(0.5, 0.66),
};
const team = (over: Record<string, [number, number]> = {}) => Object.entries({ ...US, ...over }).map(([n, [x, y]]) => P(`h${n}`, "home", n, x, y));
const red = (n: string, fx: number, fy: number) => { const [x, y] = AT(1 - fx, fy); return P(`r${n}`, "away", n, x, y); };
const GAME = { format: "11v11" as const, aiDifficulty: "medium" as const, buildoutLines: false, offside: true, offsideLine: true };
const GK_US = { forcedRestart: "goalkick" as const, restartTeam: "us" as const, restartX: 450, restartY: 600, repSeconds: 12, restartDelaySec: 2 };

export const ELEVEN_V_ELEVEN_LESSONS: Lesson[] = [
  {
    id: "11v11-welcome",
    title: "Welcome to 11v11",
    description: "The full game: two center backs join, the #3 and #2 become full-backs, and we play a 4-3-3. No build-out line any more, and offside counts all over the field.",
    difficulty: "beginner", category: "positioning",
    steps: [
      video("Watch first", "11v11-welcome"),
      choice("11v11-choice-buildout", "It's our goal kick in 11v11. Where are their players allowed to stand?",
        [["Anywhere outside our box: they can press right away", true], ["Behind the build-out line", false], ["In their own half", false]],
        "Anywhere outside our box.",
        "11v11 has no build-out line. Their forwards can stand right on the edge of our box, so read the press before the kick: play out if someone's free, or go long.",
        "Is there a build-out line in 11v11?", [...team(), red("9", 0.5, 0.16), red("11", 0.8, 0.22), red("7", 0.2, 0.22), BALL(70, 310)]),
      choice("11v11-choice-read", "Our goal kick. Their three forwards are pressing our center backs and full-backs, and their midfield has pushed up too. What's the smart choice?",
        [["Go long to the #9 or a winger", true], ["Force it short to the #5", false], ["Dribble out with the keeper", false]],
        "Go long.",
        "When they press with everyone, there's space behind them. A long ball to the #9 or a winger turns their press against them. When they don't press, play it out short.",
        "Where's the space when they all push up?", [...team(), red("9", 0.45, 0.17), red("11", 0.82, 0.24), red("7", 0.18, 0.24), red("8", 0.62, 0.32), red("10", 0.38, 0.32), BALL(70, 310)]),
      choice("11v11-choice-six", "You're the #6 in our 4-3-3. Where's your spot?",
        [["In the middle, just in front of the back four", true], ["Up front with the #9", false], ["Out wide with a winger", false]],
        "In front of the back four.",
        "One #6 holds. You give the back four a pass into the middle and protect them when we lose it. The #8 and #10 go higher.",
        "Who are you protecting?", team(), "You're the #6."),
      {
        kind: "live-scenario",
        title: "Show for the goal kick, live",
        body: "Our goal kick in 11v11, and there's no build-out line, so they can press. You're the #6. Get into the highlighted area in front of the back four and receive the keeper's pass there 3 times.",
        matchConfig: { ...GAME, userRole: "hold", duration: 180000, aiDifficulty: "easy", zoneRules: [] },
        scenarioSetup: { ...GK_US, startTrigger: "enter-zone", restartTo: "hold", startPositions: { "us:hold": { fx: 0.5, fy: 0.42 } } },
        objective: { type: "receiveInZone", label: "#6 receives in front of the back four", role: "hold", zone: { x: 300, y: 420, w: 300, h: 130 }, target: 3 },
      },
      { kind: "play", title: "Now play an 11v11 game", body: "The full game. You're the #6. Stay in front of the back four and give them a pass every time.", matchConfig: { ...GAME, userRole: "hold", duration: 240000 } },
    ],
  },
  {
    id: "11v11-433",
    title: "The 4-3-3",
    description: "Every line of the 4-3-3: the back four, the #6 anchor, the #8 and #10 linking, and the front three. With the ball the full-backs push up and the shape gets big; without it, two tight banks.",
    difficulty: "beginner", category: "positioning",
    steps: [
      video("Watch first", "11v11-433"),
      choice("11v11-choice-fb", "We have the ball in our half. What do the full-backs (#3 and #2) do?",
        [["Push up the sidelines to make the shape big", true], ["Stay next to the center backs", false], ["Run into the middle", false]],
        "Push up the sidelines.",
        "With the ball, the full-backs give width so the wingers can come inside, and so their wingers have to track back. The center backs and the #6 stay behind them.",
        "Who gives the width when the wingers come inside?", team({ "3": AT(0.06, 0.36), "2": AT(0.94, 0.36), "5": AT(0.34, 0.13), "4": AT(0.66, 0.13) })),
      choice("11v11-choice-compact", "They have the ball in midfield. What should our shape do?",
        [["Get compact: two tight banks behind the ball", true], ["Stay spread out", false], ["Everyone chase the ball", false]],
        "Two tight banks.",
        "Without the ball, the back four and the midfield three squeeze together and toward the ball, so there's no space between our lines to play through.",
        "Where do they want to play?", [...team({ "3": AT(0.22, 0.16), "2": AT(0.78, 0.16), "8": AT(0.38, 0.32), "10": AT(0.62, 0.32), "11": AT(0.26, 0.42), "7": AT(0.74, 0.42), "9": AT(0.5, 0.48) }), red("10", 0.5, 0.58), BALL(570, 310)]),
      choice("11v11-choice-nine", "Our #6 has the ball. Where should the #9 be?",
        [["High, level with their last defender", true], ["Deep, next to the #6", false], ["Past their last defender", false]],
        "High on their last line.",
        "The #9 stretches their back four. Stay level with their last defender so a pass in behind is always on, without being offside.",
        "Where can you be onside and still stretch them?", [...team({ "9": AT(0.5, 0.8) }), red("5", 0.4, 0.82), red("4", 0.6, 0.82), BALL(320, 310)], "You're the #9."),
      {
        kind: "live-scenario",
        title: "Keep it as a team, live",
        body: "Our goal kick in 11v11. You're the #8. Hold your spot in the 4-3-3, give a pass, and keep the ball as a team for 20 seconds.",
        matchConfig: { ...GAME, userRole: "lcm", duration: 180000, aiDifficulty: "easy", zoneRules: [] },
        scenarioSetup: { ...GK_US, repSeconds: 26 },
        objective: { type: "keepPossession", label: "Keep it for 20 seconds", seconds: 20 },
      },
      {
        kind: "live-scenario",
        title: "Two tight banks, live",
        body: "They kick off. You're the #10. Get compact with your team and win the ball back within 12 seconds, 3 times.",
        matchConfig: { ...GAME, userRole: "rcm", duration: 180000, aiDifficulty: "easy", zoneRules: [] },
        scenarioSetup: { forcedRestart: "kickoff", restartTeam: "them", repSeconds: 14, restartDelaySec: 2 },
        objective: { type: "winBack", label: "Win it back in 12s", withinSeconds: 12, reps: 3 },
      },
      { kind: "play", title: "Now play an 11v11 game", body: "The full game. You're the #8. Big with the ball, compact without it.", matchConfig: { ...GAME, userRole: "lcm", duration: 240000 } },
    ],
  },
];
