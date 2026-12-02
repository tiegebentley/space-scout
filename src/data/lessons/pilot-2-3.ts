// PILOT COURSE — Lessons 2 and 3 (5v5, you are the #6).
// Lesson 1 ("Playing Out of the Back") teaches the #6 to show for the ball.
// These two build on it:
//   2. Scan, Turn, Play Forward: check your shoulder before the ball arrives,
//      split the press, and turn forward when you're free (or play safe when not).
//   3. Switch the Play: when one side is crowded, be the support behind the ball
//      and move it to the free winger on the far side.
// Static boards use LAB coords (1000×620, blue attacks RIGHT); the left wing is
// the TOP of the board. Live steps use the engine (5v5 roles: gk, hold, lw, rw, fwd).
import type { Lesson } from "@/types/lessons";

export const PILOT_SCAN_TURN_LESSON: Lesson = {
  id: "pilot-lesson-2",
  title: "Scan, Turn, Play Forward",
  description:
    "The #6 looks before the ball arrives. Split the press, turn when you're free, and play it safe when you're not.",
  difficulty: "beginner",
  category: "decision",
  steps: [
    {
      kind: "explain",
      title: "Look before the ball arrives",
      body:
        "In Lesson 1 you learned to show for the ball. Now the important part: what you do with it. The best #6s check over their shoulder while the pass is on its way. That quick look answers three questions. Is a red player close enough to stop me turning? Where's the open space? Who's free if I can't turn? If you already know the answers, your first touch can go straight forward. If you don't look, you have to stop, look up and decide, and by then the defender is on you.",
    },
    {
      kind: "scenario",
      scenario: {
        id: "p2-split",
        format: "5v5-1-2-1",
        type: "positioning",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        question: "Your keeper has the ball. Two red players are pressing high. Where should the #6 go to get the ball?",
        instruction: "Drag the #6 into the gap between the two red players.",
        optimalNote: "Right in the gap. Neither red player can block the pass, and you can turn either way.",
        explanation:
          "When two players press your keeper, the space between them is the hardest for them to cover. If one steps toward you, the other's lane opens. Hiding behind a red player or standing next to the keeper makes the pass impossible or useless. Show in the gap, and the keeper has a simple pass into you.",
        nudges: [
          "Don't stand behind a red player. The keeper can't pass through them.",
          "Look for the space between the red #9 and the red #7.",
        ],
        answer: { mode: "move", objectIds: ["p2a-6"] },
        zones: { "p2a-6": { x: 270, y: 255, w: 130, h: 115 } },
        relations: {
          "p2a-6": [
            { type: "minDist", relativeTo: "p2a-a9", min: 70 },
            { type: "minDist", relativeTo: "p2a-a7", min: 70 },
          ],
        },
        optimals: { "p2a-6": { x: 330, y: 315 } },
        board: {
          objects: [
            { id: "p2a-gk", type: "player", x: 70, y: 310, team: "home", label: "1" },
            { id: "p2a-6", type: "player", x: 160, y: 470, team: "home", label: "6" },
            { id: "p2a-7", type: "player", x: 420, y: 540, team: "home", label: "7" },
            { id: "p2a-11", type: "player", x: 420, y: 80, team: "home", label: "11" },
            { id: "p2a-10", type: "player", x: 560, y: 310, team: "home", label: "10" },
            { id: "p2a-a9", type: "player", x: 320, y: 200, team: "away", label: "9" },
            { id: "p2a-a7", type: "player", x: 320, y: 430, team: "away", label: "7" },
            { id: "p2a-a6", type: "player", x: 620, y: 300, team: "away", label: "6" },
            { id: "p2a-a1", type: "player", x: 930, y: 310, team: "away", label: "1" },
            { id: "p2a-ball", type: "ball", x: 92, y: 315 },
          ],
        },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "p2-free",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        question: "The pass is coming to you. You checked your shoulder and nobody is close behind you. What's your first touch?",
        instruction: "Pick the best first touch.",
        optimalNote: "Turn and face forward. You looked, you know you're free, so use it.",
        explanation:
          "Your scan told you there's no pressure, so take your first touch forward and turn. Now the whole field is in front of you: both wingers and the #10. Stopping the ball dead gives the red players time to close you down, and passing straight back to the keeper wastes the space you worked to find.",
        nudge: "Your scan said nobody is near you. What does that let you do?",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "Turn with my first touch and face forward", correct: true },
          { text: "Stop the ball dead, then look around", correct: false },
          { text: "Pass it straight back to the keeper", correct: false },
        ],
        board: {
          objects: [
            { id: "p2b-gk", type: "player", x: 70, y: 310, team: "home", label: "1" },
            { id: "p2b-6", type: "player", x: 330, y: 315, team: "home", label: "6" },
            { id: "p2b-7", type: "player", x: 480, y: 530, team: "home", label: "7" },
            { id: "p2b-11", type: "player", x: 480, y: 90, team: "home", label: "11" },
            { id: "p2b-10", type: "player", x: 600, y: 310, team: "home", label: "10" },
            { id: "p2b-a9", type: "player", x: 250, y: 170, team: "away", label: "9" },
            { id: "p2b-a7", type: "player", x: 240, y: 460, team: "away", label: "7" },
            { id: "p2b-a6", type: "player", x: 660, y: 300, team: "away", label: "6" },
            { id: "p2b-a1", type: "player", x: 930, y: 310, team: "away", label: "1" },
            { id: "p2b-ball", type: "ball", x: 200, y: 312 },
            { id: "p2b-arr", type: "arrow", x: 200, y: 312, x1: 95, y1: 312, x2: 310, y2: 315, color: "#2563eb", style: "pass" },
          ],
        },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "p2-pressed",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        question: "Same pass, but this time your scan shows a red player right behind you. What's the smart play?",
        instruction: "Pick the best decision.",
        optimalNote: "Play it simple first time, then move into space for the next pass.",
        explanation:
          "If a defender is on your back, turning into them is how the ball gets stolen in front of your own goal. Play a simple pass back or sideways with one touch, then move into a new space so your team can find you again. Holding the ball and waiting only gives the defender more time to win it.",
        nudges: [
          "A red player is right behind you. Can you turn safely?",
          "Keep it simple: one touch, then move.",
        ],
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "Play it back or sideways first time, then move into space", correct: true },
          { text: "Turn into the defender and try to beat them", correct: false },
          { text: "Hold the ball and wait for the defender to back off", correct: false },
        ],
        board: {
          objects: [
            { id: "p2c-gk", type: "player", x: 70, y: 310, team: "home", label: "1" },
            { id: "p2c-6", type: "player", x: 330, y: 315, team: "home", label: "6" },
            { id: "p2c-7", type: "player", x: 330, y: 540, team: "home", label: "7" },
            { id: "p2c-11", type: "player", x: 480, y: 90, team: "home", label: "11" },
            { id: "p2c-10", type: "player", x: 600, y: 310, team: "home", label: "10" },
            { id: "p2c-a9", type: "player", x: 375, y: 330, team: "away", label: "9" },
            { id: "p2c-a7", type: "player", x: 240, y: 460, team: "away", label: "7" },
            { id: "p2c-a6", type: "player", x: 640, y: 300, team: "away", label: "6" },
            { id: "p2c-a1", type: "player", x: 930, y: 310, team: "away", label: "1" },
            { id: "p2c-ball", type: "ball", x: 200, y: 312 },
            { id: "p2c-arr", type: "arrow", x: 200, y: 312, x1: 95, y1: 312, x2: 310, y2: 315, color: "#2563eb", style: "pass" },
          ],
        },
      },
    },
    {
      kind: "live-scenario",
      title: "Live: find your #10",
      body:
        "Goal kicks, live. You're the #6. Show in a gap, check your shoulder before the ball arrives, and when you're free, turn and play forward into your #10. Get the ball to your #10 three times to finish. If you're under pressure, play it safe and go again.",
      matchConfig: { format: "5v5", userRole: "hold", oppTacticId: "possession", duration: 180000, aiDifficulty: "easy", zoneRules: [] },
      scenarioSetup: { forcedRestart: "goalkick", restartTeam: "us", restartDelaySec: 4 },
      objective: { type: "passCount", label: "Get the ball to your #10 three times", toRole: "fwd", target: 3 },
    },
    {
      kind: "play",
      title: "Now play a game",
      body:
        "A full 5v5 as the #6. Before every pass reaches you, take a look. Free? Turn and play forward. Pressured? Keep it simple and move. See how many times you can get the ball to your #10 facing forward.",
      matchConfig: { format: "5v5", userRole: "hold", oppTacticId: "possession", duration: 180000, aiDifficulty: "medium", zoneRules: [] },
    },
  ],
};

