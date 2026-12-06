// 5v5: Building Out of the Back (Beginner) — the first three lessons of the
// phase course (course plan: lessons 1–3). Each opens with its tactics-board
// video, then Think / Move steps, a live drill and a game.
//
// Coordinate spaces: static boards use LAB coords (1000×620, our goal on the
// left attacking right, so y≈0 is our LEFT touchline); live steps use ENGINE
// coords (900×650, our goal at the bottom).
import type { Lesson } from "@/types/lessons";
import { W, H } from "@/engine/constants";

const HOME = (p: string) => [
  { id: `${p}-gk`, type: "player" as const, x: 70, y: 310, team: "home" as const, label: "1" },
  { id: `${p}-6`, type: "player" as const, x: 230, y: 310, team: "home" as const, label: "6" },
  { id: `${p}-11`, type: "player" as const, x: 330, y: 120, team: "home" as const, label: "11" },
  { id: `${p}-7`, type: "player" as const, x: 330, y: 500, team: "home" as const, label: "7" },
  { id: `${p}-10`, type: "player" as const, x: 470, y: 310, team: "home" as const, label: "10" },
];
const AWAY = (p: string) => [
  { id: `${p}-a10`, type: "player" as const, x: 390, y: 310, team: "away" as const, label: "10" },
  { id: `${p}-a7`, type: "player" as const, x: 420, y: 160, team: "away" as const, label: "7" },
  { id: `${p}-a11`, type: "player" as const, x: 420, y: 460, team: "away" as const, label: "11" },
  { id: `${p}-a6`, type: "player" as const, x: 560, y: 310, team: "away" as const, label: "6" },
  { id: `${p}-a1`, type: "player" as const, x: 940, y: 310, team: "away" as const, label: "1" },
];

// ─────────────────────────────────────────────────────────────────────────────
// Lesson 1 — Meet your 5v5 team
// ─────────────────────────────────────────────────────────────────────────────
export const MEET_TEAM_LESSON: Lesson = {
  id: "meet-your-5v5-team",
  title: "Meet Your 5v5 Team",
  description: "Five players, five jobs. Learn every number, name and job, and the diamond shape. Every job has two halves: with the ball and without it.",
  difficulty: "beginner",
  category: "positioning",
  steps: [
    {
      kind: "video",
      title: "Watch first: Five numbers, one team",
      body: "Watch the whole video. Then you'll meet each player yourself.",
      src: "builtin/meet-your-5v5-team.mp4",
      poster: "builtin/meet-your-5v5-team.jpg",
    },
    {
      kind: "scenario",
      scenario: {
        id: "mt-roles",
        format: "5v5-1-2-1",
        type: "positioning",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        question: "Meet your team. Tap each Blue player to learn their job.",
        instruction: "Tap each highlighted player. View all 5 to continue.",
        optimalNote: "That's your whole team: one, six, seven, eleven, ten.",
        explanation:
          "Five jobs, one team. Every job has two halves: what you do when we have the ball, and what you do when we don't.",
        answer: { mode: "info", objectIds: ["mt-gk", "mt-6", "mt-7", "mt-11", "mt-10"] },
        infoCards: {
          "mt-gk": { title: "#1 · Goalkeeper", text: "With the ball: starts our attacks and is always there for a pass back. Without it: protects the goal and talks to the team." },
          "mt-6": { title: "#6 · Holding midfielder", text: "With the ball: plays in front of the keeper, connects everyone and makes the first pass out. Without it: protects the middle." },
          "mt-7": { title: "#7 · Right winger", text: "With the ball: stays wide on the right and stretches the field. Without it: stays goal side of their winger." },
          "mt-11": { title: "#11 · Left winger", text: "With the ball: stays wide on the left and stretches the field. Without it: stays goal side of their winger." },
          "mt-10": { title: "#10 · Attacking midfielder", text: "With the ball: plays highest and makes things happen near their goal. Without it: presses first." },
        },
        board: { objects: HOME("mt") },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "mt-who-left",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        question: "We're attacking to the right. Who stays wide on the LEFT?",
        optimalNote: "The #11, our left winger.",
        explanation: "The #11 is the left winger: stay wide on the left and stretch the field. The #7 does the same on the right.",
        nudge: "Wingers stay wide. Which number plays on the left?",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "#11", correct: true },
          { text: "#7", correct: false },
          { text: "#6", correct: false },
        ],
        board: { objects: HOME("mt2") },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "mt-press-first",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        question: "We just lost the ball. Who presses first?",
        optimalNote: "The #10. It's the closest to their goal, so it presses first.",
        explanation: "Every job has two halves. With the ball, the #10 creates chances. Without it, the #10 presses first, and everyone behind cuts out the next pass.",
        nudge: "Think about who plays highest, closest to their goal.",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "#10", correct: true },
          { text: "#1", correct: false },
          { text: "#6", correct: false },
        ],
        board: { objects: [...HOME("mt3"), { id: "mt3-a6", type: "player", x: 560, y: 330, team: "away", label: "6" }, { id: "mt3-ball", type: "ball", x: 575, y: 340 }] },
      },
    },
    {
      kind: "live-scenario",
      title: "Play your position: left winger",
      body: "You're the #11, our left winger. Stay wide on the left and stretch the field. Receive the ball in your wide lane 3 times.",
      matchConfig: { format: "5v5", userRole: "lw", duration: 180000, aiDifficulty: "easy", buildoutLines: true, zoneRules: [] },
      scenarioSetup: { forcedRestart: "goalkick", restartTeam: "us", repSeconds: 12, restartDelaySec: 4 },
      objective: { type: "receiveInZone", label: "#11 receives wide", role: "lw", zone: { x: 18, y: H * 0.3, w: 190, h: H * 0.5 }, target: 3 },
    },
    {
      kind: "play",
      title: "Now play a 5v5 game",
      body: "A full 5v5. You're the #11: stay wide when we have the ball, and stay goal side of their winger when we don't.",
      matchConfig: { format: "5v5", userRole: "lw", duration: 180000, aiDifficulty: "medium", buildoutLines: true, zoneRules: [] },
    },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// Lesson 2 — What is building out of the back?
