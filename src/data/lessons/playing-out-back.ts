// 5v5 Pilot Course — Lesson 1: "Playing Out of the Back"
// Teaches the goal-kick build-up from the kids video, in the owner's words:
//   OPEN · FLAT · TWIST · POSITIVE
//   1. video      — the tactics-board film (Supabase storage, builtin/)
//   2. move       — OPEN: the #6 moves first, out to one side of the goal
//   3. move       — FLAT: the #6 drops flat, toward our goal line
//   4. move       — TWIST: #11 drops to the other side of the keeper and the #10
//                   slides left; the #7 holds the width. Diamond → square.
//   5. choice     — POSITIVE: what kind of first touch?
//   6. choice     — the red #10 presses from inside → around, using the width (#7)
//   7. choice     — the red #11 blocks the #7 → around, back to the keeper and switch
//   8. live       — goal kick as the #6: get open and flat, receive (×3)
//   9. play       — a full 5v5 with build-out lines on
// (The throw-in steps that used to live here are now "Show for the Throw-In".)
//
// Coordinate spaces (don't mix them up):
//   • Boards use LAB coords: 1000×620, our goal on the LEFT (x=0) attacking
//     right. Small y = the left side of the field (where our #11 plays).
//     Build-out lines at x≈333 (ours) and x≈667 (theirs).
//   • Live steps use ENGINE coords: 900×650, our goal at the BOTTOM.
//     startPositions: fx = left→right 0..1, fy = depth from our goal line 0..1.
import type { Lesson, BoardObject } from "@/types/lessons";

// Right of our goal, close to our goal line: where the #6 ends up after Open + Flat.
const OPEN_FLAT_ZONE = { x: 545, y: 520, w: 260, h: 112 };

// Red team on our goal kick: all behind our build-out line (x > 333).
const REDS: BoardObject[] = [
  { id: "r10", type: "player", x: 380, y: 300, team: "away", label: "10" },
  { id: "r7", type: "player", x: 420, y: 160, team: "away", label: "7" },
  { id: "r11", type: "player", x: 420, y: 460, team: "away", label: "11" },
  { id: "r6", type: "player", x: 620, y: 310, team: "away", label: "6" },
  { id: "r1", type: "player", x: 955, y: 310, team: "away", label: "1" },
];

const GK: BoardObject = { id: "gk", type: "player", x: 45, y: 310, team: "home", label: "1" };
const BALL_AT_GK: BoardObject = { id: "ball", type: "ball", x: 70, y: 310 };

