// 7v7 position lessons (Wingers, Center Midfield, Striker). Same shape as The Back Two:
// intro video → WITH THE BALL (video, 2 questions, live drill) → WITHOUT THE BALL
// (video, 2 questions, live drill) → a full 7v7 game in that position.
// Boards: attackDir "right" (our goal at x 0), y = flank (small y = OUR left).
// The reds face the other way, so THEIR left (#3, #11) is at large y.
import type { Lesson } from "@/types/lessons";

type Obj = { id: string; type: "player" | "ball" | "arrow"; x: number; y: number; team?: "home" | "away"; label?: string; x1?: number; y1?: number; x2?: number; y2?: number; color?: string; style?: "pass" | "run" };
const P = (id: string, team: "home" | "away", label: string, x: number, y: number): Obj => ({ id, type: "player", x, y, team, label });
const BALL = (x: number, y: number): Obj => ({ id: "ball", type: "ball", x, y });
const ARROW = (id: string, x1: number, y1: number, x2: number, y2: number, style: "pass" | "run" = "run", color = "#FFFFFF"): Obj =>
  ({ id, type: "arrow", x: x1, y: y1, x1, y1, x2, y2, color, style });
const choice = (id: string, question: string, choices: [string, boolean][], optimalNote: string, explanation: string, nudge: string, objects: Obj[], instruction?: string) => ({
  kind: "scenario" as const,
  scenario: {
    id, format: "7v7-2-3-1" as const, type: "decision" as const, difficulty: "beginner" as const, youAre: "home" as const, attackDir: "right" as const,
    question, ...(instruction ? { instruction } : {}), optimalNote, explanation, nudge,
    answer: { mode: "choice" as const, objectId: null },
    choices: choices.map(([text, correct]) => ({ text, correct })),
    board: { objects },
  },
});
const video = (title: string, name: string) => ({ kind: "video" as const, title, src: `builtin/${name}.mp4`, poster: `builtin/${name}.jpg` });
const GK = P("gk", "home", "1", 70, 310);