// ─────────────────────────────────────────────────────────────────────────────
export const WHAT_IS_BUILDING_OUT_LESSON: Lesson = {
  id: "what-is-building-out",
  title: "What Is Building Out of the Back?",
  description: "The build-out line rules, why we pass our way out instead of kicking it long, and how: Reset. Find your shape. Stretch.",
  difficulty: "beginner",
  category: "attacking",
  steps: [
    {
      kind: "video",
      title: "Watch first: Reset · Find your shape · Stretch",
      body: "Watch the whole video. Then you'll answer and move the players yourself.",
      src: "builtin/what-is-building-out.mp4",
      poster: "builtin/what-is-building-out.jpg",
    },
    {
      kind: "scenario",
      scenario: {
        id: "wb-punt",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        buildoutLines: true,
        question: "Goal kick for us. Can our keeper punt it long?",
        optimalNote: "No. In 5v5 the keeper can't punt or drop-kick it.",
        explanation: "No punts. Instead, the other team has to back off behind the build-out line, and we use that time to pass our way out.",
        nudge: "Remember the first rule in the video.",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "No: we pass it out", correct: true },
          { text: "Yes, as far as possible", correct: false },
          { text: "Only on a goal kick", correct: false },
        ],
        board: { objects: [...HOME("wb1"), ...AWAY("wb1").map((o) => ({ ...o, x: Math.max(o.x, 345) }))] },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "wb-cross",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        buildoutLines: true,
        question: "Their team is waiting behind the build-out line. When can they come and press?",
        optimalNote: "The moment our keeper plays the ball.",
        explanation: "They wait behind the line until our keeper plays it. Then they can press, so our first pass has to be a good one.",
        nudge: "What has to happen first?",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "The moment our keeper plays the ball", correct: true },
          { text: "Whenever they want", correct: false },
          { text: "After the ball crosses halfway", correct: false },
        ],
        board: { objects: [...HOME("wb2"), ...AWAY("wb2").map((o) => ({ ...o, x: Math.max(o.x, 345) }))] },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "wb-stretch",
        format: "5v5-1-2-1",
        type: "movement",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        buildoutLines: true,
        question: "Stretch! Drag the #11 and the #7 wide and high, so they can't guard everyone.",
        instruction: "Drag both wingers out to their touchlines, past the build-out line.",
        optimalNote: "Wide and high: now the field is big, and their players are spread thin.",
        explanation: "Stretch means spread out, wide and high. Wingers go to the touchlines and up past the build-out line, so the other team can't cover everyone.",
        nudges: ["Wide means right by the touchline.", "High means up past the build-out line."],
        answer: { mode: "move", objectIds: ["wb3-11", "wb3-7"] },
        zones: { "wb3-11": { x: 345, y: 0, w: 250, h: 110 }, "wb3-7": { x: 345, y: 510, w: 250, h: 110 } },
        optimals: { "wb3-11": { x: 430, y: 45 }, "wb3-7": { x: 430, y: 575 } },
        board: { objects: [...HOME("wb3").map((o) => (o.label === "11" || o.label === "7" ? { ...o, x: 260, y: o.label === "11" ? 230 : 390 } : o)), ...AWAY("wb3").map((o) => ({ ...o, x: Math.max(o.x, 345) }))] },
      },
    },
    {
      kind: "live-scenario",
      title: "Get it past their first line",
      body: "Our goal kick. You're the #10. Find space past their first line of players and receive the ball there 3 times.",
      matchConfig: { format: "5v5", userRole: "fwd", duration: 180000, aiDifficulty: "easy", buildoutLines: true, zoneRules: [] },
      scenarioSetup: { forcedRestart: "goalkick", restartTeam: "us", repSeconds: 15, restartDelaySec: 4 },
      objective: { type: "receiveInZone", label: "#10 receives past their first line", role: "fwd", zone: { x: 18, y: H * 0.15, w: W - 36, h: H * 0.27 }, target: 3 },
    },
    {
      kind: "play",
      title: "Now play a 5v5 game",
      body: "A full 5v5 with build-out lines on. Every goal kick: reset, find your shape, stretch.",
      matchConfig: { format: "5v5", userRole: "fwd", duration: 180000, aiDifficulty: "medium", buildoutLines: true, zoneRules: [] },
    },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// Lesson 3 — Triangles, windows, opening up
