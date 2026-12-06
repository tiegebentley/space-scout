// 5v5 Pilot Course — the build-out line, in our 5v5 shape (#1, #6, #7, #11, #10).
// Many 5v5 leagues use build-out lines (all 7v7 leagues do), so these lessons
// teach where to stand when we build out, and where to stand when THEY do.
//
// Boards use LAB coords: 1000×620, our goal at x=0 attacking right; build-out
// lines sit on the thirds (x≈333 ours, x≈667 theirs), matching the engine.
// Live steps use ENGINE coords: 900×650 portrait, our goal at the BOTTOM.
import type { Lesson } from "@/types/lessons";

// Right-hand channel between our goal line and our build-out line (engine coords).
const WIDE_RIGHT_ZONE_5V5 = { x: 650, y: 445, w: 232, h: 165 };

// ─────────────────────────────────────────────────────────────────────────────
// Lesson A — building out: where to stand on OUR goal kick
// ─────────────────────────────────────────────────────────────────────────────
export const BUILD_OUT_5V5_LESSON: Lesson = {
  id: "5v5-build-out-line",
  title: "The Build-Out Line: Where to Stand",
  description:
    "Your keeper has the ball and the other team has to back off. Learn where each of the five should stand so the keeper always has an easy pass.",
  difficulty: "beginner",
  category: "positioning",
  steps: [
    {
      kind: "explain",
      title: "What is the build-out line?",
      body:
        "Lots of 5v5 fields (and every 7v7 field) have an extra line in each half, about a third of the way up: the build-out line. When YOUR keeper has the ball, on a goal kick or after a save, the other team has to back up behind that line. Keepers can't punt, so your team gets a few seconds to set up and pass it out. This lesson is about using those seconds: where each of the five of you should stand. (No line on your field? The same spots still work. You'll just have less time.)",
    },
    {
      kind: "scenario",
      scenario: {
        id: "bo5-where-reds",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        buildoutLines: true,
        question: "Your keeper has a goal kick. Where do the red players have to be?",
        instruction: "The yellow dashed line is your build-out line.",
        optimalNote: "Behind the build-out line, until the ball is played.",
        explanation:
          "On your goal kick, and whenever your keeper catches the ball, every red player has to retreat behind your build-out line. The moment the ball is played they can come and press, so use the time to get into your spots.",
        nudge: "The line protects the space near your own goal.",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "Behind the build-out line, until the ball is played", correct: true },
          { text: "Anywhere outside the goal box", correct: false },
          { text: "Right next to the keeper, ready to steal it", correct: false },
        ],
        board: {
          objects: [
            { id: "gk", type: "player", x: 45, y: 310, team: "home", label: "1" },
            { id: "h6", type: "player", x: 200, y: 310, team: "home", label: "6" },
            { id: "h11", type: "player", x: 170, y: 90, team: "home", label: "11" },
            { id: "h7", type: "player", x: 170, y: 530, team: "home", label: "7" },
            { id: "h10", type: "player", x: 520, y: 310, team: "home", label: "10" },
            { id: "r9", type: "player", x: 365, y: 310, team: "away", label: "9" },
            { id: "r7", type: "player", x: 380, y: 140, team: "away", label: "7" },
            { id: "r11", type: "player", x: 380, y: 480, team: "away", label: "11" },
            { id: "r6", type: "player", x: 600, y: 310, team: "away", label: "6" },
            { id: "ball", type: "ball", x: 70, y: 310 },
          ],
        },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "bo5-wingers-wide",
        format: "5v5-1-2-1",
        type: "positioning",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        buildoutLines: true,
        question: "Goal kick! Your #11 and #7 are bunched up in the middle. Drag them out WIDE so the keeper has easy passes.",
        instruction: "Drag #11 out to the left sideline and #7 out to the right sideline, both on your side of the yellow line.",
        optimalNote: "Wide and deep: two safe passes for the keeper, far away from the red players.",
        explanation:
          "When your wingers drop back and go wide, the keeper gets two easy passes and the reds can't cover both. Staying on your side of the build-out line keeps the pass short, and gives you time for a good first touch before anyone arrives.",
        nudges: [
          "Wide means right next to the sideline.",
          "Stay between your goal line and the yellow line.",
        ],
        answer: { mode: "move", objectIds: ["h11", "h7"] },
        zones: {
          h11: { x: 60, y: 15, w: 260, h: 150 },
          h7: { x: 60, y: 455, w: 260, h: 150 },
        },
        optimals: { h11: { x: 200, y: 70 }, h7: { x: 200, y: 550 } },
        choices: null,
        board: {
          objects: [
            { id: "gk", type: "player", x: 45, y: 310, team: "home", label: "1" },
            { id: "h6", type: "player", x: 210, y: 310, team: "home", label: "6" },
            { id: "h11", type: "player", x: 260, y: 250, team: "home", label: "11" },
            { id: "h7", type: "player", x: 260, y: 370, team: "home", label: "7" },
            { id: "h10", type: "player", x: 520, y: 310, team: "home", label: "10" },
            { id: "r9", type: "player", x: 365, y: 310, team: "away", label: "9" },
            { id: "r7", type: "player", x: 380, y: 150, team: "away", label: "7" },
            { id: "r11", type: "player", x: 380, y: 470, team: "away", label: "11" },
            { id: "r6", type: "player", x: 600, y: 310, team: "away", label: "6" },
            { id: "ball", type: "ball", x: 70, y: 310 },
          ],
        },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "bo5-six-and-ten",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        buildoutLines: true,
        question: "The wingers are wide. Where should the #6 and the #10 be?",
        optimalNote: "#6 in the middle on your side of the line; #10 up high, pushing their back player away.",
        explanation:
          "The #6 gives the keeper a third option through the middle, so stay on your side of the line and find a gap between the reds. The #10 stays high: that pushes their last defender back and leaves more room for everyone behind you. If all five of you crowd the keeper, the reds only have to press one small area.",
        nudge: "One player connects in the middle; one player stretches the field up top.",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "#6 in the middle on our side of the line, #10 up high", correct: true },
          { text: "Both right next to the keeper, so the pass is really short", correct: false },
          { text: "Both on the yellow line, standing with the red players", correct: false },
        ],
        board: {
          objects: [
            { id: "gk", type: "player", x: 45, y: 310, team: "home", label: "1" },
            { id: "h11", type: "player", x: 200, y: 70, team: "home", label: "11" },
            { id: "h7", type: "player", x: 200, y: 550, team: "home", label: "7" },
            { id: "h6", type: "player", x: 240, y: 310, team: "home", label: "6" },
            { id: "h10", type: "player", x: 610, y: 300, team: "home", label: "10" },
            { id: "r9", type: "player", x: 365, y: 310, team: "away", label: "9" },
            { id: "r7", type: "player", x: 380, y: 150, team: "away", label: "7" },
            { id: "r11", type: "player", x: 380, y: 470, team: "away", label: "11" },
            { id: "r6", type: "player", x: 650, y: 330, team: "away", label: "6" },
            { id: "ball", type: "ball", x: 70, y: 310 },
          ],
        },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "bo5-keeper-choice",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        buildoutLines: true,
        question: "You're the keeper. Red #9 is waiting on the line right in front of your #6. Who do you pass to?",
        optimalNote: "The open winger, #7. Pass AWAY from the red players.",
        explanation:
          "Look before you pass: the #6 has a red player right in front of them, so a pass there gets stolen. The #7 is wide and free, so play it there. Punting isn't allowed, and a pass into the middle under pressure is how goals get given away.",
        nudge: "Which teammate has no red player near them?",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "The #7, wide and open", correct: true },
          { text: "The #6, because the middle is always best", correct: false },
          { text: "Kick it as far as you can toward the #10", correct: false },
        ],
        board: {
          objects: [
            { id: "gk", type: "player", x: 45, y: 310, team: "home", label: "1" },
            { id: "h11", type: "player", x: 200, y: 70, team: "home", label: "11" },
            { id: "h7", type: "player", x: 200, y: 550, team: "home", label: "7" },
            { id: "h6", type: "player", x: 250, y: 310, team: "home", label: "6" },
            { id: "h10", type: "player", x: 610, y: 300, team: "home", label: "10" },
            { id: "r9", type: "player", x: 345, y: 315, team: "away", label: "9" },
            { id: "r7", type: "player", x: 375, y: 120, team: "away", label: "7" },
            { id: "r11", type: "player", x: 430, y: 420, team: "away", label: "11" },
            { id: "r6", type: "player", x: 650, y: 330, team: "away", label: "6" },
            { id: "ball", type: "ball", x: 70, y: 310 },
            { id: "pass", type: "arrow", x: 70, y: 310, x1: 70, y1: 330, x2: 185, y2: 535, color: "#FFD166", style: "pass" },
          ],
        },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "bo5-after-release",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "intermediate",
        youAre: "home",
        attackDir: "right",
        buildoutLines: true,
        question: "The keeper passes to your #7, and now the reds can cross the line. Red #11 is sprinting at you. What's your plan?",
        optimalNote: "Take your first touch forward, away from the presser, and look for the #6 or #10.",
        explanation:
          "The line only protects you until the ball is played. Before the ball reaches you, check over your shoulder so you already know where the pressure is coming from. Then take your first touch AWAY from it, into space, and look for the next pass: the #6 inside or the #10 up the line. If it's closed, the keeper is always a safe pass back.",
        nudge: "Where is the space: toward the red player, or away from them?",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "First touch forward, away from the presser, then find the #6 or #10", correct: true },
          { text: "Stop the ball dead and wait for help", correct: false },
          { text: "Dribble back toward your own goal", correct: false },
        ],
        board: {
          objects: [
            { id: "gk", type: "player", x: 45, y: 310, team: "home", label: "1" },
            { id: "h11", type: "player", x: 220, y: 70, team: "home", label: "11" },
            { id: "h7", type: "player", x: 200, y: 550, team: "home", label: "7" },
            { id: "h6", type: "player", x: 300, y: 360, team: "home", label: "6" },
            { id: "h10", type: "player", x: 560, y: 480, team: "home", label: "10" },
            { id: "r9", type: "player", x: 330, y: 300, team: "away", label: "9" },
            { id: "r7", type: "player", x: 360, y: 150, team: "away", label: "7" },
            { id: "r11", type: "player", x: 300, y: 470, team: "away", label: "11" },
            { id: "r6", type: "player", x: 640, y: 360, team: "away", label: "6" },
            { id: "ball", type: "ball", x: 220, y: 545 },
            { id: "run", type: "arrow", x: 220, y: 545, x1: 225, y1: 548, x2: 330, y2: 570, color: "#FFFFFF", style: "run" },
          ],
        },
      },
    },
    {
      kind: "live-scenario",
      title: "Get wide for the goal kick — live",
      body:
        "Our goal kick. The reds have to wait behind the build-out line. You're the #7: get WIDE on the right, on your side of the line, into the highlighted area. The keeper won't take the kick until you're there. Receive the ball in the area 3 times.",
      matchConfig: {
        format: "5v5",
        userRole: "rw",
        duration: 180000,
        aiDifficulty: "easy",
        buildoutLines: true,
        zoneRules: [],
      },
      scenarioSetup: { forcedRestart: "goalkick", restartTeam: "us", restartX: 450, restartY: 600, repSeconds: 12, restartDelaySec: 10, startTrigger: "enter-zone" },
      objective: { type: "receiveInZone", label: "#7 receives wide", role: "rw", zone: WIDE_RIGHT_ZONE_5V5, target: 3 },
    },
    {
      kind: "play",
      title: "Now play a 5v5 game",
      body:
        "A full 5v5 with build-out lines on. You're the #7. On every one of your goal kicks, get wide on your side of the line, receive, and play forward. When the reds have the goal kick, wait behind their line, then press as soon as the ball is played.",
      matchConfig: { format: "5v5", userRole: "rw", duration: 180000, aiDifficulty: "medium", buildoutLines: true, zoneRules: [] },
    },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// Lesson B — the other side: defending THEIR goal kick