export const SEVEN_V_SEVEN_ROLE_LESSONS: Lesson[] = [
  // ───────────────────────────── WINGERS ─────────────────────────────
  {
    id: "7v7-wingers",
    title: "The Wingers",
    description:
      "Your #11 and #7 own the sidelines. With the ball, they stay wide, get it on the move and go 1v1 or pick out the #10. Without it, they tuck in and track back. Learn both jobs.",
    difficulty: "beginner",
    category: "positioning",
    steps: [
      video("Watch first", "7v7-wingers-intro"),
      video("With the ball", "7v7-wingers-with-ball"),
      choice("7v7-wingers-choice-width",
        "Your #3 has the ball. Where should you, the #11, be?",
        [["Wide by the sideline, showing for the pass", true], ["Inside, right next to the #6", false], ["Far up the field, behind their defenders", false]],
        "Wide by the sideline, showing for the pass.",
        "Staying wide stretches their defense and gives your #3 an easy pass up the line. If you drift inside, you crowd the #6 and the #3 has nobody to pass to.",
        "Who gives the #3 a pass up the line?",
        [GK, P("d3", "home", "3", 230, 120), P("d2", "home", "2", 220, 430), P("m6", "home", "6", 400, 320), P("m11", "home", "11", 420, 60), P("m7", "home", "7", 460, 520), P("s10", "home", "10", 650, 310),
          P("r10", "away", "10", 330, 230), P("r7", "away", "7", 520, 170), BALL(248, 132)],
        "You're the #11, the left winger."),
      choice("7v7-wingers-choice-cutback",
        "You beat your defender and reach the end line. Your #10 is running into the middle. What's the best ball?",
        [["Pull it back to the #10 (a cut-back)", true], ["Shoot from the tight angle", false], ["Keep dribbling into the corner", false]],
        "Pull it back to the #10.",
        "From the end line the angle to shoot is tiny, but a pass pulled back toward the penalty spot gives your #10 the whole goal to aim at, while the defenders are running the wrong way.",
        "Who has the better angle on goal: you or the #10?",
        [P("m11", "home", "11", 880, 90), P("s10", "home", "10", 790, 300), P("m6", "home", "6", 620, 330), P("r2", "away", "2", 820, 120), P("r3", "away", "3", 900, 360), P("rgk", "away", "1", 950, 310), BALL(895, 100),
          ARROW("run10", 760, 320, 845, 300)]),
      {
        kind: "live-scenario",
        title: "Get wide and get it, live",
        body:
          "Our goal kick, and you've drifted inside. You're the #11: get back out wide into the highlighted area by the left sideline. The keeper plays it to your #3, who passes it up the line to you. Receive the ball in the area 3 times.",
        matchConfig: { format: "7v7", userRole: "lw", duration: 180000, aiDifficulty: "easy", oppTacticId: "possession", buildoutLines: true, zoneRules: [] },
        scenarioSetup: { forcedRestart: "goalkick", restartTeam: "us", restartX: 450, restartY: 600, repSeconds: 12, startTrigger: "enter-zone", restartDelaySec: 2, restartTo: "lcb", startPositions: { "us:lw": { fx: 0.3, fy: 0.3 } } },
        objective: { type: "receiveInZone", label: "#11 receives wide", role: "lw", zone: { x: 18, y: 290, w: 160, h: 130 }, target: 3 },
      },
      video("Without the ball", "7v7-wingers-without-ball"),
      choice("7v7-wingers-choice-tuck",
        "The reds have the ball on the far side of the field. Where should you, the #11, go?",
        [["Tuck in toward the middle, behind the ball", true], ["Stay right on the sideline", false], ["Stand still and wait", false]],
        "Tuck in toward the middle.",
        "When the ball is far away, nobody can pass it to the sideline next to you in one go. Tucking in closes the gap in the middle and keeps your team compact. When the ball comes back toward your side, you go back out.",
        "Where is the danger when the ball is on the other side?",
        [GK, P("d3", "home", "3", 230, 220), P("d2", "home", "2", 240, 430), P("m6", "home", "6", 380, 360), P("m11", "home", "11", 430, 80), P("m7", "home", "7", 420, 520), P("s10", "home", "10", 600, 360),
          P("r11", "away", "11", 520, 540), P("r10", "away", "10", 470, 330), BALL(505, 528), ARROW("tuck", 430, 95, 370, 220)],
        "The reds' #11 has the ball on the far side."),
      choice("7v7-wingers-choice-track",
        "Their winger runs past you toward your #3. What should you do?",
        [["Track back, goal-side, and help your #3", true], ["Stop and wait for the ball to come back", false], ["Run forward to start an attack", false]],
        "Track back and help your #3.",
        "If you let their winger go, your #3 is left 1v2. Running back goal-side (between them and your goal) turns it into 2v1 for your team instead.",
        "If you don't go with them, who is left alone?",
        [GK, P("d3", "home", "3", 220, 190), P("d2", "home", "2", 230, 430), P("m11", "home", "11", 400, 130), P("m6", "home", "6", 420, 320),
          P("r7", "away", "7", 330, 90), P("r10", "away", "10", 450, 230), BALL(470, 240), ARROW("run7", 330, 90, 230, 80), ARROW("track", 395, 135, 300, 105)]),
      {
        kind: "live-scenario",
        title: "Press from the front, live",
        body:
          "The reds have a throw-in on your side of the field, near their goal. You're the #11. Close the ball down fast, stay on your feet, and win it back within 10 seconds, 3 times.",
        matchConfig: { format: "7v7", userRole: "lw", duration: 180000, aiDifficulty: "easy", buildoutLines: true, zoneRules: [] },
        scenarioSetup: { forcedRestart: "throwin", restartTeam: "them", restartX: 18, restartY: 260, repSeconds: 12, restartDelaySec: 2 },
        objective: { type: "winBack", label: "Win it back in 10s", withinSeconds: 10, reps: 3 },
      },
      {
        kind: "play",
        title: "Now play a 7v7 game",
        body: "Full 7v7. You're the #11, the left winger. With the ball: stay wide and get it on the move. Without it: tuck in when the ball is far away and track back when their winger runs.",
        matchConfig: { format: "7v7", userRole: "lw", duration: 240000, aiDifficulty: "medium", buildoutLines: true, offside: true, offsideLine: true },
      },
    ],
  },

  // ─────────────────────────── CENTER MIDFIELD ────────────────────────────
  {
    id: "7v7-center-mid",
    title: "Center Midfield",
    description:
      "Center Midfield, the #6, is the link in the middle. With the ball, they show for it, open up and switch play. Without it, they guard the middle in front of the back two. Learn both jobs.",
    difficulty: "beginner",
    category: "positioning",
    steps: [
      video("Watch first", "7v7-center-mid-intro-v3"),
      video("With the ball", "7v7-center-mid-with-ball-v2"),
      choice("7v7-center-mid-choice-angle",
        "Your #3 has the ball and a red player is between you. Where should you, the #6, move?",
        [["Slide sideways into the open window, staying in the middle", true], ["Drop back right next to the #3", false], ["Stay right behind the red player", false]],
        "Slide into the window.",
        "If a red player is standing on the line between you and the ball, the pass can't reach you. A few steps sideways, still in the middle of the field, opens a window between the red players. Don't drop down next to your defenders: stay in the middle so you can play forward.",
        "Can the ball get to you through the red player?",
        [GK, P("d3", "home", "3", 220, 150), P("d2", "home", "2", 220, 430), P("m6", "home", "6", 400, 270), P("m11", "home", "11", 470, 70), P("m7", "home", "7", 470, 530), P("s10", "home", "10", 690, 310),
          P("r10", "away", "10", 310, 210), P("r6", "away", "6", 520, 420), BALL(238, 162), ARROW("open", 405, 285, 428, 372)],
        "You're the #6. Stay in the middle and slide into the window."),
      choice("7v7-center-mid-choice-switch",
        "You get the ball in the middle. The left side is crowded and #7 is wide open on the right. What now?",
        [["Switch it to #7 on the open side", true], ["Dribble into the crowd", false], ["Pass it back to the keeper", false]],
        "Switch it to #7.",
        "When one side is crowded, the space is on the other side. The #6 is the best player to move the ball there, because they can see both sides from the middle.",
        "Where is the space?",
        [GK, P("d3", "home", "3", 230, 200), P("d2", "home", "2", 240, 420), P("m6", "home", "6", 450, 310), P("m11", "home", "11", 540, 90), P("m7", "home", "7", 540, 530), P("s10", "home", "10", 700, 300),
          P("r7", "away", "7", 520, 150), P("r10", "away", "10", 470, 220), P("r6", "away", "6", 590, 230), P("r2", "away", "2", 620, 120), BALL(468, 320)]),
      {
        kind: "live-scenario",
        title: "Switch it, live",
        body:
          "Our goal kick: the keeper plays it to your #3. Find a window in the middle so #3 can pass to you, then open up and switch it out to your #7 on the right. Do it 3 times.",
        matchConfig: { format: "7v7", userRole: "hold", duration: 180000, aiDifficulty: "easy", oppTacticId: "possession", buildoutLines: true, zoneRules: [] },
        scenarioSetup: { forcedRestart: "goalkick", restartTeam: "us", restartX: 450, restartY: 600, repSeconds: 15, restartDelaySec: 2, restartTo: "lcb" },
        objective: { type: "passCount", label: "#6 switches it to #7", fromRole: "hold", toRole: "rw", target: 3 },
      },
      video("Without the ball", "7v7-center-mid-without-ball"),
      choice("7v7-center-mid-choice-screen",
        "Their #10 is standing free between our midfield and our back two. Where should you, the #6, go?",
        [["Between the ball and their #10, to block the pass", true], ["Chase the player with the ball", false], ["Drop into the back line next to #3", false]],
        "Get between the ball and their #10.",
        "A pass into a free #10 between the lines turns straight into a shot. Standing in that passing lane takes it away, and your back two stay in place behind you.",
        "Which pass would hurt your team the most?",
        [GK, P("d3", "home", "3", 210, 220), P("d2", "home", "2", 210, 410), P("m6", "home", "6", 470, 380), P("m11", "home", "11", 470, 110), P("m7", "home", "7", 480, 520),
          P("r6", "away", "6", 620, 300), P("r10", "away", "10", 330, 310), BALL(605, 300), ARROW("screen", 465, 370, 465, 315)]),
      choice("7v7-center-mid-choice-cover",
        "Your #3 has stepped out wide to press. What should the #6 do?",
        [["Drop in and cover the space #3 left", true], ["Go and press the ball too", false], ["Stay where you are", false]],
        "Drop in and cover the space.",
        "When a defender steps out, a hole opens behind them. The #6 is the closest player to fill it, so the reds can't run straight through.",
        "What opened up when #3 left?",
        [GK, P("d3", "home", "3", 310, 90), P("d2", "home", "2", 220, 420), P("m6", "home", "6", 440, 310), P("m11", "home", "11", 480, 90), P("m7", "home", "7", 470, 520),
          P("r7", "away", "7", 370, 70), P("r10", "away", "10", 330, 260), BALL(385, 80), ARROW("drop", 435, 305, 270, 240)]),
      {
        kind: "live-scenario",
        title: "Guard the middle, live",
        body:
          "The reds kick off. You're the #6: stay between the ball and your goal, take away the pass through the middle, and win the ball back within 10 seconds, 3 times.",
        matchConfig: { format: "7v7", userRole: "hold", duration: 180000, aiDifficulty: "easy", buildoutLines: true, zoneRules: [] },
        scenarioSetup: { forcedRestart: "kickoff", restartTeam: "them", repSeconds: 14 },
        objective: { type: "winBack", label: "Win it back in 10s", withinSeconds: 10, reps: 3 },
      },
      {
        kind: "play",
        title: "Now play a 7v7 game",
        body: "Full 7v7. You're the #6, playing Center Midfield. With the ball: stay in the middle, find a window, open up and switch it. Without it: guard the middle and fill in when a defender steps out.",
        matchConfig: { format: "7v7", userRole: "hold", duration: 240000, aiDifficulty: "medium", buildoutLines: true, offside: true, offsideLine: true },
      },
    ],
  },

  // ──────────────────────────── STRIKER ─────────────────────────────
  {
    id: "7v7-striker",
    title: "The Striker (#10)",
    description:
      "The #10 leads the line. With the ball, they hold it up, lay it off and get into the box to finish. Without it, they're the first defender, pressing smart. Learn both jobs.",
    difficulty: "beginner",
    category: "attacking",
    steps: [
      video("Watch first", "7v7-striker-intro"),
      video("With the ball", "7v7-striker-with-ball"),
      choice("7v7-striker-choice-layoff",
        "You get the ball with your back to goal and a defender right behind you. What's the best move?",
        [["Lay it off to a teammate facing forward, like the #6", true], ["Try to spin and turn into the defender", false], ["Stop and wait", false]],
        "Lay it off.",
        "With a defender tight behind you, turning usually loses the ball. A quick pass back to a teammate who can see the goal keeps it, and you can spin away and run for the return.",
        "Who can see the goal: you or the #6?",
        [P("s10", "home", "10", 700, 310), P("m6", "home", "6", 560, 340), P("m11", "home", "11", 660, 90), P("m7", "home", "7", 660, 530),
          P("r2", "away", "2", 760, 320), P("r3", "away", "3", 800, 450), P("rgk", "away", "1", 950, 310), BALL(684, 318)],
        "You're the #10."),
      choice("7v7-striker-choice-cutback",
        "Your #11 is dribbling to the end line on the left. Where should you run?",
        [["Into the middle, toward the penalty spot, for the cut-back", true], ["Toward #11, to ask for the ball", false], ["Out wide to the right sideline", false]],
        "Into the middle for the cut-back.",
        "When a winger reaches the end line, the best pass is pulled back toward the penalty spot. Get there and you'll have the whole goal to shoot at.",
        "Where will the pass from the end line go?",
        [P("m11", "home", "11", 880, 90), P("s10", "home", "10", 720, 320), P("m6", "home", "6", 600, 330),
          P("r2", "away", "2", 830, 130), P("r3", "away", "3", 870, 380), P("rgk", "away", "1", 950, 310), BALL(895, 100), ARROW("run", 725, 315, 850, 300)]),
      {
        kind: "live-scenario",
        title: "Hold it up and lay it off, live",
        body:
          "Our goal kick goes to your #3, who plays it up to you, the #10. Keep the ball away from your defender, then lay it off to your #6, who can see the goal. Do it 3 times.",
        matchConfig: { format: "7v7", userRole: "am", duration: 180000, aiDifficulty: "easy", oppTacticId: "possession", buildoutLines: true, zoneRules: [] },
        scenarioSetup: { forcedRestart: "goalkick", restartTeam: "us", restartX: 450, restartY: 600, repSeconds: 12, restartDelaySec: 2, restartTo: "lcb", startPositions: { "us:am": { fx: 0.66, fy: 0.55 } } },
        objective: { type: "passCount", label: "#10 lays it off to #6", fromRole: "am", toRole: "hold", target: 3 },
      },
      video("Without the ball", "7v7-striker-without-ball"),
      choice("7v7-striker-choice-curve",
        "Their #3 has the ball out wide near their goal. How should you press?",
        [["Curve your run so they can only go down the sideline", true], ["Sprint straight at them and dive in", false], ["Stay in the middle and watch", false]],
        "Curve your run.",
        "Coming from the inside cuts off the pass back across the field, so they can only go down the line, right where your winger is waiting. Diving in lets them go past you.",
        "Which pass do you want to take away?",
        [P("s10", "home", "10", 640, 310), P("m11", "home", "11", 600, 120), P("m7", "home", "7", 600, 500),
          P("r3", "away", "3", 800, 470), P("r2", "away", "2", 800, 160), P("rgk", "away", "1", 950, 310), BALL(785, 470), ARROW("press", 650, 320, 750, 420)]),
      choice("7v7-striker-choice-cue",
        "Their defender passes the ball back to their keeper. What should you do?",
        [["Press the keeper right away: a back pass is your cue", true], ["Jog back to the halfway line", false], ["Wait for them to come to you", false]],
        "Press the keeper right away.",
        "A pass back to the keeper is a cue to press. The keeper has to take a touch and make a decision, and you can force a rushed kick or even win the ball.",
        "Is now a good moment to go?",
        [P("s10", "home", "10", 680, 290), P("m11", "home", "11", 600, 120), P("m7", "home", "7", 600, 500),
          P("r2", "away", "2", 800, 190), P("r3", "away", "3", 790, 440), P("rgk", "away", "1", 940, 310), BALL(815, 200), ARROW("back", 810, 205, 925, 300, "pass", "#FFD166")]),
      {
        kind: "live-scenario",
        title: "Win it back from their goal kick, live",
        body:
          "It's the reds' goal kick. You're the #10. Wait behind their build-out line, and the moment their keeper plays it, press with your teammates and win the ball back within 10 seconds, 3 times.",
        matchConfig: { format: "7v7", userRole: "am", duration: 180000, aiDifficulty: "easy", buildoutLines: true, zoneRules: [] },
        scenarioSetup: { forcedRestart: "goalkick", restartTeam: "them", restartX: 450, restartY: 50, repSeconds: 14, restartDelaySec: 4 },
        objective: { type: "winBack", label: "Win it back in 10s", withinSeconds: 10, reps: 3 },
      },
      {
        kind: "play",
        title: "Now play a 7v7 game",
        body: "Full 7v7. You're the #10. With the ball: hold it up, lay it off and get into the box for the cut-back. Without it: press their back players and curve your runs.",
        matchConfig: { format: "7v7", userRole: "am", duration: 240000, aiDifficulty: "medium", buildoutLines: true, offside: true, offsideLine: true },
      },
    ],
  },
];