// ─────────────────────────────────────────────────────────────────────────────
export const TRIANGLES_WINDOWS_LESSON: Lesson = {
  id: "triangles-windows-opening-up",
  title: "Triangles, Windows, Opening Up",
  description: "How to get the ball: make a triangle (an angle of support), find a window (a passing lane), and open up so your first touch goes forward.",
  difficulty: "beginner",
  category: "attacking",
  steps: [
    {
      kind: "video",
      title: "Watch first: Make a triangle · Find a window · Open up",
      body: "Watch the whole video. Then you'll find the windows yourself.",
      src: "builtin/triangles-windows-opening-up.mp4",
      poster: "builtin/triangles-windows-opening-up.jpg",
    },
    {
      kind: "scenario",
      scenario: {
        id: "tw-window",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        question: "Our #6 has the ball. Who has a window?",
        optimalNote: "The #11. Nobody is in the way.",
        explanation: "A window is a gap between defenders: a passing lane. The #10 is hiding behind their #10, so that pass is blocked. The #11 can see the ball through a gap.",
        nudge: "Look for the player with no red player between them and the ball.",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "#11", correct: true },
          { text: "#10", correct: false },
          { text: "#7", correct: false },
        ],
        board: {
          objects: [
            { id: "tw-gk", type: "player", x: 70, y: 310, team: "home", label: "1" },
            { id: "tw-6", type: "player", x: 250, y: 310, team: "home", label: "6" },
            { id: "tw-11", type: "player", x: 400, y: 90, team: "home", label: "11" },
            { id: "tw-10", type: "player", x: 450, y: 310, team: "home", label: "10" },
            { id: "tw-7", type: "player", x: 330, y: 540, team: "home", label: "7" },
            { id: "tw-a10", type: "player", x: 350, y: 310, team: "away", label: "10" },
            { id: "tw-a7", type: "player", x: 330, y: 445, team: "away", label: "7" },
            { id: "tw-a11", type: "player", x: 330, y: 175, team: "away", label: "11" },
            { id: "tw-a6", type: "player", x: 560, y: 300, team: "away", label: "6" },
            { id: "tw-ball", type: "ball", x: 268, y: 330 },
          ],
        },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "tw-angle",
        format: "5v5-1-2-1",
        type: "movement",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        question: "The #10 is hiding behind their #10. Drag the #10 to an angle so the ball can reach you.",
        instruction: "Take a step to the side, out of the straight line, into a window.",
        optimalNote: "Now it's a triangle with the #6 and the #11, and the ball can reach you. That's an angle of support.",
        explanation: "In a straight line, one defender blocks everything. A step to the side makes a triangle, and opens a window for the pass.",
        nudges: ["Don't stand straight behind a defender.", "Step to the side, where you can see the ball."],
        answer: { mode: "move", objectIds: ["ta-10"] },
        zones: { "ta-10": [{ x: 400, y: 380, w: 170, h: 130 }, { x: 400, y: 120, w: 170, h: 120 }] },
        optimals: { "ta-10": { x: 460, y: 420 } },
        board: {
          objects: [
            { id: "ta-gk", type: "player", x: 70, y: 310, team: "home", label: "1" },
            { id: "ta-6", type: "player", x: 250, y: 310, team: "home", label: "6" },
            { id: "ta-11", type: "player", x: 400, y: 90, team: "home", label: "11" },
            { id: "ta-10", type: "player", x: 450, y: 310, team: "home", label: "10" },
            { id: "ta-7", type: "player", x: 330, y: 560, team: "home", label: "7" },
            { id: "ta-a10", type: "player", x: 350, y: 310, team: "away", label: "10" },
            { id: "ta-a6", type: "player", x: 600, y: 310, team: "away", label: "6" },
            { id: "ta-ball", type: "ball", x: 268, y: 330 },
          ],
        },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "tw-open",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        question: "The #6 is about to pass to you, the #7. How should you stand before the ball arrives?",
        optimalNote: "Sideways (open), so you can see the ball and the field.",
        explanation: "Opening up means turning your body sideways before the ball comes. Then you can see the ball and the field, and your first touch can go forward, away from pressure.",
        nudge: "You want to see two things at once.",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "Sideways, so I can see the ball and the field", correct: true },
          { text: "Facing our own goal", correct: false },
          { text: "Facing the touchline", correct: false },
        ],
        board: { objects: [...HOME("to"), { id: "to-a7", type: "player", x: 420, y: 470, team: "away", label: "7" }, { id: "to-ball", type: "ball", x: 248, y: 330 }] },
      },
    },
    {
      kind: "live-scenario",
      title: "Triangles and windows: 5 passes",
      body: "Our goal kick. You're the #6. Make triangles, find windows, open up, and complete 5 passes as a team.",
      matchConfig: { format: "5v5", userRole: "hold", duration: 180000, aiDifficulty: "easy", buildoutLines: true, zoneRules: [] },
      scenarioSetup: { forcedRestart: "goalkick", restartTeam: "us", repSeconds: 20, restartDelaySec: 4 },
      objective: { type: "passCount", label: "Complete 5 passes", target: 5 },
    },
    {
      kind: "play",
      title: "Now play a 5v5 game",
      body: "A full 5v5. You're the #6: make a triangle, find a window, open up.",
      matchConfig: { format: "5v5", userRole: "hold", duration: 180000, aiDifficulty: "medium", buildoutLines: true, zoneRules: [] },
    },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// Lesson 6 — The #10: the highest player
