// 7v7: Beating Low Pressure (intermediate). Course 1 of the Low / High / Full pressure series.
// Low pressure = one presser (usually their #10): go AROUND, with the #1, #2 and #3. Lessons come in pairs: LEARN the
// concept, then APPLY it in a game situation.
// Boards: attackDir "right" (our goal at x 0), y = flank (small y = OUR left, where the #3 is).
// The reds face the other way, so THEIR right (#2, #7) is at small y.
// Live steps use ENGINE coords (900×650, our goal at the BOTTOM).
import type { Lesson } from "@/types/lessons";
import { SSG_PRESETS } from "@/engine/ssg/presets";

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
const IN_BOX = { "us:lcb": { fx: 0.37, fy: 0.07 }, "us:rcb": { fx: 0.63, fy: 0.07 },
  // possession support shape at the goal kick: #6 drops in, wingers low and wide, #10 at the edge of the middle third
  "us:hold": { fx: 0.5, fy: 0.22 }, "us:lw": { fx: 0.07, fy: 0.3 }, "us:rw": { fx: 0.93, fy: 0.3 }, "us:am": { fx: 0.5, fy: 0.4 } };
const WIDE_LEFT = { x: 30, y: 500, w: 310, h: 132 };
const WIDE_RIGHT = { x: 560, y: 500, w: 310, h: 132 };
const PRESS = { format: "7v7" as const, duration: 180000, aiDifficulty: "medium" as const, oppTacticId: "high-press", buildoutLines: true, zoneRules: [] };
const GAME = { format: "7v7" as const, aiDifficulty: "medium" as const, oppTacticId: "possession", buildoutLines: true };
// LOW pressure: only their #10 presses; everyone else holds their shape.
const LOW = ["am"];
const way1 = (role: "lcb" | "rcb") => ({ forcedRestart: "goalkick" as const, restartTeam: "us" as const, restartX: 450, restartY: 600, repSeconds: 12, restartDelaySec: 2, restartTo: role, startPositions: IN_BOX, pressRoles: LOW, possessionShape: true });
const way2 = { forcedRestart: "goalkick" as const, restartTeam: "us" as const, restartX: 405, restartY: 600, repSeconds: 12, restartDelaySec: 2, restartTaker: "lcb", restartTo: "gk", startPositions: IN_BOX, pressRoles: LOW, possessionShape: true };
const FORWARD = ["lw", "rw", "hold", "am"];

export const AROUND_PRESS_LESSONS: Lesson[] = [
  // ───────────────────── 1 · LEARN: GOAL KICKS, TWO WAYS TO START ─────────────────────
  {
    id: "7v7-ap-back-triangle",
    title: "Goal Kicks: Two Ways to Start",
    description:
      "Low pressure: one player presses, usually their 10, so we go around them. On our goal kick the #3 and #2 start just inside the box, flat. Keeper Starts: the keeper plays it out to the free defender. Defender Starts: the #3 taps it to the keeper and spins out wide. Learn how to do each one, and when.",
    difficulty: "intermediate",
    category: "positioning",
    steps: [
      { ...video("Watch first", "7v7-ap-intro-n"), alt: { label: "Coach Marcus", src: "builtin/7v7-lp-intro-coach-crop.mp4", poster: "builtin/7v7-lp-intro-coach-crop.jpg" } },
      // ── KEEPER STARTS ──
      { ...video("Keeper Starts", "7v7-ap-keeper-starts-n"), alt: { label: "Coach Marcus", src: "builtin/7v7-lp-keeper-starts-coach-crop.mp4", poster: "builtin/7v7-lp-keeper-starts-coach-crop.jpg" } },
      choice("7v7-ap-choice-start",
        "Our goal kick, and the keeper is taking it. You're the #3. Where do you start?",
        [["Just inside the box, flat with the #2", true], ["Out by the sideline", false], ["Up by the build-out line", false]],
        "Just inside the box, flat with the #2.",
        "Start close and level with the #2, so the keeper has a short pass to either of you. You can slide wider as the keeper strikes it. Up by the build-out line, the pass is long and more likely to be cut out.",
        "Where is the keeper's pass shortest and safest?",
        [GK, D3, D2, ...REST, ...RED([345, 310]), GK_BALL],
        "You're the #3, the left back."),
      choice("7v7-ap-choice-free-side",
        "Before the kick, their 10 is standing on the #3's side. Where's a good option for the keeper?",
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
      { ...video("Defender Starts", "7v7-ap-defender-starts-n"), alt: { label: "Coach Marcus", src: "builtin/7v7-lp-defender-starts-coach-crop.mp4", poster: "builtin/7v7-lp-defender-starts-coach-crop.jpg" } },
      choice("7v7-ap-choice-when2",
        "Before our goal kick, their 10 is waiting in the middle, where they can get to either of our defenders. Which start?",
        [["Defender Starts: the #3 taps it to the keeper", true], ["Keeper Starts: the keeper plays it out to the #3", false], ["A long kick up the field", false]],
        "Defender Starts: the #3 taps it to the keeper.",
        "From the middle, they can jump on whichever defender the keeper picks. A tap to the keeper makes them choose: if they go to the keeper, both defenders are free; if they go to one defender, the keeper plays the other.",
        "Can they reach either defender from where they are?",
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
        "They have picked a side, so the other side is free. Keeper Starts is the quickest way out: the keeper plays it straight out to the #3 before they can get across.",
        "Which side have they picked?",
        [GK, D3, D2, ...REST, ...RED([345, 430]), GK_BALL]),
      {
        kind: "play",
        title: "Now play a 7v7 game",
        body: "Full 7v7. You're the #3. On every goal kick, start just inside the box, find their 10, and pick your start: Keeper Starts if they're on one side, Defender Starts if they're in the middle.",
        matchConfig: { ...GAME, userRole: "lcb", duration: 240000, offside: true, offsideLine: true },
      },
    ],
  },

  // ───────────────────────── 2 · APPLY: GOAL KICK REPS ─────────────────────────
  {
    id: "7v7-ap-goal-kick-reps",
    title: "Goal Kick Reps",
    description:
      "Rep after rep of our goal kick against low pressure, from both sides. Find their 10 before every kick, pick Keeper Starts or Defender Starts, and go around them.",
    difficulty: "intermediate",
    category: "positioning",
    steps: [
      video("Read the cue", "7v7-ap-gk-reps-n"),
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
        "They have picked the #2's side, so the #3 is free. Keeper Starts: the keeper plays it straight out to the #3.",
        "Which side are they on?",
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
        "Defender Starts: the keeper has it, and their 10 curves their run to cut off the pass to the #3. Who's free?",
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
        scenarioSetup: { ...way1("lcb"), repSeconds: 21 },
        objective: { type: "keepPossession", label: "Keep it for 15 seconds", seconds: 15 },
      },
      {
        kind: "play",
        title: "Now play a 7v7 game",
        body: "Full 7v7. You're the #3. Before every goal kick, find their 10, pick your start, and go around them.",
        matchConfig: { ...GAME, userRole: "lcb", duration: 240000, offside: true, offsideLine: true },
      },
    ],
  },
];