export const PLAYING_OUT_BACK_LESSON: Lesson = {
  id: "playing-out-of-the-back",
  title: "Playing Out of the Back",
  description:
    "Watch how we build from a goal kick, then do it yourself: Open, Flat, Twist, Positive. The #6 moves first and everyone else follows.",
  difficulty: "beginner",
  category: "positioning",
  steps: [
    // ── 1. The video ───────────────────────────────────────────────────────
    {
      kind: "video",
      title: "Watch first: Open · Flat · Twist · Positive",
      body: "Watch the whole video. Then you'll move the players yourself.",
      src: "builtin/playing-out-of-the-back.mp4",
      poster: "builtin/playing-out-of-the-back.jpg",
    },

    // ── 2. OPEN ────────────────────────────────────────────────────────────
    {
      kind: "scenario",
      scenario: {
        id: "pob-open",
        format: "5v5-1-2-1",
        type: "movement",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        buildoutLines: true,
        question: "Goal kick. We're in our diamond. The #6 moves first. Step 1: OPEN.",
        instruction: "Drag the #6 out to the right side of the goal.",
        optimalNote: "Open: off to one side of the goal, so the keeper has a clear passing lane to you.",
        explanation:
          "Standing right in front of the keeper blocks the pass and puts you in the middle of the reds. When you OPEN to one side of the goal, the keeper can pass to you, and the red #10 has to choose: come to you, or stay in the middle.",
        nudges: [
          "Get out of the middle, to the side of the goal.",
          "Go right, toward the #7's side, and stay on our side of the yellow line.",
        ],
        answer: { mode: "move", objectIds: ["h6"] },
        zones: { h6: { x: 60, y: 390, w: 250, h: 200 } },
        optimals: { h6: { x: 190, y: 480 } },
        choices: null,
        board: {
          objects: [
            GK,
            { id: "h6", type: "player", x: 180, y: 310, team: "home", label: "6" },
            { id: "h11", type: "player", x: 380, y: 100, team: "home", label: "11" },
            { id: "h7", type: "player", x: 380, y: 520, team: "home", label: "7" },
            { id: "h10", type: "player", x: 560, y: 310, team: "home", label: "10" },
            ...REDS,
            BALL_AT_GK,
          ],
        },
      },
    },

    // ── 3. FLAT ────────────────────────────────────────────────────────────
    {
      kind: "scenario",
      scenario: {
        id: "pob-flat",
        format: "5v5-1-2-1",
        type: "movement",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        buildoutLines: true,
        question: "You're open. Step 2: FLAT.",
        instruction: "Drag the #6 back toward our goal line, level with the keeper.",
        optimalNote: "Flat: level with the keeper, near our goal line, facing the whole field.",
        explanation:
          "Dropping FLAT gives you more time. The reds have to run further to reach you, and because you're level with the keeper you can see the whole field in front of you before the ball even arrives.",
        nudges: [
          "Go back, not up the field.",
          "Get close to our goal line, beside the goal box.",
        ],
        answer: { mode: "move", objectIds: ["h6"] },
        zones: { h6: { x: 10, y: 390, w: 110, h: 210 } },
        optimals: { h6: { x: 55, y: 480 } },
        choices: null,
        board: {
          objects: [
            GK,
            { id: "h6", type: "player", x: 190, y: 480, team: "home", label: "6" },
            { id: "h11", type: "player", x: 380, y: 100, team: "home", label: "11" },
            { id: "h7", type: "player", x: 380, y: 520, team: "home", label: "7" },
            { id: "h10", type: "player", x: 560, y: 310, team: "home", label: "10" },
            ...REDS,
            BALL_AT_GK,
            { id: "run6", type: "arrow", x: 180, y: 310, x1: 180, y1: 320, x2: 185, y2: 470, color: "#FFFFFF", style: "run" },
          ],
        },
      },
    },

    // ── 4. TWIST ───────────────────────────────────────────────────────────
    {
      kind: "scenario",
      scenario: {
        id: "pob-twist",
        format: "5v5-1-2-1",
        type: "movement",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        buildoutLines: true,
        question: "The #6 is open and flat. Now everyone else moves. Step 3: the TWIST.",
        instruction:
          "Drag the #11 back to the other side of the keeper. Slide the #10 a little to the left. The #7 stays wide on the right.",
        optimalNote: "The diamond has twisted into a square: #11 and #6 either side of the keeper, #10 and #7 higher up.",
        explanation:
          "When the #6 goes right, the #11 drops to the LEFT of the keeper. Now if the ball comes back to the keeper, they can switch it to the #11 on the other side. The #7 keeps the width on the right and the #10 slides left to finish the square. Four passing options, all spread out, so the reds can't cover them all.",
        nudges: [
          "#11 goes back near our goal line, on the left of the keeper.",
          "#10 only slides a little to the left. Don't come all the way back.",
        ],
        answer: { mode: "move", objectIds: ["h11", "h10"] },
        zones: {
          h11: { x: 10, y: 20, w: 200, h: 210 },
          h10: { x: 400, y: 90, w: 250, h: 180 },
        },
        optimals: { h11: { x: 60, y: 140 }, h10: { x: 520, y: 190 } },
        choices: null,
        board: {
          objects: [
            GK,
            { id: "h6", type: "player", x: 55, y: 480, team: "home", label: "6" },
            { id: "h11", type: "player", x: 380, y: 100, team: "home", label: "11" },
            { id: "h7", type: "player", x: 380, y: 540, team: "home", label: "7" },
            { id: "h10", type: "player", x: 560, y: 310, team: "home", label: "10" },
            ...REDS,
            BALL_AT_GK,
          ],
        },
      },
    },

    // ── 5. POSITIVE ────────────────────────────────────────────────────────
    {
      kind: "scenario",
      scenario: {
        id: "pob-positive",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        buildoutLines: true,
        question: "The keeper passes to you, the #6. Step 4: POSITIVE. What should your first touch do?",
        optimalNote: "A positive first touch goes forward, into space, away from the red player.",
        explanation:
          "A positive first touch moves the ball forward and into space, away from pressure, so you're already facing the field and ready to pass. Stopping it dead lets the red player catch up, and a touch back toward our goal line puts us in danger.",
        nudge: "Which touch gets you facing the field with time to pass?",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "Touch it forward, into space, away from the red player", correct: true },
          { text: "Stop it dead under your foot, then look up", correct: false },
          { text: "Touch it back toward our goal line to be safe", correct: false },
        ],
        board: {
          objects: [
            { id: "gk", type: "player", x: 45, y: 310, team: "home", label: "1" },
            { id: "h6", type: "player", x: 55, y: 480, team: "home", label: "6" },
            { id: "h11", type: "player", x: 60, y: 140, team: "home", label: "11" },
            { id: "h7", type: "player", x: 380, y: 540, team: "home", label: "7" },
            { id: "h10", type: "player", x: 520, y: 190, team: "home", label: "10" },
            ...REDS,
            { id: "ball", type: "ball", x: 55, y: 440 },
            { id: "p1", type: "arrow", x: 45, y: 310, x1: 55, y1: 325, x2: 55, y2: 460, color: "#FFFFFF", style: "pass" },
          ],
        },
      },
    },

    // ── 6. AROUND — use the width ──────────────────────────────────────────
    {
      kind: "scenario",
      scenario: {
        id: "pob-safe-wide",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        buildoutLines: true,
        question: "You've got it. The red #10 is running at you from the middle. Who's the safe pass?",
        optimalNote: "Go around: play it wide to the #7, the near-side winger.",
        explanation:
          "When pressure comes from the middle, go AROUND it. The #7 is on your side, wide, and away from the red #10. Never play across the front of our own goal: if that pass gets cut out, they're right in front of our goal.",
        nudge: "Which pass goes away from the pressure, not across our goal?",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "#7, wide up the line (around them)", correct: true },
          { text: "#11, across the front of our goal", correct: false },
          { text: "#10, straight through the middle past the red #10", correct: false },
        ],
        board: {
          objects: [
            { id: "gk", type: "player", x: 45, y: 310, team: "home", label: "1" },
            { id: "h6", type: "player", x: 110, y: 470, team: "home", label: "6" },
            { id: "h11", type: "player", x: 60, y: 140, team: "home", label: "11" },
            { id: "h7", type: "player", x: 380, y: 560, team: "home", label: "7" },
            { id: "h10", type: "player", x: 520, y: 190, team: "home", label: "10" },
            { id: "r10", type: "player", x: 230, y: 400, team: "away", label: "10" },
            { id: "r7", type: "player", x: 420, y: 160, team: "away", label: "7" },
            { id: "r11", type: "player", x: 470, y: 420, team: "away", label: "11" },
            { id: "r6", type: "player", x: 620, y: 310, team: "away", label: "6" },
            { id: "r1", type: "player", x: 955, y: 310, team: "away", label: "1" },
            { id: "ball", type: "ball", x: 130, y: 470 },
            { id: "press", type: "arrow", x: 330, y: 330, x1: 330, y1: 340, x2: 245, y2: 395, color: "#E04848", style: "run" },
          ],
        },
      },
    },

    // ── 7. AROUND — back to the keeper and switch ──────────────────────────
    {
      kind: "scenario",
      scenario: {
        id: "pob-safe-switch",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        buildoutLines: true,
        question: "This time the red #11 has blocked the pass to the #7, and the red #10 is closing you down. Who's the safe pass now?",
        optimalNote: "Back to the keeper, who switches it to the #11 on the other side. That's why the #11 dropped there in the twist.",
        explanation:
          "Around doesn't only mean wide. If your side is blocked, play it BACK to the keeper and go the other way. The #11 dropped to the other side of the keeper in the twist exactly for this. The reds are all on your side now, so the #11 has space.",
        nudge: "Your side is crowded. Which pass gets the ball to the other side safely?",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "Back to the keeper, who switches it to the #11", correct: true },
          { text: "Straight across our goal to the #11", correct: false },
          { text: "Force it down the line to the #7 anyway", correct: false },
        ],
        board: {
          objects: [
            { id: "gk", type: "player", x: 45, y: 310, team: "home", label: "1" },
            { id: "h6", type: "player", x: 110, y: 470, team: "home", label: "6" },
            { id: "h11", type: "player", x: 60, y: 140, team: "home", label: "11" },
            { id: "h7", type: "player", x: 380, y: 560, team: "home", label: "7" },
            { id: "h10", type: "player", x: 520, y: 190, team: "home", label: "10" },
            { id: "r10", type: "player", x: 220, y: 400, team: "away", label: "10" },
            { id: "r7", type: "player", x: 400, y: 260, team: "away", label: "7" },
            { id: "r11", type: "player", x: 270, y: 545, team: "away", label: "11" },
            { id: "r6", type: "player", x: 620, y: 310, team: "away", label: "6" },
            { id: "r1", type: "player", x: 955, y: 310, team: "away", label: "1" },
            { id: "ball", type: "ball", x: 130, y: 470 },
          ],
        },
      },
    },

    // ── 8. Live: goal kick as the #6 ───────────────────────────────────────
    {
      kind: "live-scenario",
      title: "Your goal kick: Open, Flat, Positive",
      body:
        "Our goal kick, and the reds have to wait behind the build-out line. You're the #6. Get OPEN to the right side of the goal and FLAT near our goal line, into the highlighted area. The keeper won't kick it until you're there. Take a POSITIVE first touch and play forward. Receive in the area 3 times.",
      matchConfig: {
        format: "5v5",
        userRole: "hold",
        oppTacticId: "possession",
        duration: 180000,
        aiDifficulty: "easy",
        buildoutLines: true,
        zoneRules: [],
      },
      scenarioSetup: {
        forcedRestart: "goalkick",
        restartTeam: "us",
        restartX: 450,
        restartY: 600,
        repSeconds: 12,
        restartDelaySec: 10,
        startTrigger: "enter-zone",
        // The twisted square: #11 left of the keeper, #7 wide right, #10 slid left.
        // The #6 (you) starts central so you make the Open + Flat moves yourself.
        startPositions: {
          "us:hold": { fx: 0.5, fy: 0.22 },
          "us:lw": { fx: 0.2, fy: 0.06 },
          "us:rw": { fx: 0.92, fy: 0.38 },
          "us:fwd": { fx: 0.36, fy: 0.46 },
        },
      },
      objective: { type: "receiveInZone", label: "#6 receives open and flat", role: "hold", zone: OPEN_FLAT_ZONE, target: 3 },
    },

    // ── 9. Free game ───────────────────────────────────────────────────────
    {
      kind: "play",
      title: "Now play a 5v5 game",
      body:
        "A full 5v5 with build-out lines on. You're the #6. On every goal kick: Open, Flat, Twist, Positive. If pressure comes from the middle, go around using the width. If your side is blocked, play it back to the keeper and go the other way. Never across our goal.",
      matchConfig: { format: "5v5", userRole: "hold", oppTacticId: "possession", duration: 180000, aiDifficulty: "medium", buildoutLines: true, zoneRules: [] },
    },
  ],
};