// ─────────────────────────────────────────────────────────────────────────────
const TEN_BOARD = (p: string, tenX: number, tenY: number, extra: { id: string; type: "player" | "ball"; x: number; y: number; team?: "home" | "away"; label?: string }[] = [], behind = false) => [
  { id: `${p}-gk`, type: "player" as const, x: 70, y: 310, team: "home" as const, label: "1" },
  { id: `${p}-6`, type: "player" as const, x: 200, y: 310, team: "home" as const, label: "6" },
  { id: `${p}-11`, type: "player" as const, x: 440, y: 75, team: "home" as const, label: "11" },
  { id: `${p}-7`, type: "player" as const, x: 440, y: 545, team: "home" as const, label: "7" },
  { id: `${p}-10`, type: "player" as const, x: tenX, y: tenY, team: "home" as const, label: "10" },
  { id: `${p}-a10`, type: "player" as const, x: behind ? 385 : 330, y: 310, team: "away" as const, label: "10" },
  { id: `${p}-a7`, type: "player" as const, x: behind ? 395 : 350, y: 180, team: "away" as const, label: "7" },
  { id: `${p}-a11`, type: "player" as const, x: behind ? 395 : 350, y: 440, team: "away" as const, label: "11" },
  ...extra.map((o) => ({ ...o })),
];

