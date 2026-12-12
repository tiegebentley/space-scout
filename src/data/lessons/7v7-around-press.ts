// 7v7: Beating Low Pressure (intermediate). Course 1 of the Low / High / Full pressure series.
// Low pressure = one presser (usually their #10): go AROUND, with the #1, #2 and #3. Lessons come in pairs: LEARN the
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

// Board pictures: keeper on the ball, #3 and #2 just inside the box, flat (level with each other).
const GK = P("gk", "home", "1", 45, 310);
const D3 = P("d3", "home", "3", 70, 215);
const D2 = P("d2", "home", "2", 70, 405);
const REST = [P("m6", "home", "6", 300, 310), P("m11", "home", "11", 470, 60), P("m7", "home", "7", 470, 560), P("s10", "home", "10", 620, 360)];
const RED = (r10: [number, number], r7: [number, number] = [400, 150], r11: [number, number] = [400, 470]) =>
  [P("r10", "away", "10", r10[0], r10[1]), P("r7", "away", "7", r7[0], r7[1]), P("r11", "away", "11", r11[0], r11[1]), P("r6", "away", "6", 520, 260)];
const GK_BALL = BALL(70, 310);

// Live setups (engine coords, our goal at the bottom).
const IN_BOX = { "us:lcb": { fx: 0.37, fy: 0.07 }, "us:rcb": { fx: 0.63, fy: 0.07 } };
const WIDE_LEFT = { x: 30, y: 500, w: 310, h: 132 };
const WIDE_RIGHT = { x: 560, y: 500, w: 310, h: 132 };
const PRESS = { format: "7v7" as const, duration: 180000, aiDifficulty: "medium" as const, oppTacticId: "high-press", buildoutLines: true, zoneRules: [] };
const GAME = { format: "7v7" as const, aiDifficulty: "medium" as const, oppTacticId: "possession", buildoutLines: true };
// LOW pressure: only their #10 presses; everyone else holds their shape.
const LOW = ["am"];
const way1 = (role: "lcb" | "rcb") => ({ forcedRestart: "goalkick" as const, restartTeam: "us" as const, restartX: 450, restartY: 600, repSeconds: 12, restartDelaySec: 2, restartTo: role, startPositions: IN_BOX, pressRoles: LOW });
const way2 = { forcedRestart: "goalkick" as const, restartTeam: "us" as const, restartX: 405, restartY: 600, repSeconds: 12, restartDelaySec: 2, restartTaker: "lcb", restartTo: "gk", startPositions: IN_BOX, pressRoles: LOW };
const FORWARD = ["lw", "rw", "hold", "am"];

