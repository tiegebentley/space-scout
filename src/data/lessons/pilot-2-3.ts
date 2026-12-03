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
import type { ZoneRule } from "@/types/game";

// Same team shape as Lesson 1's live steps: both teams' wingers hold the width
// (outer 30% of the pitch on their side), so the middle stays open for the #6.
const WINGER_ZONES = (): ZoneRule[] => [
  { id: "zr-pilot-lw-us", role: "lw", team: "us", xMin: 0, xMax: 0.3, yMin: 0.1, yMax: 0.9, color: "rgb(46,111,224)", label: "Blue LW" },
  { id: "zr-pilot-rw-us", role: "rw", team: "us", xMin: 0.7, xMax: 1, yMin: 0.1, yMax: 0.9, color: "rgb(46,111,224)", label: "Blue RW" },
  { id: "zr-pilot-lw-them", role: "lw", team: "them", xMin: 0, xMax: 0.3, yMin: 0.1, yMax: 0.9, color: "rgb(224,70,59)", label: "Red LW" },
  { id: "zr-pilot-rw-them", role: "rw", team: "them", xMin: 0.7, xMax: 1, yMin: 0.1, yMax: 0.9, color: "rgb(224,70,59)", label: "Red RW" },
];


// Lesson 2 below mirrors the edit made in the in-app lesson editor (Dec 2026),
// so "reset to original" gives the same lesson.
export const PILOT_SCAN_TURN_LESSON: Lesson = {
  "id": "pilot-lesson-2",
  "steps": [
    {
      "kind": "scenario",
      "scenario": {
        "id": "p2-split",
        "type": "positioning",
        "board": {
          "objects": [
            {
              "x": 70,
              "y": 310,
              "id": "p2a-gk",
              "team": "home",
              "type": "player",
              "label": "1"
            },
            {
              "x": 226.36425300184737,
              "y": 318.50800897000306,
              "id": "p2a-6",
              "team": "home",
              "type": "player",
              "label": "6"
            },
            {
              "x": 420,
              "y": 540,
              "id": "p2a-7",
              "team": "home",
              "type": "player",
              "label": "7"
            },
            {
              "x": 420,
              "y": 80,
              "id": "p2a-11",
              "team": "home",
              "type": "player",
              "label": "11"
            },
            {
              "x": 560,
              "y": 310,
              "id": "p2a-10",
              "team": "home",
              "type": "player",
              "label": "10"
            },
            {
              "x": 355.78336668719214,
              "y": 289.5698335897557,
              "id": "p2a-a9",
              "team": "away",
              "type": "player",
              "label": "10"
            },
            {
              "x": 518.8308189655172,
              "y": 92.50842126661819,
              "id": "p2a-a7",
              "team": "away",
              "type": "player",
              "label": "7"
            },
            {
              "x": 656.7816252309113,
              "y": 310.15865300561677,
              "id": "p2a-a6",
              "team": "away",
              "type": "player",
              "label": "6"
            },
            {
              "x": 930,
              "y": 310,
              "id": "p2a-a1",
              "team": "away",
              "type": "player",
              "label": "1"
            },
            {
              "x": 92,
              "y": 315,
              "id": "p2a-ball",
              "type": "ball"
            },
            {
              "x": 489.3821678725369,
              "y": 467.12391485069674,
              "id": "away-mx7qla63-2333",
              "team": "away",
              "type": "player",
              "label": "11"
            }
          ]
        },
        "zones": {
          "p2a-6": {
            "h": 190,
            "w": 193,
            "x": 21,
            "y": 413
          }
        },
        "answer": {
          "mode": "move",
          "objectIds": [
            "p2a-6"
          ]
        },
        "format": "5v5-1-2-1",
        "youAre": "home",
        "optimals": {
          "p2a-6": {
            "x": 226,
            "y": 319
          }
        },
        "question": "Your keeper has the ball. One red player is pressing high. Where should the #6 go to get the ball?",
        "attackDir": "right",
        "difficulty": "beginner",
        "explanation": "When a player presses your keeper, the space around them is difficult for them to cover. If they step towards the ball, the lane opens. Hiding behind a red player or standing next to the keeper makes the pass impossible or useless. Show at and angle, and the keeper has a simple pass into you.",
        "instruction": "Drag the #6 into an area where they can receive away from pressure.",
        "optimalNote": "Right in the gap. Neither red player can block the pass, and you can turn either way."
      }
    },
    {
      "kind": "scenario",
      "scenario": {
        "id": "p2-free",
        "type": "decision",
        "board": {
          "objects": [
            {
              "x": 70,
              "y": 310,
              "id": "p2b-gk",
              "team": "home",
              "type": "player",
              "label": "1"
            },
            {
              "x": 330,
              "y": 315,
              "id": "p2b-6",
              "team": "home",
              "type": "player",
              "label": "6"
            },
            {
              "x": 480,
              "y": 530,
              "id": "p2b-7",
              "team": "home",
              "type": "player",
              "label": "7"
            },
            {
              "x": 480,
              "y": 90,
              "id": "p2b-11",
              "team": "home",
              "type": "player",
              "label": "11"
            },
            {
              "x": 600,
              "y": 310,
              "id": "p2b-10",
              "team": "home",
              "type": "player",
              "label": "10"
            },
            {
              "x": 200,
              "y": 312,
              "id": "p2b-ball",
              "type": "ball"
            },
            {
              "x": 200,
              "y": 312,
              "id": "p2b-arr",
              "x1": 95,
              "x2": 310,
              "y1": 312,
              "y2": 315,
              "type": "arrow",
              "color": "#2563eb",
              "style": "pass"
            },
            {
              "id": "p2b-r10",
              "type": "player",
              "team": "away",
              "label": "10",
              "x": 250,
              "y": 170
            },
            {
              "id": "p2b-r7",
              "type": "player",
              "team": "away",
              "label": "7",
              "x": 520,
              "y": 110
            },
            {
              "id": "p2b-r11",
              "type": "player",
              "team": "away",
              "label": "11",
              "x": 540,
              "y": 490
            },
            {
              "id": "p2b-r6",
              "type": "player",
              "team": "away",
              "label": "6",
              "x": 660,
              "y": 300
            },
            {
              "id": "p2b-r1",
              "type": "player",
              "team": "away",
              "label": "1",
              "x": 930,
              "y": 310
            }
          ]
        },
        "answer": {
          "mode": "choice",
          "objectId": null
        },
        "format": "5v5-1-2-1",
        "youAre": "home",
        "choices": [
          {
            "text": "Turn with my first touch and face forward",
            "correct": true
          },
          {
            "text": "Stop the ball dead, then look around",
            "correct": false
          },
          {
            "text": "Pass it straight back to the keeper",
            "correct": false
          }
        ],
        "question": "The pass is coming to you. You checked your shoulder and nobody is close behind you. What's your first touch?",
        "attackDir": "right",
        "difficulty": "beginner",
        "explanation": "Your scan told you there's no pressure, so take your first touch forward and turn. Now the whole field is in front of you: both wingers and the #10. Stopping the ball dead gives the red players time to close you down, and passing straight back to the keeper wastes the space you worked to find.",
        "instruction": "Pick the best first touch.",
        "optimalNote": "Turn and face forward. You looked, you know you're free, so use it."
      }
    },
    {
      "kind": "scenario",
      "scenario": {
        "id": "p2-pressed",
        "type": "decision",
        "board": {
          "objects": [
            {
              "x": 70,
              "y": 310,
              "id": "p2c-gk",
              "team": "home",
              "type": "player",
              "label": "1"
            },
            {
              "x": 330,
              "y": 315,
              "id": "p2c-6",
              "team": "home",
              "type": "player",
              "label": "6"
            },
            {
              "x": 330,
              "y": 540,
              "id": "p2c-7",
              "team": "home",
              "type": "player",
              "label": "7"
            },
            {
              "x": 480,
              "y": 90,
              "id": "p2c-11",
              "team": "home",
              "type": "player",
              "label": "11"
            },
            {
              "x": 600,
              "y": 310,
              "id": "p2c-10",
              "team": "home",
              "type": "player",
              "label": "10"
            },
            {
              "x": 200,
              "y": 312,
              "id": "p2c-ball",
              "type": "ball"
            },
            {
              "x": 200,
              "y": 312,
              "id": "p2c-arr",
              "x1": 95,
              "x2": 310,
              "y1": 312,
              "y2": 315,
              "type": "arrow",
              "color": "#2563eb",
              "style": "pass"
            },
            {
              "id": "p2c-r10",
              "type": "player",
              "team": "away",
              "label": "10",
              "x": 375,
              "y": 330
            },
            {
              "id": "p2c-r7",
              "type": "player",
              "team": "away",
              "label": "7",
              "x": 520,
              "y": 110
            },
            {
              "id": "p2c-r11",
              "type": "player",
              "team": "away",
              "label": "11",
              "x": 450,
              "y": 500
            },
            {
              "id": "p2c-r6",
              "type": "player",
              "team": "away",
              "label": "6",
              "x": 640,
              "y": 300
            },
            {
              "id": "p2c-r1",
              "type": "player",
              "team": "away",
              "label": "1",
              "x": 930,
              "y": 310
            }
          ]
        },
        "answer": {
          "mode": "choice",
          "objectId": null
        },
        "format": "5v5-1-2-1",
        "youAre": "home",
        "choices": [
          {
            "text": "Play it back or sideways first time, then move into space",
            "correct": true
          },
          {
            "text": "Turn into the defender and try to beat them",
            "correct": false
          },
          {
            "text": "Hold the ball and wait for the defender to back off",
            "correct": false
          }
        ],
        "question": "Same pass, but this time your scan shows a red player right behind you. What's the smart play?",
        "attackDir": "right",
        "difficulty": "beginner",
        "explanation": "If a defender is on your back, turning into them is how the ball gets stolen in front of your own goal. Play a simple pass back or sideways with one touch, then move into a new space so your team can find you again. Holding the ball and waiting only gives the defender more time to win it.",
        "instruction": "Pick the best decision.",
        "optimalNote": "Play it simple first time, then move into space for the next pass."
      }
    },
    {
      "body": "Goal kicks, live. You're the #6. Show in a gap, check your shoulder before the ball arrives, and when you're free, turn and play forward into your #10. Get the ball to your #10 three times to finish. If you're under pressure, play it safe and go again.",
      "kind": "live-scenario",
      "title": "Live: find your #10",
      "objective": {
        "type": "passCount",
        "label": "Passes to #10",
        "target": 3,
        "toRole": "fwd"
      },
      "matchConfig": {
        "format": "5v5",
        "duration": 180000,
        "userRole": "hold",
        "zoneRules": WINGER_ZONES(),
        "oppTacticId": "possession",
        "aiDifficulty": "easy"
      },
      "scenarioSetup": {
        "restartTeam": "us",
        "forcedRestart": "goalkick",
        "restartDelaySec": 4
      }
    },
    {
      "body": "A full 5v5 as the #6. Before every pass reaches you, take a look. Free? Turn and play forward. Pressured? Keep it simple and move. See how many times you can get the ball to your #10 facing forward.",
      "kind": "play",
      "title": "Now play a game",
      "matchConfig": {
        "format": "5v5",
        "duration": 180000,
        "userRole": "hold",
        "zoneRules": WINGER_ZONES(),
        "oppTacticId": "possession",
        "aiDifficulty": "medium"
      }
    }
  ],
  "title": "Scan, Turn, Play Forward",
  "category": "decision",
  "difficulty": "beginner",
  "description": "The #6 looks before the ball arrives. Find space away from the presser, turn when you're free, and play it safe when you're not."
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
          "When your team attacks down one wing, the red players slide over to help, and the other side empties out. The left side is crowded and the right side is empty. #11 can't get through three players, so the ball goes back to the #6, who moves it across to #7. Now your winger has space and time instead of a crowd. Dribbling into three defenders or passing into the crowd usually loses the ball.",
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
            { id: "p3a-a7", type: "player", x: 560, y: 120, team: "away", label: "7" },
            { id: "p3a-a10", type: "player", x: 470, y: 170, team: "away", label: "10" },
            { id: "p3a-a6", type: "player", x: 560, y: 210, team: "away", label: "6" },
            { id: "p3a-a11", type: "player", x: 760, y: 420, team: "away", label: "11" },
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
            { id: "p3b-a7", type: "player", x: 560, y: 120, team: "away", label: "7" },
            { id: "p3b-a10", type: "player", x: 470, y: 170, team: "away", label: "10" },
            { id: "p3b-a6", type: "player", x: 560, y: 210, team: "away", label: "6" },
            { id: "p3b-a11", type: "player", x: 760, y: 420, team: "away", label: "11" },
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
            { id: "p3c-a7", type: "player", x: 560, y: 120, team: "away", label: "7" },
            { id: "p3c-a10", type: "player", x: 470, y: 170, team: "away", label: "10" },
            { id: "p3c-a6", type: "player", x: 560, y: 210, team: "away", label: "6" },
            { id: "p3c-a11", type: "player", x: 760, y: 420, team: "away", label: "11" },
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
      matchConfig: { format: "5v5", userRole: "hold", oppTacticId: "possession", duration: 180000, aiDifficulty: "easy", zoneRules: WINGER_ZONES() },
      scenarioSetup: { forcedRestart: "kickoff", restartTeam: "us" },
      objective: { type: "passCount", label: "Get the ball to #7 twice", toRole: "rw", target: 2 },
    },
    {
      kind: "play",
      title: "Now play a game",
      body:
        "A full 5v5 as the #6. Use everything from the Pilot course: show for the ball, look before it arrives, turn when you're free, and when one side gets crowded, switch it to the other.",
      matchConfig: { format: "5v5", userRole: "hold", oppTacticId: "possession", duration: 180000, aiDifficulty: "medium", zoneRules: WINGER_ZONES() },
    },
  ],
};