export const PILOT_SWITCH_LESSON: Lesson = {
  id: "pilot-lesson-3",
  title: "Switch the Play",
  description:
    "When one side gets crowded, the #6 supports behind the ball and moves it to the free winger on the other side.",
  difficulty: "beginner",
  category: "decision",
  steps: [
    {
      kind: "explain",
      title: "Crowded side, empty side",
      body:
        "When your team attacks down one wing, the red players slide over to that side to help. That leaves the other side of the field almost empty. Your job as the #6 is to stay behind the ball as a safe pass, take the ball back from the crowded side, and move it across to the winger who is waiting on the empty side. That's called switching the play, and it turns a stuck attack into a free one.",
    },
    {
      kind: "scenario",
      scenario: {
        id: "p3-read",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        question: "#11 has the ball on the left wing and three red players have closed in. #7 is all alone on the right. What should your team do?",
        instruction: "Pick the best plan.",
        optimalNote: "Go back to go forward: #11 plays back to the #6, and the #6 switches it to #7.",
        explanation:
          "The left side is crowded and the right side is empty. #11 can't get through three players, so the ball goes back to the #6, who moves it across to #7. Now your winger has space and time instead of a crowd. Dribbling into three defenders or passing into the crowd usually loses the ball.",
        nudge: "Where on the field is there space right now?",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "#11 plays back to the #6, who switches it to #7", correct: true },
          { text: "#11 dribbles at all three defenders", correct: false },
          { text: "Everyone runs over to the left to help #11", correct: false },
        ],
        board: {
          objects: [
            { id: "p3a-gk", type: "player", x: 70, y: 310, team: "home", label: "1" },
            { id: "p3a-6", type: "player", x: 360, y: 280, team: "home", label: "6" },
            { id: "p3a-11", type: "player", x: 500, y: 100, team: "home", label: "11" },
            { id: "p3a-7", type: "player", x: 560, y: 520, team: "home", label: "7" },
            { id: "p3a-10", type: "player", x: 600, y: 250, team: "home", label: "10" },
            { id: "p3a-a2", type: "player", x: 560, y: 120, team: "away", label: "2" },
            { id: "p3a-a10", type: "player", x: 470, y: 170, team: "away", label: "10" },
            { id: "p3a-a6", type: "player", x: 560, y: 210, team: "away", label: "6" },
            { id: "p3a-a1", type: "player", x: 930, y: 310, team: "away", label: "1" },
            { id: "p3a-ball", type: "ball", x: 520, y: 105 },
          ],
        },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "p3-support",
        format: "5v5-1-2-1",
        type: "positioning",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        question: "Before #11 can play back to you, you need to be in the right spot. Drag the #6 to a safe support position.",
        instruction: "Drag the #6 behind #11 and inside, away from the red players.",
        optimalNote: "Behind the ball, a little inside, and clear of the red #10. #11 has an easy pass back, and you can see the whole field.",
        explanation:
          "Support from behind and slightly inside. Behind means #11 can always pass to you. Inside means that when you get the ball, you're already facing the empty side of the field. Standing level with #11 or next to a red player gives the red team an easy chance to cut the pass out.",
        nudges: [
          "Get BEHIND #11, closer to your own goal than they are.",
          "Stay away from the red #10 so the pass back is safe.",
        ],
        answer: { mode: "move", objectIds: ["p3b-6"] },
        zones: { "p3b-6": { x: 290, y: 170, w: 160, h: 150 } },
        relations: {
          "p3b-6": [
            { type: "mustBeBehind", relativeTo: "p3b-11", margin: 40 },
            { type: "minDist", relativeTo: "p3b-a10", min: 80 },
          ],
        },
        optimals: { "p3b-6": { x: 360, y: 260 } },
        board: {
          objects: [
            { id: "p3b-gk", type: "player", x: 70, y: 310, team: "home", label: "1" },
            { id: "p3b-6", type: "player", x: 260, y: 470, team: "home", label: "6" },
            { id: "p3b-11", type: "player", x: 500, y: 100, team: "home", label: "11" },
            { id: "p3b-7", type: "player", x: 560, y: 520, team: "home", label: "7" },
            { id: "p3b-10", type: "player", x: 600, y: 250, team: "home", label: "10" },
            { id: "p3b-a2", type: "player", x: 560, y: 120, team: "away", label: "2" },
            { id: "p3b-a10", type: "player", x: 470, y: 170, team: "away", label: "10" },
            { id: "p3b-a6", type: "player", x: 560, y: 210, team: "away", label: "6" },
            { id: "p3b-a1", type: "player", x: 930, y: 310, team: "away", label: "1" },
            { id: "p3b-ball", type: "ball", x: 520, y: 105 },
          ],
        },
      },
    },
    {
      kind: "scenario",
      scenario: {
        id: "p3-look",
        format: "5v5-1-2-1",
        type: "decision",
        difficulty: "beginner",
        youAre: "home",
        attackDir: "right",
        question: "#11's pass back is on its way to you. What should you do before it arrives?",
        instruction: "Pick what the #6 does first.",
        optimalNote: "Check that #7 is still free. Then your first touch can open you up toward the switch.",
        explanation:
          "A switch only works if the far winger is actually free. A quick look across the field before the ball arrives tells you whether #7 is open. If they are, open your body with your first touch and play it across. If a red player has gone over to cover #7, keep the ball and find another option.",
        nudge: "How do you know the switch is on?",
        answer: { mode: "choice", objectId: null },
        choices: [
          { text: "Take a quick look to check #7 is still free", correct: true },
          { text: "Keep my eyes on the ball the whole time", correct: false },
          { text: "Start running toward #11 to get closer", correct: false },
        ],
        board: {
          objects: [
            { id: "p3c-gk", type: "player", x: 70, y: 310, team: "home", label: "1" },
            { id: "p3c-6", type: "player", x: 360, y: 260, team: "home", label: "6" },
            { id: "p3c-11", type: "player", x: 500, y: 100, team: "home", label: "11" },
            { id: "p3c-7", type: "player", x: 560, y: 520, team: "home", label: "7" },
            { id: "p3c-10", type: "player", x: 600, y: 250, team: "home", label: "10" },
            { id: "p3c-a2", type: "player", x: 560, y: 120, team: "away", label: "2" },
            { id: "p3c-a10", type: "player", x: 470, y: 170, team: "away", label: "10" },
            { id: "p3c-a6", type: "player", x: 560, y: 210, team: "away", label: "6" },
            { id: "p3c-a1", type: "player", x: 930, y: 310, team: "away", label: "1" },
            { id: "p3c-ball", type: "ball", x: 430, y: 180 },
            { id: "p3c-arr", type: "arrow", x: 430, y: 180, x1: 495, y1: 115, x2: 375, y2: 245, color: "#2563eb", style: "pass" },
          ],
        },
      },
    },
    {
      kind: "live-scenario",
      title: "Live: switch it to #7",
      body:
        "Live from kickoff. You're the #6. Stay behind the ball, get it back when one side is crowded, look across, and switch it to your #7 on the right wing. Get the ball to #7 twice to finish.",
      matchConfig: { format: "5v5", userRole: "hold", oppTacticId: "possession", duration: 180000, aiDifficulty: "easy", zoneRules: [] },
      scenarioSetup: { forcedRestart: "kickoff", restartTeam: "us" },
      objective: { type: "passCount", label: "Get the ball to #7 twice", toRole: "rw", target: 2 },
    },
    {
      kind: "play",
      title: "Now play a game",
      body:
        "A full 5v5 as the #6. Use everything from the Pilot course: show for the ball, look before it arrives, turn when you're free, and when one side gets crowded, switch it to the other.",
      matchConfig: { format: "5v5", userRole: "hold", oppTacticId: "possession", duration: 180000, aiDifficulty: "medium", zoneRules: [] },
    },
  ],
};
