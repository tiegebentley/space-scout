// Registry of all lessons + courses for the Learn flow. Courses port the lab's
// COURSES list; for the first milestone only the spacing lesson is fully built —
// other lesson ids are listed so the course UI shows the full curriculum with
// "coming soon" states, and get filled in during the content port.
import type { Lesson, Course, CourseCategory } from "@/types/lessons";
import { SPACING_LESSON } from "./spacing";
import { MEET_SHAPE_LESSON } from "./meet-shape";
import { RESTARTS_LESSON } from "./restarts";
import { PLAYING_OUT_BACK_LESSON } from "./playing-out-back";
import { THROW_IN_6_LESSON } from "./throw-in-6";
import { RONDO_WHAT_LESSON } from "./rondo-what";
import { GROUND_CONTROL_LESSON } from "./ground-control";
import { RONDO_3V1_LESSON } from "./rondo-3v1";
import { AROUND_THROUGH_OVER_LESSON } from "./around-through-over";
import { ESCAPE_PRESS_LESSON } from "./escape-press";
import { WIN_IT_BACK_LESSON } from "./win-it-back";
import { TALK_AND_SHAPES_LESSON } from "./talk-and-shapes";
import { ITS_A_RONDO_LESSON } from "./its-a-rondo";
import { LW_MODULE_LESSONS } from "./lw-module";
import { RW_MODULE_LESSONS } from "./rw-module";
import { AM_MODULE_LESSONS } from "./am-module";
import { THREE_V_THREE_LESSONS } from "./3v3-fundamentals";
import { CB6_MODULE_LESSONS } from "./cb-6-module";
import { ST9_MODULE_LESSONS } from "./st-9-module";
import { SEVEN_V_SEVEN_LESSONS } from "./7v7-intro";
import { SEVEN_V_SEVEN_ROLE_LESSONS } from "./7v7-roles";
import { AROUND_PRESS_LESSONS, LOW_PRESSURE_MORE } from "./7v7-around-press";
import { NINE_V_NINE_LESSONS, NINE_V_NINE_MORE } from "./9v9-intro";
import { ELEVEN_V_ELEVEN_LESSONS, ELEVEN_V_ELEVEN_MORE } from "./11v11-intro";
import { ELEVEN_BUILD_UP } from "./11v11-build-up";
import { PILOT_SCAN_TURN_LESSON, PILOT_SWITCH_LESSON } from "./pilot-2-3";
import { BUILD_OUT_LINE_LESSON } from "./build-out-line";
import { BUILD_OUT_5V5_LESSON, DEFEND_GOAL_KICK_5V5_LESSON } from "./build-out-5v5";
import { BUILDING_OUT_BEGINNER_LESSONS } from "./building-out-beginner";

// Position + small-sided modules register as id→lesson entries like everything else.
const POSITION_MODULE_LESSONS = Object.fromEntries(
  [
    ...LW_MODULE_LESSONS,
    ...RW_MODULE_LESSONS,
    ...AM_MODULE_LESSONS,
    ...THREE_V_THREE_LESSONS,
    ...CB6_MODULE_LESSONS,
    ...ST9_MODULE_LESSONS,
    ...SEVEN_V_SEVEN_LESSONS,
    ...SEVEN_V_SEVEN_ROLE_LESSONS,
    ...AROUND_PRESS_LESSONS,
    ...LOW_PRESSURE_MORE,
    ...NINE_V_NINE_LESSONS,
    ...NINE_V_NINE_MORE,
    ...ELEVEN_V_ELEVEN_LESSONS,
    ...ELEVEN_V_ELEVEN_MORE,
    ...ELEVEN_BUILD_UP,
    ...BUILDING_OUT_BEGINNER_LESSONS,
  ].map((l) => [l.id, l]),
);

export const LESSONS: Record<string, Lesson> = {
  ...POSITION_MODULE_LESSONS,
  [MEET_SHAPE_LESSON.id]: MEET_SHAPE_LESSON,
  [SPACING_LESSON.id]: SPACING_LESSON,
  [RESTARTS_LESSON.id]: RESTARTS_LESSON,
  [PLAYING_OUT_BACK_LESSON.id]: PLAYING_OUT_BACK_LESSON,
  [THROW_IN_6_LESSON.id]: THROW_IN_6_LESSON,
  [BUILD_OUT_5V5_LESSON.id]: BUILD_OUT_5V5_LESSON,
  [DEFEND_GOAL_KICK_5V5_LESSON.id]: DEFEND_GOAL_KICK_5V5_LESSON,
  [PILOT_SCAN_TURN_LESSON.id]: PILOT_SCAN_TURN_LESSON,
  [PILOT_SWITCH_LESSON.id]: PILOT_SWITCH_LESSON,
  [RONDO_WHAT_LESSON.id]: RONDO_WHAT_LESSON,
  [GROUND_CONTROL_LESSON.id]: GROUND_CONTROL_LESSON,
  [RONDO_3V1_LESSON.id]: RONDO_3V1_LESSON,
  [AROUND_THROUGH_OVER_LESSON.id]: AROUND_THROUGH_OVER_LESSON,
  [ESCAPE_PRESS_LESSON.id]: ESCAPE_PRESS_LESSON,
  [WIN_IT_BACK_LESSON.id]: WIN_IT_BACK_LESSON,
  [TALK_AND_SHAPES_LESSON.id]: TALK_AND_SHAPES_LESSON,
  [ITS_A_RONDO_LESSON.id]: ITS_A_RONDO_LESSON,
  [BUILD_OUT_LINE_LESSON.id]: BUILD_OUT_LINE_LESSON,
};

