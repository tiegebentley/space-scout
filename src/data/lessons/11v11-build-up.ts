// 11v11: Building From the Back (4-3-3). Five lessons, owner request Dec 25 2026:
// play through your defenders, full-backs in the build-up, the #6 on the half-turn,
// breaking lines, going over the press. Full-backs support from behind, never overlap.
// Boards: attackDir "right" (our goal at x 0), y = flank (small y = OUR left).
// AT(fx, fy): fx across from OUR left (0) to OUR right (1), fy up the field from our goal.
import type { Lesson } from "@/types/lessons";

type Obj = { id: string; type: "player" | "ball" | "arrow"; x: number; y: number; team?: "home" | "away"; label?: string; x1?: number; y1?: number; x2?: number; y2?: number; color?: string; style?: "pass" | "run" };
const P = (id: string, team: "home" | "away", label: string, x: number, y: number): Obj => ({ id, type: "player", x, y, team, label });
const AT = (fx: number, fy: number): [number, number] => [Math.round(fy * 1000), Math.round(fx * 620)];
const BALLAT = (fx: number, fy: number): Obj => { const [x, y] = AT(fx, fy); return { id: "ball", type: "ball", x, y }; };
const ARROW = (id: string, a: [number, number], b: [number, number], style: "pass" | "run" = "pass"): Obj => {
  const [x1, y1] = AT(...a); const [x2, y2] = AT(...b); return { id, type: "arrow", x: x1, y: y1, x1, y1, x2, y2, style, color: "#FFFFFF" };
};
const choice = (id: string, question: string, choices: [string, boolean][], optimalNote: string, explanation: string, nudge: string, objects: Obj[], instruction?: string) => ({
  kind: "scenario" as const,
  scenario: {
    id, format: "11v11-4-3-3" as const, type: "decision" as const, difficulty: "intermediate" as const, youAre: "home" as const, attackDir: "right" as const,
    question, ...(instruction ? { instruction } : {}), optimalNote, explanation, nudge,
    answer: { mode: "choice" as const, objectId: null },
    choices: choices.map(([text, correct]) => ({ text, correct })),
    board: { objects },
  },
});
const video = (title: string, name: string, body?: string) => ({ kind: "video" as const, title, ...(body ? { body } : {}), src: `builtin/${name}.mp4`, poster: `builtin/${name}.jpg` });

// Our 4-3-3 and the shapes the films use (same coordinates as the board films).
const US: Record<string, [number, number]> = {
  "1": [0.5, 0.045], "5": [0.4, 0.15], "4": [0.6, 0.15], "3": [0.12, 0.2], "2": [0.88, 0.2], "6": [0.5, 0.3],
  "8": [0.34, 0.42], "10": [0.66, 0.42], "11": [0.1, 0.58], "7": [0.9, 0.58], "9": [0.5, 0.66],
};
type Shape = Record<string, [number, number]>;
const SPLIT: Shape = { "5": [0.3, 0.075], "4": [0.7, 0.075], "3": [0.06, 0.22], "2": [0.94, 0.22], "6": [0.52, 0.27], "8": [0.32, 0.42], "10": [0.68, 0.42], "11": [0.08, 0.55], "7": [0.92, 0.55], "9": [0.5, 0.62] };
const team = (over: Shape = {}) => Object.entries({ ...US, ...over }).map(([n, [fx, fy]]) => { const [x, y] = AT(fx, fy); return P(`h${n}`, "home", n, x, y); });
// Reds placed by OUR screen position: their #7 and #2 on our left, their #11 and #3 on our right.
const red = (n: string, fx: number, fy: number) => { const [x, y] = AT(fx, fy); return P(`r${n}`, "away", n, x, y); };

