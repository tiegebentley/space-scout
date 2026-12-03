// 7v7 — "The Build-Out Line"
// What the extra 7v7 line means and how to use it: opponents retreat behind it
// when our keeper has the ball (goal kick / save), keepers can't punt, so we
// spread wide and play out — and the same line is where offside starts in 7v7.
// Boards use lab coords (x 0..1000 along the pitch, home goal at x=0; y 0..620
// across). Build-out lines sit on the thirds (x≈333 / x≈667), matching the engine.
import type { Lesson } from "@/types/lessons";

const BOL_HOME = 333;
const BOL_AWAY = 667;

export const BUILD_OUT_LINE_LESSON: Lesson = {
  id: "7v7-build-out-line",
  title: "The Build-Out Line",
  description: "That extra line on a 7v7 field? It gives your team time to build, not boot.",
  difficulty: "beginner",
  category: "positioning",
  steps: [
    {
      kind: "explain",
      title: "Meet the build-out line",
      body:
        "A 7v7 field has two extra lines, one in each half, about a third of the way up. They're the build-out lines. When YOUR keeper has the ball (a goal kick or after a save), the other team has to back up behind the line. That gives your team time to pass the ball out instead of just kicking it away. In 7v7 keepers aren't allowed to punt, so this is how you start every attack from the back.",
    },
    {
      kind: "scenario",
      scenario: {
        id: "bol-where-reds",
        format: "7v7-2-3-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        buildoutLines: true,
        question: "Your keeper has a goal kick. Where do the red players have to be?",
        instruction: "The yellow line is your build-out line.",
        optimalNote: "Behind the build-out line, until the ball is in play.",
        explanation:
          "On your goal kick (and when your keeper catches the ball) every red player must retreat behind the build-out line. Once the ball is in play they can come and press, but you get a head start to set up.",
        nudge: "The line is there to give your team space near your own goal.",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "Behind the build-out line, until the ball is in play", correct: true },
          { text: "Anywhere, as long as they're outside your box", correct: false },
          { text: "Right next to the keeper, ready to steal it", correct: false },
        ],
        board: {
          objects: [
            { id: "gk", type: "player", x: 45, y: 310, team: "home", label: "1" },
            { id: "lcb", type: "player", x: 150, y: 200, team: "home", label: "3" },
            { id: "rcb", type: "player", x: 150, y: 420, team: "home", label: "4" },
            { id: "r9", type: "player", x: 365, y: 300, team: "away", label: "9" },
            { id: "r7", type: "player", x: 375, y: 130, team: "away", label: "7" },
            { id: "r11", type: "player", x: 375, y: 490, team: "away", label: "11" },
            { id: "ball", type: "ball", x: 70, y: 310 },
          ],
        },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "bol-spread-wide",
        format: "7v7-2-3-1",
        type: "positioning",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        buildoutLines: true,
        question: "Goal kick. Your two defenders are standing too close together. Drag #3 and #4 out WIDE so the keeper has an easy pass.",
        instruction: "Drag #3 toward the left touchline and #4 toward the right, both still in front of the line.",
        optimalNote: "Wide and deep: two safe passes for the keeper, far from the red players.",
        explanation:
          "When the defenders split wide, the keeper has two easy passes and the reds can't cover both. Stay behind (on your side of) the build-out line so you have time to take a good first touch before they arrive.",
        nudges: [
          "Wide means close to the sideline.",
          "Stay between your goal line and the yellow line so the pass is short and safe.",
        ],
        answer: { mode: "move", objectIds: ["lcb", "rcb"] },
        zones: {
          lcb: { x: 40, y: 15, w: 270, h: 150 },
          rcb: { x: 40, y: 455, w: 270, h: 150 },
        },
        optimals: { lcb: { x: 140, y: 70 }, rcb: { x: 140, y: 550 } },
        choices: null,
        board: {
          objects: [
            { id: "gk", type: "player", x: 45, y: 310, team: "home", label: "1" },
            { id: "lcb", type: "player", x: 160, y: 270, team: "home", label: "3" },
            { id: "rcb", type: "player", x: 160, y: 350, team: "home", label: "4" },
            { id: "h6", type: "player", x: 260, y: 310, team: "home", label: "6" },
            { id: "r9", type: "player", x: 365, y: 310, team: "away", label: "9" },
            { id: "r7", type: "player", x: 380, y: 150, team: "away", label: "7" },
            { id: "r11", type: "player", x: 380, y: 470, team: "away", label: "11" },
            { id: "ball", type: "ball", x: 70, y: 310 },
          ],
        },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "bol-keeper-choice",
        format: "7v7-2-3-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        buildoutLines: true,
        question: "You're the keeper with the ball. The reds are behind the line and #4 is wide and open. What do you do?",
        optimalNote: "Roll it to the open #4 and let them play forward.",
        explanation:
          "This is playing out of the back. A short, simple pass to the open defender keeps the ball for your team. Punting isn't allowed in 7v7, and waiting only lets the reds get organised.",
        nudge: "Which choice keeps the ball for your team?",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "Roll or pass it to the open #4", correct: true },
          { text: "Punt it as far up the field as you can", correct: false },
          { text: "Hold it and wait for the reds to come closer", correct: false },
        ],
        board: {
          objects: [
            { id: "gk", type: "player", x: 45, y: 310, team: "home", label: "1" },
            { id: "lcb", type: "player", x: 140, y: 80, team: "home", label: "3" },
            { id: "rcb", type: "player", x: 140, y: 545, team: "home", label: "4" },
            { id: "h6", type: "player", x: 270, y: 300, team: "home", label: "6" },
            { id: "r9", type: "player", x: 360, y: 330, team: "away", label: "9" },
            { id: "r7", type: "player", x: 380, y: 140, team: "away", label: "7" },
            { id: "r11", type: "player", x: 395, y: 410, team: "away", label: "11" },
            { id: "ball", type: "ball", x: 70, y: 310 },
            { id: "pass", type: "arrow", x: 70, y: 310, x1: 70, y1: 330, x2: 130, y2: 525, color: "#FFD166", style: "pass" },
          ],
        },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "bol-offside",
        format: "7v7-2-3-1",
        type: "decision",
        difficulty: "intermediate",
        youAre: "home",
        attackDir: "right",
        buildoutLines: true,
        question: "Your #9 is past halfway but hasn't crossed THEIR build-out line. Can she be offside?",
        optimalNote: "No. In 7v7, offside is only called past the build-out line.",
        explanation:
          "The build-out line has a second job: in 7v7, a player can only be offside between the other team's build-out line and their goal line. Between halfway and that line, you can't be offside, so the #9 can wait there for the pass.",
        nudge: "Look at which line the #9 hasn't crossed yet.",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "No, offside only starts past the build-out line", correct: true },
          { text: "Yes, she's past halfway and ahead of the defender", correct: false },
          { text: "Yes, there's no offside line in 7v7 at all", correct: false },
        ],
        board: {
          objects: [
            { id: "h9", type: "player", x: 600, y: 300, team: "home", label: "9" },
            { id: "h6", type: "player", x: 430, y: 380, team: "home", label: "6" },
            { id: "rcb", type: "player", x: 690, y: 240, team: "away", label: "4" },
            { id: "rlb", type: "player", x: 700, y: 420, team: "away", label: "3" },
            { id: "rgk", type: "player", x: 950, y: 310, team: "away", label: "1" },
            { id: "ball", type: "ball", x: 450, y: 380 },
          ],
        },
      },
    },
    {
      kind: "live-scenario",
      title: "Build it out — live",
      body:
        "Our goal kick. The reds have to wait behind the build-out line until the ball is in play. You're the #4. Get wide, take the pass, and help your team string 3 passes together without losing it.",
      matchConfig: {
        format: "7v7",
        userRole: "rcb",
        duration: 180000,
        aiDifficulty: "easy",
        buildoutLines: true,
        zoneRules: [],
      },
      scenarioSetup: { forcedRestart: "goalkick", restartTeam: "us", repSeconds: 20, restartDelaySec: 4 },
      objective: { type: "passCount", label: "3 passes in a row from the goal kick", target: 3, consecutive: true },
    },
    {
      kind: "play",
      title: "Now play a 7v7 game",
      body:
        "Full 7v7 with the build-out lines and offside on. On every goal kick, spread wide and build it out. Up front, remember: offside only starts past their build-out line.",
      matchConfig: {
        format: "7v7",
        userRole: "rcb",
        duration: 240000,
        aiDifficulty: "medium",
        buildoutLines: true,
        offside: true,
        offsideLine: true,
        zoneRules: [],
      },
    },
  ],
};

export { BOL_HOME, BOL_AWAY };