export const THE_TEN_LESSON: Lesson = {
  id: "the-10-highest-player",
  title: "The #10: The Highest Player",
  description: "The #10's job when we build out: pin their #6, check in at an angle into a window, then turn. And when you can't turn, play it back or one touch out wide.",
  difficulty: "beginner",
  category: "positioning",
  steps: [
    {
      kind: "video",
      title: "Watch first: Pin · Check in · Turn",
      body: "Watch the whole video. Then you'll play the #10 yourself.",
      src: "builtin/the-10-highest-player.mp4",
      poster: "builtin/the-10-highest-player.jpg",
    },
    {
      kind: "scenario",
      scenario: {
        id: "ten-why-high",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        buildoutLines: true,
        question: "Our goal kick. Why does the #10 start high, right by their #6?",
        optimalNote: "To pin their #6: while they watch you, they can't press our #6.",
        explanation: "That's pinning. The #10 stays high so their #6 has to stay with you. Now our #6 has time on the ball.",
        nudge: "Think about who their #6 would press if you weren't there.",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "So their #6 watches me and can't press our #6", correct: true },
          { text: "So the keeper can kick it long to me", correct: false },
          { text: "So I'm out of the way", correct: false },
        ],
        board: { objects: TEN_BOARD("tw1", 640, 300, [{ id: "tw1-a6", type: "player", x: 690, y: 300, team: "away", label: "6" }, { id: "tw1-ball", type: "ball", x: 88, y: 330 }], true) },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "ten-check-in",
        format: "5v5-1-2-1",
        type: "movement",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        question: "Our #6 has the ball. Check in: drag the #10 toward the ball, at an angle, into a window.",
        instruction: "Come toward the ball, but not straight down the middle behind their #10.",
        optimalNote: "Checked in at an angle, in the window between their #10 and #7: the ball can reach you, and you can see the goal.",
        explanation: "Run straight down the middle and you're hiding behind their #10. Check in at an angle, into a gap between defenders, so the ball can reach you.",
        nudges: ["Not straight down the middle.", "Find the gap between two red players."],
        answer: { mode: "move", objectIds: ["tw2-10"] },
        zones: { "tw2-10": [{ x: 390, y: 165, w: 140, h: 125 }, { x: 390, y: 330, w: 140, h: 125 }] },
        optimals: { "tw2-10": { x: 455, y: 205 } },
        board: { objects: TEN_BOARD("tw2", 640, 300, [{ id: "tw2-a6", type: "player", x: 690, y: 300, team: "away", label: "6" }, { id: "tw2-ball", type: "ball", x: 218, y: 330 }]) },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "ten-cant-turn",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        question: "You've got the ball, but their #6 is right on your back. What do you do?",
        optimalNote: "Play it back, or one touch out to a winger.",
        explanation: "If a defender is tight on your back, turning loses the ball. Play it back to the #6, or one touch out to a winger, then move again (or spin in behind).",
        nudge: "Can you see the goal with a defender right behind you?",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "Play it back, or one touch out to a winger", correct: true },
          { text: "Turn anyway", correct: false },
          { text: "Stop and wait", correct: false },
        ],
        board: { objects: TEN_BOARD("tw3", 455, 205, [{ id: "tw3-a6", type: "player", x: 500, y: 205, team: "away", label: "6" }, { id: "tw3-ball", type: "ball", x: 440, y: 225 }]) },
      },
    },
    {
      kind: "live-scenario",
      title: "Check in and receive between the lines",
      body: "Our goal kick. You're the #10. Start high, then check in at an angle and receive in the space between their players 3 times.",
      matchConfig: { format: "5v5", userRole: "fwd", duration: 180000, aiDifficulty: "easy", buildoutLines: true, zoneRules: [] },
      scenarioSetup: { forcedRestart: "goalkick", restartTeam: "us", repSeconds: 15, restartDelaySec: 4 },
      objective: { type: "receiveInZone", label: "#10 receives between the lines", role: "fwd", zone: { x: W * 0.22, y: H * 0.28, w: W * 0.56, h: H * 0.22 }, target: 3 },
    },
    {
      kind: "play",
      title: "Now play a 5v5 game",
      body: "A full 5v5. You're the #10: pin their #6, check in at an angle, and turn when you can.",
      matchConfig: { format: "5v5", userRole: "fwd", duration: 180000, aiDifficulty: "medium", buildoutLines: true, zoneRules: [] },
    },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// Lesson 7 — The keeper: set it up