// ─────────────────────────────────────────────────────────────────────────────
export const DEFEND_GOAL_KICK_5V5_LESSON: Lesson = {
  id: "5v5-defend-goal-kick",
  title: "Defending Their Goal Kick",
  description:
    "When it's their goal kick, wait behind THEIR build-out line, then make it predictable: keep the ball on one side, and win it with an intercept or a tackle.",
  difficulty: "beginner",
  category: "defending",
  steps: [
    {
      kind: "video",
      title: "Watch first: One side · Intercept or tackle",
      body: "Watch the whole video. Then you'll make the decisions yourself.",
      src: "builtin/defending-their-goal-kick.mp4",
      poster: "builtin/defending-their-goal-kick.jpg",
    },
    {
      kind: "explain",
      title: "Their goal kick: wait, then go",
      body:
        "The build-out line works both ways. When THEIR keeper has the ball, your whole team has to stay behind their build-out line: the line in their half, a third of the way from their goal. You can't press yet, but you CAN get ready. Stand where you block the easy passes, and the moment the keeper plays the ball, sprint in and press.",
    },
    {
      kind: "scenario",
      scenario: {
        id: "dgk-when-cross",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        buildoutLines: true,
        question: "It's the red team's goal kick. When are you allowed to cross their build-out line?",
        optimalNote: "As soon as their keeper plays the ball.",
        explanation:
          "You wait behind the line while their keeper sets up. The instant the ball is played (passed, rolled or thrown), the protection is over and you can press. Watch the keeper, not the referee.",
        nudge: "The line protects them only until the ball is in play.",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "As soon as their keeper plays the ball", correct: true },
          { text: "Only after the ball crosses halfway", correct: false },
          { text: "Never: you have to let them get out", correct: false },
        ],
        board: {
          objects: [
            { id: "rgk", type: "player", x: 955, y: 310, team: "away", label: "1" },
            { id: "r6", type: "player", x: 800, y: 310, team: "away", label: "6" },
            { id: "r7", type: "player", x: 830, y: 80, team: "away", label: "7" },
            { id: "r11", type: "player", x: 830, y: 540, team: "away", label: "11" },
            { id: "h10", type: "player", x: 640, y: 310, team: "home", label: "10" },
            { id: "h7", type: "player", x: 620, y: 110, team: "home", label: "7" },
            { id: "h11", type: "player", x: 620, y: 510, team: "home", label: "11" },
            { id: "h6", type: "player", x: 470, y: 310, team: "home", label: "6" },
            { id: "ball", type: "ball", x: 930, y: 310 },
          ],
        },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "dgk-ten-blocks",
        format: "5v5-1-2-1",
        type: "positioning",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        buildoutLines: true,
        question: "Their goal kick. You're the #10. Drag yourself to the spot that blocks the easy pass to their #6.",
        instruction: "Stay on your side of THEIR yellow line, in the middle, between their keeper and their #6.",
        optimalNote: "Right on the line, in the middle: their keeper can't pass to the #6 through you.",
        explanation:
          "Their keeper's easiest pass is usually to the #6 in the middle. If you stand on the line right between them, that pass is blocked, and the keeper has to go wide, where the sideline helps your team trap them.",
        nudges: [
          "Their build-out line is the yellow line near THEIR goal.",
          "Get in the passing lane: between their keeper and their #6.",
        ],
        answer: { mode: "move", objectIds: ["h10"] },
        zones: { h10: { x: 580, y: 230, w: 85, h: 160 } },
        optimals: { h10: { x: 640, y: 310 } },
        choices: null,
        board: {
          objects: [
            { id: "rgk", type: "player", x: 955, y: 310, team: "away", label: "1" },
            { id: "r6", type: "player", x: 800, y: 310, team: "away", label: "6" },
            { id: "r7", type: "player", x: 830, y: 80, team: "away", label: "7" },
            { id: "r11", type: "player", x: 830, y: 540, team: "away", label: "11" },
            { id: "h10", type: "player", x: 500, y: 450, team: "home", label: "10" },
            { id: "h7", type: "player", x: 620, y: 110, team: "home", label: "7" },
            { id: "h11", type: "player", x: 620, y: 510, team: "home", label: "11" },
            { id: "h6", type: "player", x: 450, y: 310, team: "home", label: "6" },
            { id: "ball", type: "ball", x: 930, y: 310 },
          ],
        },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "dgk-press-trigger",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "intermediate",
        youAre: "home",
        attackDir: "right",
        buildoutLines: true,
        question: "Their keeper rolls it wide to their #11. What should your team do?",
        optimalNote: "Nearest player sprints at the #11 while the ball is rolling; the others block the next pass.",
        explanation:
          "The pass is your trigger. The closest player (your #11 here) sprints at their #11 while the ball is still travelling, and arrives as it does. Everyone else shifts across to block the next easy pass, especially the #6. Their winger is now stuck between your presser and the sideline.",
        nudge: "Who's closest? And what should everyone else block?",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "Closest player presses the #11; everyone else blocks the next pass", correct: true },
          { text: "Everyone runs at the ball together", correct: false },
          { text: "Stay behind the line until they cross halfway", correct: false },
        ],
        board: {
          objects: [
            { id: "rgk", type: "player", x: 955, y: 310, team: "away", label: "1" },
            { id: "r6", type: "player", x: 800, y: 310, team: "away", label: "6" },
            { id: "r7", type: "player", x: 830, y: 80, team: "away", label: "7" },
            { id: "r11", type: "player", x: 830, y: 540, team: "away", label: "11" },
            { id: "h10", type: "player", x: 645, y: 310, team: "home", label: "10" },
            { id: "h7", type: "player", x: 620, y: 110, team: "home", label: "7" },
            { id: "h11", type: "player", x: 630, y: 500, team: "home", label: "11" },
            { id: "h6", type: "player", x: 470, y: 330, team: "home", label: "6" },
            { id: "ball", type: "ball", x: 900, y: 420 },
            { id: "pass", type: "arrow", x: 930, y: 320, x1: 930, y1: 320, x2: 845, y2: 525, color: "#FFD166", style: "pass" },
            { id: "press", type: "arrow", x: 640, y: 500, x1: 645, y1: 505, x2: 790, y2: 535, color: "#FFFFFF", style: "run" },
          ],
        },
      },
    },
    {
      kind: "live-scenario",
      title: "Win it back from their goal kick — live",
      body:
        "It's the reds' goal kick. You're the #10. Wait behind their build-out line, and the moment their keeper plays it, press with your teammates and win the ball back within 10 seconds.",
      matchConfig: {
        format: "5v5",
        userRole: "fwd",
        duration: 180000,
        aiDifficulty: "easy",
        buildoutLines: true,
        zoneRules: [],
      },
      scenarioSetup: { forcedRestart: "goalkick", restartTeam: "them", restartX: 450, restartY: 50, repSeconds: 14, restartDelaySec: 4 },
      objective: { type: "winBack", label: "Win it back in 10s", withinSeconds: 10 },
    },
    {
      kind: "play",
      title: "Now play a 5v5 game",
      body:
        "A full 5v5 with build-out lines on. You're the #10. On their goal kicks, wait behind their line in the middle, then press the moment the ball is played. On yours, get up high and push their back player away.",
      matchConfig: { format: "5v5", userRole: "fwd", duration: 180000, aiDifficulty: "medium", buildoutLines: true, zoneRules: [] },
    },
  ],
};