const GAME = { format: "11v11" as const, aiDifficulty: "medium" as const, buildoutLines: false, offside: true, offsideLine: true };
const GK_US = { forcedRestart: "goalkick" as const, restartTeam: "us" as const, restartX: 450, restartY: 600, repSeconds: 12, restartDelaySec: 2 };
const live = (title: string, body: string, userRole: string, scenarioSetup: Record<string, unknown>, objective: Record<string, unknown>) =>
  ({ kind: "live-scenario" as const, title, body, matchConfig: { ...GAME, userRole, duration: 180000, aiDifficulty: "easy" as const, zoneRules: [] }, scenarioSetup, objective }) as unknown as Lesson["steps"][number];
const game = (body: string, userRole: string) => ({ kind: "play" as const, title: "Now play an 11v11 game", body, matchConfig: { ...GAME, userRole, duration: 240000 } });

export const ELEVEN_BUILD_UP: Lesson[] = [
  // ─────────── 1 · PLAY THROUGH YOUR DEFENDERS ───────────
  {
    id: "11v11-bu-through",
    title: "Play Through Your Defenders",
    description: "On our goal kick we stretch our shape: the center backs split to the edges of the penalty box for a short option, and the full-backs get wide and high. The center back carries it and makes their striker choose: if they press, the #6 may be open; if they block the #6, the full-back may be free. Building one line at a time may be your first option: get their players to shift and gaps may open to play through. If the pressure is tight and you can't go around or through, you may look to go over, long to a more advanced player.",
    difficulty: "intermediate", category: "positioning",
    steps: [
      video("Watch first", "11v11-bu-through-v4"),
      choice("11v11-bu-th-choice-short", "Our goal kick. Their striker is standing right next to our #6. What's a good option for the keeper?",
        [["Short to a center back, split wide", true], ["Straight into the #6", false], ["Long, every time", false]],
        "Short to a center back is a good option.",
        "With their striker next to the #6, a pass straight in is likely to get cut out. When we stretch our shape, a short pass to a center back at the edge of the box lets us build from there, one line at a time.",
        "Who is guarding the #6?", [...team(SPLIT), red("9", 0.47, 0.24), red("7", 0.24, 0.32), red("11", 0.76, 0.32), BALLAT(0.5, 0.045)], "You're the keeper."),
      choice("11v11-bu-th-choice-pressed", "You're the #5 carrying the ball. Their striker comes across to press you. What might be open now?",
        [["The pass inside to the #6", true], ["Nothing, so kick it out", false], ["Keep dribbling at the striker", false]],
        "The pass into the #6 may be on.",
        "When the striker leaves the #6 to press you, the #6 may be free behind them. If that pass is on, one pass inside takes their striker out of the game.",
        "Who did the striker just leave?", [...team({ ...SPLIT, "5": [0.33, 0.17] }), red("9", 0.3, 0.25), red("7", 0.24, 0.32), red("11", 0.76, 0.32), BALLAT(0.35, 0.18)], "You're the #5."),
      choice("11v11-bu-th-choice-blocked", "You're the #5 again. This time their striker stands between you and the #6. What's a good option?",
        [["Play it out to the #3", true], ["Force it into the #6", false], ["Pass it back to the keeper every time", false]],
        "Out to the #3 is a good option.",
        "If the striker blocks the pass inside, the full-back may be free. Playing it wide lets the #3 move it on.",
        "Who's free now?", [...team({ ...SPLIT, "5": [0.33, 0.17] }), red("9", 0.44, 0.23), red("7", 0.28, 0.34), red("11", 0.76, 0.32), BALLAT(0.35, 0.18)], "You're the #5."),
      { ...video("In a real game", "11v11-bu-through-real-v2",
        "Three moments from a real 11v11 game. Watch the red team build from the back. The clip will pause once and ask what you see, then show you what happened."),
        decision: {
          id: "11v11-bu-th-clip-five",
          pauseAt: 42.3,
          question: "The red defender has the ball. Watch #5, out wide on the right. What option might open up next?",
          choices: [
            { text: "A pass forward to #5, once #5 finds space", correct: true },
            { text: "A long kick out of play", correct: false },
            { text: "Dribbling back toward our own goal", correct: false },
          ],
          explanation: "#5 is moving away from their defender into space. When that happens, the defender's pass forward may be on. Watch what happens next.",
          nudge: "Is #5 getting away from their defender?",
        } },
      choice("11v11-bu-th-choice-real", "In the real-game clips, the ball got into midfield and was lost straight away. What might have helped most?",
        [["A teammate close by for a quick pass", true], ["A longer kick from the keeper", false], ["The defender dribbling further", false]],
        "A teammate close by.",
        "Getting it into midfield is only half the job. The player who receives it needs a teammate close enough for a quick pass, or the ball often comes straight back.",
        "Who was near the player who got the ball?", [...team(SPLIT), red("9", 0.47, 0.2), red("10", 0.42, 0.46), red("8", 0.6, 0.46), BALLAT(0.33, 0.43)]),
      live("Split, carry, choose", "Our goal kick. You're the #5: the keeper plays it to you. Carry it forward and make their striker choose, then pick an option: into the #6, out to the #3, or into the #8. Do it 3 times.",
        "cbl", { ...GK_US, restartTo: "cbl", pressRoles: ["st"], startPositions: { "us:cbl": { fx: 0.3, fy: 0.075 }, "us:cbr": { fx: 0.7, fy: 0.075 } } },
        { type: "passCount", label: "#5 plays it into midfield or wide", fromRole: "cbl", toRoles: ["hold", "lfb", "lcm"], target: 3 }),
      live("Show for the center back", "Our goal kick goes short to the #4. You're the #6: find space in the highlighted area, away from their striker, and get the #4's pass. Do it 3 times.",
        "hold", { ...GK_US, repSeconds: 14, restartTo: "cbr", startPositions: { "us:hold": { fx: 0.5, fy: 0.3 }, "us:cbr": { fx: 0.7, fy: 0.075 } } },
        { type: "receiveInZone", label: "#6 receives from the #4", role: "hold", fromRole: "cbr", zone: { x: 250, y: 420, w: 220, h: 130 }, target: 3 }),
      game("Full 11v11. You're the #5. On our goal kicks, help stretch our shape: split to the edge of the box, take it short and carry it. If their striker presses you, look for the #6; if they block the #6, look for the #3.", "cbl"),
    ],
  },

  // ─────────── 2 · FULL-BACKS IN THE BUILD-UP ───────────
  {
    id: "11v11-bu-fullbacks",
    title: "Full-Backs in the Build-Up",
    description: "When we have the ball at the back, we stretch our shape: the full-backs get wide and high, which pulls their press apart. If their winger follows, a gap may open inside. When our winger has it, the full-back supports from behind and inside instead of running past. Pressed? Going back and switching is one option.",
    difficulty: "intermediate", category: "positioning",
    steps: [
      video("Watch first", "11v11-bu-fullbacks-v4"),
      choice("11v11-bu-fb-choice-wide", "Our #5 has the ball at the back. You're the #3, standing right next to the #5. Where should you be?",
        [["Wide and high, near the sideline", true], ["Right next to the #5", false], ["Back near our goal line", false]],
        "Wide and high.",
        "Wide and high stretches our shape, which pulls their press apart across the whole field and gives the #5 a pass up the side. Standing next to the #5 can let one of their players cover you both.",
        "How many of them does it take to cover two players standing together?", [...team({ ...SPLIT, "3": [0.2, 0.1] }), red("9", 0.42, 0.15), red("7", 0.26, 0.22), red("11", 0.76, 0.3), BALLAT(0.32, 0.085)], "You're the #3."),
      choice("11v11-bu-fb-choice-inside", "Our #3 is wide and their winger has followed them out to the sideline. Where might the space be now?",
        [["Inside, for the #6", true], ["Out wide, next to the #3", false], ["Behind our back four", false]],
        "Inside, for the #6, may be open.",
        "When their winger follows the full-back, a gap may open inside. If it does, a pass through it into the #6 takes their winger out of the game.",
        "Where did their winger come from?", [...team({ ...SPLIT, "3": [0.05, 0.33], "2": [0.95, 0.33] }), red("9", 0.5, 0.15), red("7", 0.13, 0.4), red("11", 0.76, 0.3), BALLAT(0.32, 0.085)]),
      choice("11v11-bu-fb-choice-support", "Our #11 has the ball near the sideline. You're the #3. Where do you go?",
        [["Behind and inside the #11, as an option back", true], ["Sprint past the #11 down the line", false], ["Stay back on the edge of our box", false]],
        "Behind and inside the #11.",
        "Supporting from behind and inside gives the #11 an option back, and you're in position if we lose it. Running past the #11 can crowd their space and leave a gap behind you.",
        "If the #11 gets closed down, who can they pass to?", [...team({ ...SPLIT, "3": [0.05, 0.33], "11": [0.07, 0.55] }), red("2", 0.12, 0.64), red("8", 0.3, 0.52), BALLAT(0.09, 0.55), ARROW("sup", [0.05, 0.33], [0.17, 0.43], "run")], "You're the #3."),
      live("Get wide for the ball", "Our goal kick goes to the #5. You're the #3 and you've tucked in too close. Get wide and high into the highlighted area by the left sideline, and receive the ball there 3 times.",
        "lfb", { ...GK_US, repSeconds: 14, restartTo: "cbl", startTrigger: "enter-zone", startPositions: { "us:lfb": { fx: 0.22, fy: 0.12 }, "us:cbl": { fx: 0.3, fy: 0.075 } } },
        { type: "receiveInZone", label: "#3 receives wide and high", role: "lfb", zone: { x: 18, y: 430, w: 170, h: 120 }, target: 3 }),
      live("Full-back moves it on", "Our goal kick comes out to you, the #3. Their winger closes you down. Pick an option to move it on: up the line to the #11, inside to the #8, or into the #6. Do it 3 times.",
        "lfb", { ...GK_US, restartTo: "lfb", pressRoles: ["st", "rw"] },
        { type: "passCount", label: "#3 moves it forward or inside", fromRole: "lfb", toRoles: ["lw", "lcm", "hold"], target: 3 }),
      game("Full 11v11. You're the #3. Look to get wide and high when we have the ball, and support behind and inside when the #11 has it.", "lfb"),
    ],
  },

  // ─────────── 3 · THE #6 ON THE HALF-TURN ───────────
  {
    id: "11v11-bu-six",
    title: "The #6 on the Half-Turn",
    description: "The #6 gets the ball in the busiest part of the field. Checking your shoulder before it arrives and standing side-on helps you see both ways. If you're free, turning may be on; if someone's tight, a one-touch bounce pass is one option.",
    difficulty: "intermediate", category: "positioning",
    steps: [
      video("Watch first", "11v11-bu-six-v2"),
      choice("11v11-bu-sx-choice-look", "You're the #6. Our #5 is about to pass to you. What do you do before the ball arrives?",
        [["Look over your shoulder", true], ["Watch only the ball", false], ["Run toward the #5", false]],
        "Look over your shoulder.",
        "A quick look before it arrives helps you know whether you can turn. Players who look first usually have more time on the ball.",
        "What can't you see when you watch only the ball?", [...team({ ...SPLIT, "6": [0.5, 0.24], "8": [0.28, 0.46], "10": [0.72, 0.46] }), red("10", 0.4, 0.36), red("8", 0.6, 0.36), red("9", 0.5, 0.15), BALLAT(0.32, 0.085)], "You're the #6."),
      choice("11v11-bu-sx-choice-turn", "You've checked your shoulder and nobody is close behind you. The pass comes in. What next?",
        [["Turn with your first touch and play forward", true], ["Pass it straight back", false], ["Stop the ball and wait", false]],
        "Turning and playing forward may be on.",
        "If you're free, turning with your first touch can get the ball forward before they close you down.",
        "Is anyone behind you?", [...team({ ...SPLIT, "6": [0.5, 0.24], "8": [0.28, 0.46], "10": [0.72, 0.46] }), red("10", 0.36, 0.4), red("8", 0.64, 0.4), red("9", 0.5, 0.15), BALLAT(0.48, 0.23)], "You're the #6."),
      choice("11v11-bu-sx-choice-bounce", "Their #10 is tight on your back as the pass comes in. What's a good option?",
        [["Bounce it, one touch, to a center back", true], ["Turn anyway and dribble", false], ["Let it run past you", false]],
        "Bouncing it to a center back is a good option.",
        "Turning into a defender can lose the ball in a dangerous place. One touch back to a center back keeps it, then you move and go again.",
        "Where is their #10?", [...team({ ...SPLIT, "6": [0.5, 0.24], "8": [0.28, 0.46], "10": [0.72, 0.46] }), red("10", 0.47, 0.3), red("8", 0.6, 0.36), red("9", 0.5, 0.15), BALLAT(0.48, 0.23)], "You're the #6."),
      live("Receive on the half-turn", "Our goal kick goes to the #5. You're the #6: get into the highlighted area, side-on, and take the #5's pass there 3 times.",
        "hold", { ...GK_US, repSeconds: 14, restartTo: "cbl", startPositions: { "us:hold": { fx: 0.5, fy: 0.3 }, "us:cbl": { fx: 0.3, fy: 0.075 } } },
        { type: "receiveInZone", label: "#6 receives from the #5", role: "hold", fromRole: "cbl", zone: { x: 190, y: 450, w: 290, h: 110 }, target: 3 }),
      live("Six plays it forward", "Our goal kick, and the ball comes to you, the #6. Turn if it's on, bounce it if it's not, and look to get it forward to the #8, #10 or the front three. Do it 3 times.",
        "hold", { ...GK_US, restartTo: "hold", pressRoles: ["st"], startPositions: { "us:hold": { fx: 0.5, fy: 0.24 } } },
        { type: "passCount", label: "#6 plays it forward", fromRole: "hold", toRoles: ["lcm", "rcm", "st", "lw", "rw"], target: 3 }),
      game("Full 11v11. You're the #6. Check your shoulder before the ball arrives, then decide: turn if it's on, bounce it if it's not.", "hold"),
    ],
  },

  // ─────────── 4 · BREAKING LINES ───────────
  {
    id: "11v11-bu-lines",
    title: "Breaking Lines",
    description: "Teams often defend in lines: forwards, midfielders, defenders. Our #8 and #10 can look for the pockets behind their forwards, and one option for the center back is a pass through the gap. Pressed in the pocket? Setting it back to the #6 is one option. Free? Look to turn and attack.",
    difficulty: "intermediate", category: "positioning",
    steps: [
      video("Watch first", "11v11-bu-lines-v2"),
      choice("11v11-bu-bl-choice-which", "You're the #5 on the ball. Which of these passes breaks a line?",
        [["Into the #8, behind their forwards", true], ["Across to the #4", false], ["Back to the keeper", false]],
        "Into the #8.",
        "A pass that goes past one of their lines puts all those players behind the ball. Passing across or back can keep the ball, but nobody's beaten.",
        "Which pass gets past their front three?", [...team({ "5": [0.36, 0.1], "4": [0.64, 0.1], "3": [0.08, 0.24], "2": [0.92, 0.24], "6": [0.5, 0.2], "8": [0.4, 0.39], "10": [0.6, 0.39], "11": [0.06, 0.6], "7": [0.94, 0.6], "9": [0.5, 0.64] }),
          red("9", 0.5, 0.29), red("7", 0.26, 0.29), red("11", 0.74, 0.29), red("10", 0.3, 0.5), red("6", 0.5, 0.52), red("8", 0.7, 0.5), BALLAT(0.38, 0.11)], "You're the #5."),
      choice("11v11-bu-bl-choice-pocket", "You're the #8. Where's a good spot to get the ball?",
        [["In the gap behind their forwards, in front of their midfield", true], ["Right next to their #6", false], ["Back beside our center backs", false]],
        "In the pocket.",
        "In the gap between their lines, you may be unmarked, and a pass to you beats their forwards. Next to their #6 you're likely covered; deep beside our center backs, a pass to you beats nobody.",
        "Where is nobody standing?", [...team({ "5": [0.36, 0.1], "4": [0.64, 0.1], "3": [0.08, 0.24], "2": [0.92, 0.24], "6": [0.5, 0.2], "8": [0.2, 0.4], "10": [0.8, 0.4], "11": [0.06, 0.6], "7": [0.94, 0.6], "9": [0.5, 0.64] }),
          red("9", 0.5, 0.29), red("7", 0.26, 0.29), red("11", 0.74, 0.29), red("10", 0.3, 0.5), red("6", 0.5, 0.52), red("8", 0.7, 0.5), BALLAT(0.38, 0.11)], "You're the #8."),
      choice("11v11-bu-bl-choice-set", "You get it in the pocket, but their midfielder is right on your back. What now?",
        [["Set it back to the #6, who's facing forward", true], ["Turn into the defender", false], ["Shoot from there", false]],
        "Setting it back to the #6 is a good option.",
        "With someone on your back, turning is risky. One touch back to the #6, who can see the whole field, keeps the attack going.",
        "Who's facing forward?", [...team({ "5": [0.36, 0.1], "4": [0.64, 0.1], "3": [0.08, 0.24], "2": [0.92, 0.24], "6": [0.5, 0.2], "8": [0.4, 0.39], "10": [0.6, 0.39], "11": [0.06, 0.6], "7": [0.94, 0.6], "9": [0.5, 0.64] }),
          red("9", 0.5, 0.29), red("7", 0.26, 0.29), red("11", 0.74, 0.29), red("10", 0.41, 0.46), red("6", 0.5, 0.52), red("8", 0.7, 0.5), BALLAT(0.41, 0.4)], "You're the #8."),
      live("Find the pocket", "Our goal kick goes to the #5. You're the #8: get into the pocket behind their forwards (the highlighted area). The goal kick starts when you're there. Get the ball in the pocket 3 times.",
        "lcm", { ...GK_US, repSeconds: 14, restartTo: "cbl", startTrigger: "enter-zone", pressRoles: ["st", "lw", "rw"], startPositions: { "us:lcm": { fx: 0.2, fy: 0.42 }, "us:cbl": { fx: 0.3, fy: 0.075 } } },
        { type: "receiveInZone", label: "#8 receives in the pocket", role: "lcm", zone: { x: 220, y: 378, w: 200, h: 72 }, target: 3 }),
      live("Break the line", "Our goal kick, and their front three press. You're the #5: look for a gap, and play it into the #8, the #10 or the #9. Do it 3 times.",
        "cbl", { ...GK_US, restartTo: "cbl", pressRoles: ["st", "lw", "rw"], startPositions: { "us:cbl": { fx: 0.36, fy: 0.1 }, "us:cbr": { fx: 0.64, fy: 0.1 } } },
        { type: "passCount", label: "#5 breaks a line", fromRole: "cbl", toRoles: ["lcm", "rcm", "st"], target: 3 }),
      game("Full 11v11. You're the #8. Look for the pocket behind their forwards, then set it back or turn.", "lcm"),
    ],
  },

  // ─────────── 5 · GOING OVER THE PRESS ───────────
  {
    id: "11v11-bu-long",
    title: "Going Over the Press",
    description: "When they press with everyone and every short pass is covered, going over the press can be a good option: pick a target, like the #9 or a winger running into space. Then the midfield can push up to win the second ball, and we look to attack fast while they're turning around.",
    difficulty: "intermediate", category: "positioning",
    steps: [
      video("Watch first", "11v11-bu-long-v2"),
      choice("11v11-bu-lg-choice-when", "Our goal kick. Every one of our defenders and midfielders is marked, and their back line has pushed up to halfway. What's a good option?",
        [["Go long, over the press", true], ["Force it short anyway", false], ["Hold it and wait", false]],
        "Going long is a good option here.",
        "When they press with everyone, the space is usually behind them. A long ball can turn their press against them, and nobody is offside straight from a goal kick.",
        "Where's the space?", [...team({ "5": [0.38, 0.07], "4": [0.62, 0.07], "3": [0.12, 0.16], "2": [0.88, 0.16], "6": [0.5, 0.2] }),
          red("9", 0.5, 0.13), red("7", 0.26, 0.14), red("11", 0.74, 0.14), red("10", 0.38, 0.27), red("8", 0.62, 0.27), red("2", 0.14, 0.3), red("3", 0.86, 0.3), red("6", 0.5, 0.4), red("5", 0.4, 0.56), red("4", 0.6, 0.56), BALLAT(0.5, 0.045)], "You're the keeper."),
      choice("11v11-bu-lg-choice-target", "You're going long. Our #9 is marked tight, and our #7 is running into the space behind their back line. Who's the better target?",
        [["The #7, into the space", true], ["The #9, even though they're marked", false], ["Nobody: play it short", false]],
        "The #7, into the space.",
        "The player running into space is usually the better target. A long ball to someone who's marked often comes straight back.",
        "Who has space to run into?", [...team({ "5": [0.38, 0.07], "4": [0.62, 0.07], "3": [0.12, 0.16], "2": [0.88, 0.16], "6": [0.5, 0.2], "7": [0.86, 0.66] }),
          red("5", 0.48, 0.66), red("4", 0.6, 0.58), red("3", 0.86, 0.3), BALLAT(0.5, 0.045), ARROW("run7", [0.9, 0.58], [0.84, 0.72], "run")], "You're the keeper."),
      choice("11v11-bu-lg-choice-second", "The long ball is in the air toward our #9. You're the #8. What do you do?",
        [["Push up to win the second ball", true], ["Stay where you are", false], ["Drop back to our box", false]],
        "Pushing up for the second ball.",
        "The long ball often bounces off someone. The team with players close by usually wins it, so the midfield pushes up behind the #9.",
        "Where will the ball drop?", [...team({ "8": [0.34, 0.42], "10": [0.66, 0.42], "9": [0.52, 0.64] }), red("5", 0.4, 0.73), red("4", 0.64, 0.73), red("6", 0.34, 0.6), BALLAT(0.52, 0.6), ARROW("up8", [0.34, 0.42], [0.44, 0.52], "run")], "You're the #8."),
      live("Go over the press", "Our goal kick, and they press with everyone. You're the #4: take the keeper's pass and look to go over the top to a winger, the #11 or the #7. Do it 3 times.",
        "cbr", { ...GK_US, restartTo: "cbr", pressRoles: ["st", "lw", "rw"], startPositions: { "us:cbr": { fx: 0.62, fy: 0.07 }, "us:cbl": { fx: 0.38, fy: 0.07 } } },
        { type: "passCount", label: "#4 finds a winger over the top", fromRole: "cbr", toRoles: ["lw", "rw"], target: 3 }),
      live("Win the second ball", "Their keeper kicks it long. You're the #8. Get close to where it drops and win it back within 10 seconds, 3 times.",
        "lcm", { forcedRestart: "goalkick", restartTeam: "them", restartX: 450, restartY: 50, repSeconds: 12, restartDelaySec: 2 },
        { type: "winBack", label: "Win it back in 10s", withinSeconds: 10, reps: 3 }),
      game("Full 11v11. You're the #4. Read the press on every goal kick: short if someone's free, and think about going over the top if they're all covered.", "cbr"),
    ],
  },
];