export function getLesson(id: string): Lesson | undefined {
  return LESSONS[id];
}

// ── Course access gating ──────────────────────────────────────────────────
// Every finished course is open to everyone (players need an active trial or
// subscription to reach /learn at all — that's enforced by the proxy). Courses
// marked comingSoon stay locked for everyone except the master, who can preview
// them. (Lesson DATA isn't secret, so this isn't a security boundary.)
export function canAccessCourse(courseId: string, isMaster: boolean): boolean {
  if (isMaster) return true;
  const course = COURSES.find((c) => c.id === courseId);
  return !!course && !course.comingSoon;
}

// The course a given lesson id belongs to (first match), or undefined for
// standalone/custom lessons (which are never gated here).
export function courseForLesson(lessonId: string): Course | undefined {
  return COURSES.find((c) => c.lessonIds.includes(lessonId));
}

// True if a user with the given role may open a specific lesson directly.
// A lesson inside a gated course inherits that course's lock; standalone/custom
// lessons (no owning course) are always allowed.
export function canAccessLesson(lessonId: string, isMaster: boolean): boolean {
  if (isMaster) return true;
  const course = courseForLesson(lessonId);
  if (!course) return true; // custom / standalone lesson
  return canAccessCourse(course.id, isMaster);
}

// Stable id of the saved in-app edit of a built-in lesson. The author saves
// edits of a built-in under this id (see app/author), so it's the single link
// between a shipped lesson and the user's edited version of it.
export function editedIdFor(builtinId: string): string {
  return `custom-of-${builtinId}`;
}

// Resolve the ACTIVE version of a lesson id, given the user's saved lessons:
//   • built-in WITH a saved edit  → the saved edit (your edits win everywhere)
//   • built-in with no edit       → the shipped built-in
//   • a custom lesson id          → that custom lesson
// This is what the course view + player should render so in-app edits replace
// what the course shows. getLesson() stays pristine for "revert to original".
export function resolveLesson(id: string, customLessons: Lesson[]): Lesson | undefined {
  const builtin = getLesson(id);
  const found = builtin
    ? customLessons.find((l) => l.id === editedIdFor(id)) ?? builtin
    : customLessons.find((l) => l.id === id);
  // The editor names forks "… (edited)" so authors can tell them apart; players
  // should just see the lesson's real title.
  return found && /\s*\(edited\)\s*$/i.test(found.title)
    ? { ...found, title: found.title.replace(/\s*\(edited\)\s*$/i, "") }
    : found;
}

// True when this id is a saved edit of a built-in (so the Learn page can avoid
// double-listing it under "Your Lessons" — it already shows inside its course).
export function isEditOfBuiltin(id: string): boolean {
  return id.startsWith("custom-of-");
}