// ─────────────────────────────────────────────────────────────────────────────
type BoardObj = { id: string; type: "player" | "ball"; x: number; y: number; team?: "home" | "away"; label?: string };
// Our square after the twist: #6 open and flat on one side, #11 beside the keeper on the other.
const GK_BOARD = (p: string, gk: [number, number], r10: [number, number], extra: BoardObj[] = [], behind = false) => [
  { id: `${p}-gk`, type: "player" as const, x: gk[0], y: gk[1], team: "home" as const, label: "1" },
  { id: `${p}-6`, type: "player" as const, x: 120, y: 470, team: "home" as const, label: "6" },
  { id: `${p}-11`, type: "player" as const, x: 105, y: 150, team: "home" as const, label: "11" },
  { id: `${p}-7`, type: "player" as const, x: 430, y: 560, team: "home" as const, label: "7" },
  { id: `${p}-10`, type: "player" as const, x: 560, y: 215, team: "home" as const, label: "10" },
  { id: `${p}-a10`, type: "player" as const, x: r10[0], y: r10[1], team: "away" as const, label: "10" },
  { id: `${p}-a7`, type: "player" as const, x: behind ? 395 : 350, y: 180, team: "away" as const, label: "7" },
  { id: `${p}-a11`, type: "player" as const, x: behind ? 395 : 350, y: 440, team: "away" as const, label: "11" },
  ...extra.map((o) => ({ ...o })),
];

export const KEEPER_SET_IT_UP_LESSON: Lesson = {
  id: "the-keeper-set-it-up",
  title: "The Keeper: Set It Up",
  description: "Every attack starts with the keeper. Set it up and look up, pick the side away from their #10, give the #6 an angle back, then switch it after the reset.",
  difficulty: "beginner",
  category: "positioning",
  steps: [
    {
      kind: "video",
      title: "Watch first: Set it up · Pick a side · Switch it",
      body: "Watch the whole video. Then you'll make the keeper's choices yourself.",
      src: "builtin/the-keeper-set-it-up.mp4",
      poster: "builtin/the-keeper-set-it-up.jpg",
    },
    {
      kind: "scenario",
      scenario: {
        id: "gk-set-it-up",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        buildoutLines: true,
        question: "Goal kick for us. You're the keeper, and their team is waiting behind the build-out line. What do you do first?",
        optimalNote: "Set it up: place the ball and look up. They have to wait, so you have time.",
        explanation: "Nobody can cross the build-out line until you play the ball. So don't rush: place it, look up, and let your team get into the square.",
        nudge: "Can they press you before you play it?",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "Set it up: place the ball and look up", correct: true },
          { text: "Kick it as far as I can", correct: false },
          { text: "Pass it right away, before anyone moves", correct: false },
        ],
        board: { objects: GK_BOARD("gk1", [70, 310], [385, 310], [{ id: "gk1-ball", type: "ball", x: 88, y: 330 }], true) },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "gk-pick-a-side",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        buildoutLines: true,
        question: "Pick a side. Their #10 is leaning toward the #11's side. Who do you play to?",
        optimalNote: "The #6, on the other side, away from their #10.",
        explanation: "Their #10 will press the side they're closest to. Play the other way, firm and on the ground, so your teammate has time.",
        nudge: "Which of your players is furthest from their #10?",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "The #6, on the other side", correct: true },
          { text: "The #11, on their #10's side", correct: false },
          { text: "A long kick to the #10", correct: false },
        ],
        board: { objects: GK_BOARD("gk2", [70, 310], [385, 250], [{ id: "gk2-ball", type: "ball", x: 88, y: 330 }], true) },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "gk-angle-back",
        format: "5v5-1-2-1",
        type: "movement",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        question: "The #6 has it and their #10 is pressing. Drag the keeper so the #6 can pass it back to you.",
        instruction: "Step across toward the #6's side, so the back pass has a clear path.",
        optimalNote: "Stepped across: the #6 can always pass it back. That's the reset.",
        explanation: "If you stay in the middle, their #10 is in the way of the back pass. Step across toward the ball, so the #6 always has an easy pass back to you.",
        nudges: ["Look at the line from the #6 to you. Is their #10 on it?", "Step toward the #6's side of the goal."],
        answer: { mode: "move", objectIds: ["gk3-gk"] },
        zones: { "gk3-gk": [{ x: 30, y: 385, w: 75, h: 85 }] },
        optimals: { "gk3-gk": { x: 60, y: 420 } },
        board: { objects: GK_BOARD("gk3", [70, 310], [150, 395], [{ id: "gk3-ball", type: "ball", x: 136, y: 490 }]) },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "gk-switch-it",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        question: "Freeze. The #6 reset it back to you. Their players all moved to the #6's side. Where do you play it?",
        optimalNote: "Switch it to the #11, away from the pressure.",
        explanation: "After the reset, their players are all on one side, so the other side is wide open. Switch it to the #11, who has time to play forward.",
        nudge: "Where are their players? Where aren't they?",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "Switch it to the #11, on the other side", correct: true },
          { text: "Back to the #6", correct: false },
          { text: "Kick it long up the middle", correct: false },
        ],
        board: { objects: GK_BOARD("gk4", [60, 420], [110, 400], [{ id: "gk4-ball", type: "ball", x: 76, y: 440 }]) },
      },
    },
    {
      kind: "live-scenario",
      title: "Reset through your keeper",
      body: "In the game the computer plays keeper, and you're the #6. When you're pressed, reset: play it back to the keeper 3 times, and watch the keeper switch it.",
      matchConfig: { format: "5v5", userRole: "hold", duration: 180000, aiDifficulty: "easy", buildoutLines: true, zoneRules: [] },
      scenarioSetup: { forcedRestart: "goalkick", restartTeam: "us", repSeconds: 15, restartDelaySec: 4 },
      objective: { type: "passCount", label: "Back passes to the keeper", target: 3, toRole: "gk" },
    },
    {
      kind: "play",
      title: "Now play a 5v5 game",
      body: "A full 5v5. Use your keeper: set it up, pick a side, and reset and switch when they press.",
      matchConfig: { format: "5v5", userRole: "hold", duration: 180000, aiDifficulty: "medium", buildoutLines: true, zoneRules: [] },
    },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// Lesson 8 — Team: diamond to square (around, through, over)