export const AROUND_PRESS_LESSONS: Lesson[] = [
  // ───────────────────── 1 · LEARN: GOAL KICKS, TWO WAYS TO START ─────────────────────
  {
    id: "7v7-ap-back-triangle",
    title: "Goal Kicks: Two Ways to Start",
    description:
      "Low pressure: one player presses, usually their 10, so we go around him. On our goal kick the #3 and #2 start just inside the box, flat. Keeper Starts: the keeper plays it out to the free defender. Defender Starts: the #3 taps it to the keeper and spins out wide. Learn how to do each one, and when.",
    difficulty: "intermediate",
    category: "positioning",
    steps: [
      video("Watch first", "7v7-ap-intro-v4"),
      // ── KEEPER STARTS ──
      video("Keeper Starts", "7v7-ap-keeper-starts-v2"),
      choice("7v7-ap-choice-start",
        "Our goal kick, and the keeper is taking it. You're the #3. Where do you start?",
        [["Just inside the box, flat with the #2", true], ["Out by the sideline", false], ["Up by the build-out line", false]],
        "Just inside the box, flat with the #2.",
        "Start close and level with the #2, so the keeper has a short, safe pass to either of you. You can slide wider as the keeper strikes it. Up by the build-out line, the pass is long and easy to cut out.",
        "Where is the keeper's pass shortest and safest?",
        [GK, D3, D2, ...REST, ...RED([345, 310]), GK_BALL],
        "You're the #3, the left back."),
      choice("7v7-ap-choice-free-side",
        "Before the kick, their 10 is standing on the #3's side. Where should the keeper play it?",
        [["Out to the #2, the free side", true], ["To the #3 anyway", false], ["A long kick up the middle", false]],
        "To the #2, on the free side.",
        "Their 10 can't move until the ball is played, so wherever they stand before the kick, the other side is free. Playing into their 10's side gives them a head start.",
        "Which defender has nobody near them?",
        [GK, D3, D2, ...REST, ...RED([345, 170]), GK_BALL],
        "You're the keeper on this one."),
      choice("7v7-ap-choice-touch",
        "The keeper plays it to you, the #2, and their 10 starts sprinting at you from the middle. Where does your first touch go?",
        [["Out of the box and forward, away from their 10", true], ["Back inside toward the keeper", false], ["Stop it dead and look up", false]],
        "Out and forward, away from their 10.",
        "Their 10 is coming from the inside, so the space is outside and ahead of you. A touch that way gets you out of the box and buys you a second to look up: up the line, back to the keeper, or carry it.",
        "Where is their 10 coming from, and where's the space?",
        [GK, D3, P("d2", "home", "2", 95, 440), ...REST, ...RED([230, 360]), BALL(110, 455), ARROW("press", 300, 340, 175, 410), ARROW("touch", 115, 465, 175, 525)]),
      {
        kind: "live-scenario",
        title: "Keeper Starts, live",
        body:
          "Our goal kick against low pressure (their 10 presses). You're the #3, starting just inside the box. The keeper plays it to you: take it, get out of the box away from their 10, and play it forward to a teammate (your #11, the #6 or the #10). Do it 3 times.",
        matchConfig: { ...PRESS, userRole: "lcb" },
        scenarioSetup: way1("lcb"),
        objective: { type: "passCount", label: "#3 takes it and plays forward", fromRole: "lcb", toRoles: FORWARD, target: 3 },
      },
      // ── DEFENDER STARTS ──
      video("Defender Starts", "7v7-ap-defender-starts-v2"),
      choice("7v7-ap-choice-when2",
        "Before our goal kick, their 10 is waiting in the middle, where he can get to either of our defenders. Which start?",
        [["Defender Starts: the #3 taps it to the keeper", true], ["Keeper Starts: the keeper plays it out to the #3", false], ["A long kick up the field", false]],
        "Defender Starts: the #3 taps it to the keeper.",
        "From the middle, he can jump on whichever defender the keeper picks. A tap to the keeper makes him choose: if he goes to the keeper, both defenders are free; if he goes to one defender, the keeper plays the other.",
        "Can he reach either defender from where he is?",
        [GK, D3, D2, ...REST, ...RED([345, 310]), GK_BALL]),
      choice("7v7-ap-choice-spin",
        "You're the #3. You've just tapped the goal kick to the keeper. What now?",
        [["Spin out wide right away, so the keeper can play it back", true], ["Stay next to the keeper", false], ["Sprint up the field", false]],
        "Spin out wide right away.",
        "The tap puts the ball in play, so their 10 is coming. Getting wide, out to the corner of the box, opens a passing angle for the keeper. Stay close and one presser covers you and the keeper.",
        "Once it's in play, who is coming, and where's the space?",
        [P("gk", "home", "1", 45, 335), P("d3", "home", "3", 70, 270), D2, ...REST, ...RED([250, 330]), BALL(62, 340), ARROW("spin", 85, 255, 120, 110)]),
      {
        kind: "live-scenario",
        title: "Defender Starts, live: tap and spin",
        body:
          "You're the #3 and you take the goal kick. Pass it to the keeper, then spin out wide into the highlighted area. The keeper plays it back to you once you're free. Get it back in the area 3 times.",
        matchConfig: { ...PRESS, userRole: "lcb" },
        scenarioSetup: way2,
        objective: { type: "receiveInZone", label: "#3 gets it back wide", role: "lcb", zone: WIDE_LEFT, target: 3 },
      },
      {
        kind: "live-scenario",
        title: "Defender Starts, live: the other defender",
        body:
          "Now you're the #2. Your #3 taps the goal kick to the keeper. Get out wide into the highlighted area so the keeper can find you before their 10 gets there. Receive it there 3 times.",
        matchConfig: { ...PRESS, userRole: "rcb" },
        scenarioSetup: way2,
        objective: { type: "receiveInZone", label: "#2 receives wide", role: "rcb", zone: WIDE_RIGHT, target: 3 },
      },
      choice("7v7-ap-choice-which",
        "Before our goal kick, their 10 is standing over on the #2's side. Which start, and to whom?",
        [["Keeper Starts, out to the #3", true], ["Keeper Starts, out to the #2", false], ["Kick it long", false]],
        "Keeper Starts, out to the #3.",
        "He has picked a side, so the other side is free. Keeper Starts is the quickest way out: the keeper plays it straight out to the #3 before he can get across.",
        "Which side has he picked?",
        [GK, D3, D2, ...REST, ...RED([345, 430]), GK_BALL]),
      {
        kind: "play",
        title: "Now play a 7v7 game",
        body: "Full 7v7. You're the #3. On every goal kick, start just inside the box, find their 10, and pick your start: Keeper Starts if he's on one side, Defender Starts if he's in the middle.",
        matchConfig: { ...GAME, userRole: "lcb", duration: 240000, offside: true, offsideLine: true },
      },
    ],
  },

  // ───────────────────────── 2 · APPLY: GOAL KICK REPS ─────────────────────────
  {
    id: "7v7-ap-goal-kick-reps",
    title: "Goal Kick Reps",
    description:
      "Rep after rep of our goal kick against low pressure, from both sides. Find their 10 before every kick, pick Keeper Starts or Defender Starts, and go around him.",
    difficulty: "intermediate",
    category: "positioning",
    steps: [
      video("Read the cue", "7v7-ap-gk-reps-v4"),
      {
        kind: "live-scenario",
        title: "Rep 1: Keeper Starts, from the left",
        body: "You're the #3, just inside the box. The keeper plays it to you: get out of the box away from their 10 and play it forward. Do it 3 times.",
        matchConfig: { ...PRESS, userRole: "lcb" },
        scenarioSetup: way1("lcb"),
        objective: { type: "passCount", label: "#3 takes it and plays forward", fromRole: "lcb", toRoles: FORWARD, target: 3 },
      },
      {
        kind: "live-scenario",
        title: "Rep 2: Keeper Starts, from the right",
        body: "Now you're the #2, just inside the box. Take the keeper's pass, get out of the box away from their 10 and play it forward. Do it 3 times.",
        matchConfig: { ...PRESS, userRole: "rcb" },
        scenarioSetup: way1("rcb"),
        objective: { type: "passCount", label: "#2 takes it and plays forward", fromRole: "rcb", toRoles: FORWARD, target: 3 },
      },
      choice("7v7-ap-choice-cue",
        "Before our goal kick, their 10 is on our right side. Which start, and to whom?",
        [["Keeper Starts, out to the #3", true], ["Keeper Starts, out to the #2", false], ["Defender Starts: tap it to the keeper", false]],
        "Keeper Starts, out to the #3.",
        "He has picked the #2's side, so the #3 is free. Keeper Starts: the keeper plays it straight out to the #3.",
        "Which side is he on?",
        [GK, D3, D2, ...REST, ...RED([345, 450], [430, 120], [430, 500]), GK_BALL]),
      {
        kind: "live-scenario",
        title: "Rep 3: Defender Starts, tap and spin",
        body: "You're the #3 and you take it. Tap it to the keeper, spin out wide into the highlighted area, and get it back. Do it 3 times.",
        matchConfig: { ...PRESS, userRole: "lcb" },
        scenarioSetup: way2,
        objective: { type: "receiveInZone", label: "#3 gets it back wide", role: "lcb", zone: WIDE_LEFT, target: 3 },
      },
      {
        kind: "live-scenario",
        title: "Rep 4: Defender Starts, the other defender",
        body: "You're the #2. Your #3 taps it to the keeper: get wide into the highlighted area before their 10 gets there, and receive it. Do it 3 times.",
        matchConfig: { ...PRESS, userRole: "rcb" },
        scenarioSetup: way2,
        objective: { type: "receiveInZone", label: "#2 receives wide", role: "rcb", zone: WIDE_RIGHT, target: 3 },
      },
      choice("7v7-ap-choice-blocked",
        "Defender Starts: the keeper has it, and their 10 curves his run to cut off the pass to the #3. Who's free?",
        [["The #2 on the other side (or the #6)", true], ["The #3, play it anyway", false], ["Nobody: kick it long", false]],
        "The #2 (or the #6).",
        "A curved run blocks one pass, but it can't block two. If their 10 shuts off the #3, the #2 on the far side is free, and so is the #6 in the middle.",
        "Which pass did the curved run block, and which did it leave open?",
        [P("gk", "home", "1", 45, 330), P("d3", "home", "3", 100, 90), P("d2", "home", "2", 100, 530), ...REST, ...RED([110, 250]), BALL(62, 335), ARROW("curve", 230, 340, 120, 260)]),
      {
        kind: "live-scenario",
        title: "Keep it in the back",
        body: "Our goal kick against low pressure (their 10 presses). You're the #3. Start inside the box, take it from the keeper and keep the ball for 15 seconds: around them through the keeper and the #2, or forward when it's on.",
        matchConfig: { ...PRESS, userRole: "lcb" },
        scenarioSetup: { ...way1("lcb"), repSeconds: undefined },
        objective: { type: "keepPossession", label: "Keep it for 15 seconds", seconds: 15 },
      },
      {
        kind: "play",
        title: "Now play a 7v7 game",
        body: "Full 7v7. You're the #3. Before every goal kick, find their 10, pick your start, and go around him.",
        matchConfig: { ...GAME, userRole: "lcb", duration: 240000, offside: true, offsideLine: true },
      },
    ],
  },
];