// ───────────────────────── Lessons 3-13 helpers ─────────────────────────
const RONDO3 = SSG_PRESETS.find((p) => p.id === "rondo-3v1")!.config;
const explain = (title: string, body: string) => ({ kind: "explain" as const, title, body });
const game = (body: string, role: "lcb" | "rcb" = "lcb") => ({ kind: "play" as const, title: "Now play a 7v7 game", body, matchConfig: { ...GAME, userRole: role, duration: 240000, offside: true, offsideLine: true } });
const live = (title: string, body: string, role: "lcb" | "rcb", scenarioSetup: Record<string, unknown>, objective: Record<string, unknown>) =>
  ({ kind: "live-scenario" as const, title, body, matchConfig: { ...PRESS, userRole: role }, scenarioSetup, objective }) as unknown as Lesson["steps"][number];
const throwIn = (role: "lcb" | "rcb") => ({ forcedRestart: "throwin" as const, restartTeam: "us" as const, restartX: role === "lcb" ? 18 : 882, restartY: 545, repSeconds: 12, restartDelaySec: 2, restartTo: role, pressRoles: LOW, possessionShape: true });
const AROUND = ["gk", "lcb", "rcb", "lw", "rw", "hold"];

export const LOW_PRESSURE_MORE: Lesson[] = [
  // ───────────────────── 3 · LEARN: BODY SHAPE AND FIRST TOUCH ─────────────────────
  {
    id: "7v7-lp-body-shape",
    title: "Body Shape and First Touch",
    description: "Going around their 10 starts before the ball arrives: check your shoulder, open your hips, take it on your back foot, and touch it away from them. And if they're right on you, play the way you face.",
    difficulty: "intermediate", category: "positioning",
    steps: [
      video("Watch first", "7v7-lp-body-shape-n"),
      choice("7v7-lp-choice-open",
        "The keeper is about to pass to you, the #3. What's a good way to stand?",
        [["Side-on, hips open, so you can see the keeper AND the field", true], ["Square, facing the keeper", false], ["Back to the keeper, facing up the field", false]],
        "Side-on, hips open.",
        "Side-on you can see the ball, their 10 and the space all at once, and your first touch can go forward. Square to the keeper, you can only play it back where it came from.",
        "Which way of standing lets you see the most?",
        [GK, D3, D2, ...REST, ...RED([345, 310]), GK_BALL],
        "You're the #3."),
      choice("7v7-lp-choice-backfoot",
        "The pass is coming across to you from the keeper. Which foot is better to take it on?",
        [["Your back foot, the one farther from the keeper", true], ["Your front foot, the one closer to the keeper", false], ["Doesn't matter", false]],
        "Your back foot.",
        "Letting the ball run across your body to your back foot turns you to face up the field in one touch. Take it on your front foot and you end up facing your own goal.",
        "Which foot turns you to face forward?",
        [GK, P("d3", "home", "3", 90, 160), D2, ...REST, ...RED([345, 310]), BALL(60, 300), ARROW("pass", 65, 295, 85, 180, "pass")]),
      choice("7v7-lp-choice-wayface",
        "You've just received it facing your own goal, and their 10 is right behind you. What do you do?",
        [["Play the way you face: set it back to the keeper", true], ["Spin and dribble past them", false], ["Hold it and wait for help", false]],
        "Play the way you face.",
        "If they're tight behind you, turning runs straight into them. A simple pass back to the keeper keeps the ball, and now they're on the wrong side to go around.",
        "Where's the open pass when they're tight behind you?",
        [GK, P("d3", "home", "3", 110, 200), D2, ...REST, ...RED([140, 210]), BALL(95, 205)]),
      live("Open up and play forward", "Our goal kick, low pressure (their 10 presses). You're the #2, starting just inside the box. Open up as the keeper's pass comes, take it on your back foot, and play forward to a teammate (#7, #6 or #10). Do it 3 times.",
        "rcb", way1("rcb"), { type: "passCount", label: "#2 opens up and plays forward", fromRole: "rcb", toRoles: FORWARD, target: 3 }),
      game("Full 7v7. You're the #3. Before every pass to you: check your shoulder, open up, back foot. If their 10 is right on you, play the way you face."),
    ],
  },
  // ───────────────────── 4 · APPLY: 3v1 RONDO ─────────────────────
  {
    id: "7v7-lp-rondo",
    title: "Rondo: 3 v 1",
    description: "The keeper, #2 and #3 against their 10 is a 3 v 1 rondo. Keep the ball away from one presser: angles, open hips, first touch away, and move it faster than they can chase.",
    difficulty: "intermediate", category: "positioning",
    steps: [
      explain("Our back three is a rondo", "When only their 10 presses, our keeper, #2 and #3 are three against one. That's a rondo. Make a triangle so there are two passing options, open up so you can see both, and move the ball before they get there. Let's practice it in the box first, then on the field."),
      { kind: "small-sided" as const, title: "Rondo 3 v 1", body: "Three of you on the outside, one in the middle. Keep it: 8 passes in a row scores a point. Get 2 points.", config: { ...RONDO3, name: "Rondo 3 v 1" }, goal: { type: "points" as const, target: 2 } },
      { kind: "small-sided" as const, title: "Rondo 3 v 1: two touches", body: "Same rondo, but now two touches max. Open up before it arrives so your first touch sets up your pass. Get 2 points.", config: { ...RONDO3, name: "Rondo 3 v 1 (2 touch)", touchLimit: 2 as const }, goal: { type: "points" as const, target: 2 } },
      choice("7v7-lp-choice-angle",
        "In the rondo, your teammate has it and the presser is between you. What do you do?",
        [["Move a few steps to open a passing angle", true], ["Stay where you are and call for it", false], ["Run toward the ball", false]],
        "Move to open an angle.",
        "If they're on the line between you and the ball, the pass can't get through. A few steps sideways opens a clear angle. On the field, that's the #3 moving so the keeper can find them.",
        "Can the ball get to you through them?",
        [P("gk", "home", "1", 45, 310), P("d3", "home", "3", 120, 200), D2, ...REST, ...RED([85, 255]), BALL(62, 318), ARROW("move", 125, 190, 150, 110)]),
      live("Keep it in the back, live", "Our goal kick, low pressure. You're the #2. It's the rondo on the field: you, the #3 and the keeper against their 10. Keep the ball for 20 seconds.",
        "rcb", { ...way1("rcb"), repSeconds: 26 }, { type: "keepPossession", label: "Keep it for 20 seconds", seconds: 20 }),
      game("Full 7v7. You're the #2. When only their 10 presses, play it like the rondo: triangle, open up, move it quickly."),
    ],
  },
  // ───────────────────── 5 · LEARN: THE KEEPER IS THE PIVOT ─────────────────────
  {
    id: "7v7-lp-pivot",
    title: "The Keeper Is the Pivot",
    description: "Their 10 presses one side, so switch it: #3 to the keeper to #2. The keeper opens up, moves to keep an angle, and plays it across in one or two touches, faster than they can chase.",
    difficulty: "intermediate", category: "positioning",
    steps: [
      video("Watch first", "7v7-lp-pivot-n"),
      choice("7v7-lp-choice-switch",
        "You're the #3 and their 10 is pressing you. The #2 is free on the far side. What's the quickest way to get it there?",
        [["Back to the keeper, who plays it across to the #2", true], ["A long pass straight across the box to the #2", false], ["Dribble across yourself", false]],
        "Through the keeper.",
        "Two short, firm passes (back to the keeper, then across) are often quicker and harder to cut out than one long pass across the front of our goal. That's the keeper as the pivot.",
        "Which pass is risky right in front of our goal?",
        [GK, P("d3", "home", "3", 100, 120), P("d2", "home", "2", 100, 500), ...REST, ...RED([150, 160]), BALL(118, 130)]),
      choice("7v7-lp-choice-keeperangle",
        "You're the keeper. The #3 has it and their 10 is standing between you and the #3. What do you do?",
        [["Move a few steps to open a passing angle for the #3", true], ["Stay in the middle of the goal", false], ["Shout for a long ball", false]],
        "Move to open an angle.",
        "If the 10 is on the line between you, the #3 can't pass back. The keeper is a player too: a few steps sideways and the pass is on again.",
        "Can the #3 pass back to you through their 10?",
        [P("gk", "home", "1", 45, 310), P("d3", "home", "3", 110, 140), P("d2", "home", "2", 100, 500), ...REST, ...RED([80, 220]), BALL(128, 150), ARROW("slide", 50, 300, 45, 200)],
        "You're the keeper on this one."),
      choice("7v7-lp-choice-speed",
        "The keeper gets the ball back from the #3. Their 10 is chasing across. What's a good way for the keeper to play it to the #2?",
        [["Open up and play it across in one or two touches, firm", true], ["Take a few touches to settle it first", false], ["Wait for the 10 to come closer", false]],
        "One or two touches, firm.",
        "The switch only works if the ball moves faster than they can run. Every extra touch gives them time to get across.",
        "What happens if the keeper takes three touches?",
        [P("gk", "home", "1", 45, 300), P("d3", "home", "3", 110, 120), P("d2", "home", "2", 100, 500), ...REST, ...RED([120, 230]), BALL(65, 305), ARROW("chase", 150, 200, 100, 300)]),
      live("Back to the keeper, live", "Our goal kick, low pressure. You're the #3. When their 10 comes at you, play it back to the keeper so the ball can go around them. Do it 3 times.",
        "lcb", way1("lcb"), { type: "passCount", label: "#3 plays it back to the keeper", fromRole: "lcb", toRole: "gk", target: 3 }),
      live("Receive the switch, live", "Now you're the #2. The keeper plays it to the #3, their 10 presses them, and the #3 plays it back to the keeper. Stay wide in the highlighted area so the keeper's switch finds you. Receive it from the keeper 3 times.",
        "rcb", { ...way1("lcb"), switchVia: "gk" }, { type: "receiveInZone", label: "#2 receives the switch from the keeper", role: "rcb", zone: WIDE_RIGHT, target: 3, fromRole: "gk" }),
      game("Full 7v7. You're the #3. When their 10 presses you, use the keeper: back, and across to the #2."),
    ],
  },
  // ───────────────────── 6 · APPLY: SWITCH IT ─────────────────────
  {
    id: "7v7-lp-switch-reps",
    title: "Switch It Through the Keeper",
    description: "Reps of the switch against low pressure, from both sides: back to the keeper when they press, wide and ready on the far side, and keep the ball moving around them.",
    difficulty: "intermediate", category: "positioning",
    steps: [
      explain("Game situation", "Their 10 presses one side. Ball goes back to the keeper, the keeper opens up and switches it across, and the far defender gets it with time. Do it from both sides, then keep it going."),
      live("Rep 1: back to the keeper from the right", "You're the #2. Take the keeper's pass. When their 10 comes, play it back to the keeper. Do it 3 times.",
        "rcb", way1("rcb"), { type: "passCount", label: "#2 plays it back to the keeper", fromRole: "rcb", toRole: "gk", target: 3 }),
      live("Rep 2: receive the switch on the left", "You're the #3. The keeper plays to the #2, their 10 presses them, and the #2 plays it back to the keeper. Stay wide on the left so the keeper's switch finds you. Receive it from the keeper in the area 3 times.",
        "lcb", { ...way1("rcb"), switchVia: "gk" }, { type: "receiveInZone", label: "#3 receives the switch from the keeper", role: "lcb", zone: WIDE_LEFT, target: 3, fromRole: "gk" }),
      choice("7v7-lp-choice-switchside",
        "The keeper has it. Their 10 is coming from the keeper's left (our #3's side). Where does the keeper play it?",
        [["To the #2, away from them", true], ["To the #3, into their path", false], ["Long up the middle", false]],
        "To the #2, away from them.",
        "Playing away from the presser is usually the best option. They're coming from the #3's side, so the #2 is free.",
        "Which side are they coming from?",
        [P("gk", "home", "1", 45, 310), P("d3", "home", "3", 100, 110), P("d2", "home", "2", 100, 510), ...REST, ...RED([95, 220]), BALL(65, 315), ARROW("press", 160, 180, 100, 250)]),
      live("Keep it moving", "Our goal kick, low pressure. You're the #3. Move it around them: you, the keeper and the #2. Keep it for 20 seconds.",
        "lcb", { ...way1("lcb"), repSeconds: 26 }, { type: "keepPossession", label: "Keep it for 20 seconds", seconds: 20 }),
      game("Full 7v7. You're the #2. Every time their 10 presses one side, switch it through the keeper."),
    ],
  },
  // ───────────────────── 7 · LEARN: DRAW AND RELEASE ─────────────────────
  {
    id: "7v7-lp-draw-release",
    title: "Draw and Release",
    description: "Space in front of you? Attack it on the dribble and make a defender commit. Once they commit, you've opened space somewhere else, so play around them: forward, inside to the #6, or turn and use the keeper.",
    difficulty: "intermediate", category: "positioning",
    steps: [
      video("Watch first", "7v7-lp-draw-release-n"),
      choice("7v7-lp-choice-carry",
        "You're the #3 with the ball. Their 10 is far away, pressing nobody. What's best?",
        [["Attack the space on the dribble", true], ["Pass it back to the keeper", false], ["Kick it long", false]],
        "Attack the space.",
        "If there's space in front of you, attack it on the dribble. Somebody has to come out and stop you, and whoever they leave is free.",
        "Is anyone coming to stop you?",
        [GK, P("d3", "home", "3", 140, 120), D2, ...REST, ...RED([380, 400]), BALL(160, 130), ARROW("carry", 170, 125, 270, 115)]),
      choice("7v7-lp-choice-draw",
        "You're the #3 and their 10 is standing off, covering the pass to the #2. How do you get the #2 free?",
        [["Dribble into the space to commit them, then pass to the #2", true], ["Pass to the #2 now, through them", false], ["Stand still and wait", false]],
        "Commit them, then play around them.",
        "Make them come to you. Once they commit, the space opens somewhere else: the lane to the #2, the #6 or the keeper. Release it then.",
        "What happens to the pass to the #2 when they step toward you?",
        [GK, P("d3", "home", "3", 130, 160), P("d2", "home", "2", 110, 480), ...REST, ...RED([200, 300]), BALL(150, 170), ARROW("draw", 160, 175, 200, 230)]),
      choice("7v7-lp-choice-release",
        "You're drawing them in. When do you release the pass?",
        [["When they're two or three steps away and committed", true], ["As soon as you start dribbling", false], ["When they're touching the ball", false]],
        "Two or three steps away.",
        "Too early and they haven't left anyone. Too late and they take the ball. Wait until they're committed to you, two or three steps away, then pass.",
        "When have they committed?",
        [GK, P("d3", "home", "3", 170, 220), P("d2", "home", "2", 110, 480), ...REST, ...RED([215, 270]), BALL(188, 228)]),
      choice("7v7-lp-choice-closed",
        "You've dribbled at their 10 and they're committed, but they've come from in front, so forward and inside are shut. How do you get around them?",
        [["Turn and use the keeper, who switches it to the #2", true], ["Force it forward anyway", false], ["Keep dribbling into them", false]],
        "Turn and use the keeper.",
        "Around doesn't always mean forward. If they've shut the way forward, play it back to the keeper. They're free, and the #2 on the other side has all the space.",
        "Who did they leave behind them?",
        [GK, P("d3", "home", "3", 200, 130), P("d2", "home", "2", 160, 500), ...REST, ...RED([235, 140]), BALL(215, 135)]),
      live("Attack, commit, release, live", "Our goal kick, low pressure. You're the #3. Attack the space: dribble past the line. Once they commit to you (2-3 steps away), play around them: up the line, into the #6 or #10, or turn and use the keeper. Do it 3 times.",
        "lcb", way1("lcb"), { type: "passCount", label: "#3 carries past the line, then releases", fromRole: "lcb", carryLineY: 520, drawWithin: 110, target: 3 }),
      game("Full 7v7. You're the #3. Attack the space, commit a defender, then play around them."),
    ],
  },
  // ───────────────────── 8 · APPLY: DRAW, RELEASE, CARRY ─────────────────────
  {
    id: "7v7-lp-draw-reps",
    title: "Draw, Release, Carry",
    description: "Reps from both sides against low pressure: attack the space on the dribble, commit their 10, then play around them to whoever they left.",
    difficulty: "intermediate", category: "positioning",
    steps: [
      video("Watch first", "7v7-lp-draw-release-n"),
      explain("Game situation", "You've got it wide with space in front of you. Attack it on the dribble and make their 10 commit. Once they do, play around them to whoever they left: up the line, inside to the #6, or turn and use the keeper."),
      live("Rep 1: from the right", "You're the #2. Attack the space: dribble past the line, commit them, then play around them (forward, inside or through the keeper). Do it 3 times.",
        "rcb", way1("rcb"), { type: "passCount", label: "#2 carries past the line, then releases", fromRole: "rcb", carryLineY: 520, drawWithin: 110, target: 3 }),
      live("Rep 2: Defender Starts, then release", "You're the #3 and you take the goal kick: tap it to the keeper, spin out wide and get it back. Then dribble past the line, commit them, and play around them. Do it 3 times.",
        "lcb", way2, { type: "passCount", label: "#3 gets it back, dribbles past the line, releases", fromRole: "lcb", carryLineY: 520, drawWithin: 110, target: 3 }),
      choice("7v7-lp-choice-whofree",
        "You're the #3, dribbling at their 10. They step up to you. Who is free now?",
        [["Everyone they left: the keeper, the #2 and the #6", true], ["Nobody, so keep dribbling", false], ["Only the #11", false]],
        "Everyone they left.",
        "One presser can only cover one player. Once they're on you, pick the best of the rest: forward if it's on, around if it isn't.",
        "How many players can one presser cover?",
        [GK, P("d3", "home", "3", 170, 220), P("d2", "home", "2", 110, 480), ...REST, ...RED([205, 245])]),
      live("Keep it and go forward", "Our goal kick, low pressure. You're the #3. Dribble past the line first, then keep the ball for 20 seconds: commit them and play around them.",
        "lcb", { ...way1("lcb"), repSeconds: 30 }, { type: "keepPossession", label: "Dribble past the line, then keep it 20s", seconds: 20, carryLineY: 520 }),
      game("Full 7v7. You're the #2. Attack the space, commit them, then play around them."),
    ],
  },
  // ───────────────────── 9 · LEARN: READING LOW PRESSURE ─────────────────────
  {
    id: "7v7-lp-reading",
    title: "Reading Low Pressure",
    description: "Watch how their 10 comes at you. A curved run cuts off one side, so play the other way. Know what makes them sprint (a bad touch, a back pass, a ball to the sideline), and when around is closed, reset or go up the line.",
    difficulty: "intermediate", category: "positioning",
    steps: [
      video("Watch first", "7v7-lp-reading-n"),
      choice("7v7-lp-choice-curve",
        "You're the #3. Their 10 curves their run so they're coming from the inside, cutting off the pass back to the keeper. What's open?",
        [["Up the line to the #11", true], ["Back to the keeper anyway", false], ["Across to the #2", false]],
        "Up the line to the #11.",
        "A curved run shuts one door to open another. They're blocking the inside, so the outside is open: up the line.",
        "Which side have they blocked?",
        [GK, P("d3", "home", "3", 140, 110), D2, ...REST, P("m11", "home", "11", 380, 60), ...RED([210, 170]), BALL(158, 120), ARROW("curve", 300, 260, 205, 175)]),
      choice("7v7-lp-choice-trigger",
        "Which of these makes their 10 sprint at you?",
        [["A heavy first touch that gets away from you", true], ["A firm pass to your back foot", false], ["You open up side-on", false]],
        "A heavy first touch.",
        "Good pressers wait for a trigger: a bad touch, a slow back pass, or a ball played to the sideline where you're trapped. Clean, quick play gives them nothing to jump on.",
        "What does a presser wait for?",
        [GK, D3, D2, ...REST, ...RED([345, 310]), GK_BALL]),
      choice("7v7-lp-choice-reset",
        "Their 10 has blocked the switch and the #11 is marked. Around is closed. What now?",
        [["Reset: back to the keeper and start again", true], ["Force a pass into the #11", false], ["Dribble past the 10", false]],
        "Reset and go again.",
        "If the door is shut, don't force it near our goal. Go back to the keeper, let our shape reset, and go around the other way.",
        "Is it worth losing the ball this close to our goal?",
        [GK, P("d3", "home", "3", 140, 110), D2, ...REST, P("m11", "home", "11", 380, 60), P("r7", "away", "7", 360, 85), P("r10", "away", "10", 160, 200), P("r11", "away", "11", 400, 470), P("r6", "away", "6", 520, 260), BALL(158, 120)]),
      live("Read it and go around, live", "Our goal kick, low pressure. You're the #3. Read their run: up the line if they come inside, back to the keeper or across if they come outside. Make 4 good passes in a row without losing it.",
        "lcb", way1("lcb"), { type: "passCount", label: "4 passes in a row from #3", fromRole: "lcb", toRoles: AROUND, target: 4, consecutive: true }),
      game("Full 7v7. You're the #3. Read their run: play the way they aren't, and reset when it's closed."),
    ],
  },
  // ───────────────────── 10 · APPLY: AROUND, RESET, OR UP THE LINE ─────────────────────
  {
    id: "7v7-lp-reading-reps",
    title: "Around, Reset, or Up the Line",
    description: "Reps against low pressure from both sides: read their run, play the open way, reset when it's closed, and go up the line when they come inside.",
    difficulty: "intermediate", category: "positioning",
    steps: [
      explain("Game situation", "Every time you get it, three choices: around (keeper and the other defender), up the line (your winger), or reset (back to the keeper). Read their run, then pick the open one."),
      live("Rep 1: up the line from the left", "You're the #3. When their 10 comes from the inside, play it up the line to your #11. Do it 3 times.",
        "lcb", way1("lcb"), { type: "passCount", label: "#3 up the line to #11", fromRole: "lcb", toRole: "lw", target: 3 }),
      live("Rep 2: up the line from the right", "You're the #2. When their 10 comes from the inside, play it up the line to your #7. Do it 3 times.",
        "rcb", way1("rcb"), { type: "passCount", label: "#2 up the line to #7", fromRole: "rcb", toRole: "rw", target: 3 }),
      choice("7v7-lp-choice-straight",
        "Their 10 runs straight at you from the front, not curving. What's open?",
        [["Both sides: back to the keeper, or up the line", true], ["Nothing: kick it long", false], ["Only the pass through them", false]],
        "Both sides.",
        "A straight run doesn't cut anything off, so you can go either way. Pick the one that goes forward if it's on.",
        "Did their run block a side?",
        [GK, P("d3", "home", "3", 140, 110), D2, ...REST, P("m11", "home", "11", 380, 60), ...RED([250, 115]), BALL(158, 120), ARROW("straight", 300, 115, 200, 115)]),
      live("Keep it in the back", "Our goal kick, low pressure. You're the #2. Around, reset or up the line: keep the ball for 20 seconds.",
        "rcb", { ...way1("rcb"), repSeconds: 26 }, { type: "keepPossession", label: "Keep it for 20 seconds", seconds: 20 }),
      game("Full 7v7. You're the #2. Read their run every time you get it."),
    ],
  },
  // ───────────────────── 11 · LEARN: THROW-INS IN OUR THIRD ─────────────────────
  {
    id: "7v7-lp-throwins",
    title: "Throw-Ins in Our Third",
    description: "A throw-in near our goal is low pressure too: their 10 is the nearest presser. Make a triangle with the thrower, take it on the move, give it back or use the keeper, and go around them.",
    difficulty: "intermediate", category: "positioning",
    steps: [
      video("Watch first", "7v7-lp-throwins-n"),
      choice("7v7-lp-choice-triangle",
        "Our throw-in near our corner. The #11 is throwing. Where's a good spot for you, the #3?",
        [["A few yards away, making a triangle with the #11 and the #6", true], ["Right next to the #11", false], ["In the middle of the box", false]],
        "Making a triangle.",
        "A triangle gives the thrower two options and gives you a return pass. Stand too close and one presser covers you both.",
        "How many options does the thrower have?",
        [GK, P("d3", "home", "3", 140, 90), D2, P("m6", "home", "6", 230, 200), P("m11", "home", "11", 200, 5), P("m7", "home", "7", 470, 560), P("s10", "home", "10", 620, 360), ...RED([210, 110]), BALL(200, 0)]),
      choice("7v7-lp-choice-return",
        "You take the throw and their 10 closes you down. The #11 who threw it is free. What's quickest?",
        [["Give it straight back to the #11", true], ["Turn into the 10", false], ["Hold it and shield", false]],
        "Straight back to the thrower.",
        "The thrower is often the free player, because nobody marks someone standing off the field. One touch back and you're around them.",
        "Who did their 10 leave?",
        [GK, P("d3", "home", "3", 150, 70), D2, P("m6", "home", "6", 230, 200), P("m11", "home", "11", 200, 15), ...RED([170, 110]), BALL(160, 75)]),
      choice("7v7-lp-choice-throwkeeper",
        "You take the throw near our goal and your #11 is marked too. What's open?",
        [["Back to the keeper, to switch it", true], ["A pass along our own goal line", false], ["Kick it out for another throw", false]],
        "Back to the keeper.",
        "The keeper is the free player behind you. Back to the keeper, then across to the #2, and you've gone around the whole press.",
        "Who's free behind you?",
        [GK, P("d3", "home", "3", 110, 80), D2, P("m6", "home", "6", 230, 200), P("m11", "home", "11", 200, 15), P("r7", "away", "7", 210, 40), P("r10", "away", "10", 160, 120), P("r11", "away", "11", 400, 470), P("r6", "away", "6", 520, 260), BALL(120, 85)]),
      live("Show for the throw, live", "Our throw-in in our third, low pressure. You're the #3. Show for it, take it, and find a teammate before their 10 gets to you. Do it 3 times.",
        "lcb", throwIn("lcb"), { type: "passCount", label: "#3 takes the throw and finds a teammate", fromRole: "lcb", target: 3 }),
      game("Full 7v7. You're the #3. On throw-ins near our goal: triangle, take it on the move, back to the thrower or the keeper."),
    ],
  },
  // ───────────────────── 12 · APPLY: THROW-IN REPS ─────────────────────
  {
    id: "7v7-lp-throwin-reps",
    title: "Throw-In Reps",
    description: "Throw-ins in our third against low pressure, from both sides. Show for it, take it, and go around their 10.",
    difficulty: "intermediate", category: "positioning",
    steps: [
      explain("Game situation", "Throw-in near our goal. Their 10 is the presser. Make the triangle, take it on the move, and pick the free player: the thrower, the keeper or the #6."),
      live("Rep 1: the right side", "You're the #2. Our #7 throws it to you. Take it and find a teammate before their 10 gets there. Do it 3 times.",
        "rcb", throwIn("rcb"), { type: "passCount", label: "#2 takes the throw and finds a teammate", fromRole: "rcb", target: 3 }),
      live("Rep 2: the left side", "You're the #3 again, on the left. Take it and find a teammate. Do it 3 times.",
        "lcb", throwIn("lcb"), { type: "passCount", label: "#3 takes the throw and finds a teammate", fromRole: "lcb", target: 3 }),
      choice("7v7-lp-choice-throwwho",
        "You take the throw. Their 10 is right on you, and the thrower and the keeper are both free. Which do you pick?",
        [["Either works: one touch to whichever is quicker", true], ["Neither: turn and dribble", false], ["Kick it long", false]],
        "Either, and quickly.",
        "Both are around them. Pick the quicker one and play it in one touch.",
        "Did they cover either of them?",
        [GK, P("d3", "home", "3", 140, 70), D2, P("m6", "home", "6", 230, 200), P("m11", "home", "11", 200, 15), ...RED([165, 85]), BALL(150, 75)]),
      live("Keep it from the throw", "Throw-in in our third, low pressure. You're the #3. Keep the ball for 15 seconds.",
        "lcb", { ...throwIn("lcb"), repSeconds: 21 }, { type: "keepPossession", label: "Keep it for 15 seconds", seconds: 15 }),
      game("Full 7v7. You're the #2. On throw-ins near our goal, go around their 10."),
    ],
  },
  // ───────────────────── 13 · FINALE ─────────────────────
  {
    id: "7v7-lp-finale",
    title: "Game Day: Beat Low Pressure",
    description: "Put it all together. Goal kicks, switches, draw and release, reading their run and throw-ins, all against low pressure. Then a full game.",
    difficulty: "intermediate", category: "positioning",
    steps: [
      explain("Everything, one more time", "Low pressure means one presser, usually their 10, so go around them. Goal kicks: Keeper Starts if they're on one side, Defender Starts if they're in the middle. Open up and use your back foot. Switch it through the keeper. Carry it, or draw them in and release. Read their run, and reset when it's closed."),
      live("Goal kick: Keeper Starts", "You're the #3. Take the keeper's pass and play it forward. Do it 3 times.",
        "lcb", way1("lcb"), { type: "passCount", label: "#3 takes it and plays forward", fromRole: "lcb", toRoles: FORWARD, target: 3 }),
      live("Goal kick: Defender Starts", "You're the #2. Our #3 taps it to the keeper: get wide and receive it. Do it 3 times.",
        "rcb", way2, { type: "receiveInZone", label: "#2 receives wide", role: "rcb", zone: WIDE_RIGHT, target: 3 }),
      live("Throw-in", "You're the #3. Take the throw and find a teammate. Do it 3 times.",
        "lcb", throwIn("lcb"), { type: "passCount", label: "#3 takes the throw and finds a teammate", fromRole: "lcb", target: 3 }),
      choice("7v7-lp-choice-final",
        "Two of their players are pressing now, not one. What kind of pressure is that, and what's the answer?",
        [["High pressure: go through, maybe around first to pull them apart", true], ["Low pressure: just go around", false], ["Full pressure: kick it long", false]],
        "High pressure: go through.",
        "One presser is low pressure: go around. Two is high pressure: go through, and you may need to go around first to pull them apart. Three or more is full pressure: through or over. High pressure is the next course.",
        "How many are pressing?",
        [GK, P("d3", "home", "3", 140, 110), D2, ...REST, P("r10", "away", "10", 180, 160), P("r7", "away", "7", 200, 60), P("r11", "away", "11", 400, 470), P("r6", "away", "6", 520, 260), BALL(158, 120)]),
      live("Keep it for 30", "Our goal kick, low pressure. You're the #3. Everything you've learned: keep the ball for 30 seconds.",
        "lcb", { ...way1("lcb"), repSeconds: 36 }, { type: "keepPossession", label: "Keep it for 30 seconds", seconds: 30 }),
      game("Full 7v7. You're the #3. Beat their press: around when it's one, and read it every time."),
    ],
  },
];