// ─────────────────────────────────────────────────────────────────────────────
type Spot = [number, number];
const SQUARE_SPOTS: Record<string, Spot> = {
  gk: [70, 310], "6": [120, 470], "11": [105, 150], "7": [430, 560], "10": [560, 215],
  a10: [190, 300], a7: [395, 170], a11: [395, 450],
};
const TEAM_BOARD = (p: string, over: Partial<Record<string, Spot>> = {}, ball: Spot = [136, 490]) => {
  const at = (k: string) => over[k] ?? SQUARE_SPOTS[k];
  const home = (k: string, label: string) => ({ id: `${p}-${k}`, type: "player" as const, x: at(k)[0], y: at(k)[1], team: "home" as const, label });
  const away = (k: string, label: string) => ({ id: `${p}-${k}`, type: "player" as const, x: at(k)[0], y: at(k)[1], team: "away" as const, label });
  return [home("gk", "1"), home("6", "6"), home("11", "11"), home("7", "7"), home("10", "10"),
    away("a10", "10"), away("a7", "7"), away("a11", "11"), { id: `${p}-ball`, type: "ball" as const, x: ball[0], y: ball[1] }];
};

export const DIAMOND_TO_SQUARE_LESSON: Lesson = {
  id: "team-diamond-to-square",
  title: "Team: Diamond to Square",
  description: "Everyone together: start in the diamond, twist into the square, then pick the way forward. Around, through, or over, and back to the keeper if it's all closed.",
  difficulty: "beginner",
  category: "positioning",
  steps: [
    {
      kind: "video",
      title: "Watch first: Diamond · Twist · Around, through, or over",
      body: "Watch the whole video. Then you'll run the whole team.",
      src: "builtin/team-diamond-to-square.mp4",
      poster: "builtin/team-diamond-to-square.jpg",
    },
    {
      kind: "scenario",
      scenario: {
        id: "dts-twist",
        format: "5v5-1-2-1",
        type: "movement",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        buildoutLines: true,
        question: "The #6 has opened up and gone flat. Now twist: drag the #11 beside the keeper, and slide the #10 across to finish the square.",
        instruction: "The #11 drops to the other side of the keeper. The #10 slides toward the #11's side.",
        optimalNote: "That's the square: a passing option at every corner, and the #11 ready for the switch.",
        explanation: "When the #6 moves, everyone moves. The #11 drops beside the keeper on the other side, so a ball back to the keeper can be switched. The #10 slides across to finish the square.",
        nudges: ["Which side of the keeper is the #6 on? The #11 goes to the other side.", "The #10 slides toward the #11's side."],
        answer: { mode: "move", objectIds: ["dt1-11", "dt1-10"] },
        zones: { "dt1-11": [{ x: 40, y: 85, w: 125, h: 130 }], "dt1-10": [{ x: 470, y: 150, w: 170, h: 125 }] },
        optimals: { "dt1-11": { x: 105, y: 150 }, "dt1-10": { x: 560, y: 215 } },
        board: { objects: TEAM_BOARD("dt1", { "11": [440, 75], "10": [560, 310], a10: [385, 310], a7: [395, 170], a11: [395, 450] }, [88, 330]) },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "dts-through",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        question: "The #6 has it. Their #11 is on our #7, and there's a window to our #10. Which way?",
        optimalNote: "Through: play it to the #10 in the window, and the #10 turns.",
        explanation: "Around is closed because their #11 is on our #7. But there's a gap between their #10 and #11, so go through it to the #10.",
        nudge: "Which pass goes through a gap between two red players?",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "Through, to the #10 in the window", correct: true },
          { text: "Around, to the #7", correct: false },
          { text: "Back to the keeper", correct: false },
        ],
        board: { objects: TEAM_BOARD("dt2", { "10": [440, 330], a10: [230, 280], a11: [380, 520] }) },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "dts-over",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        question: "Their whole team rushed forward to press. Our #10 is alone behind them. Which way?",
        optimalNote: "Over: lift it over them to the #10.",
        explanation: "When they all rush forward, there's lots of space behind them. Lift the ball over their first line to the #10.",
        nudge: "Where is all the space?",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "Over: lift it over them to the #10", correct: true },
          { text: "Through, along the ground", correct: false },
          { text: "Dribble past all of them", correct: false },
        ],
        board: { objects: TEAM_BOARD("dt3", { a10: [165, 400], a7: [240, 230], a11: [250, 500] }) },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "dts-closed",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        question: "Their #10 is pressing the #6, their #11 is on our #7, and their #7 blocks the window. It's all closed. What now?",
        optimalNote: "Back to the keeper, then around the other way to the #11.",
        explanation: "If every way forward is closed, don't force it. Play it back to the keeper, who switches it to the #11 on the other side, away from the pressure.",
        nudge: "Who's on the other side of the keeper?",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "Back to the keeper, then around the other way", correct: true },
          { text: "Force it through anyway", correct: false },
          { text: "Kick it out of play", correct: false },
        ],
        board: { objects: TEAM_BOARD("dt4", { a10: [175, 430], a11: [380, 520], a7: [330, 300] }) },
      },
    },
    {
      kind: "live-scenario",
      title: "Build it out: 5 passes in a row",
      body: "Our goal kick. You're the #6: open and flat, then play around, through or over. Complete 5 passes in a row to finish.",
      matchConfig: { format: "5v5", userRole: "hold", duration: 180000, aiDifficulty: "easy", buildoutLines: true, zoneRules: [] },
      scenarioSetup: { forcedRestart: "goalkick", restartTeam: "us", repSeconds: 25, restartDelaySec: 4 },
      objective: { type: "passCount", label: "Passes in a row", target: 5, consecutive: true },
    },
    {
      kind: "play",
      title: "Now play a 5v5 game",
      body: "A full 5v5. Every goal kick: diamond, twist, then around, through or over.",
      matchConfig: { format: "5v5", userRole: "hold", duration: 180000, aiDifficulty: "medium", buildoutLines: true, zoneRules: [] },
    },
  ],
};

export const BUILDING_OUT_BEGINNER_LESSONS = [MEET_TEAM_LESSON, WHAT_IS_BUILDING_OUT_LESSON, TRIANGLES_WINDOWS_LESSON, THE_TEN_LESSON, KEEPER_SET_IT_UP_LESSON, DIAMOND_TO_SQUARE_LESSON];