export const COURSES: Course[] = [
  {
    id: "5v5-building-out-beginner",
    category: "5v5",
    title: "5v5: Building Out of the Back (Beginner)",
    icon: "🧱",
    level: "beginner",
    description:
      "Start here. Meet your team, learn the build-out line rules, then how to get the ball: triangles, windows and opening up. Then each position's job when we build out: the #6 (Open, Flat, Twist, Positive), the wingers (high and wide), the #10 (Pin, Check in, Turn) and the keeper (Set it up, Pick a side, Switch it). Then the whole team together: diamond, twist, and around, through or over.",
    lessonIds: [
      "meet-your-5v5-team",
      "what-is-building-out",
      "triangles-windows-opening-up",
      "playing-out-of-the-back",
      "5v5-build-out-line",
      "the-10-highest-player",
      "the-keeper-set-it-up",
      "team-diamond-to-square",
    ],
  },
  {
    id: "5v5-pilot",
    category: "5v5",
    title: "5v5 Pilot Course",
    icon: "🚀",
    level: "beginner",
    description:
      "The pilot course: six focused 5v5 lessons. Start by playing out of the back (Open, Flat, Twist, Positive), use the build-out line (where to stand on your goal kick, and how to defend theirs), show for the throw-in, then build from there.",
    lessonIds: [
      "playing-out-of-the-back",
      "5v5-build-out-line",
      "5v5-defend-goal-kick",
      "show-for-the-throw-in",
      "pilot-lesson-2",
      "pilot-lesson-3",
    ],
  },
  {
    id: "share-the-ball",
    category: "5v5",
    title: "Share the Ball — Rondos",
    icon: "🔺",
    level: "beginner",
    description:
      "When you hit a wall, share the ball! An 8-lesson 5v5 journey for young players: first touch, triangles, playing around–through–over pressure, escaping the press, winning the ball back, talking, and making shapes — from your first rondo to real-game IQ.",
    lessonIds: [
      "rondo-what",
      "ground-control",
      "rondo-3v1",
      "around-through-over",
      "escape-the-press",
      "win-it-back",
      "talk-and-shapes",
      "its-a-rondo",
    ],
  },
  {
    id: "lw-11-module",
    category: "positions",
    title: "The Left Winger — #11",
    icon: "⚡",
    level: "beginner",
    description:
      "Own the left side! Five lessons on the #11: where the winger lives (wide!), why width stretches defenses, receiving with an open body, being brave 1v1, and the end product — cut-backs, far-post runs, and the sprint back.",
    lessonIds: ["lw-meet", "lw-stay-wide", "lw-receive", "lw-take-on", "lw-complete"],
  },
  {
    id: "rw-7-module",
    category: "positions",
    title: "The Right Winger — #7",
    icon: "🏹",
    level: "beginner",
    description:
      "Own the right side! Five lessons on the #7: living on the right touchline, the far-side switch secret, give-and-gos with your #10, winning your 1v1, and finishing the job at the far post — then sprinting back.",
    lessonIds: ["rw-meet", "rw-the-switch", "rw-give-and-go", "rw-take-on", "rw-complete"],
  },
  {
    id: "am-10-module",
    category: "positions",
    title: "The Attacking Mid — #10",
    icon: "🎨",
    level: "intermediate",
    description:
      "Be the creator! Five lessons on the #10: living between the lines, finding pockets, the final pass that sets runners free, turning to shoot, and being the engine that connects everything — including the first press.",
    lessonIds: ["am-meet", "am-find-pocket", "am-final-pass", "am-turn-and-shoot", "am-engine"],
  },
  {
    id: "3v3-fundamentals",
    category: "3v3",
    title: "3v3 Fundamentals",
    icon: "🔻",
    level: "beginner",
    description:
      "Start small, think big! Seven 3v3 lessons for your youngest players: the magic triangle, making yourself big, pass-and-move, support angles, dribble-or-pass decisions, winning the ball back together, and finishing a 3v3 chance.",
    lessonIds: [
      "3v3-magic-triangle",
      "3v3-make-yourself-big",
      "3v3-pass-and-move",
      "3v3-support-angles",
      "3v3-dribble-or-pass",
      "3v3-win-it-back",
      "3v3-score-the-goal",
    ],
  },
  {
    id: "cb-6-module",
    category: "positions",
    title: "The Anchor — #6",
    icon: "🛡️",
    level: "intermediate",
    description:
      "Be the calm in the storm! Seven lessons on the #6 — the deepest builder and protector: dropping to receive, scanning before the ball arrives, the first pass out, screening the middle, winning it back, and being the pivot that connects everything.",
    lessonIds: [
      "cb6-meet-the-6",
      "cb6-drop-and-receive",
      "cb6-scan-before",
      "cb6-first-pass-out",
      "cb6-screen-the-middle",
      "cb6-win-it-restart",
      "cb6-be-the-pivot",
    ],
  },
  {
    id: "st-9-module",
    category: "positions",
    title: "The Striker — #9",
    icon: "🎯",
    level: "intermediate",
    description:
      "Score the goals! Seven lessons on the #9: living on the last shoulder, timing runs in behind, checking to the ball, first-time finishing, attacking the near and far post, and pressing from the front to start the defense.",
    lessonIds: [
      "st9-meet-the-9",
      "st9-last-shoulder",
      "st9-run-behind",
      "st9-check-to-ball",
      "st9-first-time-finishing",
      "st9-near-far-post",
      "st9-press-from-front",
    ],
  },
  {
    id: "7v7-intro",
    category: "7v7",
    title: "7v7 Intro",
    icon: "🟦",
    level: "beginner",
    description:
      "Step up to 7v7! Ten lessons on the bigger game: the build-out line, the 2-3-1 formation, the back two, the wingers, center midfield, the striker, width from the fullbacks, wide overloads, pressing as a unit, and transition — what all seven do the instant the ball changes hands.",
    lessonIds: [
      "7v7-welcome",
      "7v7-build-out-line",
      "7v7-back-two",
      "7v7-wingers",
      "7v7-center-mid",
      "7v7-striker",
      "7v7-width-fullbacks",
      "7v7-overloads-wide",
      "7v7-pressing-unit",
      "7v7-transition",
    ],
  },
  {
    id: "7v7-around-press",
    category: "7v7",
    title: "7v7: Beating Low Pressure",
    icon: "🔄",
    level: "intermediate",
    description:
      "Low pressure is one presser, usually their 10, and the answer is to go around them with the keeper, #2 and #3. Learn each idea, then use it in a game situation: two ways to start our goal kick, body shape, the 3 v 1 rondo, switching through the keeper, draw and release, reading the press, and throw-ins.",
    lessonIds: ["7v7-ap-back-triangle", "7v7-ap-goal-kick-reps", "7v7-lp-body-shape", "7v7-lp-rondo", "7v7-lp-pivot", "7v7-lp-switch-reps", "7v7-lp-draw-release", "7v7-lp-draw-reps", "7v7-lp-reading", "7v7-lp-reading-reps", "7v7-lp-throwins", "7v7-lp-throwin-reps", "7v7-lp-finale"],
  },
  {
    id: "9v9-intro",
    category: "9v9",
    title: "9v9 Intro",
    icon: "🟪",
    level: "beginner",
    description:
      "Step up to 9v9: a bigger field and the 2-5-1. Eight lessons: welcome to 9v9, the 2-5-1 shape, the back two, the midfield five, the striker, playing out from the back, pressing as a unit, and transition.",
    lessonIds: ["9v9-welcome", "9v9-shape", "9v9-back-two", "9v9-midfield-five", "9v9-striker", "9v9-playing-out", "9v9-pressing", "9v9-transition"],
  },
  {
    id: "11v11-intro",
    category: "11v11",
    title: "11v11 Intro",
    icon: "🟥",
    level: "beginner",
    description:
      "The full game in a 4-3-3. Eight lessons: welcome to 11v11, the 4-3-3, the back four, the midfield three, the front three, playing out without a build-out line, defending as a block, and transition.",
    lessonIds: ["11v11-welcome", "11v11-433", "11v11-back-four", "11v11-midfield-three", "11v11-front-three", "11v11-playing-out", "11v11-defending-block", "11v11-transition"],
  },
  {
    id: "11v11-build-up",
    category: "11v11",
    title: "11v11: Building From the Back",
    icon: "🧱",
    level: "intermediate",
    description:
      "Play out of the back in a 4-3-3. Five lessons: play through your defenders, full-backs in the build-up, the #6 on the half-turn, breaking lines, and going over the press. Each one shows the options to read and choose from.",
    lessonIds: ["11v11-bu-through", "11v11-bu-fullbacks", "11v11-bu-six", "11v11-bu-lines", "11v11-bu-long"],
  },
  {
    id: "5v5-beginner",
    category: "5v5",
    title: "5v5 Beginner",
    icon: "🟢",
    level: "beginner",
    description:
      "Start here! Learn the fundamentals of 5v5 soccer: kickoffs, spacing, direction, playing out from the goalkeeper, finding space, and what to do when you lose the ball.",
    comingSoon: true,
    lessonIds: [
      "meet-5v5-shape",
      "kickoff-basics",
      "spacing-dont-bunch",
      "which-way",
      "playing-out-from-gk",
      "finding-space",
      "when-we-lose-ball",
    ],
  },
  {
    id: "5v5-intermediate",
    category: "5v5",
    title: "5v5 Intermediate",
    icon: "🟡",
    level: "intermediate",
    description:
      "Ready for more? Learn transitions, 2v1 support play, and game-day set pieces like goal kicks, kickoffs, and throw-ins.",
    comingSoon: true,
    lessonIds: ["restarts-build-from-back", "when-we-win-ball", "helping-teammate-2v1", "game-day-situations"],
  },
];

// Groups on the Learn page, in display order.
export const COURSE_CATEGORIES: { id: CourseCategory; title: string; icon: string; blurb: string }[] = [
  { id: "3v3", icon: "🔺", title: "3v3", blurb: "Small games for the youngest players: triangles, passing and moving, winning it back." },
  { id: "5v5", icon: "⚽", title: "5v5", blurb: "Start here. Build from the back, share the ball in rondos, and read the game." },
  { id: "7v7", icon: "🏟️", title: "7v7", blurb: "Bigger field, more teammates, more decisions." },
  { id: "9v9", icon: "🟪", title: "9v9", blurb: "The 2-5-1: five in midfield, one #6 holding, and no build-out line." },
  { id: "11v11", icon: "🟥", title: "11v11", blurb: "The full game in a 4-3-3: a back four, one #6, and a front three." },
  { id: "positions", icon: "🎽", title: "Positions", blurb: "Master one role at a time: the #6, #10, wingers and the striker." },
];
