import type {
  Player, Ball, GameState, Possession, Restart, Score,
  MatchConfig, JoystickVector, PillState, Position, ZoneRule,
  EngineRect,
} from "@/types/game";
import {
  W, H, L, R, TOP, BOT, GX0, GX1, GOAL_W, ATT_THIRD, CONTACT, BOX_H, BOX_HALF_W,
  TURNOVER_FREEZE,
  FORMATIONS, SPEED_MAP, ROLE_BOUNDS, THIRD_1_Y, THIRD_2_Y,
  GOALKICK_SETUPS, type GoalkickSetupDef,
  DEFAULT_USER_ROLE, JERSEY_NUMBERS, WINGER_X_BOUNDS,
} from "./constants";
import { TeamShapeEngine } from "./tactics/teamShape";

// Frames (at 60fps, PACE 1) a keeper holds a caught ball before distributing.
const GK_CATCH_HOLD = 210;
// With the build-out line on, the longest a keeper waits for opponents to retreat.
const GK_CATCH_MAX_WAIT = 330;
import { TACTIC_POSSESSION } from "./tactics/presets";
import { getTactic } from "./tactics/presets";

function rand(a: number, b: number) { return a + Math.random() * (b - a); }
// Cheap approx-normal in roughly [-2, 2] (sum of uniforms), for pass error.
function gauss() { return (Math.random() + Math.random() + Math.random() - 1.5) * 1.15; }

// Defender difficulty — applies to the OPPOSITION (the Reds) when they defend.
// chase: closing speed multiplier · contact: tackle reach (px) · frontDot: how
// far around the carrier a tackle can come from (lower = tackles from the side
// count too) · intercept: pass-interception reach (px) · immunity: frames of
// tackle-immunity after YOU win the ball · keeper: extra save skill.
export type DefenderDifficulty = "easy" | "medium" | "hard" | "elite";
export const DEFENDER_SKILL: Record<DefenderDifficulty, { chase: number; contact: number; frontDot: number; intercept: number; immunity: number; keeper: number }> = {
  easy:   { chase: 0.80, contact: 18, frontDot: 0.40,  intercept: 11, immunity: 130, keeper: -0.10 },
  medium: { chase: 1.00, contact: 22, frontDot: 0.15,  intercept: 15, immunity: 90,  keeper: 0 },
  hard:   { chase: 1.14, contact: 26, frontDot: -0.20, intercept: 19, immunity: 65,  keeper: 0.06 },
  elite:  { chase: 1.30, contact: 30, frontDot: -0.55, intercept: 23, immunity: 40,  keeper: 0.12 },
};
const BASE_SKILL = DEFENDER_SKILL.medium;
// Your team's tempo at each difficulty, so the ball moves as fast as the Reds
// close down: react = how long an AI teammate (or your keeper) holds it after
// receiving (lower = releases sooner); ball = pass speed for our team's passes.
export const TEAM_TEMPO: Record<DefenderDifficulty, { react: number; ball: number }> = {
  easy: { react: 1, ball: 1 }, medium: { react: 1, ball: 1 }, hard: { react: 0.62, ball: 1.14 }, elite: { react: 0.45, ball: 1.28 },
};
// You can shoot from anywhere in the other team's half; the chance model makes
// long-range efforts low-percentage instead of forbidding them.
const SHOOT_LINE = H * 0.5;
function clamp(v: number, a: number, b: number) { return v < a ? a : v > b ? b : v; }
function dist(a: Position, b: Position) { return Math.hypot(a.x - b.x, a.y - b.y); }
function angDiff(a: number, b: number) { const d = Math.abs(a - b) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; }

function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
  if (t < 0) t = 0; if (t > 1) t = 1;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

// Convert a depth fraction (0=own goal, 1=opp goal) into real Y for a given side
function depthToY(side: "us" | "them", depth: number): number {
  return side === "us" ? (BOT - (BOT - TOP) * depth) : (TOP + (BOT - TOP) * depth);
}

export type EngineEvent =
  | { type: "goal"; team: "us" | "them"; score: Score }
  | { type: "pill"; text: string; pillType: "att" | "def" | "dead" }
  | { type: "coach"; message: string }
  | { type: "matchEnd"; score: Score }
  | { type: "stateChange"; state: GameState }
  | { type: "actionUpdate"; canPass: boolean; canShoot: boolean }
  | { type: "drill:objective"; objectiveId: string; value: number }
  // Fired on every possession change (the giveBall chokepoint). Feeds the live
  // Scenario objective tracker. sameTeam=true is a completed pass; fromRestart
  // marks restart deliveries; role/coords let zone + role objectives evaluate.
  | { type: "possession"; fromId: string | null; fromRole: string | null; toId: string; toRole: string; toSide: "us" | "them"; sameTeam: boolean; fromRestart: boolean; x: number; y: number; fromCarried?: boolean; fromNearestOpp?: number }
  | { type: "countdown"; value: "3" | "2" | "1" | "GO" | null }
  // The player you control has just dribbled past the objective's carry line.
  | { type: "carry" };

export class GameEngine {
  readonly W = W;
  readonly H = H;

  you!: Player;
  mates: Player[] = [];
  opps: Player[] = [];
  gkUs!: Player;
  gkThem!: Player;
  ball!: Ball;

  running = false;
  paused = false;
  timeLeft = 180000;
  score: Score = { us: 0, them: 0 };
  poss: Possession = "us";
  gstate: GameState = "dead";
  youHasBall = false;
  PACE = 0.17;

  private deadTimer = 0;
  // When true, a dead ball won't be taken until you step into the objective zone
  // (the "enter-zone" start trigger). Set in setRestart, cleared once you enter.
  private waitingForZoneStart = false;
  // True once the ball has been received in the receiveInZone target box (by the
  // objective's role). The renderer hides the highlight box once this is set; it
  // clears on resetRep so the box reappears for the next rep.
  private receivedInZone = false;
  // passCount carryLineY: has the player you control dribbled past the line in
  // the current possession? carryHint > 0 flashes "dribble past it first".
  private carriedPast = false;
  private carryHint = 0;
  private kickNearestOpp = Infinity; // nearest opponent to you at your last kick
  private carryHintText = "";
  private restart: Restart | null = null;
  private firstKickoff = true;
  private countdownPhase: "3" | "2" | "1" | "GO" | null = null;
  private countdownTimer = 0;
  // When a 3-2-1 countdown is running to restart play AFTER A GOAL, this holds the
  // team taking the kickoff. The countdown's GO routes to kickoffKeepScore(team)
  // instead of the first-whistle open. Null for the opening countdown.
  private pendingKickoffTeam: "us" | "them" | null = null;
  private passCooldown = 0;
  private stealImmunity = 0;
  // Keeper catch: after a save/gather the keeper holds it for ~3.5s while both
  // teams reset into shape. `gkCatchHold` counts down; `gkCatchHoldMax` > 0 means
  // a catch-hold is running. `gkFromX` = where the ball came from (so the #6 can
  // open on the OTHER side of the keeper).
  private gkCatchHold = 0;
  private gkCatchHoldMax = 0;
  private gkFromX = W / 2;
  private recentLoser: Player | null = null;   // the specific player who just lost the ball
  private recentLoserTimer = 0;                 // frames until that player can contest again
  private lastCarrierPos: { p: Player; x: number; y: number } | null = null;
  private config: MatchConfig;
  private eventQueue: EngineEvent[] = [];
  // Drill feed (scenarioSetup.restartTo): the teammate the restart went to passes to YOU next.
  private feedFrom: Player | null = null;
  private gkFeedYou = false;
  private viaGkFrom: Player | null = null;
  private youTakingGoalKick = false;
  private feedWait = 0;
  private goalkickSetupIdx = 0;
  private passFrom: Player | null = null;
  private mustPassYou = false; // you're taking a restart: aim and pass, no dribbling
  private shapeUs: TeamShapeEngine;
  private shapeThem: TeamShapeEngine;
  private lastPoss: "us" | "them" = "us";
  private possChangedFrames = 0;
  // Last canPass/canShoot pushed to the UI — re-emitted whenever it changes so
  // the Shoot button lights up the moment you dribble into range.
  private lastActionSig = "";
  private attackScanTimer = 0;
  private motionState: GameState | null = null;

  showBuildoutLines = false;
  showZoneEditor = false;
  // A throw-in, goal kick or corner can't be offside: the taker's first pass is exempt.
  private offsideExemptTaker: Player | null = null;
  // Players who were in an offside position when their team last played the
  // ball (pass OR shot). The first of them to touch it next is called offside,
  // however they get it: the intended pass, a loose or deflected ball, a rebound.
  private offsideFlagged: Set<Player> | null = null;
  wingerBounds = { lw: { ...WINGER_X_BOUNDS.lw }, rw: { ...WINGER_X_BOUNDS.rw } };

  keys: Record<string, boolean> = {};
  joyVec: JoystickVector = { x: 0, y: 0, active: false };
  dragging = false;

  constructor(config?: Partial<MatchConfig>) {
    this.config = {
      duration: 180000,
      format: "5v5",
      speed: SPEED_MAP.default,
      aiDifficulty: "medium",
      ...config,
    };
    this.timeLeft = this.config.duration;
    this.showBuildoutLines = this.config.buildoutLines ?? false;
    const usTactic = (this.config.tacticId && getTactic(this.config.tacticId)) || TACTIC_POSSESSION;
    const themTactic = (this.config.oppTacticId && getTactic(this.config.oppTacticId)) || TACTIC_POSSESSION;
    this.shapeUs = new TeamShapeEngine(usTactic);
    this.shapeThem = new TeamShapeEngine(themTactic);
    this.applySpeed(this.config.speed);
    this.kickoffPositions();
  }

  get teamUs(): Player[] { return [this.you, ...this.mates, this.gkUs]; }
  get teamThem(): Player[] { return [...this.opps, this.gkThem]; }

  private emit(event: EngineEvent) { this.eventQueue.push(event); }

  // FrameDriver hooks: what to interpolate / smooth-turn when rendering.
  interpEntities(): Array<{ x: number; y: number }> {
    if (!this.you) return [];
    return [...this.teamUs, ...this.teamThem, this.ball].filter(Boolean);
  }
  facingEntities(): Player[] {
    if (!this.you) return [];
    return [...this.teamUs, ...this.teamThem];
  }

  flushEvents(): EngineEvent[] {
    const events = this.eventQueue;
    this.eventQueue = [];
    return events;
  }

  // ---------- Setup ----------

  private homeXY(side: "us" | "them", r: { fx: number; fy: number }): Position {
    const fx = side === "them" ? 1 - r.fx : r.fx;
    const x = L + (R - L) * fx;
    const y = depthToY(side, r.fy);
    return { x, y };
  }

  // Clamp a player's Y to their role's allowed zone
  private clampToRoleBounds(p: Player): void {
    if (p === this.you || p.gk) return;
    const bounds = ROLE_BOUNDS[p.home.role];
    if (!bounds) return;
    const yMin = depthToY(p.side, bounds.fyMax);
    const yMax = depthToY(p.side, bounds.fyMin);
    p.y = clamp(p.y, Math.min(yMin, yMax), Math.max(yMin, yMax));
  }

  // The specific role key for a player ("lw", "rw", "hold", "fwd", ...).
  // Player.role is the coarse role type; rules key off the specific slot, so we
  // recover it from the user config or the encoded id (us-lw / them-fwd).
  private roleKeyOf(p: Player): string {
    if (p.gk) return "gk"; // ids are gk-us / gk-them (suffix), normalize to "gk"
    if (p === this.you) return this.config.userRole || "";
    return p.id.replace("us-", "").replace("them-", "");
  }

  // First teammate on `team` whose role key matches `role` (GK included). Used by
  // restart logic to pick takers/receivers by position (e.g. the winger takes the
  // corner, the #6 receives the kickoff). Returns null if that role isn't on the
  // pitch in the current format.
  private teammateByRole(team: "us" | "them", role: string): Player | null {
    const arr = team === "us" ? this.teamUs : this.teamThem;
    return arr.find((p) => this.roleKeyOf(p) === role) ?? null;
  }

  // Is a zone rule's condition active right now, from the rule's team's POV?
  private zoneRuleActive(rule: ZoneRule): boolean {
    const when = rule.when ?? "always";
    if (when === "always") return true;

    const teamHasBall = this.poss === rule.team;
    if (when === "attacking") return teamHasBall;
    if (when === "defending") return !teamHasBall;

    // Carrier-identity conditions: a specific player (by team + role) has the ball.
    // carrierTeam/carrierRole are set on the rule alongside `when`.
    if (when === "carrier_is") {
      const owner = this.ball.owner;
      if (!owner || owner.gk) return false;
      return owner.side === rule.carrierTeam
        && this.roleKeyOf(owner) === rule.carrierRole;
    }

    // Ball half, relative to this team. depthToY maps depth 0.5 to the halfway
    // line for either side, so compare the ball's Y against that midpoint.
    const halfwayY = depthToY(rule.team, 0.5);
    const ballInOwnHalf = rule.team === "us"
      ? this.ball.y > halfwayY   // us defends the bottom; larger Y = own half
      : this.ball.y < halfwayY;  // them defends the top; smaller Y = own half
    if (when === "ball_own_half") return ballInOwnHalf;
    if (when === "ball_opp_half") return !ballInOwnHalf;

    return true;
  }

  // The active zone rule governing this player right now, or null. Last matching
  // active rule wins (row order = priority): scanning in reverse and taking the
  // first hit means exactly ONE box governs the player each frame, so two
  // non-overlapping conditional layers can never fight over position.
  private activeZoneRuleFor(p: Player): ZoneRule | null {
    if (p.gk) return null;
    const rules = this.config.zoneRules;
    if (!rules || rules.length === 0) return null;
    const roleKey = this.roleKeyOf(p);
    for (let i = rules.length - 1; i >= 0; i--) {
      const rule = rules[i];
      if (rule.team !== p.side || rule.role !== roleKey) continue;
      if (!this.zoneRuleActive(rule)) continue;
      return rule;
    }
    return null;
  }

  // Hard-clamp a player inside their active zone box. Always safe to call — it's
  // the boundary guarantee, run after movement each frame.
  private clampToZoneRules(p: Player): void {
    const rule = this.activeZoneRuleFor(p);
    if (!rule) return;
    const screenXMin = L + (R - L) * rule.xMin;
    const screenXMax = L + (R - L) * rule.xMax;
    const screenYMin = depthToY(p.side, rule.yMax);
    const screenYMax = depthToY(p.side, rule.yMin);
    const yLo = Math.min(screenYMin, screenYMax);
    const yHi = Math.max(screenYMin, screenYMax);
    p.x = clamp(p.x, screenXMin, screenXMax);
    p.y = clamp(p.y, yLo, yHi);
  }

  // Move a player AROUND inside their zone box so they use the whole space,
  // instead of parking on the nearest edge. Called only for idle players (not
  // the ball-chaser / presser). Honors the rule's `movement` mode:
  //   roam (default) → drift to random interior points, re-rolled on arrival/timeout
  //   center         → ease toward the box middle
  //   free           → do nothing (the box stays a pure boundary)
  // Returns true if it took control of the player's motion this frame.
  private roamInZone(p: Player, rule: ZoneRule): boolean {
    const mode = rule.movement ?? "roam";
    if (mode === "free") return false;

    const xMin = L + (R - L) * rule.xMin;
    const xMax = L + (R - L) * rule.xMax;
    const yA = depthToY(p.side, rule.yMax);
    const yB = depthToY(p.side, rule.yMin);
    const yLo = Math.min(yA, yB), yHi = Math.max(yA, yB);
    const sp = 1.4 * this.PACE; // gentle wander pace (slower than chasing)

    if (mode === "center") {
      this.easeToward(p, (xMin + xMax) / 2, (yLo + yHi) / 2, sp);
      return true;
    }

    // roam: keep a small inset so targets aren't right on the edge.
    const insetX = Math.min(16, (xMax - xMin) / 2);
    const insetY = Math.min(16, (yHi - yLo) / 2);
    const haveTarget = p.roamX !== undefined && p.roamY !== undefined;
    const reached = haveTarget && Math.hypot(p.roamX! - p.x, p.roamY! - p.y) < 8;
    p.roamTimer = (p.roamTimer ?? 0) - 1;
    if (!haveTarget || reached || p.roamTimer <= 0) {
      p.roamX = xMin + insetX + Math.random() * Math.max(0, xMax - xMin - 2 * insetX);
      p.roamY = yLo + insetY + Math.random() * Math.max(0, yHi - yLo - 2 * insetY);
      p.roamTimer = 90 + Math.floor(Math.random() * 150); // ~1.5-4s at 60fps
    }
    this.easeToward(p, p.roamX!, p.roamY!, sp);
    return true;
  }

  // Move a player toward (tx,ty) at up to `sp` (smooth steering).
  private easeToward(p: Player, tx: number, ty: number, sp: number, resp = 1.5): void {
    this.steer(p, tx, ty, sp, resp);
  }

  // Velocity-based steering — the core of smooth AI movement. Players
  // ACCELERATE up to speed, hold a smooth line, and EASE into their spot,
  // instead of snapping speed/direction every frame (which read as robotic
  // twitching, and as "drifting" when a target crept along with the ball).
  // `resp` scales reaction: >1 for pressers / receivers, 1 for shape-holders.
  private steer(p: Player, tx: number, ty: number, maxSp: number, resp = 1): void {
    // Low-pass the target: tactical targets hop a few px frame-to-frame (ball
    // tracking, trigger thresholds, sampled support spots). A genuinely new job
    // (big jump) is taken immediately — the velocity limit still smooths the turn.
    if (p.tgx === undefined || p.tgy === undefined || Math.hypot(tx - p.tgx, ty - p.tgy) > 140) {
      p.tgx = tx; p.tgy = ty;
    } else {
      // Shape-holders follow their slot smoothly (heavier filter); pressers and
      // runners react quickly.
      const k = Math.min(1, resp <= 1.2 ? 0.08 : 0.16 * resp);
      p.tgx += (tx - p.tgx) * k;
      p.tgy += (ty - p.tgy) * k;
    }
    const dx = p.tgx - p.x, dy = p.tgy - p.y, d = Math.hypot(dx, dy);
    // Arrive: full speed until ~28px out, then slow proportionally — no
    // overshoot-and-correct jitter around the spot.
    let want = d < 0.8 ? 0 : maxSp * Math.min(1, d / 28);
    // Shape-holders (resp ≤ 1.2) settle once they arrive and stand until their
    // spot has moved ~14px — otherwise a target that tracks the ball keeps them
    // creeping forever, which reads as aimless drifting.
    if (resp <= 1.2) {
      const spd0 = Math.hypot(p.vx ?? 0, p.vy ?? 0);
      if (p.settled) { if (d > 18) p.settled = false; }
      else if (d < 6 && spd0 < 0.15) p.settled = true;
      if (p.settled) want = 0;
    } else p.settled = false;
    const wx = d > 0 ? (dx / d) * want : 0, wy = d > 0 ? (dy / d) * want : 0;
    let vx = p.vx ?? 0, vy = p.vy ?? 0;
    const ax = wx - vx, ay = wy - vy, al = Math.hypot(ax, ay);
    const acc = Math.max(0.012, maxSp * 0.09 * resp); // ~0.18s to top speed at resp 1
    if (al > acc) { vx += (ax / al) * acc; vy += (ay / al) * acc; } else { vx = wx; vy = wy; }
    p.vx = vx; p.vy = vy;
    p.x += vx; p.y += vy;
  }

  // Dribble step for an AI carrier: turn-rate-limited heading + smoothed speed.
  private carryStep(m: Player, wantAng: number, wantSp: number, maxTurn: number): void {
    const cur = m.face ?? wantAng;
    const dA = clamp(Math.atan2(Math.sin(wantAng - cur), Math.cos(wantAng - cur)), -maxTurn, maxTurn);
    const head = cur + dA;
    const s0 = m.cspd ?? Math.hypot(m.vx ?? 0, m.vy ?? 0);
    const sp = s0 + (wantSp - s0) * 0.12;
    m.cspd = sp;
    m.vx = Math.cos(head) * sp; m.vy = Math.sin(head) * sp;
    m.x += m.vx; m.y += m.vy;
    m.face = head;
  }

  // Zero a player's motion state (after teleports: restarts, kickoffs, freezes).
  private stopMotion(p: Player): void {
    p.vx = 0; p.vy = 0; p.cspd = 0;
    p.tgx = undefined; p.tgy = undefined;
    p.supA = undefined; p.dodgeSide = undefined; p.settled = false;
  }

  // The X (width) the ball-carrier should aim for. With no active zone box, that's
  // goal-center (unchanged behavior). Inside a box, it's a chosen lane within the
  // box — re-picked toward open space every ~2s or when the current lane is
  // blocked by a defender — so the carrier uses the whole box width (attack the
  // outside, or cut inside) instead of hugging the inside line.
  private carryLaneX(p: Player): number {
    const rule = this.activeZoneRuleFor(p);
    let lo: number, hi: number;
    if (rule && (rule.movement ?? "roam") !== "free") {
      const xMin = L + (R - L) * rule.xMin;
      const xMax = L + (R - L) * rule.xMax;
      const inset = Math.min(18, (xMax - xMin) / 2);
      lo = xMin + inset; hi = xMax - inset;
    } else if (p.home.role === "wide" && !p.isUser) {
      // No zone box, but wingers still carry inside their width channel —
      // aiming dead-center (W/2) makes them fight the channel edge every frame
      // and stall there. In the final third the INSIDE edge relaxes toward the
      // near post so the carry angles at the goal, not the corner flag.
      const key = this.roleKeyOf(p);
      const wb = key === "lw" ? this.wingerBounds.lw : this.wingerBounds.rw;
      let fLo = wb.min, fHi = wb.max;
      const goalLine = p.side === "us" ? TOP : BOT;
      const finalThird = Math.abs(p.y - goalLine) < (BOT - TOP) / 3;
      // Relax into the HALF-SPACE (near-post channel), never dead center —
      // capped short of the goal frame so wingers angle at goal without
      // abandoning the wing entirely.
      if (finalThird) {
        if (key === "lw") fHi = Math.min(0.42, fHi + 0.2);
        else fLo = Math.max(0.58, fLo - 0.2);
      }
      // Winger bounds are team-relative (0 = own left touchline) — mirror to
      // screen coords for "them", same convention as the team-shape engine.
      const sLo = p.side === "them" ? 1 - fHi : fLo;
      const sHi = p.side === "them" ? 1 - fLo : fHi;
      lo = L + (R - L) * sLo + 14;
      hi = L + (R - L) * sHi - 14;
    } else {
      p.carryTimer = 0; // forget any lane so it re-picks next time we're boxed
      return W / 2;
    }

    // Is the current lane blocked? (a defender close on the path ahead)
    const blocked = p.carryLaneX !== undefined &&
      this.laneBlockedAhead(p, p.carryLaneX);
    p.carryTimer = (p.carryTimer ?? 0) - 1;

    if (p.carryLaneX === undefined || p.carryTimer <= 0 || blocked) {
      // Sample a few candidate lanes across the box; pick the one with the most
      // space ahead (fewest/most-distant enemies in that channel).
      let best = (lo + hi) / 2, bestScore = -1;
      for (let i = 0; i < 5; i++) {
        const cx = lo + (hi - lo) * (i / 4); // 5 lanes spanning the box width
        const score = this.laneOpenness(p, cx);
        if (score > bestScore) { bestScore = score; best = cx; }
      }
      p.carryLaneX = best;
      p.carryTimer = 90 + Math.floor(Math.random() * 90); // ~1.5-3s before re-evaluating
    }
    return clamp(p.carryLaneX, lo, hi);
  }

  // Higher = more open: distance to the nearest enemy in the channel between the
  // carrier and the goal-ward point at width `laneX`.
  private laneOpenness(p: Player, laneX: number): number {
    const goalY = p.side === "us" ? TOP : BOT;
    const en = this.enemiesOf(p.side);
    let nearest = 1e9;
    for (const e of en) {
      if (e.gk || (e.frozenTimer && e.frozenTimer > 0)) continue;
      // only enemies ahead (goal-ward) of the carrier matter for a forward lane
      const ahead = (e.y - p.y) * this.attackDir(p.side) > -20; // enemy level with or goal-ward of the carrier
      if (!ahead) continue;
      const d = segDist(e.x, e.y, p.x, p.y, laneX, goalY);
      if (d < nearest) nearest = d;
    }
    return nearest;
  }

  // True if a defender sits close on the path from the carrier toward its lane.
  private laneBlockedAhead(p: Player, laneX: number): boolean {
    return this.laneOpenness(p, laneX) < 34;
  }

  private kickoffPositions() {
    const formation = FORMATIONS[this.config.format] || FORMATIONS["5v5"];
    const roleKeys = Object.keys(formation);
    const userRole = this.config.userRole || DEFAULT_USER_ROLE[this.config.format] || roleKeys[0];

    // Build blue team: user takes one role, rest are AI mates
    this.you = {
      id: "you", side: "us", role: userRole as any, isUser: true,
      number: JERSEY_NUMBERS[userRole] || 10,
      home: formation[userRole] || Object.values(formation)[0],
      x: 0, y: 0, px: 0, py: 0, face: -Math.PI / 2,
    };

    this.mates = roleKeys
      .filter((k) => k !== userRole)
      .map((k) => ({
        id: `us-${k}`, side: "us" as const, role: k as any,
        number: JERSEY_NUMBERS[k] || 0,
        home: formation[k], x: 0, y: 0, px: 0, py: 0, face: -Math.PI / 2,
      }));

    // Red team gets ALL roles (same number of outfield players)
    this.opps = roleKeys.map((k) => ({
      id: `them-${k}`, side: "them" as const, role: k as any,
      number: JERSEY_NUMBERS[k] || 0,
      home: formation[k], x: 0, y: 0, px: 0, py: 0, face: Math.PI / 2,
    }));

    this.gkUs = {
      id: "gk-us", side: "us", role: "gk", gk: true, number: 1,
      home: { fx: 0.5, fy: 0, role: "gk" },
      x: W * 0.5, y: BOT - 16, px: W * 0.5, py: BOT - 16, face: -Math.PI / 2,
    };
    this.gkThem = {
      id: "gk-them", side: "them", role: "gk", gk: true, number: 1,
      home: { fx: 0.5, fy: 0, role: "gk" },
      x: W * 0.5, y: TOP + 16, px: W * 0.5, py: TOP + 16, face: Math.PI / 2,
    };

    // Place everyone at home positions, clamped to their own half for kickoff.
    // The defending team must also be outside the center circle (radius ~72).
    const midY = H / 2;
    const midX = W / 2;
    const circleR = 76; // slightly larger than drawn circle to give buffer
    [this.you, ...this.mates].forEach((p) => {
      const h = this.homeXY(p.side, p.home);
      p.x = h.x;
      p.y = Math.max(h.y, midY + 5);
      p.px = p.x; p.py = p.y;
      p.face = -Math.PI / 2;
    });
    this.opps.forEach((p) => {
      const h = this.homeXY(p.side, p.home);
      p.x = h.x;
      p.y = Math.min(h.y, midY - 5);
      // Push out of center circle if inside it
      const dx = p.x - midX, dy = p.y - midY;
      if (Math.hypot(dx, dy) < circleR) {
        const ang = Math.atan2(dy, dx);
        p.x = midX + Math.cos(ang) * circleR;
        p.y = Math.min(midY - 5, midY + Math.sin(ang) * circleR);
      }
      p.px = p.x; p.py = p.y;
      p.face = Math.PI / 2;
    });

    this.ball = {
      x: W / 2, y: H / 2, owner: null, flying: false,
      tx: 0, ty: 0, lastTouch: "us", onArrive: null,
    };

    // Authored starting positions override the formation defaults for the players
    // the author placed. Applied AFTER the kickoff half-clamp/circle push-out so a
    // scenario can intentionally put, say, a presser in our half — the author's
    // placement wins. Undragged players keep their formation spot above.
    this.applyStartPositions();
  }

  // The authored start spot for a player (engine px), or null if none. Keyed
  // "us:<role>" / "them:<role>" (role incl. "gk"). No half-clamp — authored
  // intent wins. This is the single source of truth for overrides, used by both
  // initial spawn (applyStartPositions) and per-restart repositioning.
  private drillRestart = true;
  private startPosFor(p: Player): Position | null {
    const sp = this.config.scenarioSetup?.startPositions;
    if (!sp || !this.drillRestart) return null;
    const pos = sp[`${p.side}:${p.gk ? "gk" : p.role}`];
    if (!pos) return null;
    const h = this.homeXY(p.side, { fx: pos.fx, fy: pos.fy });
    return { x: clamp(h.x, L, R), y: clamp(h.y, TOP, BOT) };
  }

  // Move the players the author explicitly placed to their authored spawn spots.
  private applyStartPositions() {
    if (!this.config.scenarioSetup?.startPositions) return;
    const all = [this.you, ...this.mates, this.gkUs, ...this.opps, this.gkThem];
    for (const p of all) {
      if (!p) continue;
      const pos = this.startPosFor(p);
      if (!pos) continue;
      p.x = pos.x; p.y = pos.y; p.px = p.x; p.py = p.y;
    }
  }

  // ---------- Match lifecycle ----------

  start() {
    this.score = { us: 0, them: 0 };
    this.timeLeft = this.config.duration;
    this.paused = false;
    this.kickoffPositions();
    this.poss = "us";
    this.firstKickoff = true;
    this.countdownPhase = "3";
    this.countdownTimer = 60;
    this.gstate = "dead";
    this.ball.x = W / 2;
    this.ball.y = H / 2;
    this.running = true;
    this.emit({ type: "countdown", value: "3" });
    this.emitActionUpdate();
  }

  applySpeed(v: number) {
    this.PACE = SPEED_MAP.toPace(v);
    this.config.speed = v;
  }

  togglePause() {
    if (!this.running) return;
    this.paused = !this.paused;
  }

  toggleBuildoutLines() {
    this.showBuildoutLines = !this.showBuildoutLines;
  }

  setTactic(tacticId: string, team: "us" | "them" = "us") {
    const tactic = getTactic(tacticId);
    if (!tactic) return;
    if (team === "us") {
      this.shapeUs.setTactic(tactic);
      this.config.tacticId = tacticId;
    } else {
      this.shapeThem.setTactic(tactic);
      this.config.oppTacticId = tacticId;
    }
  }

  get currentTacticId(): string { return this.config.tacticId || "possession"; }
  get currentOppTacticId(): string { return this.config.oppTacticId || "possession"; }
  get zoneRules(): ZoneRule[] { return this.config.zoneRules || []; }
  // Public for the renderer: the active scenario objective, if any. Lets the
  // canvas highlight a receiveInZone target box so the player can see where to
  // show for the ball.
  get objective(): MatchConfig["objective"] { return this.config.objective; }
  // Public for the renderer: has the ball been received in the objective box?
  // When true the highlight box is hidden (its job is done for this rep).
  get hasReceivedInZone(): boolean { return this.receivedInZone; }

  // Is the player you control standing inside the receiveInZone objective box?
  // Used by the "enter-zone" start trigger to know when to take the ball.
  // The box the player steps into: the receiveInZone target, or else the
  // scenario's startZone (shown only while the rep waits for you to get there).
  // The carry line for the renderer: where it is, whether you're past it with
  // the ball (release now), and a short-lived hint after an early pass.
  get carryLine(): { y: number; done: boolean; hint: string | null; keep: boolean } | null {
    const o = this.config.objective;
    if (o?.type === "keepPossession" && o.carryLineY != null) return { y: o.carryLineY, done: this.carriedPast, hint: null, keep: true };
    if (o?.type !== "passCount" || o.carryLineY == null) return null;
    return { y: o.carryLineY, done: this.youHasBall && this.carriedPast, hint: this.carryHint > 0 ? this.carryHintText : null, keep: false };
  }
  get highlightZone(): EngineRect | null {
    const obj = this.config.objective;
    if (obj?.type === "receiveInZone") return this.receivedInZone ? null : obj.zone;
    const sz = this.config.scenarioSetup?.startZone;
    return sz && this.waitingForZoneStart ? sz : null;
  }
  private inObjectiveZone(): boolean {
    const obj = this.config.objective;
    const z = obj?.type === "receiveInZone" ? obj.zone : this.config.scenarioSetup?.startZone;
    if (!z || !this.you) return false;
    return this.you.x >= z.x && this.you.x <= z.x + z.w && this.you.y >= z.y && this.you.y <= z.y + z.h;
  }
  // Public for the renderer: is this rule currently governing its player?
  isZoneRuleActive(rule: ZoneRule): boolean { return this.zoneRuleActive(rule); }
  // Replace the whole rule set live (used when the UI edits/removes rules).
  setZoneRules(rules: ZoneRule[]) {
    this.config.zoneRules = rules;
  }

  // ---------- Update ----------

  update(dt: number) {
    if (!this.running || this.paused) return;
    {
      const o = this.config.objective;
      const line = o?.type === "passCount" || o?.type === "keepPossession" ? o.carryLineY : undefined;
      if (line != null && !this.carriedPast && this.youHasBall && this.you && this.you.y < line) { this.carriedPast = true; this.emit({ type: "carry" }); }
      if (this.carryHint > 0) this.carryHint--;
    }

    // Countdown phase: 3-2-1-GO before the first kickoff
    if (this.countdownPhase) {
      this.countdownTimer--;
      if (this.countdownTimer <= 0) {
        const next: Record<string, "2" | "1" | "GO" | null> = { "3": "2", "2": "1", "1": "GO" };
        if (this.countdownPhase === "GO") {
          this.countdownPhase = null;
          this.emit({ type: "countdown", value: null });
          this.firstKickoff = false;
          if (this.pendingKickoffTeam) {
            // Post-goal restart: the conceding team kicks off after the countdown.
            const team = this.pendingKickoffTeam;
            this.pendingKickoffTeam = null;
            this.kickoffKeepScore(team);
          } else {
            // Scenario steps that configure a restart (e.g. "every restart is a
            // throw-in by us") OPEN on that restart instead of a center kickoff —
            // so the drill begins from the situation being taught. setRestart()
            // sets the dead-ball "get set" pause (incl. restartDelaySec); don't
            // zero it here or the ball would be taken instantly.
            this.openScenarioOrKickoff();
          }
        } else {
          this.countdownPhase = next[this.countdownPhase]!;
          this.countdownTimer = this.countdownPhase === "GO" ? 30 : 60;
          this.emit({ type: "countdown", value: this.countdownPhase });
        }
      }
      return;
    }

    // Tick frozen timers on all players
    for (const p of [...this.teamUs, ...this.teamThem]) {
      if (p.frozenTimer && p.frozenTimer > 0) p.frozenTimer--;
    }

    if (this.gstate === "live") {
      this.keyMove();
      this.checkCarrierOutOfBounds();
      // Track possession changes for tactic triggers
      if (this.poss !== this.lastPoss) {
        this.possChangedFrames = 180; // ~3 seconds of "just changed" state
        this.lastPoss = this.poss;
      }
      if (this.possChangedFrames > 0) this.possChangedFrames--;
      const attackers = this.poss === "us" ? this.mates : this.opps;
      const defenders = this.poss === "us" ? this.opps : this.mates;
      this.moveTeam(attackers, true);
      this.moveTeam(defenders, false);
      this.moveGK(this.gkUs);
      this.moveGK(this.gkThem);
      this.pressCarrier();
      // Build-out line: while YOU stand over our goal kick, it isn't in play yet,
      // so the reds must stay behind the line until you've kicked it.
      if (this.mustPassYou && this.youTakingGoalKick && this.showBuildoutLines) {
        for (const o of this.opps) if (!o.gk && o.y > THIRD_2_Y - 4) { o.y = THIRD_2_Y - 4; if (o.vy && o.vy > 0) o.vy = 0; }
      } else this.youTakingGoalKick = false;
      // Low pressure (scenario pressRoles): while the ball is in our third, only
      // the named presser(s) come past the build-out line; the rest hold behind it.
      const pr = this.config.scenarioSetup?.pressRoles;
      if (pr?.length && this.ball.y > THIRD_2_Y) {
        for (const o of this.opps) if (!o.gk && !pr.includes(this.roleKeyOf(o)) && o.y > THIRD_2_Y - 4) { o.y = THIRD_2_Y - 4; if (o.vy && o.vy > 0) o.vy = 0; }
      }
      if (this.passCooldown > 0) this.passCooldown--;
      this.receiverAttackBall();
      this.aiConsiderPass();
      this.moveBall();
      this.checkLoosePickup();
    } else {
      this.keyMove();
      // Keepers hold their line during a stoppage — except a keeper taking the
      // goal kick, who stays standing over the ball.
      if (this.restart?.taker !== this.gkUs) this.moveGK(this.gkUs);
      if (this.restart?.taker !== this.gkThem) this.moveGK(this.gkThem);
      // "enter-zone" start: once YOU step into the receive zone (after a short
      // grace so it can't fire on frame 0 if you spawn in it), stop waiting and
      // arm a short get-set delay so the ball is played in a beat LATER — you
      // settle in the box, THEN it comes. restartDelaySec drives that delay (2.5s
      // default). Until entry the deadTimer ticks as a ~12s safety cap below.
      if (this.waitingForZoneStart && this.deadTimer < 12 * 60 - 30 && this.inObjectiveZone()) {
        this.waitingForZoneStart = false;
        const delaySec = this.config.scenarioSetup?.restartDelaySec ?? 2.5;
        this.deadTimer = Math.round(delaySec * 60);
      }
      if (this.deadTimer > 0) {
        this.deadTimer--;
      } else {
        this.waitingForZoneStart = false;
        if (this.restart?._pending) {
          // Post-goal: after the brief celebration, run a visible 3-2-1 countdown
          // (with the "Restarting with a kickoff" prompt already shown) before the
          // conceding team kicks off. startKickoffCountdown stashes the team; the
          // countdown's GO calls kickoffKeepScore.
          this.startKickoffCountdown(this.restart.team);
        } else if (this.restart) {
          this.resumeFromRestart();
        }
      }
    }

    this.holdYouBehindBuildoutLine();

    // Any switch between live and dead ball repositions players (restarts,
    // kickoffs) — drop stale momentum so nobody slides off their set spot.
    if (this.gstate !== this.motionState) {
      this.motionState = this.gstate;
      for (const p of [...this.teamUs, ...this.teamThem]) this.stopMotion(p);
    }

    this.timeLeft -= dt;
    if (this.timeLeft < 0) this.timeLeft = 0;
    if (this.timeLeft <= 0) this.endMatch();

    this.updateFacingAll();
    this.syncActionState();
  }

  // The intended receiver of a pass moves to meet the ball where it will arrive
  // (instead of the ball "teleporting" to wherever they wandered). You steer
  // yourself — a pass to you only arrives if you're there to take it.
  private receiverAttackBall() {
    const b = this.ball;
    const r = b.targetPlayer;
    if (!b.flying || b.kind !== "pass" || !r || r === this.you || r.gk) return;
    if (r.frozenTimer && r.frozenTimer > 0) return;
    // Step into the ball's path and meet it (FIFA-style first touch), rather
    // than running to a spot and waiting for the ball to "arrive".
    // A cross is attacked where it DROPS (it can't be taken in the air).
    if (b.lofted) { this.easeToward(r, b.aimX ?? b.tx, b.aimY ?? b.ty, 2.7 * this.PACE, 2.6); return; }
    const vx = b.tx - b.x, vy = b.ty - b.y, l2 = vx * vx + vy * vy || 1;
    const t = clamp(((r.x - b.x) * vx + (r.y - b.y) * vy) / l2, 0.12, 1);
    this.easeToward(r, b.x + vx * t, b.y + vy * t, 2.4 * this.PACE, 2.6);
  }

  private syncActionState() {
    const sig = `${this.canPass ? 1 : 0}${this.canShoot ? 1 : 0}`;
    if (sig !== this.lastActionSig) this.emitActionUpdate();
  }

  // If the ball carrier (player or AI) runs out of bounds, trigger appropriate restart
  private checkCarrierOutOfBounds() {
    const carrier = this.ball.owner;
    if (!carrier || this.ball.flying) return;
    const bx = this.ball.x, by = this.ball.y;

    // Side lines → throw-in to the other team
    if (bx <= L || bx >= R) {
      const toTeam = carrier.side === "us" ? "them" : "us";
      const rx = bx <= L ? L + 18 : R - 18;
      this.ball.flying = false;
      this.ball.owner = null;
      this.setRestart({ type: "throwin", team: toTeam, x: rx, y: clamp(by, TOP + 20, BOT - 20) });
      return;
    }

    // End lines
    if (by <= TOP || by >= BOT) {
      const edge = by <= TOP ? "top" : "bottom";
      const defendingTeam = edge === "top" ? "them" : "us";
      this.ball.flying = false;
      this.ball.owner = null;
      if (carrier.side !== defendingTeam) {
        // Attacker ran it out → goal kick to defenders
        const cy = edge === "top" ? TOP + 40 : BOT - 40;
        this.setRestart({ type: "goalkick", team: defendingTeam, x: W / 2, y: cy });
      } else {
        // Defender ran it out → corner to attackers
        const atkTeam = defendingTeam === "us" ? "them" : "us";
        const cx = bx < W / 2 ? L + 18 : R - 18;
        const cy = edge === "top" ? TOP + 18 : BOT - 18;
        this.setRestart({ type: "corner", team: atkTeam, x: cx, y: cy });
      }
      return;
    }
  }

  // ---------- Restart handling ----------

  // Open the match (or a rep reset) on the scenario's configured restart if one
  // is set; otherwise the normal center kickoff. setRestart() applies the forced
  // type / team / fixed point. We pass a non-kickoff seed type so the override
  // (which deliberately skips kickoffs) actually fires.
  private openScenarioOrKickoff() {
    const setup = this.config.scenarioSetup;
    if (setup?.forcedRestart) {
      const team = setup.restartTeam ?? "us";
      // Seed at the fixed point if given, else a sensible default. For a throw-in
      // with no authored point, default to the LEFT sideline at mid-depth in our
      // build-up half. setRestart() normalizes type/team/point + sideline snap.
      // Default spot per restart type (an authored restartX/restartY wins).
      // Blues attack UP: our goal is at BOT, theirs at TOP.
      let dx: number, dy: number;
      switch (setup.forcedRestart) {
        case "goalkick": // edge of the taking team's own goal area (same as a natural goal kick)
          dx = W / 2; dy = team === "us" ? BOT - 40 : TOP + 40; break;
        case "corner": // the opponent's corner (left side by default)
          dx = L + 18; dy = team === "us" ? TOP + 18 : BOT - 18; break;
        case "kickoff":
          dx = W / 2; dy = H / 2; break;
        default: // throw-in: LEFT sideline at mid-depth in the taking team's build-up half
          dx = L + 18; dy = team === "us" ? H * 0.62 : H * 0.38;
      }
      const x = setup.restartX ?? dx;
      const y = setup.restartY ?? dy;
      this.setRestart({ type: setup.forcedRestart, team, x, y }, true);
    } else {
      this.setRestart({ type: "kickoff", team: "us", x: W / 2, y: H / 2 });
    }
  }

  // Rep-based scenario drilling: reset to a fresh configured restart WITHOUT
  // touching score/objective progress, so a scenario can run repeated reps
  // (throw-in → play → reset → throw-in …). Called by the lesson Scenario UI on
  // a successful rep or when the per-rep timer expires.
  resetRep() {
    if (!this.running) return;
    this.receivedInZone = false; // fresh rep → show the highlight box again
    this.carriedPast = false; this.carryHint = 0;
    this.ball.flying = false;
    this.ball.owner = null;
    this.ball.launchedBy = null;
    this.youHasBall = false;
    this.kickoffPositions();
    // openScenarioOrKickoff() → setRestart() sets the dead-ball "get set" pause
    // (incl. restartDelaySec). Do NOT zero it here, or reps would resume the ball
    // instantly with no time to reposition.
    this.openScenarioOrKickoff();
  }

  // `forceScenario` is true ONLY for the drill open/reset (openScenarioOrKickoff),
  // where a scenario's forcedRestart should shape the delivery so the drill loops
  // (e.g. "always restart with a throw-in"). A GENUINE out-of-bounds during play
  // (the ball actually crossing a line) calls setRestart WITHOUT it, so the real
  // restart type stands: a throw-in stays where it went out, a ball over your own
  // goal line is a corner to the other team — never coerced into the drill type.
  private setRestart(r: Restart, forceScenario = false) {
    // Authored start spots only apply to the drill's own restart (open/reset),
    // never to a genuine restart mid-play (a throw-in at the other end, etc.).
    this.drillRestart = forceScenario || !this.config.scenarioSetup?.forcedRestart;
    // Scenario override: force the configured restart type for the drill reset
    // only. Kickoffs (first whistle / post-goal) are always left alone.
    const setup = this.config.scenarioSetup;
    const forced = forceScenario ? setup?.forcedRestart : undefined;
    const hasFixedPoint = forced && setup?.restartX != null && setup?.restartY != null;
    if (forced && r.type !== "kickoff" && forced !== r.type) {
      r = { ...r, type: forced };
      if (setup?.restartTeam) r.team = setup.restartTeam;
      // With NO authored point, a throw-in defaults to a SIDELINE (you can't
      // throw from mid-pitch). When a point IS set, the author wins (below) and
      // we don't snap — the ball starts exactly where it was placed.
      if (forced === "throwin" && !hasFixedPoint) r.x = r.x < W / 2 ? L + 18 : R - 18;
    }
    // Fixed restart point (Scenario authoring): take it EXACTLY from here every
    // time — no sideline snap, so the ball starts where the marker was dropped.
    if (hasFixedPoint) {
      r = { ...r, x: clamp(setup!.restartX!, L, R), y: clamp(setup!.restartY!, TOP, BOT) };
    }
    this.gstate = "dead";
    this.restart = r;
    this.offsideFlagged = null;
    // Dead-ball "get set" pause (ticks 1/frame @ 60fps). A scenario can set an
    // explicit restartDelaySec so the player has time to move into position
    // before the ball is taken; otherwise use the defaults.
    const delaySec = setup?.restartDelaySec;
    this.deadTimer = delaySec != null && r.type !== "kickoff"
      ? Math.round(delaySec * 60)
      : (r.type === "kickoff" ? 120 : Math.round(70 / this.PACE));
    // "enter-zone" start trigger: hold the ball until YOU step into the receive
    // zone, rather than firing on the timer. Only armed for non-kickoff restarts
    // that have a receiveInZone objective to watch. The deadTimer above still runs
    // as a SAFETY CAP — but stretched to at least ~12s so you have time to move in
    // (without it, a short get-set value would reset the rep before you arrive).
    const wantZoneStart = setup?.startTrigger === "enter-zone"
      && r.type !== "kickoff"
      && (this.config.objective?.type === "receiveInZone" || !!setup?.startZone);
    this.waitingForZoneStart = !!wantZoneStart;
    if (wantZoneStart) this.deadTimer = Math.max(this.deadTimer, 12 * 60);
    this.youHasBall = false;
    this.ball.flying = false;
    this.ball.owner = null;
    this.ball.x = r.x;
    this.ball.y = r.y;
    this.poss = r.team;
    // Clear any leftover restart-hold so a new dead ball never freezes a stale
    // taker from the previous play/rep.
    for (const p of [...this.teamUs, ...this.teamThem]) p.restartHoldTimer = 0;
    this.emitActionUpdate();

    const labels: Record<string, string> = {
      kickoff: "Kick off", throwin: "Throw-in",
      goalkick: "Goal kick", corner: "Corner", goal: "GOAL!", freekick: "Free kick",
    };
    this.emitPill(labels[r.type] || "Restart", r.team);

    // Pick the taker by restart type so the right player stands over the ball:
    //  • goal kick → the goalkeeper plays it out
    //  • corner    → the winger on the side the ball went out (lw on the left,
    //                rw on the right), falling back to the nearer teammate
    //  • everything else → the nearest teammate to the spot
    let taker: Player | null;
    const takerRole = this.config.scenarioSetup?.restartTaker;
    if (r.type === "goalkick" && takerRole && r.team === "us" && this.teammateByRole("us", takerRole)) {
      taker = this.teammateByRole("us", takerRole);
    } else if (r.type === "goalkick") {
      taker = (r.team === "us" ? this.gkUs : this.gkThem) ?? this.nearestTeammateTo(r.team, r.x, r.y, true);
    } else if (r.type === "freekick") {
      // Free kick (offside): in the kicking team's defensive third the keeper
      // takes it; otherwise the player whose STARTING position is nearest the spot.
      const ownGoalY = r.team === "us" ? BOT : TOP;
      const gkT = r.team === "us" ? this.gkUs : this.gkThem;
      if (Math.abs(r.y - ownGoalY) < (BOT - TOP) / 3 && gkT) taker = gkT;
      else {
        const team = (r.team === "us" ? this.teamUs : this.teamThem).filter((p) => !p.gk);
        taker = team.sort((a, b) => dist(this.homeXY(a.side, a.home), r) - dist(this.homeXY(b.side, b.home), r))[0] ?? null;
      }
    } else if (r.type === "corner" || r.type === "throwin") {
      // The winger on the side the ball is at takes corners AND throw-ins: a left
      // (low-x) restart goes to the LW, a right (high-x) restart to the RW. Falls
      // back to the nearest teammate if that winger isn't on the pitch.
      // Left/right from the TEAM's point of view: Blues attack up the screen
      // (their left = screen left); Reds attack down (their left = screen right).
      const onTeamsLeft = r.team === "us" ? r.x < W / 2 : r.x > W / 2;
      const wingRole = onTeamsLeft ? "lw" : "rw";
      taker = this.teammateByRole(r.team, wingRole) ?? this.nearestTeammateTo(r.team, r.x, r.y, true);
    } else {
      taker = this.nearestTeammateTo(r.team, r.x, r.y, true);
    }
    r.taker = taker || undefined;
    if (taker) {
      taker.x = clamp(r.x, L, R);
      taker.y = clamp(r.y, TOP, BOT);
    }

    // Move teammates to space for the restart
    this.positionForRestart(r);
    // Hard reset: everyone stands still in their new spot — no momentum, old
    // targets, freezes or half-finished runs carried over from open play.
    for (const p of [...this.teamUs, ...this.teamThem]) {
      this.stopMotion(p);
      p.frozenTimer = 0; p.backoff = 0; p.escapeTimer = 0; p.evadeTimer = 0;
      p.tgx = p.x; p.tgy = p.y;
    }

    this.coachRestart(r);
    this.emit({ type: "stateChange", state: "dead" });
  }

  // Position teammates intelligently for restarts — find open space to receive
  private positionForRestart(r: Restart) {
    const team = r.team === "us" ? this.teamUs : this.teamThem;
    const enemies = r.team === "us" ? this.teamThem : this.teamUs;
    const oppTeamArr = r.team === "us" ? this.opps : this.mates;
    const dir = this.attackDir(r.team);

    // === GOALKICK: position OPPOSITION first (using setup rotations) ===
    if (r.type === "goalkick") {
      this.positionOppositionForGoalkick(r.team, oppTeamArr);
    }

    const gkSide = r.type === "goalkick" ? (this.goalkickSquareFlip = -this.goalkickSquareFlip) : 1;
    for (const p of team) {
      if (p.gk || p === r.taker) continue;

      // Authored start position wins over the restart-type repositioning below,
      // so a player you placed (e.g. the #10 pushed up to press) stays put on
      // every restart/rep instead of being dragged back to its formation spot.
      const authored = this.startPosFor(p);
      if (authored) { p.x = authored.x; p.y = authored.y; continue; }

      if (r.type === "freekick") {
        // Free kick: everyone resets to their slot relative to the ball.
        const t = this.shapeTarget(p, true, r.x, r.y);
        p.x = t.x; p.y = t.y;
        continue;
      }

      if (r.type === "goalkick" && (this.config.format === "7v7" || this.config.format === "9v9" || this.config.format === "11v11")) {
        // 7v7: everyone (you included) lines up in the 2-3-1 the lesson boards
        // show (the formation home spots), and plays out from there. findOpenSpace
        // scattered them (a winger in the keeper's corner, the #3 behind the ball).
        // 9v9 / 11v11 (no build-out line): the center pair taking the goal kick
        // start close to the keeper, just inside the box and flat, so the first
        // pass is short and safe.
        const rk = this.roleKeyOf(p);
        const pair: Record<string, number> = { lcb: 0.37, rcb: 0.63, cbl: 0.37, cbr: 0.63 };
        if (p.side === r.team && this.config.format !== "7v7" && rk in pair) {
          const s = this.homeXY(p.side, { fx: pair[rk], fy: 0.07 });
          p.x = s.x; p.y = s.y;
          continue;
        }
        const h = this.homeXY(p.side, p.home);
        p.x = h.x; p.y = h.y;
        continue;
      }
      if (r.type === "goalkick") {
        // 5v5: play out of the back in the coached shape (the "twist"): the #6
        // opens to one side, level with the keeper; the far winger drops to the
        // other side of the keeper; the near winger holds the width high; the
        // #10 slides across to finish the square. The side alternates.
        const sq = !p.isUser ? this.goalkickSquareSpot(p, team, r.team, gkSide) : null;
        if (sq) { p.x = sq.x; p.y = sq.y; continue; }
        // Otherwise: spread wide and find space to play out from the back
        const bestSpot = this.findOpenSpace(p, r.x, r.y, enemies, r.team);
        p.x = bestSpot.x;
        p.y = bestSpot.y;
      } else if (r.type === "throwin" || r.type === "corner") {
        const spot = this.setPieceSpot(p, r, dir);
        p.x = spot.x;
        p.y = spot.y;
      } else {
        // Kickoff: go to home positions
        const h = this.homeXY(p.side, p.home);
        p.x = h.x;
        p.y = h.y;
      }
    }

    // The defending team gets set positions too (goal kicks already placed the
    // opposition from the goal-kick setups above).
    if (r.type === "corner") this.positionDefendersForRestart(r);
    // Throw-ins and free kicks: the defending team resets to its compact,
    // goal-side block around the ball (a hard reset, not chasing their man).
    if (r.type === "throwin" || r.type === "freekick") {
      const defs = (r.team === "us" ? this.teamThem : this.teamUs).filter((p) => !p.gk);
      for (const d of defs) {
        const authored = this.startPosFor(d);
        const t = authored ?? this.shapeTarget(d, false, r.x, r.y);
        d.x = t.x; d.y = t.y;
      }
    }
    if (r.type === "goalkick") this.keepOutOfBoxForGoalkick(r);
    this.enforceRestartSpacing(r);
  }

  // Where a player on the team TAKING a throw-in / corner stands, by role.
  // `in` points from the touchline/corner toward the middle of the pitch;
  // `dir` is the team's attacking direction (+y for Reds, -y for Blues).
  private setPieceSpot(p: Player, r: Restart, dir: number): Position {
    const role = this.roleKeyOf(p);
    const inward = r.x < W / 2 ? 1 : -1;
    const h = this.homeXY(p.side, p.home);
    const onTeamsLeft = (x: number) => (r.team === "us" ? x < W / 2 : x > W / 2);
    const sameSideAsBall = onTeamsLeft(h.x) === onTeamsLeft(r.x);
    const isWinger = role === "lw" || role === "rw";

    if (r.type === "throwin") {
      // 11v11 full-backs: the near one gives a short option behind the throw, the far one tucks in.
      if (role === "lfb" || role === "rfb") return sameSideAsBall ? { x: r.x + inward * 45, y: r.y - dir * 45 } : { x: h.x + (W / 2 - h.x) * 0.3, y: h.y };
      // 9v9 #8 / #10: the near one comes inside as a second short option, the far one holds.
      if (role === "lcm" || role === "rcm") return sameSideAsBall ? { x: r.x + inward * 120, y: r.y + dir * 20 } : { x: h.x, y: r.y + dir * 25 };
      // #10 / attacking mid / striker: shows UP the line, a pass down the touchline.
      if (role === "fwd" || role === "am" || role === "st") return { x: r.x + inward * 70, y: r.y + dir * 95 };
      // #6: comes inside and slightly BACK — the safe angled option.
      if (role === "hold") return { x: r.x + inward * 165, y: r.y - dir * 35 };
      // Winger on the far side: holds the width on their own flank, level-ish.
      if (isWinger && !sameSideAsBall) return { x: h.x, y: r.y + dir * 45 };
      // Near-side winger who isn't throwing: short, straight down the line.
      if (isWinger) return { x: r.x + inward * 40, y: r.y + dir * 55 };
      // Centre backs (7v7): hold the back line, shifted toward the ball.
      return { x: h.x + (r.x - h.x) * 0.25, y: h.y };
    }

    // Corner. goalY = the goal being attacked; k px "out" from the goal line.
    const goalY = r.team === "us" ? TOP : BOT;
    const out = (k: number) => goalY - dir * k;
    const farPost = inward > 0 ? GX1 : GX0;
    // Other winger: just outside the far post, at the edge of the six.
    if (isWinger) return { x: farPost + inward * 22, y: out(58) };
    // 9v9 #8 / #10: near one attacks the near post area, far one the top of the box.
    if (role === "lcm" || role === "rcm") return sameSideAsBall ? { x: W / 2 + inward * 30, y: out(BOX_H - 10) } : { x: W / 2 + inward * BOX_HALF_W * 0.5, y: out(BOX_H + 30) };
    // #10 / attacking mid / striker: central at the edge of the box, ready to attack it.
    if (role === "fwd" || role === "am" || role === "st") return { x: W / 2 - inward * 18, y: out(BOX_H + 6) };
    // #6 (the free player): top of the box on the near side — short option,
    // cut-back target, and first to any clearance.
    if (role === "hold") return { x: W / 2 - inward * BOX_HALF_W * 0.7, y: out(BOX_H + 40) };
    // Centre backs (7v7): stay back around halfway as cover.
    return { x: h.x, y: clamp(H / 2 - dir * 30, TOP + 20, BOT - 20) };
  }

  // Defending shape for throw-ins and corners: mark the attackers goal-side.
  private positionDefendersForRestart(r: Restart) {
    const defSide: "us" | "them" = r.team === "us" ? "them" : "us";
    const defenders = (defSide === "us" ? this.teamUs : this.teamThem).filter((p) => !p.gk);
    const attackers = (r.team === "us" ? this.teamUs : this.teamThem).filter((p) => !p.gk && p !== r.taker);
    const ownGoalY = defSide === "us" ? BOT : TOP;
    const towardOwnGoal = defSide === "us" ? 1 : -1;
    // Authored start spots win: those defenders go there and don't take a marking job.
    const free = defenders.filter((d) => {
      const authored = this.startPosFor(d);
      if (authored) { d.x = authored.x; d.y = authored.y; return false; }
      return true;
    });
    // Most dangerous attackers first (closest to the defenders' goal).
    const threats = [...attackers].sort((a, b) => Math.abs(a.y - ownGoalY) - Math.abs(b.y - ownGoalY));

    if (r.type === "corner") {
      // One defender guards the near post.
      const nearPostX = r.x < W / 2 ? GX0 + 10 : GX1 - 10;
      free.sort((a, b) => Math.hypot(a.x - nearPostX, a.y - ownGoalY) - Math.hypot(b.x - nearPostX, b.y - ownGoalY));
      const post = free.shift();
      if (post) { post.x = nearPostX; post.y = ownGoalY - towardOwnGoal * 22; }
    }
    // Everyone else marks an attacker: goal-side and slightly toward the middle.
    for (const a of threats) {
      if (!free.length) break;
      free.sort((p, q) => dist(p, a) - dist(q, a));
      const d = free.shift()!;
      const markGap = r.type === "corner" ? 14 : 20;
      d.x = clamp(a.x + (W / 2 - a.x) * 0.08, L + 10, R - 10);
      d.y = clamp(a.y + towardOwnGoal * markGap, TOP + 8, BOT - 8);
    }
    // Spare defenders hold the edge of the box (corner) or their home shape.
    for (const d of free) {
      if (r.type === "corner") {
        d.x = clamp(W / 2 + rand(-BOX_HALF_W * 0.6, BOX_HALF_W * 0.6), L + 20, R - 20);
        d.y = ownGoalY - towardOwnGoal * (BOX_H + 30);
      } else {
        const h = this.homeXY(d.side, d.home);
        d.x = h.x + (r.x - h.x) * 0.25;
        d.y = h.y;
      }
    }
  }

  // Goal kicks: the other team waits outside the penalty box.
  private keepOutOfBoxForGoalkick(r: Restart) {
    const opp = (r.team === "us" ? this.teamThem : this.teamUs).filter((p) => !p.gk);
    const goalY = r.team === "us" ? BOT : TOP;
    for (const p of opp) {
      const inBoxX = Math.abs(p.x - W / 2) < BOX_HALF_W + 12;
      const depth = Math.abs(p.y - goalY);
      if (inBoxX && depth < BOX_H + 24) p.y = goalY + (r.team === "us" ? -1 : 1) * (BOX_H + 24);
    }
  }

  // Nobody crowds the ball at a restart: opponents stay at least ~50px away,
  // team-mates (other than the taker) at least ~30px, all inside the pitch.
  private enforceRestartSpacing(r: Restart) {
    for (const p of [...this.teamUs, ...this.teamThem]) {
      if (p === r.taker || p.gk) continue;
      const minD = p.side === r.team ? 30 : 50;
      const dx = p.x - r.x, dy = p.y - r.y;
      const d = Math.hypot(dx, dy);
      if (d < minD) {
        const ang = d > 0.5 ? Math.atan2(dy, dx) : Math.atan2(H / 2 - r.y, W / 2 - r.x);
        p.x = r.x + Math.cos(ang) * minD;
        p.y = r.y + Math.sin(ang) * minD;
      }
      p.x = clamp(p.x, L + 8, R - 8);
      p.y = clamp(p.y, TOP + 8, BOT - 8);
    }
  }

  // Find the best open pocket of space for a player near a reference point
  private findOpenSpace(p: Player, refX: number, refY: number, enemies: Player[], side: "us" | "them"): Position {
    const dir = this.attackDir(side);
    const h = this.homeXY(p.side, p.home);
    let bestSpot = { x: h.x, y: h.y };
    let bestScore = -1;

    const bounds = ROLE_BOUNDS[p.home.role] || { fyMin: 0.1, fyMax: 0.9 };
    const effFx = p.side === "them" ? 1 - p.home.fx : p.home.fx;
    for (let i = 0; i < 12; i++) {
      const fx = clamp(effFx + rand(-0.2, 0.2), 0.08, 0.92);
      const fy = clamp(rand(bounds.fyMin, bounds.fyMax), bounds.fyMin, bounds.fyMax);
      const cx = L + (R - L) * fx;
      const cy = depthToY(side, fy);

      let minEnemyDist = 1e9;
      for (const e of enemies) {
        const dd = Math.hypot(cx - e.x, cy - e.y);
        if (dd < minEnemyDist) minEnemyDist = dd;
      }
      const openness = clamp(minEnemyDist / 120, 0, 1);

      const distFromRef = Math.hypot(cx - refX, cy - refY);
      const reachable = clamp(1 - distFromRef / (H * 0.6), 0, 1);

      const laneFit = clamp(1 - Math.abs(fx - effFx) * 3, 0, 1);

      const score = openness * 0.5 + reachable * 0.3 + laneFit * 0.2;
      if (score > bestScore) {
        bestScore = score;
        bestSpot = { x: cx, y: cy };
      }
    }
    return bestSpot;
  }

  // Position the opposition for a goalkick — rotate through preset setups
  // Which side (screen x: +1 right, -1 left) the #6 opens to on the next goal kick.
  private goalkickSquareFlip = Math.random() < 0.5 ? 1 : -1;

  // 5v5 goal-kick "square" (see positionForRestart). Null when the team isn't the
  // standard 5v5 numbering (#6, #7, #10, #11), so other formats keep their logic.
  private goalkickSquareSpot(p: Player, team: Player[], side: "us" | "them", S: number): Position | null {
    const outfield = team.filter((q) => !q.gk);
    const nums = new Set(outfield.map((q) => q.number));
    if (outfield.length !== 4 || ![6, 7, 10, 11].every((n) => nums.has(n))) return null;
    const fxOf = (q: Player) => (side === "them" ? 1 - q.home.fx : q.home.fx); // screen-x fraction of their lane
    const at = (fx: number, depth: number): Position => ({ x: L + (R - L) * clamp(fx, 0.06, 0.94), y: depthToY(side, depth) });
    const wingers = outfield.filter((q) => q.number === 7 || q.number === 11);
    // Near winger = the one whose lane is on the side the #6 opens to.
    const near = wingers.reduce((a, b) => ((fxOf(a) - 0.5) * S >= (fxOf(b) - 0.5) * S ? a : b));
    if (p.number === 6) return at(0.5 + S * 0.27, 0.04);            // OPEN + FLAT: beside the box, level with the keeper
    if (p.number === 10) return at(0.5 - S * 0.17, 0.40);           // slides across to finish the square
    if (p === near) return at(0.5 + S * 0.42, 0.44);                // holds the width, high
    if (p.number === 7 || p.number === 11) return at(0.5 - S * 0.30, 0.06); // far winger drops to the other side of the keeper
    return null;
  }

  private positionOppositionForGoalkick(goalkickTeam: "us" | "them", oppPlayers: Player[]) {
    const oppSide = goalkickTeam === "us" ? "them" : "us";
    const setup = GOALKICK_SETUPS[this.goalkickSetupIdx % GOALKICK_SETUPS.length];
    this.goalkickSetupIdx++;

    // Buildout line: opponents must stay behind it
    // If "us" has the goalkick (ball at BOT), opponents must be above THIRD_2_Y
    // If "them" has the goalkick (ball at TOP), opponents must be below THIRD_1_Y
    const buildoutY = goalkickTeam === "us" ? THIRD_2_Y : THIRD_1_Y;

    for (const opp of oppPlayers) {
      if (opp.gk || opp === this.you) continue;

      // Authored start position (Scenario editor) wins over the preset rotation,
      // so the reds start every rep exactly where the coach placed them. The
      // build-out line is still a rule, so it still clamps them behind it.
      const authored = this.startPosFor(opp);
      if (authored) {
        opp.x = authored.x;
        opp.y = !this.showBuildoutLines ? authored.y
          : goalkickTeam === "us" ? Math.min(authored.y, buildoutY - 10) : Math.max(authored.y, buildoutY + 10);
        continue;
      }

      const t = this.oppGoalkickSpot(opp, goalkickTeam, setup);
      opp.x = t.x; opp.y = t.y;
    }
  }

  // Goal-kick pressing spot for an opponent of `goalkickTeam` (clamped behind the
  // build-out line when it's on).
  private oppGoalkickSpot(opp: Player, goalkickTeam: "us" | "them", setup: GoalkickSetupDef): Position {
    const oppSide = goalkickTeam === "us" ? "them" : "us";
    const buildoutY = goalkickTeam === "us" ? THIRD_2_Y : THIRD_1_Y;
    // 7v7: the pressing team waits in its own 2-3-1 (formation home, mirrored
    // for the reds), held behind the build-out line. The setups below are 5v5
    // shapes: they put the 7v7 #6/#10 off-centre and the wingers on the wrong flank.
    if (this.config.format === "7v7" || this.config.format === "9v9" || this.config.format === "11v11") {
      const h = this.homeXY(oppSide, opp.home);
      const y = !this.showBuildoutLines ? h.y
        : goalkickTeam === "us" ? Math.min(h.y, buildoutY - 10) : Math.max(h.y, buildoutY + 10);
      return { x: h.x, y };
    }
    const behind = (y: number) => !this.showBuildoutLines ? clamp(y, TOP + 10, BOT - 10)
      : goalkickTeam === "us" ? clamp(y, TOP + 10, buildoutY - 10) : clamp(y, buildoutY + 10, BOT - 10);
    // The setups are written for the 5v5 roles (hold/fwd/lw/rw); alias the central
    // attacker so 7v7's "am" reuses the "fwd" slot; center backs fall to home.
    const oppKey = opp.id.replace("us-", "").replace("them-", "");
    const aliasRole = (sp: string) =>
      opp.home.role === sp || oppKey === sp ||
      (sp === "fwd" && (oppKey === "am" || opp.home.role === "am"));
    const match = setup.positions.find(sp => aliasRole(sp.role))
      || setup.positions.find(sp => opp.id.includes(sp.role));
    if (match) {
      return { x: clamp(L + (R - L) * match.fx, L + 20, R - 20), y: behind(depthToY(oppSide, match.fy)) };
    }
    const h = this.homeXY(oppSide, opp.home);
    return { x: h.x, y: behind(h.y) };
  }

  private resumeFromRestart() {
    this.gstate = "live";
    const type = this.restart?.type;
    const taker = this.restart?.taker ?? (this.poss === "us" ? this.mates[0] : this.opps[0]);
    this.giveBall(taker, true);
    this.passCooldown = Math.round(30 / Math.max(0.5, this.PACE));
    this.emitPill(this.poss === "us" ? "Your ball" : "Reds attacking", this.poss);
    this.restart = null;
    this.emit({ type: "stateChange", state: "live" });

    // After a throw-in / kick-in, the thrower plays the ball FROM where they took
    // it — hold their spot briefly so they don't flash back inside to formation
    // the instant the ball is live. (Goal kicks/corners have their own shape.)
    if (taker && taker !== this.you && type === "throwin") {
      taker.restartHoldTimer = 90; // ~1.5s — play it in, then rejoin from here
    }
    this.offsideExemptTaker = taker && (type === "throwin" || type === "goalkick" || type === "corner") ? taker : null;
    // Restarts are played with a pass: if YOU take it, you can aim but not dribble off.
    this.mustPassYou = taker === this.you && type !== "kickoff";
    this.youTakingGoalKick = taker === this.you && type === "goalkick" && taker.side === "us";
    // Defender-started goal kick (restartTo "gk"): the keeper looks to play it
    // back out to YOU once you've got free (see moveGK).
    this.gkFeedYou = type === "goalkick" && this.config.scenarioSetup?.restartTo === "gk" && taker?.side === "us" &&
      ["lcb", "rcb", "cbl", "cbr", "lfb", "rfb"].includes(this.roleKeyOf(this.you));

    // Restarts begin with a PASS, not a dribble — corners, goal kicks and
    // kickoffs all play a first ball to a teammate. We skip the auto-pass only
    // when the HUMAN is the taker, so they make the pass themselves (they keep
    // the ball and choose). The AI taker delivers to the type-appropriate
    // receiver below.
    if (taker && taker !== this.you) {
      const target = this.restartReceiver(taker, type);
      if (target && target !== taker) this.doPass(taker, target);
      const feedRole = this.config.scenarioSetup?.restartTo;
      this.feedFrom = feedRole && target && target !== this.you && this.roleKeyOf(target) === feedRole ? target : null;
      // Switch through the keeper: that receiver plays it back to the keeper instead.
      this.viaGkFrom = this.feedFrom && this.config.scenarioSetup?.switchVia === "gk" ? this.feedFrom : null;
      if (this.viaGkFrom) this.feedFrom = null;
      this.feedWait = 0;
    }
  }

  // Who an AI-taken restart should be played to:
  //  • a scenario objective's named receiver role always wins (drill intent)
  //  • kickoff  → pass back to the #6 (hold) to start the build-up
  //  • goalkick → the most open outfield teammate (play out from the back)
  //  • corner   → the striker (fwd) attacking the goal, else the supporting #6
  //  • throw-in / other → the most open teammate
  // Returns null when there's no sensible target (taker keeps it).
  private restartReceiver(taker: Player, type?: Restart["type"]): Player | null {
    const team = taker.side === "us" ? this.teamUs : this.teamThem;

    // Scenario-named receiver (e.g. "#6 receives in the zone") takes precedence.
    const objCfg = this.config.objective as { role?: string; fromRole?: string } | undefined;
    const objRole = this.config.scenarioSetup?.restartTo ?? objCfg?.role ?? objCfg?.fromRole; // "#3 plays it to #11": serve the restart to #3
    if (objRole === "gk" && this.config.scenarioSetup?.restartTo === "gk") {
      const keeper = team.find((p) => p.gk && p !== taker);
      if (keeper) return keeper;
    }
    if (objRole) {
      const named = team.find((p) => p !== taker && !p.gk && this.roleKeyOf(p) === objRole);
      if (named) return named;
    }

    const byRole = (role: string) =>
      team.find((p) => p !== taker && this.roleKeyOf(p) === role) ?? null;
    const mostOpen = () => {
      let best: Player | null = null, bestAv = -Infinity;
      for (const p of team) {
        if (p === taker || p.gk) continue;
        const av = this.availability(p, taker);
        if (av > bestAv) { bestAv = av; best = p; }
      }
      return best;
    };

    if (type === "kickoff") return byRole("hold") ?? mostOpen();
    if (type === "corner") return byRole("fwd") ?? byRole("am") ?? byRole("hold") ?? mostOpen();
    if (type === "goalkick") return this.safestReceiver(taker, team) ?? mostOpen();
    // throwin, and anything else: play to the most open teammate.
    return mostOpen();
  }

  // Goal kicks: read where the pressers are (the human player above all) and
  // play AWAY from them. For each teammate: how much sooner the ball gets there
  // than the quickest presser could, whether the lane is clear, and how far the
  // human attacker is — the keeper never plays it into the side YOU are on.
  private safestReceiver(taker: Player, team: Player[]): Player | null {
    const enemies = this.enemiesOf(taker.side).filter((e) => !e.gk);
    let best: Player | null = null, bestSc = -Infinity;
    for (const p of team) {
      if (p === taker || p.gk) continue;
      const dBall = dist(p, taker);
      const tBall = dBall / 7;                                   // ~pass speed (px/frame)
      const tPress = Math.min(...enemies.map((e) => Math.hypot(e.x - p.x, e.y - p.y) / 2.4)); // ~sprint speed
      const margin = clamp((tPress - tBall) / 40, -1, 1);       // + = arrives well before any presser
      const lane = clamp(this.laneClear(p.x, p.y, taker.x, taker.y, p.side) / 30, 0, 1);
      const you = this.you && this.you.side !== taker.side ? Math.hypot(this.you.x - p.x, this.you.y - p.y) : 999;
      const awayFromYou = clamp(you / 400, 0, 1);               // 0 = right next to you
      const range = dBall > 380 ? -0.4 : 0;
      const sc = margin * 0.35 + lane * 0.25 + awayFromYou * 0.40 + range;
      if (sc > bestSc) { bestSc = sc; best = p; }
    }
    return best;
  }

  // ---------- Ball possession ----------

  private nearestTeammateTo(team: "us" | "them", x: number, y: number, outfieldOnly: boolean): Player | null {
    const arr = team === "us" ? this.teamUs : this.teamThem;
    let best: Player | null = null, d = 1e9;
    for (const p of arr) {
      if (outfieldOnly && p.gk) continue;
      const dd = Math.hypot(p.x - x, p.y - y);
      if (dd < d) { d = dd; best = p; }
    }
    return best;
  }

  // `fromRestart` skips the turnover-freeze (kickoffs, throw-ins, goal kicks
  // aren't "losing the ball" — nobody should be penalised on a restart).
  protected giveBall(p: Player, fromRestart = false): boolean {
    // A keeper who gathers a ball the OPPONENTS played (a save, a cross, a loose
    // ball) has it in their hands: nobody can tackle them until they release it.
    // A back-pass from a teammate is at their feet and can still be pressed.
    const handsFrom = this.ball.lastTouch;
    // Offside: an attacker who was offside when the ball was last played becomes
    // involved the moment they touch it. Anyone else touching it clears the flags.
    const flagged = this.offsideFlagged;
    this.offsideFlagged = null;
    if (!fromRestart && flagged?.has(p) && this.config.offside) {
      this.callOffside(p);
      return false;
    }
    // Who lost it: the current owner, or — when the ball is in flight (a pass or
    // shot nulls `owner` on launch) — whoever last kicked it. Without the
    // fallback, an interception or loose-ball pickup reaches here with
    // `owner === null` and the passer escapes the freeze. `launchedBy` is
    // consumed here so a settled ball doesn't keep pointing at a stale loser.
    const prev = this.ball.owner ?? this.ball.launchedBy ?? null;
    this.ball.launchedBy = null;
    // Turnover rule: whenever possession changes to the OTHER team during open
    // play, the player who lost it pauses before they can engage again. This is
    // the single chokepoint for every possession change (tackle, interception,
    // AND loose-ball pickup), so the freeze can't be bypassed.
    if (!fromRestart && prev && prev !== p && prev.side !== p.side && !prev.gk) {
      this.recentLoser = prev;
      this.recentLoserTimer = Math.round(TURNOVER_FREEZE / Math.max(0.5, this.PACE));
      prev.frozenTimer = TURNOVER_FREEZE;
      prev.backoff = Math.round((TURNOVER_FREEZE * 0.75) / Math.max(0.5, this.PACE));
    }

    // Carry-line / draw-in bookkeeping for the passCount objective (computed
    // from the passer BEFORE possession moves on).
    const passObj = this.config.objective?.type === "passCount" ? this.config.objective : null;
    const fromCarried = !!prev && prev === this.you && this.carriedPast;
    const fromNearestOpp = prev && prev === this.you && Number.isFinite(this.kickNearestOpp) ? this.kickNearestOpp
      : prev ? Math.min(...this.teamThem.filter(Boolean).map((q) => Math.hypot(q.x - prev.x, q.y - prev.y))) : Infinity;
    if (prev === this.you) this.kickNearestOpp = Infinity;
    if (passObj && prev && prev === this.you && p.side === prev.side && !fromRestart && (!passObj.fromRole || this.roleKeyOf(prev) === passObj.fromRole)) {
      if (passObj.carryLineY != null && !fromCarried) { this.carryHint = 150; this.carryHintText = "Dribble past the line first"; }
      else if (passObj.drawWithin != null && fromNearestOpp > passObj.drawWithin) { this.carryHint = 150; this.carryHintText = "Draw him in first"; }
    }
    // passCount: every new possession of yours needs a fresh carry. keepPossession:
    // the carry holds for the whole spell of team possession; a turnover resets it.
    if (passObj && p === this.you) this.carriedPast = false;
    if (this.config.objective?.type === "keepPossession" && (p.side !== "us" || fromRestart)) this.carriedPast = false;

    this.ball.owner = p;
    this.ball.inHands = !!p.gk && (fromRestart || handsFrom !== p.side);
    if (p.gk) {
      this.gkFromX = prev ? prev.x : this.ball.x;
      const catchHold = this.ball.inHands && !fromRestart;
      this.gkCatchHoldMax = catchHold ? GK_CATCH_HOLD : 0;
      this.gkCatchHold = this.gkCatchHoldMax;
    } else {
      this.gkCatchHoldMax = 0; this.gkCatchHold = 0;
    }
    this.ball.flying = false;
    this.ball.x = p.x;
    this.ball.y = p.y;
    this.poss = p.side;
    this.youHasBall = p === this.you;
    this.ball.lastTouch = p.side;
    // Possession-change event for the live Scenario objective tracker. Emitted
    // for every change incl. restarts; `sameTeam` (and not a restart) marks a
    // completed pass.
    this.emit({
      type: "possession",
      fromId: prev?.id ?? null,
      fromRole: prev ? this.roleKeyOf(prev) : null,
      toId: p.id,
      toRole: this.roleKeyOf(p),
      toSide: p.side,
      sameTeam: !!prev && prev.side === p.side,
      fromRestart,
      x: p.x,
      y: p.y,
      fromCarried,
      fromNearestOpp: Math.round(fromNearestOpp),
    });
    // Mirror the scenarioObjective receiveInZone check so the renderer can hide
    // the highlight box the moment the ball is received in it (by the objective's
    // role). Cleared on resetRep so each rep gets a fresh box.
    const obj = this.config.objective;
    if (obj && obj.type === "receiveInZone" && this.roleKeyOf(p) === obj.role && (!obj.fromRole || (prev && this.roleKeyOf(prev) === obj.fromRole))) {
      const z = obj.zone;
      if (p.x >= z.x && p.x <= z.x + z.w && p.y >= z.y && p.y <= z.y + z.h) {
        this.receivedInZone = true;
      }
    }
    this.emitActionUpdate();
    return true;
  }

  private winBall(p: Player) {
    this.offsideExemptTaker = null;
    const loser = this.ball.owner;
    this.emitCoach(
      p.side === "us"
        ? "Won it back! Now keep it and build an attack."
        : "Reds won the ball — get goal-side and defend!"
    );

    if (loser && loser !== p && !loser.gk) {
      // Push loser well clear so the carrier has space to dribble away.
      // (The turnover freeze itself is applied centrally in giveBall.)
      const pushAng = Math.atan2(loser.y - p.y, loser.x - p.x);
      loser.x = clamp(loser.x + Math.cos(pushAng) * 45, L, R);
      loser.y = clamp(loser.y + Math.sin(pushAng) * 45, TOP, BOT);
    }

    this.giveBall(p);
    this.stealImmunity = p.side === "us" ? this.defSkill.immunity : 90;
    this.passCooldown = Math.round(18 / Math.max(0.5, this.PACE));

    // Clean getaway: commit the new carrier to the single most open escape
    // lane for a short window. Decided ONCE, here — the per-frame carrier
    // logic would otherwise re-litigate the direction every tick inside the
    // post-tackle crowd and the steal turns into a stuck, twitchy scramble.
    if (p !== this.you && !p.gk) {
      p.escapeAng = this.bestEscapeAngle(p);
      p.escapeTimer = Math.round(42 / Math.max(0.5, this.PACE));
      p.carryTimer = 0;   // re-pick the carry lane once the escape settles
      p.evadeTimer = 0;
    }
    this.emitPill(p.side === "us" ? "Your ball" : "Reds attacking", p.side);
  }

  // Sample directions around a player who just won the ball and pick the most
  // open one, with a bias toward carrying at the attacking half — so the first
  // touch after a steal is a purposeful carry, not a retreat (unless retreat is
  // genuinely the only open lane).
  private bestEscapeAngle(p: Player): number {
    const en = this.enemiesOf(p.side);
    const goalY = p.side === "us" ? TOP : BOT;
    const goalAng = Math.atan2(goalY - p.y, W / 2 - p.x);
    let best = goalAng, bestScore = -1e9;
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const tx = clamp(p.x + Math.cos(ang) * 120, L + 20, R - 20);
      const ty = clamp(p.y + Math.sin(ang) * 120, TOP + 20, BOT - 20);
      let open = 1e9;
      for (const e of en) {
        if (e.gk || (e.frozenTimer && e.frozenTimer > 0)) continue;
        open = Math.min(open, segDist(e.x, e.y, p.x, p.y, tx, ty));
      }
      open = Math.min(open, 140);
      const fwd = Math.cos(ang - goalAng); // 1 = toward the attack, -1 = retreat
      const score = open + fwd * 36;
      if (score > bestScore) { bestScore = score; best = ang; }
    }
    return best;
  }

  // ---------- Scoring / availability ----------

  private enemiesOf(side: "us" | "them"): Player[] {
    return side === "us" ? this.teamThem : this.teamUs;
  }

  private nearestEnemy(x: number, y: number, side: "us" | "them"): number {
    const e = this.enemiesOf(side);
    let d = 1e9;
    for (const p of e) d = Math.min(d, Math.hypot(x - p.x, y - p.y));
    return d;
  }

  private laneClear(x: number, y: number, fx: number, fy: number, side: "us" | "them"): number {
    const e = this.enemiesOf(side);
    let d = 1e9;
    for (const p of e) {
      d = Math.min(d, segDist(p.x, p.y, fx, fy, x, y));
      // ...and where they'll be in a moment (a defender closing the lane down).
      if (p.vx || p.vy) d = Math.min(d, segDist(p.x + (p.vx ?? 0) * 12, p.y + (p.vy ?? 0) * 12, fx, fy, x, y));
    }
    return d;
  }

  private attackDir(side: "us" | "them"): number {
    return side === "us" ? -1 : 1;
  }

  // Defending roles, decided once per frame per team:
  //  • presser: the defender whose AREA the ball is in steps to it. If the ball
  //    isn't in anyone's area, the nearest one only contains (doesn't dive in).
  //  • cover:   the presser's nearest teammate, sitting behind them.
  // A loose ball: the nearest player goes and gets it.
  private pressMemo: Record<"us" | "them", Player | null> = { us: null, them: null };
  private containFrames: Record<"us" | "them", number> = { us: 0, them: 0 };
  // Danger mode targets (cut-off point / shot-block point) for this frame.
  private dangerPts = new Map<Player, { x: number; y: number }>();
  private defensiveRoles(arr: Player[], loose: boolean): { presser: Player | null; cover: Player | null; contain: boolean } {
    this.dangerPts.clear();
    const side = arr[0]?.side;
    const pool = arr.filter((p) => p !== this.you && !p.gk && !(p.frozenTimer && p.frozenTimer > 0));
    if (!side || !pool.length) return { presser: null, cover: null, contain: false };
    if (loose) return { presser: this.closestOutfieldToBall(arr), cover: null, contain: false };
    // Keeper has it in their hands: drop into shape, nobody presses.
    if (this.ball.owner?.gk && this.ball.inHands) return { presser: null, cover: null, contain: false };
    // DANGER: an attacker with the ball near our goal. Whoever can get between
    // them and the goal FIRST cuts them off (at a sprint); the next best blocks
    // the shot; there's no "containing" this close to goal.
    const c0 = this.ball.owner;
    if (c0 && !c0.gk && c0.side !== side) {
      const gy = side === "us" ? BOT : TOP;
      if (Math.hypot(c0.x - W / 2, c0.y - gy) < 230) {
        const cs = 3.05 * this.PACE, ds = 3.4 * this.PACE;
        const plans = pool.map((p) => {
          let best: { x: number; y: number; t: number } | null = null;
          for (let t = 0.12; t <= 0.92; t += 0.08) {
            const x = c0.x + (W / 2 - c0.x) * t, y = c0.y + (gy - c0.y) * t;
            const carrierT = Math.hypot(x - c0.x, y - c0.y) / cs;
            const defT = Math.hypot(x - p.x, y - p.y) / ds;
            if (defT <= carrierT * 1.05) { best = { x, y, t }; break; }
          }
          return { p, best: best ?? { x: c0.x + (W / 2 - c0.x) * 0.92, y: c0.y + (gy - c0.y) * 0.92, t: 9 } };
        }).sort((a, b) => a.best.t - b.best.t || dist(a.p, c0) - dist(b.p, c0));
        const presser = plans[0].p;
        this.dangerPts.set(presser, plans[0].best);
        const cover = plans[1]?.p ?? null;
        if (cover) {
          // Shot-blocker: halfway between the ball and the goal, shaded to the far post side.
          const t = 0.55;
          this.dangerPts.set(cover, { x: c0.x + (W / 2 - c0.x) * t - Math.sign(c0.x - W / 2) * 16, y: c0.y + (gy - c0.y) * t });
        }
        this.pressMemo[side] = presser;
        return { presser, cover, contain: false };
      }
    }
    const pc = this.pressureConfig;
    const stepR = 105 + (pc.pressRadius - 140) * 0.5; // how far out of their slot a defender will step
    const b = this.ball.owner ?? this.ball;
    // Scenario pressure level: only the named roles press (low pressure = their #10).
    const onlyRoles = side === "them" ? this.config.scenarioSetup?.pressRoles : undefined;
    if (onlyRoles?.length) {
      const pp = pool.filter((p) => onlyRoles.includes(this.roleKeyOf(p)));
      const presser = pp.sort((x, y) => dist(x, b) - dist(y, b))[0] ?? null;
      this.pressMemo[side] = presser;
      return { presser, cover: null, contain: false };
    }
    const inArea = pool
      .map((p) => ({ p, slotD: dist(this.shapeTarget(p, false), b), d: dist(p, b) }))
      .filter((c) => c.slotD < stepR)
      .sort((x, y) => x.d - y.d);
    let presser: Player | null = inArea[0]?.p ?? null;
    let contain = false;
    // Sticky: keep the current presser unless someone is clearly better placed.
    const prev = this.pressMemo[side];
    const prevC = inArea.find((c) => c.p === prev);
    if (prevC && presser && prevC.p !== presser && prevC.d < inArea[0].d + 25) presser = prevC.p;
    if (!presser) {
      presser = this.closestOutfieldToBall(arr);
      // Contain only for a moment: if the carrier dawdles (or runs at us), step in.
      this.containFrames[side]++;
      contain = this.containFrames[side] < 75;
    } else this.containFrames[side] = 0;
    this.pressMemo[side] = presser;
    let cover: Player | null = null, cd = 1e9;
    if (presser && !contain) {
      for (const p of pool) {
        if (p === presser) continue;
        const d = dist(p, presser);
        if (d < cd) { cd = d; cover = p; }
      }
      if (cd > 220) cover = null;
      // Beaten: the carrier has got goal-side of the presser. The cover (if it's
      // goal-side) steps in and the beaten defender becomes the one recovering.
      const c = this.ball.owner;
      if (c && cover) {
        const gy = side === "us" ? BOT : TOP;
        const gx = W / 2 - c.x, gyv = gy - c.y, gl = Math.hypot(gx, gyv) || 1;
        const along = (p: Player) => ((p.x - c.x) * gx + (p.y - c.y) * gyv) / gl; // >0 = between carrier and goal
        if (along(presser) < -6 && along(cover) > 10) {
          [presser, cover] = [cover, presser];
          this.pressMemo[side] = presser;
        }
      }
    }
    return { presser, cover, contain };
  }

  // ---------- Team shape ----------
  // Every off-ball player owns a SLOT that slides with the ball as one block,
  // like a coached team: the block shifts across toward the ball side and up or
  // down the pitch with it; it's wide and stretched when attacking, narrow and
  // compact when defending. Role patterns on top: the #6 stays behind the ball,
  // the #10 / striker stays ahead of it, wingers keep their lane, and nobody
  // defending (except the forward) is caught ahead of the ball.
  // `refX/refY` default to the ball; restarts pass the restart spot.
  shapeTarget(m: Player, attacking: boolean, refX = this.ball.x, refY = this.ball.y): Position {
    const side = m.side;
    const h = m.home;
    const role = h.role;
    const screenBs = clamp((refX - L) / (R - L), 0, 1);
    const bs = side === "them" ? 1 - screenBs : screenBs;                      // ball side, team POV (0 = left)
    const bd = clamp(side === "us" ? (BOT - refY) / (BOT - TOP) : (refY - TOP) / (BOT - TOP), 0, 1); // ball depth (0 = own goal)

    // Scenario possession shape (our team, ball in our third): short support angles.
    if (attacking && side === "us" && bd < 0.36 && this.config.scenarioSetup?.possessionShape) {
      const k = this.roleKeyOf(m);
      const nearSide = (k === "lw" && bs < 0.5) || (k === "rw" && bs >= 0.5);
      let pfx: number | null = null, pfy = 0;
      if (k === "lcb" || k === "rcb") { pfx = k === "lcb" ? 0.14 : 0.86; pfy = clamp(bd + 0.04, 0.09, 0.22); }
      else if (k === "hold") { pfx = clamp(0.5 + (bs - 0.5) * 0.45, 0.34, 0.66); pfy = clamp(bd + 0.14, 0.2, 0.36); }
      else if (k === "lw" || k === "rw") { pfx = k === "lw" ? 0.07 : 0.93; pfy = nearSide ? clamp(bd + 0.17, 0.22, 0.4) : 0.3; }
      else if (k === "am" || k === "fwd") { pfx = clamp(0.5 + (bs - 0.5) * 0.3, 0.36, 0.64); pfy = 0.4; }
      if (pfx !== null) return { x: L + (R - L) * pfx, y: depthToY("us", pfy) };
    }

    // Lateral: slide toward the ball, then set the block's width.
    let fx = h.fx + (bs - 0.5) * (attacking ? 0.26 : 0.4);
    fx = 0.5 + (fx - 0.5) * (attacking ? 1.08 : 0.74);

    // Vertical: the block moves with the ball; lines spread in attack, squeeze in defense.
    const ANCHOR = 0.4;
    let fy = ANCHOR + (h.fy - ANCHOR) * (attacking ? 1.2 : 0.7) + (bd - 0.45) * (attacking ? 0.55 : 0.5);

    if (attacking) {
      if (role === "hold" || role === "def") fy = Math.min(fy, bd - 0.07);   // support from behind the ball
      if (role === "fwd" || role === "am") fy = Math.max(fy, bd + 0.06);     // stay ahead, pin the back line
    } else {
      if (role === "fwd") fy = Math.max(fy, Math.min(bd + 0.04, 0.62));      // first line of the press
      else if (role === "wide") fy = Math.min(fy, bd + 0.03);
      else fy = Math.min(fy, bd - 0.05);                                      // goal-side of the ball
    }

    if (role === "wide") {
      const isLeft = h.fx < 0.5;
      const wb = isLeft ? this.wingerBounds.lw : this.wingerBounds.rw;
      // Attacking wingers hold the touchline lane; defending they tuck in a touch.
      fx = attacking ? clamp(isLeft ? Math.min(fx, h.fx + 0.04) : Math.max(fx, h.fx - 0.04), wb.min, wb.max)
                     : clamp(fx, wb.min, Math.min(wb.max, isLeft ? 0.42 : wb.max));
    }
    const rb = ROLE_BOUNDS[role];
    if (rb) fy = clamp(fy, rb.fyMin, rb.fyMax);
    fy = clamp(fy, 0.05, 0.95);
    fx = clamp(fx, 0.04, 0.96);

    const sx = side === "them" ? 1 - fx : fx;
    return { x: clamp(L + (R - L) * sx, L + 14, R - 14), y: clamp(depthToY(side, fy), TOP + 14, BOT - 14) };
  }

  // ---------- Offside ----------
  /** y of the second-to-last defender (GK included) facing `attSide`'s attack. */
  private secondLastDefenderY(attSide: "us" | "them"): number | null {
    const defs = attSide === "us" ? this.teamThem : this.teamUs;
    if (defs.length < 2) return null;
    // Blues attack up (toward TOP): the "last" defenders have the smallest y.
    const ys = defs.map((p) => p.y).sort((a, b) => (attSide === "us" ? a - b : b - a));
    return ys[1];
  }

  /** Where the drawn offside line sits: level with the second-to-last defender, never in the attackers' own half. */
  get offsideLineY(): number | null {
    if (!this.config.offside || this.config.offsideLine === false) return null;
    const y = this.secondLastDefenderY(this.poss);
    if (y == null) return null;
    // If the ball is past the defenders, the line is level with the ball.
    return this.poss === "us" ? Math.min(y, this.ball.y, H / 2) : Math.max(y, this.ball.y, H / 2);
  }

  /** In an offside position when a pass is played: in the opponents' half, ahead of the ball AND of the second-to-last defender. */
  private isOffsidePosition(p: Player, passer: Player): boolean {
    if (!this.config.offside || p.side !== passer.side || p.gk) return false;
    const line = this.secondLastDefenderY(p.side);
    if (line == null) return false;
    const TOL = 4; // level is onside
    return p.side === "us"
      ? p.y < H / 2 && p.y < line - TOL && p.y < passer.y - TOL
      : p.y > H / 2 && p.y > line + TOL && p.y > passer.y + TOL;
  }

  /** Clamp an attacker's target so it stays level with the line (or the ball). */
  private onsideY(p: Player, ty: number): number {
    const line = this.secondLastDefenderY(p.side);
    if (line == null) return ty;
    const M = 10; // hold the line a step onside
    if (p.side === "us") return Math.max(ty, Math.min(line, this.ball.y, H / 2) + M);
    return Math.min(ty, Math.max(line, this.ball.y, H / 2) - M);
  }

  private callOffside(p: Player) {
    this.offsideFlagged = null;
    const defending: "us" | "them" = p.side === "us" ? "them" : "us";
    this.ball.flying = false;
    this.ball.onArrive = null;
    this.setRestart({ type: "freekick", team: defending, x: clamp(p.x, L + 10, R - 10), y: clamp(p.y, TOP + 10, BOT - 10) });
    this.emitPill("Offside!", defending);
    this.emitCoach(p === this.you
      ? "Offside! You were past the last defender when the pass was played. Stay level with the yellow line, then time your run."
      : p.side === "us"
        ? "Offside — our player was too far forward when the pass was played. Free kick to Reds."
        : "Reds were caught offside. Free kick to you!");
  }

  private availability(p: { x: number; y: number; side: "us" | "them"; gk?: boolean }, from: Position & { side?: string }): number {
    if (p.gk) {
      const lane = clamp(this.laneClear(p.x, p.y, from.x, from.y, p.side) / 26, 0, 1);
      const d = dist(p, from);
      const range = d < 55 ? d / 55 : d > 400 ? 0.1 : 1;
      return clamp(lane * 0.6 + range * 0.4, 0, 0.7);
    }
    const open = clamp(this.nearestEnemy(p.x, p.y, p.side) / 70, 0, 1);
    const laneD = this.laneClear(p.x, p.y, from.x, from.y, p.side);
    const lane = clamp(laneD / 26, 0, 1);
    const d = dist(p, from);
    const range = d < 55 ? d / 55 : d > 340 ? Math.max(0, 1 - (d - 340) / 200) : 1;
    const fwd = clamp(((p.y - from.y) * this.attackDir(p.side)) / (H * 0.5), 0, 1) * 0.5 + 0.5;
    // A defender in (or stepping into) the lane all but rules the pass out.
    const laneGate = clamp((laneD - 12) / 22, 0.12, 1);
    return clamp((open * 0.36 + lane * 0.40 + range * 0.14 + fwd * 0.10) * laneGate, 0, 1);
  }

  // Build-out line rule for the human player (every mode with the lines on):
  // while the OTHER team has a goal kick waiting, or their keeper holds the ball
  // in their hands, you can't cross their build-out line. Once the ball is put
  // into play the line no longer applies.
  private holdYouBehindBuildoutLine() {
    const you = this.you;
    if (!this.showBuildoutLines || !you) return;
    const oppSide = you.side === "us" ? "them" : "us";
    const oppGk = oppSide === "us" ? this.gkUs : this.gkThem;
    const oppGoalKick = this.gstate !== "live" && this.restart?.type === "goalkick" && this.restart.team === oppSide;
    const oppKeeperHolds = this.ball.owner === oppGk && !!this.ball.inHands && !this.ball.flying;
    if (!oppGoalKick && !oppKeeperHolds) return;
    // "them" defend the TOP goal, so their line is THIRD_1_Y; "us" defend the bottom.
    if (oppSide === "them") { if (you.y < THIRD_1_Y + 8) { you.y = THIRD_1_Y + 8; if ((you.vy ?? 0) < 0) you.vy = 0; } }
    else if (you.y > THIRD_2_Y - 8) { you.y = THIRD_2_Y - 8; if ((you.vy ?? 0) > 0) you.vy = 0; }
  }

  // ---------- Player input ----------

  private keyMove() {
    if (this.you.frozenTimer && this.you.frozenTimer > 0) return;
    if (this.mustPassYou && (!this.youHasBall || this.ball.owner !== this.you)) this.mustPassYou = false;
    if (this.mustPassYou || (this.gstate !== "live" && this.restart?.taker === this.you)) {
      // Taking a restart (or standing over it before it's live): turn to aim
      // with the stick, but stay on the spot.
      const jx = this.joyVec.active ? this.joyVec.x : (this.keys["arrowright"] ? 1 : 0) - (this.keys["arrowleft"] ? 1 : 0);
      const jy = this.joyVec.active ? this.joyVec.y : (this.keys["arrowdown"] ? 1 : 0) - (this.keys["arrowup"] ? 1 : 0);
      if (jx || jy) this.you.face = Math.atan2(jy, jx);
      this.you.vx = 0; this.you.vy = 0;
      return;
    }
    const sp = (this.youHasBall ? 3.35 : 3.6) * this.PACE; // dribbling costs a little pace, not a lot
    let dx = 0, dy = 0;
    if (this.keys["arrowup"]) dy--;
    if (this.keys["arrowdown"]) dy++;
    if (this.keys["arrowleft"]) dx--;
    if (this.keys["arrowright"]) dx++;

    if (this.joyVec.active && (this.joyVec.x || this.joyVec.y)) {
      dx = this.joyVec.x;
      dy = this.joyVec.y;
    }

    // A short acceleration/brake ramp (~0.1s) so your player has weight
    // without feeling laggy. Facing still snaps to your input (passes aim there).
    let wx = 0, wy = 0;
    if (dx || dy) {
      const m = Math.hypot(dx, dy);
      if (m > 0) {
        const mag = this.joyVec.active ? Math.min(1, m) : 1; // analog joystick
        wx = (dx / m) * sp * mag; wy = (dy / m) * sp * mag;
        this.you.face = Math.atan2(dy, dx);
      }
    }
    const k = wx || wy ? 0.35 : 0.45;
    this.you.vx = (this.you.vx ?? 0) + (wx - (this.you.vx ?? 0)) * k;
    this.you.vy = (this.you.vy ?? 0) + (wy - (this.you.vy ?? 0)) * k;
    if (Math.hypot(this.you.vx, this.you.vy) < 0.01) { this.you.vx = 0; this.you.vy = 0; }
    this.you.x = clamp(this.you.x + this.you.vx, 8, W - 8);
    this.you.y = clamp(this.you.y + this.you.vy, 8, H - 8);
    this.clampToZoneRules(this.you);
  }

  handleDrag(fieldX: number, fieldY: number) {
    if (!this.running) return;
    if (this.you.frozenTimer && this.you.frozenTimer > 0) return;
    const nx = clamp(fieldX, 8, W - 8);
    const ny = clamp(fieldY, 8, H - 8);
    const ddx = nx - this.you.x;
    const ddy = ny - this.you.y;
    if (Math.hypot(ddx, ddy) > 1.2) {
      this.you.face = Math.atan2(ddy, ddx);
    }
    this.you.x = nx;
    this.you.y = ny;
    this.clampToZoneRules(this.you);
  }

  canDrag(fieldX: number, fieldY: number): boolean {
    return Math.hypot(fieldX - this.you.x, fieldY - this.you.y) < 50;
  }

  // ---------- AI Movement ----------

  private chaserMemo: Record<"us" | "them", Player | null> = { us: null, them: null };
  private closestOutfieldToBall(arr: Player[]): Player | null {
    let best: Player | null = null, d = 1e9;
    for (const p of arr) {
      if (p.gk || p === this.you) continue;
      if (p.frozenTimer && p.frozenTimer > 0) continue;
      const dd = dist(p, this.ball);
      if (dd < d) { d = dd; best = p; }
    }
    // Sticky chaser: keep the current one unless someone is clearly closer —
    // two near-equidistant players used to swap "chase"/"hold shape" jobs
    // every frame and both stutter in place.
    const side = arr[0]?.side;
    if (side) {
      const prev = this.chaserMemo[side];
      if (prev && prev !== best && arr.includes(prev) && !(prev.frozenTimer && prev.frozenTimer > 0) && dist(prev, this.ball) < d + 22) best = prev;
      this.chaserMemo[side] = best;
    }
    return best;
  }

  private moveTeam(arr: Player[], attacking: boolean) {
    const carrier = this.ball.owner;
    // Only ONE player per team goes to the ball: the presser when defending, or
    // whoever is nearest a loose ball. Everyone else holds their slot.
    const looseBall = !carrier && !this.ball.flying;
    // Defending: who steps to the ball, who covers behind them (see defensiveRoles).
    const def = attacking ? null : this.defensiveRoles(arr, looseBall);
    const ballChaser = attacking ? (looseBall ? this.closestOutfieldToBall(arr) : null) : def!.presser;
    // When we have it, the teammate nearest the carrier offers a clean passing angle.
    let supporter: Player | null = null;
    if (attacking && carrier && carrier.side === (arr[0]?.side)) {
      let bd = 1e9;
      for (const p of arr) {
        if (p === carrier || p === this.you || p.gk) continue;
        const dd = dist(p, carrier);
        if (dd < bd) { bd = dd; supporter = p; }
      }
      if (bd > 190) supporter = null;
    }
    const dir = this.attackDir(arr[0]?.side || "us");
    const side = arr[0]?.side || "us";
    // Keeper holding a catch: everyone jogs back into shape (no pressing).
    const catchGK = carrier?.gk && this.ball.inHands && this.gkCatchHoldMax > 0 ? carrier : null;
    // Our keeper has it at their feet (back pass / after a catch): the #6 opens up.
    // Also as soon as a back pass to the keeper is played, so the #6 is already
    // moving when the keeper takes the touch.
    const bk = this.ball;
    const backPassTo = bk.flying && bk.kind === "pass" && bk.targetPlayer?.gk && bk.targetPlayer.side === side ? bk.targetPlayer : null;
    const ownGK = carrier?.gk && carrier.side === side && !bk.flying ? carrier : backPassTo;
    const ownGKFromX = backPassTo ? (bk.launchedBy?.x ?? bk.x) : this.gkFromX;

    const start = new Map<Player, { x: number; y: number }>();
    for (const m of arr) {
      if (m === this.you || m.gk) continue;
      if (m.frozenTimer && m.frozenTimer > 0) { this.stopMotion(m); continue; }
      // The intended receiver of a pass in flight is driven by receiverAttackBall —
      // moving them here too made them lurch between two targets each frame.
      const bl = this.ball;
      if (bl.flying && bl.kind === "pass" && bl.targetPlayer === m) continue;
      start.set(m, { x: m.x, y: m.y });

      // Restart taker holds their spot briefly after a throw-in / kick-in, so
      // they stay where they played it from instead of flashing back inside to
      // their formation slot. Skipped once they're the carrier (then they move
      // normally). Ticks down here.
      if (m.restartHoldTimer && m.restartHoldTimer > 0) {
        if (m === carrier) { m.restartHoldTimer = 0; }
        else { m.restartHoldTimer--; m.face = this.attackDir(m.side) < 0 ? -Math.PI / 2 : Math.PI / 2; continue; }
      }

      // ===== AI CARRIER: dribble toward goal, avoiding defenders =====
      if (m === carrier) {
        const goalY = m.side === "us" ? TOP : BOT;
        // Default aim is goal-center. But if the carrier is inside a zone box,
        // aim X at a chosen WIDTH-LANE inside that box instead of dead center —
        // otherwise they always drift to the inside (central) line and hug it.
        // The lane is re-picked toward open space, so they attack outside when
        // the inside is covered and cut in when the outside is covered.
        const goalX = this.carryLaneX(m);
        // Wide carriers attack the GOAL at an angle, not the corner flag: once
        // the way inside is open (they've beaten their man), or they're getting
        // close to the end line, they cut in toward the near side of the box.
        let aimX = goalX, aimY = goalY;
        if (m.home.role === "wide" || Math.abs(m.x - W / 2) > GOAL_W * 0.6) {
          const toLine = Math.abs(goalY - m.y);
          if (toLine < (BOT - TOP) * 0.55) {
            const sgn = Math.sign(m.x - W / 2) || 1;
            const cutX = W / 2 + sgn * GOAL_W * 0.3;
            const cutY = goalY + (m.side === "us" ? 1 : -1) * BOX_H * 0.55;
            const ahead = this.enemiesOf(m.side).filter((e) => !e.gk && !(e.frozenTimer && e.frozenTimer > 0) && (e.y - m.y) * this.attackDir(m.side) > -6);
            const insideOpen = ahead.every((e) => segDist(e.x, e.y, m.x, m.y, cutX, cutY) > 38);
            if (insideOpen || toLine < BOX_H * 1.15) { aimX = cutX; aimY = cutY; }
            // Inside still covered: a winger carries on a diagonal at the corner of
            // the box (never further out than they already are), not straight up
            // the touchline to the corner flag. If that gets closed down, the pass
            // logic moves it on (see the wingers' release rule in aiConsiderPass).
            else if (m.home.role === "wide") {
              const boxX = W / 2 + sgn * BOX_HALF_W * 0.95;
              aimX = Math.abs(m.x - W / 2) > Math.abs(boxX - W / 2) ? boxX : m.x;
              aimY = goalY + (m.side === "us" ? 1 : -1) * BOX_H * 0.9;
            }
          }
        }

        // Post-steal escape: for a short window after winning the ball, drive
        // the one open lane committed in winBall(). This is what makes a steal
        // LOOK like a steal — one clean carry out of the post-tackle crowd
        // instead of a per-frame argument with the congested/dodge logic below
        // (which flips heading with whichever defender is momentarily closest).
        if (m.escapeTimer && m.escapeTimer > 0) {
          m.escapeTimer--;
          const ang = m.escapeAng ?? Math.atan2(goalY - m.y, goalX - m.x);
          const csp = 2.9 * this.PACE;
          m.x = clamp(m.x + Math.cos(ang) * csp, L + 14, R - 14);
          m.y = clamp(m.y + Math.sin(ang) * csp, TOP + 14, BOT - 14);
          m.face = ang;
          m.cspd = csp; m.vx = Math.cos(ang) * csp; m.vy = Math.sin(ang) * csp;
          continue;
        }

        const en = this.enemiesOf(m.side);
        let nearbyEnemies = 0;
        let closestDist = 1e9, closestDx = 0, closestDy = 0;
        for (const e of en) {
          if (e.gk) continue;
          if (e.frozenTimer && e.frozenTimer > 0) continue;
          const dd = dist(e, m);
          if (dd < 80) nearbyEnemies++;
          if (dd < closestDist) { closestDist = dd; closestDx = m.x - e.x; closestDy = m.y - e.y; }
        }

        // Congested: back out of traffic and let pass logic fire. The evade
        // heading is COMMITTED for a beat — re-deriving it every frame from the
        // momentarily-closest defender flips the carrier back and forth (the
        // "panic wiggle"), and since the ball rides the carrier's facing, that
        // twitch reads as the ball spazzing out. Candidates also include the
        // two lateral lanes so the escape keeps some attacking shape instead of
        // always backing straight up.
        if (nearbyEnemies >= 2 && closestDist < 55) {
          if (!m.evadeTimer || m.evadeTimer <= 0) {
            const awayAng = Math.atan2(closestDy, closestDx);
            const goalAngC = Math.atan2(aimY - m.y, aimX - m.x);
            const cands = [awayAng, goalAngC + Math.PI / 2, goalAngC - Math.PI / 2];
            let bestA = awayAng, bestS = -1e9;
            for (const a of cands) {
              let open = 1e9;
              for (const e of en) {
                if (e.gk || (e.frozenTimer && e.frozenTimer > 0)) continue;
                open = Math.min(open, segDist(e.x, e.y, m.x, m.y, m.x + Math.cos(a) * 90, m.y + Math.sin(a) * 90));
              }
              const s = Math.min(open, 90) + Math.cos(a - awayAng) * 18 + Math.cos(a - goalAngC) * 14;
              if (s > bestS) { bestS = s; bestA = a; }
            }
            m.evadeAng = bestA;
            m.evadeTimer = Math.round(16 / Math.max(0.5, this.PACE));
          }
          m.evadeTimer--;
          const evade = m.evadeAng ?? Math.atan2(closestDy, closestDx);
          // Turn (quickly, but not instantly) and decelerate into the evade —
          // an instant 180° flip read as the ball "teleporting" behind them.
          this.carryStep(m, evade, 0.8 * this.PACE, 0.14);
          continue;
        }
        m.evadeTimer = 0;

        // One defender tight in FRONT (goal-side, within ~30px): don't run into
        // them. Shield and turn away for a beat; aiConsiderPass then looks to
        // play it in a different direction.
        if (m.turnAwayT && m.turnAwayT > 0) {
          m.turnAwayT--;
          this.carryStep(m, m.turnAwayAng ?? 0, 1.9 * this.PACE, 0.16);
          continue;
        }
        if (closestDist < 30) {
          const toGoalA = Math.atan2(aimY - m.y, aimX - m.x);
          const toDefA = Math.atan2(-closestDy, -closestDx);
          if (Math.cos(toDefA - toGoalA) > 0.35) {
            // Turn back and toward the middle (the side with more teammates).
            const centerSide = Math.sign(W / 2 - m.x) || 1;
            const back = toGoalA + Math.PI;
            m.turnAwayAng = back + centerSide * (m.side === "us" ? -1 : 1) * 0.6;
            m.turnAwayT = Math.round(26 / Math.max(0.5, this.PACE));
            this.passCooldown = Math.min(this.passCooldown, 6); // free to release it straight away
            this.carryStep(m, m.turnAwayAng, 1.9 * this.PACE, 0.16);
            continue;
          }
        }

        const toGoalAng = Math.atan2(aimY - m.y, aimX - m.x);
        let ax = Math.cos(toGoalAng);
        let ay = Math.sin(toGoalAng);

        // Steer AROUND nearby defenders instead of through them
        if (closestDist < 90) {
          const defAng = Math.atan2(-closestDy, -closestDx); // angle FROM me TO defender
          const goalAng = toGoalAng;
          // How much the defender blocks the path to goal
          const blockage = Math.cos(defAng - goalAng); // 1 = directly in path, -1 = behind me

          if (blockage > 0.1 && closestDist < 80) {
            // Defender is in the way — steer perpendicular to dodge around them
            // Pick the side that keeps us more central / toward goal
            const perpL = defAng + Math.PI / 2;
            const perpR = defAng - Math.PI / 2;
            // Score each dodge direction: prefer the one closer to goal direction
            const dotL = Math.cos(perpL - goalAng);
            const dotR = Math.cos(perpR - goalAng);
            // Commit to a dodge side; only switch when the other side is clearly
            // better (near-ties used to flip the side every frame → zig-zag).
            let sideD = m.dodgeSide ?? (dotL > dotR ? 1 : -1);
            if (sideD === 1 && dotR > dotL + 0.25) sideD = -1;
            else if (sideD === -1 && dotL > dotR + 0.25) sideD = 1;
            m.dodgeSide = sideD;
            const dodgeAng = sideD === 1 ? perpL : perpR;

            // Stronger dodge when defender is closer
            const dodgeStr = clamp((80 - closestDist) / 50, 0.3, 1.0);
            ax = Math.cos(goalAng) * (1 - dodgeStr) + Math.cos(dodgeAng) * dodgeStr;
            ay = Math.sin(goalAng) * (1 - dodgeStr) + Math.sin(dodgeAng) * dodgeStr;
          } else m.dodgeSide = undefined;
        } else m.dodgeSide = undefined;

        // Turn-rate limit: steer toward the desired heading instead of snapping
        // to it. The dodge math above can flip its preferred side frame to
        // frame; without this cap that reads as a zig-zag stutter (and the ball,
        // drawn off the carrier's facing, jitters with it).
        const want = Math.atan2(ay, ax);
        // Slow down when a defender is close to give more time to react/pass
        const speedMul = closestDist < 50 ? 0.7 : closestDist < 70 ? 0.85 : 1.0;
        this.carryStep(m, want, 3.05 * this.PACE * speedMul, 0.3 * this.PACE);
        continue;
      }

      const h = this.homeXY(m.side, m.home);
      let tx: number, ty: number;
      let boxRun = false;
      let resetting = false;
      let sixOpen = false;

      if (catchGK) {
        const t = this.catchResetTarget(m, catchGK);
        tx = t.x; ty = t.y; resetting = true;
      } else if (ownGK && this.roleKeyOf(m) === "hold") {
        const t = this.sixOpenSpot(m, ownGK, ownGKFromX);
        tx = t.x; ty = t.y; sixOpen = true;
      } else if (attacking) {
        // BOX RUNS: when a teammate is carrying WIDE in the attacking half, the
        // coming cross needs bodies to aim at — the #10 attacks the near-post /
        // penalty-spot area and the far-side winger hunts the far post. Checked
        // BEFORE the support-runner branch (the #10 is usually the closest
        // teammate to a wide carrier, so it would otherwise hijack the run) and
        // triggered early enough that the runner ARRIVES as the carrier reaches
        // the byline. Box runs are sprints (see speed below).
        const roleKey = m.id.replace("us-", "").replace("them-", "");
        const goalYm = m.side === "us" ? TOP : BOT;
        const carrierWide = !!carrier && carrier.side === m.side && carrier !== m &&
          Math.abs(carrier.x - W / 2) > GOAL_W &&
          Math.abs(carrier.y - goalYm) < (BOT - TOP) / 2.4;
        const crossSide = carrier ? (Math.sign(carrier.x - W / 2) || 1) : 1;
        const isFarWinger = m.home.role === "wide" && Math.sign(m.x - W / 2) !== crossSide;

        if (carrierWide && (roleKey === "fwd" || roleKey === "am")) {
          // Near-post / penalty-spot arrival, shaded toward the cross.
          tx = W / 2 + crossSide * BOX_HALF_W * 0.35;
          ty = m.side === "us" ? goalYm + BOX_H * 0.7 : goalYm - BOX_H * 0.7;
          boxRun = true;
        } else if (carrierWide && isFarWinger) {
          // Far-post run: the opposite winger attacks the back stick.
          tx = W / 2 - crossSide * BOX_HALF_W * 0.55;
          ty = m.side === "us" ? goalYm + BOX_H * 0.5 : goalYm - BOX_H * 0.5;
          boxRun = true;
        } else if (m === ballChaser) {
          // Loose ball: the nearest player goes and gets it.
          tx = this.ball.x; ty = this.ball.y;
        } else {
          // TACTIC ENGINE: calculate position based on active tactic preset
          const shape = m.side === "us" ? this.shapeUs : this.shapeThem;
          const ctx = TeamShapeEngine.buildContext(
            m.side, true, this.ball.x, this.ball.y,
            carrier, carrier ? this.nearestEnemy(carrier.x, carrier.y, carrier.side) : 999,
            this.possChangedFrames > 0,
            this.score.us, this.score.them,
            m.side === "us" ? this.teamUs : this.teamThem,
            m.side === "us" ? this.teamThem : this.teamUs,
            this.wingerBounds,
          );
          const pos = shape.calcTargetPosition(m, roleKey, ctx);
          // The team-shape slot leads; the tactic adds its flavour on top.
          const slot = this.shapeTarget(m, true);
          // Scenario possession shape in our third: the support slot wins outright.
          const possSlot = m.side === "us" && this.config.scenarioSetup?.possessionShape && (BOT - this.ball.y) / (BOT - TOP) < 0.36;
          tx = possSlot ? slot.x : slot.x * 0.7 + pos.x * 0.3;
          ty = possSlot ? slot.y : slot.y * 0.7 + pos.y * 0.3;
          if (m === supporter && carrier) {
            // Show for it: if the nearest teammate is far from the carrier, come
            // part of the way (at most ~60px off the slot) so there's a short option.
            const dc = Math.hypot(tx - carrier.x, ty - carrier.y);
            if (dc > 130) {
              const pull = Math.min(60, (dc - 130) * 0.6) / dc;
              tx += (carrier.x - tx) * pull; ty += (carrier.y - ty) * pull;
            }
            // Offer a passing angle: if a defender sits in the lane from the
            // carrier, slide (up to ~40px) to whichever side opens it.
            const en = this.enemiesOf(m.side).filter((e) => !e.gk);
            const blocked = (x: number, y: number) => en.some((e) => segDist(e.x, e.y, carrier.x, carrier.y, x, y) < 24);
            if (blocked(tx, ty)) {
              const a = Math.atan2(ty - carrier.y, tx - carrier.x);
              for (const off of [40, -40, 70, -70]) {
                const nx = tx + Math.cos(a + Math.PI / 2) * off, ny = ty + Math.sin(a + Math.PI / 2) * off;
                if (!blocked(nx, ny)) { tx = nx; ty = ny; break; }
              }
            }
          }
        }
      } else {
        // ===== DEFENDING: pressure-aware zone positioning =====
        const bx = carrier?.x ?? this.ball.x, by = carrier?.y ?? this.ball.y;
        const gy = side === "us" ? BOT : TOP;
        const toGoal = Math.atan2(gy - by, W / 2 - bx); // from the ball toward our goal
        const dp = this.dangerPts.get(m);
        if (dp) {
          tx = dp.x; ty = dp.y;
        } else if (m === def!.presser) {
          if (looseBall) { tx = this.ball.x; ty = this.ball.y; }
          else {
            // Step to the ball from the GOAL side. If the ball isn't in anyone's
            // area yet, the nearest player only CONTAINS (stands off ~48px and
            // shows them away) instead of diving in.
            const gap = def!.contain ? 48 : 14;
            tx = bx + Math.cos(toGoal) * gap;
            ty = by + Math.sin(toGoal) * gap;
            // Already beaten (behind the carrier)? Cut the angle: recover to a
            // spot further toward goal on the carrier's path, not alongside them.
            const along = (m.x - bx) * Math.cos(toGoal) + (m.y - by) * Math.sin(toGoal);
            if (along < -6) { tx = bx + Math.cos(toGoal) * 45; ty = by + Math.sin(toGoal) * 45; }
          }
        } else if (m === def!.cover && def!.presser) {
          // Cover: sit diagonally behind the presser, a step toward the middle,
          // ready to step in if they're beaten.
          const pr = def!.presser;
          tx = pr.x + Math.cos(toGoal) * 55 + Math.sign(W / 2 - pr.x) * 22;
          ty = pr.y + Math.sin(toGoal) * 55;
        } else {
          // Everyone else holds the compact block and blocks the passing lane to
          // the attacker in their area: a spot on the ball→attacker line, a touch
          // goal-side. Never more than ~70px out of their slot.
          const slot = this.shapeTarget(m, false);
          let ax = slot.x, ay = slot.y;
          let threat: Player | null = null, td = 115;
          for (const a of this.enemiesOf(m.side)) {
            if (a.gk || a === carrier) continue;
            const d0 = Math.hypot(a.x - slot.x, a.y - slot.y);
            if (d0 < td) { td = d0; threat = a; }
          }
          if (threat) {
            const lx = bx + (threat.x - bx) * 0.68, ly = by + (threat.y - by) * 0.68;
            ax = slot.x * 0.5 + (lx + Math.cos(toGoal) * 10) * 0.5;
            ay = slot.y * 0.5 + (ly + Math.sin(toGoal) * 10) * 0.5;
          }
          const off = Math.hypot(ax - slot.x, ay - slot.y);
          if (off > 70) { ax = slot.x + (ax - slot.x) * (70 / off); ay = slot.y + (ay - slot.y) * (70 / off); }
          // Danger near our goal: everyone else drops in toward the box too.
          if (this.dangerPts.size) {
            const gy2 = side === "us" ? BOT - 70 : TOP + 70;
            ax = ax * 0.55 + (W / 2 + (ax - W / 2) * 0.5) * 0.45;
            ay = ay * 0.55 + gy2 * 0.45;
          }
          tx = ax; ty = ay;
        }
      }

      tx = clamp(tx, L + 10, R - 10);
      ty = clamp(ty, TOP + 10, BOT - 10);
      // With offside on, attackers off the ball time their runs to stay onside.
      // Striker/runners hold the line level with the last defender and, if they've
      // drifted offside (the line stepped up), get back onside straight away.
      let urgentOnside = false;
      if (attacking && this.config.offside && m !== ballChaser) {
        const oy = this.onsideY(m, ty);
        if (oy !== ty) ty = oy;
        const nowOk = this.onsideY(m, m.y);
        if (Math.abs(nowOk - m.y) > 2) { urgentOnside = true; m.settled = false; }
      }

      const backoff = m.backoff && m.backoff > 0;
      if (backoff) m.backoff!--;

      // If this idle player (not the ball-chaser/presser) sits in a zone box set
      // to roam/center, let it wander the box instead of parking on the tactic
      // target — so it uses the whole space. The ball-chaser keeps its job.
      const zr = m === ballChaser || resetting ? null : this.activeZoneRuleFor(m);

      // Off-the-ball zone tendency: while WE have the ball, drive the player
      // toward a tendency target instead of roaming. `hold_width` pins them to
      // the wide edge of their box (stretch the defense); `drop_deep` pulls them
      // toward the ball to offer a short option. It's a strong lean rather than a
      // hard lock — enforceSpacing still moderates it to keep team shape sane.
      const offBall = zr?.offBall ?? "default";
      let offBallActive = false;
      if (zr && attacking && offBall !== "default") {
        const zXMin = L + (R - L) * zr.xMin, zXMax = L + (R - L) * zr.xMax;
        const zYMin = TOP + (BOT - TOP) * zr.yMin, zYMax = TOP + (BOT - TOP) * zr.yMax;
        if (offBall === "hold_width") {
          // Drive to whichever side edge of the box is nearer the touchline.
          const targetX = (Math.abs(zXMin - L) <= Math.abs(R - zXMax)) ? zXMin + 6 : zXMax - 6;
          this.easeToward(m, targetX, clamp(m.y, zYMin, zYMax), 2.0 * this.PACE);
          offBallActive = true;
        } else if (offBall === "drop_deep") {
          // Drive toward the ball (a short receiving option), staying in the box.
          const targetX = clamp(m.x + (this.ball.x - m.x) * 0.6, zXMin, zXMax);
          const targetY = clamp(m.y + (this.ball.y - m.y) * 0.6, zYMin, zYMax);
          this.easeToward(m, targetX, targetY, 2.0 * this.PACE);
          offBallActive = true;
        }
      }

      const roamed = offBallActive || (zr ? this.roamInZone(m, zr) : false);

      if (!roamed) {
        // Box runs are sprints — the runner has to ARRIVE before the cross.
        const chaseMul = !attacking && m.side === "them" ? this.defSkill.chase : 1;
        const danger = !attacking && this.dangerPts.has(m);
        const sp = (resetting ? Math.min(5.5, 2.2 + Math.hypot(tx - m.x, ty - m.y) / 70) : sixOpen ? 3.4 : danger ? 3.4 : urgentOnside ? 2.4 : boxRun ? 2.6 : m === ballChaser ? (attacking ? 2.1 : 3.0) : (attacking ? 1.8 : 1.6)) * this.PACE * (backoff ? 0.5 : 1) * chaseMul;
        // Pressers react fastest (and harder defenders faster still); box runs
        // are a committed sprint; everyone else moves with natural momentum.
        const resp = resetting ? 1.3 : sixOpen ? 1.8 : danger ? 2.6 : urgentOnside ? 2.2 : m === ballChaser ? (attacking ? 1.8 : 2.2 * Math.max(1, chaseMul)) : boxRun ? 1.6 : def && m === def.cover ? 1.4 : 1;
        this.steer(m, tx, ty, sp, resp);
      }

      this.clampToRoleBounds(m);
      this.clampToZoneRules(m);
      m.x = clamp(m.x, L, R);
    }

    // Enforce tactic spacing rules across the whole team
    const teamShape = side === "us" ? this.shapeUs : this.shapeThem;
    const spacingCtx = TeamShapeEngine.buildContext(
      side, attacking, this.ball.x, this.ball.y,
      this.ball.owner, this.ball.owner ? this.nearestEnemy(this.ball.owner.x, this.ball.owner.y, this.ball.owner.side) : 999,
      this.possChangedFrames > 0,
      this.score.us, this.score.them,
      side === "us" ? this.teamUs : this.teamThem,
      side === "us" ? this.teamThem : this.teamUs,
      this.wingerBounds,
    );
    teamShape.enforceSpacing(arr, spacingCtx, 1.4 * this.PACE);
    for (const m of arr) {
      // Skip a restart taker holding their spot — clamping to role/zone bounds
      // would drag them off the touchline back toward formation.
      if (m.restartHoldTimer && m.restartHoldTimer > 0) continue;
      if (m !== this.you && !m.gk && !(m.frozenTimer && m.frozenTimer > 0)) {
        this.clampToRoleBounds(m);
        this.clampToZoneRules(m);
        m.x = clamp(m.x, L, R);
      }
      // If a bound/clamp stopped the player, bleed that velocity off so they
      // don't keep "leaning" into the wall and then lurch when the target moves.
      const st = start.get(m);
      if (st && m !== this.ball.owner) {
        const adx = m.x - st.x, ady = m.y - st.y;
        if (m.vx !== undefined) m.vx = Math.sign(m.vx) * Math.min(Math.abs(m.vx), Math.max(0, adx * Math.sign(m.vx)));
        if (m.vy !== undefined) m.vy = Math.sign(m.vy) * Math.min(Math.abs(m.vy), Math.max(0, ady * Math.sign(m.vy)));
      }
    }
  }

  // Zone-based defensive positioning: each non-pressing defender marks the most dangerous
  // attacker in their zone OR covers the passing lane to that attacker.
  private calcDefensivePosition(m: Player, defSide: "us" | "them", carrier: Player | null): Position {
    const atkSide = defSide === "us" ? "them" : "us";
    const dir = this.attackDir(defSide);
    const ownGoalX = W / 2;
    const ownGoalY = defSide === "us" ? BOT : TOP;
    const h = this.homeXY(m.side, m.home);

    // Find the most dangerous attacker in this defender's zone (by horizontal lane)
    const attackers = atkSide === "us" ? this.teamUs : this.teamThem;
    let bestThreat: Player | null = null;
    let bestDanger = -1;
    let prevMark: Player | null = null, prevDanger = -1;

    for (const atk of attackers) {
      if (atk.gk) continue;
      // How dangerous is this attacker? Based on:
      // 1. How close they are to our goal
      const distToGoal = Math.hypot(atk.x - ownGoalX, atk.y - ownGoalY);
      const goalProximity = clamp(1 - distToGoal / (H * 0.8), 0, 1);
      // 2. How much open space they have (no other defender covering them)
      const coveredByOthers = this.isAlreadyCoveredBy(atk, m, defSide);
      // 3. How close they are to this defender's lane
      const laneDist = Math.abs(atk.x - h.x) / (R - L);
      const inMyLane = clamp(1 - laneDist * 2, 0, 1);

      const danger = goalProximity * 0.4 + inMyLane * 0.35 + (coveredByOthers ? 0 : 0.25);
      if (atk.id === m.markId) { prevMark = atk; prevDanger = danger; }
      if (danger > bestDanger) { bestDanger = danger; bestThreat = atk; }
    }
    // Sticky marking: keep the current man unless another is clearly more
    // dangerous (two defenders used to swap marks back and forth).
    if (prevMark && bestThreat !== prevMark && bestDanger < prevDanger + 0.1) bestThreat = prevMark;
    m.markId = bestThreat?.id;

    if (bestThreat) {
      // Position between the threat and our goal, slightly toward the ball
      const midX = (bestThreat.x + ownGoalX) / 2;
      const midY = (bestThreat.y + ownGoalY) / 2;
      // Bias toward the threat (closer to them than to the goal)
      const biasFrac = 0.65;
      let tx = midX * (1 - biasFrac) + bestThreat.x * biasFrac;
      let ty = midY * (1 - biasFrac) + bestThreat.y * biasFrac;
      // Slight shift toward ball side
      tx += (this.ball.x - tx) * 0.08;
      return { x: tx, y: ty };
    }

    // No specific threat: hold defensive shape between ball and goal
    const pc = this.pressureConfig;
    const ballDepthFrac = defSide === "us"
      ? (BOT - this.ball.y) / (BOT - TOP)
      : (this.ball.y - TOP) / (BOT - TOP);
    // Higher pressure = defensive line sits higher up the pitch
    const defDepth = clamp(ballDepthFrac * pc.lineDepth + m.home.fy * (1 - pc.lineDepth), 0, 1);
    return {
      x: h.x + (this.ball.x - W / 2) * pc.shiftToBall,
      y: depthToY(m.side, defDepth),
    };
  }

  // Check if an attacker is already being marked by another defender (not `excludeDef`)
  private isAlreadyCoveredBy(atk: Player, excludeDef: Player, defSide: "us" | "them"): boolean {
    const defenders = defSide === "us" ? [...this.mates] : [...this.opps];
    for (const d of defenders) {
      if (d === excludeDef || d.gk || d === this.you) continue;
      if (dist(d, atk) < 60) return true;
    }
    return false;
  }

  // Player activation: where should this player move based on ball location and their role?
  // Wide players push forward when ball is on their side, FWD drops to link when ball is deep, etc.
  private calcActivationPosition(m: Player, carrier: Player | null): Position {
    const h = this.homeXY(m.side, m.home);
    const dir = this.attackDir(m.side);
    const ballX = carrier?.x ?? this.ball.x;
    const ballY = carrier?.y ?? this.ball.y;

    // Ball depth: 0 = at own goal, 1 = at opponent goal
    const ballDepth = m.side === "us"
      ? (BOT - ballY) / (BOT - TOP)
      : (ballY - TOP) / (BOT - TOP);

    // home.fx is already team-relative (formations are authored per team POV).
    const homeFx = m.home.fx;
    const ballSide = m.side === "them"
      ? 1 - (ballX - L) / (R - L)
      : (ballX - L) / (R - L);

    const role = m.home.role;
    let targetFx = homeFx;
    let targetFy = m.home.fy;

    if (role === "fwd" || role === "am") {
      if (ballDepth < 0.35) {
        targetFy = clamp(m.home.fy - 0.15, 0.35, 0.65);
      } else if (ballDepth > 0.6) {
        targetFy = clamp(m.home.fy + 0.12, 0.60, 0.95);
        targetFx = clamp(targetFx + (ballSide - 0.5) * 0.15, 0.3, 0.7);
      }
    } else if (role === "def") {
      // Center backs hold a deep central line; shuffle slightly toward the ball's
      // side and only step up a touch when play is in the attacking half.
      targetFx = clamp(homeFx + (ballSide - 0.5) * 0.18, 0.25, 0.75);
      targetFy = ballDepth > 0.65
        ? clamp(m.home.fy + 0.10, 0.10, 0.45)
        : clamp(m.home.fy, 0.05, 0.30);
    } else if (role === "wide") {
      const isLeftSide = homeFx < 0.5;
      const ballOnMySide = isLeftSide ? ballSide < 0.45 : ballSide > 0.55;
      const wb = isLeftSide ? this.wingerBounds.lw : this.wingerBounds.rw;
      const wideMin = wb.min;
      const wideMax = wb.max;

      if (ballOnMySide && ballDepth > 0.4) {
        targetFy = clamp(m.home.fy + 0.20, 0.45, 0.90);
        targetFx = isLeftSide ? clamp(homeFx - 0.06, 0.05, 0.20) : clamp(homeFx + 0.06, 0.80, 0.95);
      } else if (!ballOnMySide && ballDepth > 0.5) {
        // Far-side winger: drift slightly inside but stay in wide channel
        targetFx = isLeftSide ? clamp(homeFx + 0.08, wideMin, wideMax) : clamp(homeFx - 0.08, wideMin, wideMax);
        targetFy = clamp(m.home.fy + 0.10, 0.50, 0.78);
      } else if (ballDepth < 0.3) {
        targetFy = clamp(m.home.fy - 0.12, 0.20, 0.45);
        targetFx = clamp(homeFx, wideMin, wideMax);
      } else {
        targetFx = clamp(homeFx, wideMin, wideMax);
      }
    } else if (role === "hold") {
      targetFx = clamp(homeFx + (ballSide - 0.5) * 0.2, 0.3, 0.7);
      if (ballDepth > 0.6) {
        targetFy = clamp(m.home.fy + 0.08, 0.25, 0.48);
      }
    } else if (role === "mid") {
      targetFy = clamp(m.home.fy + (ballDepth - 0.5) * 0.2, 0.25, 0.70);
      targetFx = clamp(homeFx + (ballSide - 0.5) * 0.15, 0.2, 0.8);
    }

    // Convert back to screen coordinates (mirror back for "them")
    const screenFx = m.side === "them" ? 1 - targetFx : targetFx;
    const x = L + (R - L) * screenFx + (ballX - W / 2) * 0.06;
    const y = depthToY(m.side, targetFy);
    return { x: clamp(x, L + 20, R - 20), y: clamp(y, TOP + 20, BOT - 20) };
  }

  // Get the effective defensive pressure setting
  private get defSkill() {
    const lvl = (this.config.aiDifficulty ?? "medium") as DefenderDifficulty;
    return DEFENDER_SKILL[lvl] ?? BASE_SKILL;
  }
  // Skill used by a given defender: the Reds use the chosen difficulty; your own
  // AI teammates always defend at the normal level.
  private skillFor(side: "us" | "them") {
    return side === "them" ? this.defSkill : BASE_SKILL;
  }
  private get usTempo() { return TEAM_TEMPO[this.difficulty] ?? TEAM_TEMPO.medium; }
  private passTempo = 1; // speed multiplier for the pass in flight (our team's passes at high difficulty)
  setDifficulty(level: DefenderDifficulty) {
    this.config.aiDifficulty = level;
  }
  get difficulty(): DefenderDifficulty {
    return (this.config.aiDifficulty ?? "medium") as DefenderDifficulty;
  }

  private get defPressure(): import("@/types/game").DefensivePressure {
    return this.config.defensivePressure || "medium";
  }

  // Pressure config affects how many defenders press and how aggressively
  private get pressureConfig() {
    switch (this.defPressure) {
      case "low":   return { pressers: 1, pressRadius: 100, lineDepth: 0.30, shiftToBall: 0.08 };
      case "medium":return { pressers: 1, pressRadius: 140, lineDepth: 0.45, shiftToBall: 0.12 };
      case "high":  return { pressers: 2, pressRadius: 180, lineDepth: 0.55, shiftToBall: 0.18 };
      case "full":  return { pressers: 3, pressRadius: 250, lineDepth: 0.65, shiftToBall: 0.25 };
    }
  }

  // Check if player m is among the N closest outfield players to the ball in their team
  private isNthClosestToBall(m: Player, arr: Player[], n: number): boolean {
    const dists = arr
      .filter(p => p !== this.you && !p.gk && !(p.frozenTimer && p.frozenTimer > 0))
      .map(p => ({ p, d: dist(p, this.ball) }))
      .sort((a, b) => a.d - b.d);
    const idx = dists.findIndex(e => e.p === m);
    return idx >= 0 && idx < n;
  }

  // ---------- Steal / press ----------

  private carrierMoveDir(carrier: Player): Position {
    if (carrier === this.you) {
      return { x: Math.cos(this.you.face), y: Math.sin(this.you.face) };
    }
    if (this.lastCarrierPos && this.lastCarrierPos.p === carrier) {
      const dx = carrier.x - this.lastCarrierPos.x;
      const dy = carrier.y - this.lastCarrierPos.y;
      if (Math.hypot(dx, dy) > 0.3) return { x: dx, y: dy };
    }
    return { x: 0, y: this.attackDir(carrier.side) };
  }

  // The defender must approach from the FRONT of the carrier's movement direction.
  // Contact from behind or the side doesn't win the ball.
  private isFrontTackle(defender: Position, carrier: Position, mv: Position, minDot = 0.15): boolean {
    const dx = defender.x - carrier.x, dy = defender.y - carrier.y;
    const d = Math.hypot(dx, dy);
    if (d < 1) return true;
    const mvlen = Math.hypot(mv.x, mv.y);
    if (mvlen < 0.01) return true; // carrier stationary, any contact works
    // dot product: positive = defender is AHEAD of the carrier's movement
    const dot = (dx * mv.x + dy * mv.y) / (d * mvlen);
    return dot > minDot; // must be roughly in front of movement direction (harder defenders reach wider)
  }

  private pressCarrier() {
    const carrier = this.ball.owner;
    if (!carrier || this.ball.flying) {
      this.lastCarrierPos = carrier ? { p: carrier, x: carrier.x, y: carrier.y } : null;
      return;
    }

    // Tick down recent loser timer
    if (this.recentLoserTimer > 0) this.recentLoserTimer--;
    if (this.recentLoserTimer <= 0) this.recentLoser = null;

    // Keeper holding it in their hands: no challenges until they release it.
    if (carrier.gk && this.ball.inHands) {
      this.lastCarrierPos = { p: carrier, x: carrier.x, y: carrier.y };
      return;
    }
    // Steal immunity: carrier can't be tackled right after winning the ball
    if (this.stealImmunity > 0) {
      this.stealImmunity--;
      this.lastCarrierPos = { p: carrier, x: carrier.x, y: carrier.y };
      return;
    }

    const mv = this.carrierMoveDir(carrier);
    const defSide = carrier.side === "us" ? "them" : "us";
    const defenders = [...(defSide === "us" ? this.teamUs : this.teamThem)];
    if (carrier.side !== this.you.side && !defenders.includes(this.you)) {
      defenders.push(this.you);
    }

    for (const dq of defenders) {
      if (dq.gk) continue;
      if (dq === this.recentLoser) continue;
      if (dq.frozenTimer && dq.frozenTimer > 0) continue;
      const sk = this.skillFor(dq.side);
      const dd = dist(dq, carrier);
      if (dd < sk.contact && this.isFrontTackle(dq, carrier, mv, sk.frontDot)) {
        this.winBall(dq);
        this.lastCarrierPos = null;
        return;
      }
      // Side-on challenge: a defender who stays shoulder-to-shoulder with the
      // carrier for ~half a second gets a foot in (from the side, not from
      // behind). Without this a beaten defender just ran alongside forever.
      if (dd < sk.contact * 1.3 && !this.isFrontTackle(dq, carrier, mv, -0.35)) dq.shadowT = 0;
      else if (dd < sk.contact * 1.3) {
        dq.shadowT = (dq.shadowT ?? 0) + 1;
        if (dq.shadowT > 28 && Math.random() < 0.08) {
          dq.shadowT = 0;
          this.winBall(dq);
          this.lastCarrierPos = null;
          return;
        }
      } else dq.shadowT = 0;
    }
    this.lastCarrierPos = { p: carrier, x: carrier.x, y: carrier.y };
  }

  // ---------- Goalkeeper ----------

  private moveGK(gk: Player) {
    if (this.ball.owner === gk && !this.ball.flying) {
      gk.holdT = (gk.holdT || 0) + 1;
      // GK holds the ball and looks for the best open option — plays around pressure
      const catching = this.gkCatchHoldMax > 0 && this.ball.inHands;
      if (catching && this.gkCatchHold > 0) this.gkCatchHold--;
      const holdTime = catching ? this.gkCatchHoldMax : Math.round(50 * (gk.side === "us" ? this.usTempo.react : 1) / Math.max(0.5, this.PACE));
      // Build-out line on: after a catch the keeper waits (up to ~5.5s) for the
      // opponents to get back behind the line before playing it.
      const waitForLine = catching && this.showBuildoutLines && gk.holdT < GK_CATCH_MAX_WAIT &&
        this.enemiesOf(gk.side).some((e) => !e.gk && e !== this.you && (gk.side === "us" ? e.y > THIRD_2_Y - 4 : e.y < THIRD_1_Y + 4));
      // Defender-started goal kick: play it back out to YOU as soon as you're
      // free; wait up to ~1.5s for you to spin out, then pick the best option.
      if (this.gkFeedYou && gk === this.gkUs && gk.holdT > holdTime) {
        const spunOut = dist(this.you, gk) > 100 && this.nearestEnemy(this.you.x, this.you.y, "us") > 55 && this.laneClear(this.you.x, this.you.y, gk.x, gk.y, "us") > 40;
        if (spunOut && this.availability(this.you, gk) >= 0.35) {
          this.gkFeedYou = false; gk.holdT = 0; this.doPass(gk, this.you); return;
        }
        if (gk.holdT < holdTime + 240) return;
        this.gkFeedYou = false;
      }
      if (gk.holdT > holdTime && !waitForLine) {
        gk.holdT = 0;
        this.gkCatchHoldMax = 0; this.gkCatchHold = 0;
        const team = gk.side === "us" ? this.teamUs : this.teamThem;

        // Score each teammate: openness + lane clarity + prefer short passes to wide players
        const opts: { p: Player; sc: number }[] = [];
        for (const p of team) {
          if (p === gk || p.gk) continue;
          const av = this.availability(p, gk);
          const d = dist(p, gk);
          // Prefer shorter passes (playing out) over long balls
          const shortBonus = d < 200 ? 0.2 : d < 350 ? 0.1 : 0;
          // Prefer wide players (more space to receive)
          const wideBonus = (p.home.role === "wide") ? 0.15 : 0;
          // Build through the back: the defenders are the first look. A pass
          // straight into a midfielder (the #6, #8, #10) only when it splits the
          // pressers: a clear lane and the receiver free of pressure.
          // (9v9 / 11v11. In 5v5 and 7v7 the #6 who opens up beside the keeper is the first look.)
          const rk = this.roleKeyOf(p);
          const enemyNear = this.nearestEnemy(p.x, p.y, p.side);
          const big = this.config.format === "9v9" || this.config.format === "11v11";
          const backBonus = big && ["lcb", "rcb", "cbl", "cbr", "lfb", "rfb"].includes(rk) ? 0.2 : 0;
          const central = big && ["hold", "lcm", "rcm", "am"].includes(rk);
          const splits = central && this.laneClear(p.x, p.y, gk.x, gk.y, p.side) > 55 && enemyNear > 75;
          const midPenalty = central && !splits ? -0.35 : 0;
          const sixBonus = !big && rk === "hold" && d < 220 ? 0.15 : 0;
          // Avoid passing to players under heavy pressure
          const pressurePenalty = enemyNear < 40 ? -0.3 : enemyNear < 60 ? -0.1 : 0;
          const sc = av + shortBonus + wideBonus + sixBonus + backBonus + midPenalty + pressurePenalty;
          opts.push({ p, sc });
        }
        opts.sort((a, b) => b.sc - a.sc);

        if (opts.length > 0 && opts[0].sc > 0.15) {
          // Play the best open option
          this.doPass(gk, opts[0].p);
        } else {
          // No good option — play it safe, clear it wide
          const dir = this.attackDir(gk.side);
          const side = Math.random() < 0.5 ? -1 : 1;
          const tx = clamp(W / 2 + side * rand(150, 250), L + 30, R - 30);
          const ty = clamp(gk.y + dir * rand(120, 200), TOP + 30, BOT - 30); // clear it UP the pitch
          this.launchBall(gk, tx, ty, "pass", null);
        }
      } else if (!catching && gk.holdT > holdTime * 0.5) {
        // While holding, GK moves laterally to open up angles
        const enemies = this.enemiesOf(gk.side);
        let nearestX = W / 2;
        let nearD = 1e9;
        for (const e of enemies) {
          const d = dist(e, gk);
          if (d < nearD) { nearD = d; nearestX = e.x; }
        }
        // Move away from nearest presser laterally
        const moveDir = gk.x > nearestX ? 1 : -1;
        gk.x = clamp(gk.x + moveDir * 0.8 * this.PACE, GX0 - 30, GX1 + 30);
      }
      return;
    } else {
      gk.holdT = 0;
    }

    const lineY = gk.side === "us" ? BOT - 16 : TOP + 16;
    gk.y += (lineY - gk.y) * 0.1;

    // A shot is coming at THIS goal: after a short reaction, the keeper dives
    // toward where it will cross the line. Close-range shots give them almost no
    // time; long-range shots give them time to get across.
    const shotAtMe = this.ball.flying && this.ball.kind === "shot" &&
      (gk.side === "them" ? this.ball.ty < H / 2 : this.ball.ty > H / 2);
    if (shotAtMe) {
      if ((this.ball.gkReact ?? 0) > 0) {
        this.ball.gkReact = (this.ball.gkReact ?? 0) - 1;
      } else {
        const skill = this.skillFor(gk.side).keeper;
        const diveSp = 3.1 * (1 + skill * 2) * this.PACE;
        const crossX = clamp(this.ball.tx, GX0 - 20, GX1 + 20);
        const dx = crossX - gk.x;
        gk.x += Math.sign(dx) * Math.min(Math.abs(dx), diveSp);
        gk.face = Math.atan2(0, dx || 1);
      }
      // Settle it when the ball reaches the keeper's line (not before — a shot
      // still beside the shooter isn't at the keeper yet).
      const nearGoal = Math.hypot(this.ball.tx - this.ball.x, this.ball.ty - this.ball.y) < 14 * this.PACE + 4;
      if (nearGoal && !this.ball.gkBeaten) this.keeperSave(gk);
      return;
    }
    // Track the ball's x, but NOT instantly — a smart placement into the corner
    // should be able to beat the keeper. The lerp lags the ball so a well-placed
    // shot leaves a real gap; a tame shot down the middle still gets covered.
    // Keeper positioning: stand on the line between the ball and the middle of
    // the goal (narrowing the angle), shading further across the closer the ball
    // gets. Adjusts briskly so a quick cut inside doesn't leave an open goal.
    const goalLineY = gk.side === "us" ? BOT : TOP;
    const dy = Math.max(20, Math.abs(this.ball.y - goalLineY));
    const shade = clamp(45 / dy, 0.12, 0.8);
    const tx = clamp(W / 2 + (this.ball.x - W / 2) * shade, GX0 + 10, GX1 - 10);
    gk.x += (tx - gk.x) * 0.12 * Math.max(1, this.PACE * 1.6);
    gk.x = clamp(gk.x, GX0, GX1);

    // A shot crossing the keeper's line is a save CHANCE, not an automatic save.
    // Trigger when the ball reaches the goal line (within the keeper's diving
    // range laterally); keeperSave then rolls the odds.
    if (
      this.ball.flying && this.ball.kind === "shot" &&
      Math.abs(this.ball.y - gk.y) < 18 && Math.abs(this.ball.x - gk.x) < 110
    ) {
      this.keeperSave(gk);
    }
  }

  // A shot has reached the keeper's line — decide save vs goal by SHOT QUALITY:
  //  • placement: the further the ball is from where the keeper is standing, the
  //    harder to reach — a corner finish away from the keeper usually beats them.
  //  • distance:  close-range shots give less reaction time (harder to save);
  //    long-range efforts are easier to read.
  //  • angle:     a tight/wide angle is a worse shooting position → easier save.
  // A good shot to the open corner goes in most of the time; a poor-angle or
  // long-range effort is saved ~4 out of 5. The save is never a flat certainty.
  private keeperSave(gk: Player) {
    // Off target → not the keeper's problem; it runs out for a goal kick.
    // Judge where the ball CROSSES THE GOAL LINE (its target), not where it is now.
    const crossX = this.ball.tx;
    const onTarget = crossX > GX0 + 2 && crossX < GX1 - 2;
    if (!onTarget) { this.ball.gkBeaten = true; return; }

    // Did the dive get there? Reach is the keeper's body + arms; a ball near the
    // edge of the reach is a fingertip — sometimes it still squeezes in.
    const skill = this.skillFor(gk.side).keeper;
    const reach = 34 + skill * 40;
    const gap = Math.abs(crossX - gk.x);
    if (gap > reach) {
      this.ball.gkBeaten = true; // beaten — the ball carries on into the net
      return;
    }
    const holdChance = clamp(0.97 - 0.3 * (gap / reach) + skill * 0.5, 0.3, 0.99);
    if (Math.random() > holdChance) {
      this.ball.gkBeaten = true; // got a hand to it but it squirmed in
      this.emitCoach(gk.side === "them" ? "Got a hand to it — but it's in!" : "Our keeper touched it, but it squeezed in.");
      return;
    }
    this.ball.gkBeaten = true;
    this.ball.flying = false;
    this.ball.onArrive = null;
    this.emitCoach(
      gk.side === "us"
        ? "Your keeper saves it! Quick — get open for the throw out."
        : gap < 12 ? "Straight at the keeper — aim for the corners!" : "Great save by the Reds keeper — just enough reach."
    );
    this.setRestart({
      type: "goalkick", team: gk.side,
      x: W / 2, y: gk.side === "us" ? BOT - 40 : TOP + 40,
    });
  }

  // ---------- AI Passing & Shooting ----------

  // `eager` (a `shoot` zone tendency) relaxes the range/lateral gate for THIS
  // carrier only — they'll have a go from the edge of the box / from a tighter
  // angle. The global "no shots from distance" gate is unchanged elsewhere.
  private shouldShoot(carrier: Player, eager = false): boolean {
    const goalY = carrier.side === "us" ? TOP : BOT;
    const distToGoal = Math.abs(carrier.y - goalY);
    const lateralToGoal = Math.abs(carrier.x - W / 2);

    // HARD GATE: shots are only allowed from INSIDE the penalty box (the box
    // drawn on the pitch). Anywhere outside it — even with open space — the
    // carrier dribbles in instead of shooting from distance. A `shoot` zone
    // extends the range (long-range efforts) and angle for this player.
    const maxDist = eager ? BOX_H * 1.8 : BOX_H;
    const maxLateral = eager ? BOX_HALF_W * 1.35 : BOX_HALF_W;
    if (distToGoal > maxDist) return false;
    if (lateralToGoal > maxLateral) return false;

    const enemies = this.enemiesOf(carrier.side);

    // Count outfield defenders between carrier and goal
    let blockersInPath = 0;
    for (const e of enemies) {
      if (e.gk) continue;
      const eDepth = carrier.side === "us" ? (carrier.y - e.y) : (e.y - carrier.y);
      if (eDepth > 0 && eDepth < distToGoal && Math.abs(e.x - carrier.x) < 60) {
        blockersInPath++;
      }
    }

    // Inside the box: shoot when the path is clear, or when only lightly blocked
    // and in close (we're already in the box, so be willing to pull the trigger).
    // An eager shooter will also pull the trigger through a single blocker at any
    // range inside its (extended) window — backing themselves to hit the target.
    if (blockersInPath === 0) return true;
    if (eager && blockersInPath <= 1) return true;
    if (distToGoal < BOX_H * 0.6 && blockersInPath <= 1) return true;
    return false;
  }

  // Cross from a wide attacking zone: find the best teammate inside the
  // opponent's penalty box and deliver to them. Returns false (no cross made)
  // when there's nobody worth aiming at, so the caller falls back to normal
  // carrier logic. The delivery goes through doPass → launchBall, so it can be
  // intercepted and obeys the same turnover rules as any other pass.
  private tryCross(carrier: Player): boolean {
    // Opponent goal line + box geometry. The box extends BOX_H INTO the field
    // from the goal line: us attacks the TOP goal so its box is y∈[TOP, TOP+BOX_H];
    // them attacks BOT so its box is y∈[BOT-BOX_H, BOT]. Width is centered on goal.
    const goalY = carrier.side === "us" ? TOP : BOT;
    const boxFarY = carrier.side === "us" ? goalY + BOX_H : goalY - BOX_H;
    const inBox = (p: Player) =>
      Math.abs(p.x - W / 2) <= BOX_HALF_W &&
      (carrier.side === "us" ? p.y <= boxFarY : p.y >= boxFarY);
    // "Arriving": close enough to run onto a ball dropped into the box. Without
    // this tier a cross only ever fires when someone is ALREADY standing inside
    // the box — which is rare — so wide carriers used to reach the byline and
    // just hold the ball.
    const arriving = (p: Player) =>
      Math.abs(p.x - W / 2) <= BOX_HALF_W + 70 &&
      (carrier.side === "us" ? p.y <= boxFarY + BOX_H : p.y >= boxFarY - BOX_H);

    const team = carrier.side === "us" ? this.teamUs : this.teamThem;
    let best: Player | null = null;
    let bestScore = -Infinity;
    let bestInBox = false;
    for (const m of team) {
      if (m === carrier || m.gk || (m.frozenTimer && m.frozenTimer > 0)) continue;
      const strict = inBox(m);
      if (!strict && !arriving(m)) continue;
      // Prefer central, unmarked targets — a header/tap from the spot. A target
      // already inside the box beats an arriving one.
      const central = 1 - Math.min(1, Math.abs(m.x - W / 2) / BOX_HALF_W);
      const space = clamp(this.nearestEnemy(m.x, m.y, m.side) / 60, 0, 1);
      const score = central * 0.6 + space * 0.4 + (strict ? 0.5 : 0);
      if (score > bestScore) { bestScore = score; best = m; bestInBox = strict; }
    }
    if (!best) return false;
    if (bestInBox) {
      this.launchBall(carrier, best.x, best.y, "pass", best, true);
      this.passCooldown = Math.round(rand(32, 64) / Math.max(0.5, this.PACE));
    } else {
      // Lead the runner: drop the ball into the box between them and the goal
      // frame and let them run onto it (untargeted launch — nearest player
      // collects, so a defender can still cut it out like any other pass).
      const tx = clamp((best.x + W / 2) / 2, GX0 - 30, GX1 + 30);
      const ty = carrier.side === "us" ? goalY + BOX_H * 0.55 : goalY - BOX_H * 0.55;
      this.launchBall(carrier, tx, ty, "pass", null, true);
      this.passCooldown = Math.round(rand(32, 64) / Math.max(0.5, this.PACE));
    }
    this.emitCoach(
      carrier.side === "us"
        ? "Cross into the box — get a runner on the end of it!"
        : "Reds whip one into the box."
    );
    return true;
  }

  // Recycle: release to the most open teammate (the safest pass, regardless of
  // direction). Returns false when there's nobody safe enough — the caller then
  // falls back to normal carrier logic. Like every pass it goes through doPass.
  private tryRecycle(carrier: Player): boolean {
    const team = carrier.side === "us" ? this.teamUs : this.teamThem;
    let best: Player | null = null;
    let bestAv = -Infinity;
    for (const m of team) {
      if (m === carrier || m.gk || (m.frozenTimer && m.frozenTimer > 0)) continue;
      const av = this.availability(m, carrier);
      if (av > bestAv) { bestAv = av; best = m; }
    }
    if (!best || bestAv < 0.35) return false; // no genuinely safe option
    this.doPass(carrier, best);
    return true;
  }

  private aiConsiderPass() {
    const carrier = this.ball.owner;
    if (!carrier || carrier === this.you || carrier.gk || this.ball.flying || this.passCooldown > 0 || this.gstate !== "live") return;

    // Zone tendency: what this carrier prefers to DO in their active zone.
    // Biases the existing carrier levers (shoot gate, dribble gate, pass
    // eagerness). Omitted/"default" → unchanged behavior.
    const action = this.activeZoneRuleFor(carrier)?.action ?? "default";

    // Shooting takes priority. A `shoot` zone relaxes the gate (this zone only).
    if (this.shouldShoot(carrier, action === "shoot")) {
      this.aiShoot(carrier);
      return;
    }

    // Cross tendency: from this zone the carrier looks to deliver into the box.
    // If there's a teammate to aim at, cross and return; otherwise fall through
    // to the normal carrier logic so they don't get stuck holding the ball.
    if (action === "cross" && this.tryCross(carrier)) return;

    // Recycle tendency: play it safe — look to release to the most open teammate
    // (even square/backward) rather than dribble or force it forward. Checked
    // BEFORE the dribble/breakaway gates so it actually keeps possession instead
    // of running into space. Falls through if nobody's safe to give it to.
    if (action === "recycle" && this.tryRecycle(carrier)) return;

    // Drill feed: the player a scenario restart was played to gives it to YOU as
    // soon as you're open (e.g. goal kick → #3 → the #6 in a window). Holds it up
    // to ~3s while you find the window, then plays normally.
    // Drill "switch through the keeper": once pressed (or after ~1s), back to the
    // keeper, who then looks to switch it to YOU (see moveGK / gkFeedYou).
    if (this.viaGkFrom === carrier) {
      const gk = carrier.side === "us" ? this.gkUs : this.gkThem;
      if (this.nearestEnemy(carrier.x, carrier.y, carrier.side) < 90 || ++this.feedWait > 70) {
        this.viaGkFrom = null; this.doPass(carrier, gk); this.gkFeedYou = true; return;
      }
      return;
    }
    if (this.feedFrom === carrier) {
      if (this.availability(this.you, carrier) >= 0.25) { this.feedFrom = null; this.doPass(carrier, this.you); return; }
      if (++this.feedWait < 180) return;
      this.feedFrom = null;
    }

    const team = carrier.side === "us" ? this.teamUs : this.teamThem;
    const dir = this.attackDir(carrier.side);
    // Our carriers read pressure relative to how far and how fast the Reds can
    // tackle at this difficulty: at Hard/Elite a defender 40px away is as close as
    // one at 24px on Medium, so release (pass / back to the keeper) that much sooner.
    const tf = carrier.side === "us" ? Math.max(1, (this.defSkill.contact / DEFENDER_SKILL.medium.contact) * this.defSkill.chase) : 1;
    const pressure = this.nearestEnemy(carrier.x, carrier.y, carrier.side) / tf;

    // Under pressure, LOOK FORWARD FIRST. The tighter the press, the more we
    // reward a forward option (and the harder we penalise going backward) — as
    // long as the receiver is actually open. A wide-open forward pass should beat
    // a wide-open backward one; only when no forward option is safe do we settle
    // for a square/back ball.
    const pressed = pressure < 80;                 // a defender is closing in
    const fwdWeight = pressed ? 0.6 : 0.42;        // forward matters more under pressure
    const avWeight = pressed ? 0.4 : 0.58;

    // Build outfield pass options. The GK is deliberately EXCLUDED here — the
    // keeper is only ever reachable via the gated back-pass block below, never
    // as a "best option", so the carrier can't keep dumping it backwards.
    const opts: { p: Player; s: number; score: number }[] = [];
    for (const p of team) {
      if (p === carrier || p.gk) continue;
      const av = this.availability(p, carrier);
      // Signed forward progress, -1..1 (clamped): >0 toward goal, <0 backward.
      const forward = clamp(((p.y - carrier.y) * dir) / (H * 0.5), -1, 1);
      // Forward reward is a 0..1 ramp; a backward pass earns a real penalty so a
      // safe forward ball wins. The penalty grows when we're under pressure.
      const fwdReward = forward > 0 ? forward : forward * (pressed ? 1.4 : 0.8);
      const sc = av * avWeight + clamp(fwdReward * 0.5 + 0.5, 0, 1) * fwdWeight;
      opts.push({ p, s: av, score: sc });
    }
    opts.sort((a, b) => b.score - a.score);

    const best = opts[0];
    if (!best) return;
    if (carrier.turnAwayT && carrier.turnAwayT > 0) {
      // Turned out of pressure: play it the OTHER way, to anyone reasonably open.
      const press = this.enemiesOf(carrier.side).filter((e) => !e.gk).sort((a, b) => dist(a, carrier) - dist(b, carrier))[0];
      const pa = press ? Math.atan2(press.y - carrier.y, press.x - carrier.x) : 0;
      // Wait until actually turned away from the defender before releasing.
      const turned = Math.cos((carrier.face ?? 0) - pa) < 0.2;
      const foes = this.enemiesOf(carrier.side).filter((e) => !e.gk && !(e.frozenTimer && e.frozenTimer > 0));
      // The whole lane must be clear — including of the defender closing in,
      // who is usually standing right across a pass into the middle.
      const laneClear = (p: Player) => foes.every((e) => segDist(e.x, e.y, carrier.x, carrier.y, p.x, p.y) > 30);
      const away = [...opts].filter((o) => !o.p.gk && Math.cos(Math.atan2(o.p.y - carrier.y, o.p.x - carrier.x) - pa) < 0.25 && o.s > 0.18 && laneClear(o.p))
        .sort((a, b) => b.s - a.s)[0];
      if (turned && away) { carrier.turnAwayT = 0; this.doPass(carrier, away.p); return; }
      // Not turned yet: keep shielding. Turned but nothing clear: carry on with the
      // normal options below (which now rule out blocked lanes).
      if (!turned) return;
    }

    const goalY = carrier.side === "us" ? TOP : BOT;
    const distToGoal = Math.abs(carrier.y - goalY);
    const enemies = this.enemiesOf(carrier.side);

    // ===== ATTACKING INTENT (wide carriers + the byline) =====
    // A wide carrier in the attacking third should attack the GOAL, not run into
    // the corner. As soon as they get level with the edge of the box, look to
    // CROSS into the box, then SHOOT if there's an angle; only if neither is on do
    // they fall through to dribble (and they're steered to cut INSIDE toward goal,
    // not out to the touchline — see carryLaneX). Centrally, a shot at the byline
    // still applies. Checked BEFORE the "keep dribbling" gates so it can't be
    // preempted.
    const lateral = Math.abs(carrier.x - W / 2);
    const wide = lateral > GOAL_W / 2;        // out past the goal frame
    const inAttackingThird = distToGoal < (H / 3);
    const nearBox = distToGoal < BOX_H * 1.6;  // level with / inside the box depth

    if (wide && inAttackingThird) {
      // From wide in the final third, a cross is the primary intent.
      if (nearBox && this.tryCross(carrier)) return;
      // In a shooting angle and close enough? Have a go.
      if (lateral < BOX_HALF_W && this.shouldShoot(carrier, true)) { this.aiShoot(carrier); return; }
      // Right on the byline with no cross/shot on: a near-post shot beats the
      // corner. Failing that, pull it back to the safest teammate (the cut-back)
      // — anything beats camping in the corner with the ball.
      // Getting close to the end line: deliver something — cross, shoot from an
      // angle, find the open man (cut-back), or keep it — never stall.
      if (distToGoal < BOX_H * 1.1) {
        if (this.tryCross(carrier)) return;
        if (lateral < BOX_HALF_W && distToGoal < BOX_H * 0.8) { this.aiShoot(carrier); return; }
        const open = this.findAttackingPass(carrier);
        if (open) { this.launchBall(carrier, open.tx, open.ty, "pass", open.p); return; }
        if (this.tryRecycle(carrier)) return;
      }
    } else if (distToGoal < BOX_H * 0.7) {
      // Central carrier at the byline → shoot.
      this.aiShoot(carrier);
      return;
    }

    // Is there open space to advance into? Check the lane straight ahead and the
    // two flanks ahead of the carrier — if any is clear of defenders, they can
    // attack forward (drive through, or go around their marker on the open side)
    // and should NOT retreat.
    const aheadClear = (offsetX: number): boolean => {
      const tx = carrier.x + offsetX;
      const ty = carrier.y + (goalY - carrier.y) * 0.35; // a point ~35% toward goal
      for (const e of enemies) {
        if (e.gk || (e.frozenTimer && e.frozenTimer > 0)) continue;
        const eDepth = (e.y - carrier.y) * dir; // >0 = enemy is goal-ward of carrier
        if (eDepth <= 0) continue;               // ignore defenders behind the carrier
        if (segDist(e.x, e.y, carrier.x, carrier.y, tx, ty) < 38) return false;
      }
      return true;
    };
    const canGoForward = aheadClear(0);      // straight ahead is open
    const canGoOutside = aheadClear(110);    // space to one flank
    const canGoInside = aheadClear(-110);    // space to the other flank
    const hasSpaceAhead = canGoForward || canGoOutside || canGoInside;

    // Back pass to keeper ONLY when in their OWN THIRD and genuinely trapped:
    // a defender right on them (within ~26px) with no lane ahead to advance or
    // beat the marker. Anywhere past the own third, retreating to the GK is
    // never allowed — they must attack or play a forward/square ball.
    const ownGoalY = carrier.side === "us" ? BOT : TOP;
    const inOwnThird = Math.abs(carrier.y - ownGoalY) < H / 3;
    const trapped = pressure < 26 && !hasSpaceAhead;
    if (inOwnThird && trapped) {
      const gk = carrier.side === "us" ? this.gkUs : this.gkThem;
      if (gk && this.nearestEnemy(gk.x, gk.y, carrier.side) > 50) {
        this.doPass(carrier, gk);
        return;
      }
    }

    // ===== SEE THE OPEN MAN =====
    // Before deciding to keep dribbling, look for a teammate further forward who
    // is open (no defender near them) with a clear passing lane — and especially
    // anyone left completely unmarked. A good forward pass beats a dribble.
    if (action !== "dribble") {
      const attackPass = this.findAttackingPass(carrier);
      if (attackPass) {
        this.launchBall(carrier, attackPass.tx, attackPass.ty, "pass", attackPass.p);
        return;
      }
    }

    // `dribble` zone: back themselves to carry it. Hold the ball through tighter
    // pressure than usual as long as there's any space ahead — only let go when a
    // defender is right on top of them. `recycle` does the opposite (below): it
    // never holds for a dribble, always looking for the safe release.
    if (action === "dribble" && hasSpaceAhead && pressure > 14) return;

    // Given any space ahead and not tightly pressed, KEEP ATTACKING — don't pass.
    // The carrier-lane dribble drives them forward / around the defender. This is
    // the main "be aggressive" lever: only a defender right on them (<24px) stops
    // a carrier with open space from continuing.
    // Wingers are less reckless: with a defender closing (inside ~55px) and a
    // teammate reasonably open, they move it on instead of dribbling into the
    // tackle. Everyone else keeps the aggressive 24px rule.
    const isWide = carrier.home.role === "wide" && action !== "dribble";
    if (isWide && pressure < 55 && best.s > 0.3) { this.doPass(carrier, best.p); return; }
    if (hasSpaceAhead && pressure > (isWide ? 55 : 24) && distToGoal < H * 0.9) return;

    // Breakaway: no defender ahead at all → definitely keep running.
    let defenderAhead = false;
    for (const e of enemies) {
      if (e.gk) continue;
      const eDepth = carrier.side === "us" ? (carrier.y - e.y) : (e.y - carrier.y);
      if (eDepth > 0 && eDepth < distToGoal * 0.7 && Math.abs(e.x - carrier.x) < 120) {
        defenderAhead = true;
        break;
      }
    }
    if (!defenderAhead && distToGoal < H * 0.65) return; // breakaway — keep running

    // Pass eagerness scales with pressure — don't hold it into a tackle. A
    // `dribble` zone cuts that eagerness so the carrier keeps it more often.
    const dribbleBias = action === "dribble" ? 0.35 : 1;
    const passChance = (pressure < 50 ? 0.85 : pressure < 80 ? 0.5 : pressure < 120 ? 0.15 : 0.06) * dribbleBias;
    const wantPass = Math.random() < passChance || best.s > 0.5;
    if (!wantPass) return;
    if (best.s < 0.15) return;

    let pick = best.p;
    if (opts.length > 1 && Math.random() < 0.2 && opts[1].s > 0.4) pick = opts[1].p;
    this.doPass(carrier, pick);
  }

  // The best forward pass to an OPEN teammate, or null. Unmarked players get
  // priority; passes are led a little into the space in front of the runner.
  private findAttackingPass(carrier: Player): { p: Player; tx: number; ty: number } | null {
    const team = carrier.side === "us" ? this.teamUs : this.teamThem;
    const enemies = this.enemiesOf(carrier.side).filter((e) => !(e.frozenTimer && e.frozenTimer > 0));
    const dir = this.attackDir(carrier.side);
    const goalY = carrier.side === "us" ? TOP : BOT;
    let best: { p: Player; tx: number; ty: number; score: number } | null = null;
    for (const p of team) {
      if (p === carrier || p.gk || (p.frozenTimer && p.frozenTimer > 0)) continue;
      const forward = (p.y - carrier.y) * dir;           // px of progress toward goal
      let marked = 1e9;
      for (const e of enemies) marked = Math.min(marked, dist(e, p));
      const unmarked = marked > 85;
      // Forward passes to open players; or a switch to someone totally unmarked.
      if (!(forward > 30 || (unmarked && forward > -15))) continue;
      if (marked < 48) continue;
      const d = dist(p, carrier);
      if (d < 60 || d > 380) continue;
      // Lead the pass into space ahead of the receiver if it's free there.
      const lead = marked > 70 ? 26 : 12;
      const tx = clamp(p.x, L + 12, R - 12);
      const ty = clamp(p.y + dir * lead, TOP + 14, BOT - 14);
      let laneGap = 1e9;
      for (const e of enemies) laneGap = Math.min(laneGap, segDist(e.x, e.y, carrier.x, carrier.y, tx, ty));
      if (laneGap < 24) continue;
      const closerToGoal = clamp((Math.abs(carrier.y - goalY) - Math.abs(p.y - goalY)) / (H * 0.4), -0.5, 1);
      const score = closerToGoal * 1.1 + clamp(marked / 120, 0, 1) * 0.7 + (unmarked ? 0.45 : 0) + clamp(laneGap / 60, 0, 1) * 0.3 - d / 1200;
      if (!best || score > best.score) best = { p, tx, ty, score };
    }
    if (!best) return null;
    // Always play it to an unmarked man; otherwise only if it's a clearly good ball.
    let markedBest = 1e9;
    for (const e of enemies) markedBest = Math.min(markedBest, dist(e, best.p));
    if (markedBest > 85 || best.score > 0.9) return best;
    // A decent-but-not-obvious option: weigh it up a few times a second, not
    // every frame (so it isn't an instant reflex).
    if (this.attackScanTimer > 0) { this.attackScanTimer--; return null; }
    this.attackScanTimer = Math.round(12 / Math.max(0.5, this.PACE));
    return Math.random() < 0.5 ? best : null;
  }

  private aiShoot(carrier: Player) {
    this.takeShot(carrier, W / 2 + rand(-GOAL_W * 0.4, GOAL_W * 0.4));
    this.emitCoach(carrier.side === "us" ? "Shot by your team!" : "Reds are shooting!");
  }

  // Chance a shot from this spot ends up in the net (0..1). Driven by how much of
  // the goal mouth the shooter can see (angle) and how far out they are, then cut
  // by pressure on the shooter, bodies in the shooting lane, and keeper skill.
  //   • point-blank, central:      ~55-60%
  //   • edge of the box, central:  ~35-40%
  //   • well outside the box:      ~5-15%
  //   • wide / tight angle:        ~3-8%
  shotGoalChance(shooter: Player): number {
    const goalY = shooter.side === "us" ? TOP : BOT;
    const dy = Math.max(4, Math.abs(shooter.y - goalY));
    const distPx = Math.hypot(shooter.x - W / 2, dy);
    const angle = Math.abs(Math.atan2(dy, GX0 - shooter.x) - Math.atan2(dy, GX1 - shooter.x));
    let p = 0.62 * Math.pow(clamp(angle / 2.0, 0, 1), 1.3) * clamp(1 - (distPx - 60) / 400, 0.2, 1);

    const enemies = this.enemiesOf(shooter.side);
    // Pressure from OUTFIELD defenders only (the keeper is already the save).
    let near = 1e9;
    for (const e of enemies) if (!e.gk) near = Math.min(near, Math.hypot(e.x - shooter.x, e.y - shooter.y));
    if (near < 28) p *= 0.65; else if (near < 50) p *= 0.85;
    // Outfield defenders standing in the line between shooter and goal block shots.
    const gx = W / 2, gy = goalY;
    const len = Math.hypot(gx - shooter.x, gy - shooter.y) || 1;
    for (const e of enemies) {
      if (e.gk) continue;
      const t = ((e.x - shooter.x) * (gx - shooter.x) + (e.y - shooter.y) * (gy - shooter.y)) / (len * len);
      if (t <= 0.05 || t >= 1) continue;
      const px = shooter.x + (gx - shooter.x) * t, py = shooter.y + (gy - shooter.y) * t;
      if (Math.hypot(e.x - px, e.y - py) < 22) p *= 0.6;
    }
    // A better keeper (harder difficulty) saves more of YOUR shots.
    const keeperSkill = this.skillFor(shooter.side === "us" ? "them" : "us").keeper;
    p *= 1 - keeperSkill * 1.5;
    return clamp(p, 0.02, 0.75);
  }

  // Strike a shot. The shooter aims for a corner (the side they were aiming at,
  // or away from the keeper); how close the ball actually ends up to that spot
  // depends on distance and pressure — a long or hurried shot sprays, often
  // wide or straight at the keeper. Nothing is decided here: the keeper then
  // REACTS and DIVES (moveGK) and keeperSave() settles it at the goal line.
  private takeShot(shooter: Player, aimX: number) {
    const p = this.shotGoalChance(shooter); // expected chance (coach feedback only)
    const goalY = shooter.side === "us" ? TOP - 1 : BOT + 1;
    const gk = shooter.side === "us" ? this.gkThem : this.gkUs;
    const goalDist = Math.hypot(shooter.x - W / 2, Math.abs(shooter.y - (shooter.side === "us" ? TOP : BOT)));

    // Which corner: the side aimed at — but a shooter close in will pick the
    // side the keeper ISN'T covering.
    let wantLeft = aimX < W / 2;
    if (goalDist < 120 && Math.abs(gk.x - W / 2) > 12) wantLeft = gk.x > W / 2;
    const target = wantLeft ? GX0 + 14 : GX1 - 14;

    // Placement error grows with distance and pressure.
    let near = 1e9;
    for (const e of this.enemiesOf(shooter.side)) if (!e.gk) near = Math.min(near, dist(e, shooter));
    const pressure = near < 28 ? 1.6 : near < 50 ? 1.25 : 1;
    const errStd = (9 + goalDist * 0.1) * pressure;
    const tx = target + gauss() * errStd;

    this.launchBall(shooter, tx, goalY, "shot");
    // Keeper reaction delay before the dive starts (frames at PACE 1).
    const keeperSkill = this.skillFor(gk.side).keeper;
    this.ball.gkReact = Math.max(1, Math.round((2 - keeperSkill * 6) / Math.max(0.2, this.PACE)));
    this.ball.gkBeaten = false;
    return p;
  }

  private doPass(from: Player, to: Player) {
    this.launchBall(from, to.x, to.y, "pass", to);
  }

  private launchBall(from: Player, tx: number, ty: number, kind: "pass" | "shot", toPlayer?: Player | null, lofted = false) {
    this.passTempo = kind === "pass" && from.side === "us" ? this.usTempo.ball : 1;
    // Offside is judged at the moment the pass is played. The taker of a throw-in,
    // goal kick or corner is exempt on that first pass.
    const exempt = this.offsideExemptTaker === from;
    const offsideAtPass = kind === "pass" && !exempt && !!toPlayer && this.isOffsidePosition(toPlayer, from);
    // AI passers look for onside teammates; a pass to YOU still goes, so if you
    // drift offside you get caught (that's the lesson).
    if (offsideAtPass && from !== this.you && toPlayer !== this.you) return;
    this.offsideExemptTaker = null;
    // Snapshot everyone on the passer's team who is offside right now.
    this.offsideFlagged = null;
    if (this.config.offside && !exempt) {
      const team = from.side === "us" ? this.teamUs : this.teamThem;
      const flagged = team.filter((p) => p !== from && this.isOffsidePosition(p, from));
      if (flagged.length) this.offsideFlagged = new Set(flagged);
    }
    // Pass accuracy: every pass carries a little error that grows with distance
    // and with pressure on the passer. A wayward pass doesn't reach its man — it
    // runs loose, and if a Red gets there first it's a turnover.
    this.ball.aimX = tx; this.ball.aimY = ty; // where the pass was MEANT to go
    // Passes are NOT clamped to the pitch: a bad one can run out of play over
    // any line (a pass that reaches the goal mouth is the keeper's, see checkBounds).
    // A pass back to your own keeper is played safely — no accuracy error.
    if (kind === "pass" && toPlayer && !from.gk && !toPlayer.gk) {
      const len = Math.hypot(tx - from.x, ty - from.y);
      const near = this.nearestEnemy(from.x, from.y, from.side);
      const pressure = near < 30 ? 2.3 : near < 55 ? 1.5 : 1;
      // Passes to YOU are a little more accurate: you still have to get your
      // player onto the ball, but a good pass arrives at your feet.
      // Computer passers are accurate (small error); the human's passes keep the
      // full error so passing well is still a skill.
      const err = len * (from === this.you ? 0.06 * pressure : 0.012 * Math.min(pressure, 1.5)) * (toPlayer === this.you ? 0.4 : 1);
      const ang = Math.atan2(ty - from.y, tx - from.x);
      const side = gauss() * err, along = gauss() * err * 0.6;
      tx += Math.cos(ang) * along - Math.sin(ang) * side;
      ty += Math.sin(ang) * along + Math.cos(ang) * side;
      // A genuinely bad pass doesn't stop politely next to the receiver — it
      // runs on past them (toward touchlines / defenders).
      if (Math.hypot(side, along) > 20) {
        const run = rand(25, 60);
        tx += Math.cos(ang) * run;
        ty += Math.sin(ang) * run;
      }
    }
    // A pass doesn't stop dead on its target: it carries on past it (and slows),
    // so it's only "received" when a player actually gets their body on it.
    if (kind === "pass") {
      const len = Math.hypot(tx - from.x, ty - from.y) || 1;
      const over = lofted ? 30 : toPlayer ? 70 : 45;
      tx += ((tx - from.x) / len) * over;
      ty += ((ty - from.y) / len) * over;
    }
    this.ball.gkReact = 0;
    this.ball.gkBeaten = false;
    this.ball.inHands = false;
    // A lofted ball (cross) travels over players: it can't be cut out or taken
    // until it drops (last ~20% of its flight).
    this.ball.lofted = lofted && kind === "pass";
    if (this.ball.lofted && !toPlayer) {
      const team = (from.side === "us" ? this.mates : this.opps).filter((m) => m !== from && m !== this.you);
      const ax = this.ball.aimX ?? tx, ay = this.ball.aimY ?? ty;
      toPlayer = team.sort((a, b) => Math.hypot(a.x - ax, a.y - ay) - Math.hypot(b.x - ax, b.y - ay))[0] ?? null;
    }
    this.ball.loftSX = from.x; this.ball.loftSY = from.y;
    this.ball.loftLen = Math.max(1, Math.hypot((this.ball.aimX ?? tx) - from.x, (this.ball.aimY ?? ty) - from.y));
    this.ball.flying = true;
    this.ball.owner = null;
    this.ball.launchedBy = from; // preserve the kicker for the turnover freeze
    // passCount drawWithin: how close the nearest opponent was when YOU played it.
    if (from === this.you) this.kickNearestOpp = Math.min(...this.teamThem.filter(Boolean).map((q) => Math.hypot(q.x - from.x, q.y - from.y)));
    this.ball.x = from.x;
    this.ball.y = from.y;
    this.ball.tx = tx;
    this.ball.ty = ty;
    this.ball.lastTouch = from.side;
    this.ball.kind = kind;
    this.ball.targetPlayer = toPlayer || null;
    this.ball.shotFrom = kind === "shot" ? { x: from.x, y: from.y } : null;
    this.youHasBall = false;
    this.emitActionUpdate();

    this.ball.onArrive = () => {
      if (kind === "shot") {
        this.resolveShotMiss(from.side);
        return;
      }
      // Nobody got to it: it's a loose ball where it stopped. The nearest player
      // on each team goes for it and the first to touch it wins it.
      this.ball.owner = null;
      this.ball.targetPlayer = null;
    };
    this.passFrom = from;
  }

  // Who's in contact with the ball right now (ball reaches a player's feet).
  // You need your player actually ON the ball; keepers reach a little further.
  private contactRadius(p: Player): number { return p.gk ? 24 : p === this.you ? 17 : 16; }

  // Catch a pass in flight the moment a teammate of the passer touches it.
  private checkReception(): boolean {
    const b = this.ball;
    if (!b.flying || b.kind !== "pass") return false;
    if (b.lofted && this.loftProgress < 0.6) return false; // still in the air
    const passer = this.passFrom;
    const team = b.lastTouch === "us" ? this.teamUs : this.teamThem;
    let got: Player | null = null, gd = 1e9;
    for (const p of team) {
      if (p === passer && Math.hypot(b.x - (passer?.x ?? 0), b.y - (passer?.y ?? 0)) < 40) continue;
      if (p.frozenTimer && p.frozenTimer > 0) continue;
      if (p.gk && p !== b.targetPlayer) continue;
      const d = Math.hypot(p.x - b.x, p.y - b.y);
      if (d < this.contactRadius(p) && d < gd) { gd = d; got = p; }
    }
    if (!got) return false;
    b.flying = false;
    b.onArrive = null;
    b.targetPlayer = null;
    if (!this.giveBall(got)) return true; // called offside
    // Our teammates release sooner at higher difficulty, and sooner still when pressed.
    const react = got.side === "us" ? this.usTempo.react * (this.usTempo.react < 1 && this.nearestEnemy(got.x, got.y, "us") < 70 ? 0.75 : 1) : 1;
    this.passCooldown = got === this.you ? 9999 : Math.round(rand(32, 64) * react / Math.max(0.5, this.PACE));
    if (got === this.you) this.emitCoach("It's yours! Dribble into space, then Pass or Shoot.");
    return true;
  }

  // A loose (stopped) ball: whoever touches it first takes it.
  private checkLoosePickup() {
    const b = this.ball;
    if (b.owner || b.flying || this.gstate !== "live") return;
    let got: Player | null = null, gd = 1e9;
    for (const p of [...this.teamUs, ...this.teamThem]) {
      if (p.frozenTimer && p.frozenTimer > 0) continue;
      const d = Math.hypot(p.x - b.x, p.y - b.y);
      if (d < this.contactRadius(p) + 2 && d < gd) { gd = d; got = p; }
    }
    if (!got) return;
    if (got.side !== b.lastTouch) {
      this.emitCoach(got.side === "us" ? "Loose ball — yours! Go!" : "Reds pick up the loose ball. Get goal-side!");
      this.winBall(got);
    } else this.giveBall(got);
  }

  // A pass that missed its target: the nearest outfield player to where it
  // stopped collects it. If that's an opponent, it's a turnover.
  private looseBall(passer: Player) {
    // A misplaced pass is a turnover whenever a defender is anywhere near it;
    // the passing team only keeps it if no opponent is within reach.
    const opps = (passer.side === "us" ? this.teamThem : this.teamUs).filter((p) => !p.gk);
    if (passer.side !== this.you.side && !opps.includes(this.you)) opps.push(this.you);
    let best: Player | null = null, bd = 1e9;
    for (const p of opps) {
      const dd = dist(p, this.ball);
      if (dd < bd) { bd = dd; best = p; }
    }
    if (!best || bd > 110) {
      best = null; bd = 1e9;
      for (const p of [...this.teamUs, ...this.teamThem]) {
        if (p.gk) continue;
        const dd = dist(p, this.ball);
        if (dd < bd) { bd = dd; best = p; }
      }
    }
    if (!best) return;
    if (best.side !== passer.side) {
      this.emitCoach(
        passer.side === "us"
          ? "Pass went astray — turnover! Shorter, safer passes when you're under pressure."
          : "Reds misplaced it — your ball! Go!"
      );
      this.winBall(best);
    } else {
      this.giveBall(best);
    }
  }

  private resolveShotMiss(side: "us" | "them") {
    this.setRestart({
      type: "goalkick",
      team: side === "us" ? "them" : "us",
      x: W / 2,
      y: side === "us" ? TOP + 40 : BOT - 40,
    });
  }

  // ---------- Ball movement ----------

  private moveBall() {
    if (!this.ball.flying) {
      if (this.ball.owner) {
        const targetX = this.ball.owner.x + Math.cos(this.ball.owner.face) * 12;
        const targetY = this.ball.owner.y + Math.sin(this.ball.owner.face) * 12;
        // Right after a steal, lerp the ball to the new carrier to avoid a visual pop
        // The ball follows the carrier's feet with a slight lag, so a sharp
        // turn rolls the ball around them instead of teleporting it.
        const k = this.stealImmunity > 60 ? 0.3 : 0.5;
        this.ball.x += (targetX - this.ball.x) * k;
        this.ball.y += (targetY - this.ball.y) * k;
      }
      return;
    }

    const ang = Math.atan2(this.ball.ty - this.ball.y, this.ball.tx - this.ball.x);
    const d = Math.hypot(this.ball.tx - this.ball.x, this.ball.ty - this.ball.y);
    // Passes leave the foot quickly and slow as they run out (a weighted pass).
    const sp = this.ball.kind === "shot" ? 13 * this.PACE
      : this.ball.lofted ? 13 * this.PACE * clamp(d / 90, 0.45, 1)
      : 9.5 * this.PACE * clamp(d / 110, 0.32, 1) * this.passTempo;

    if (d <= sp) {
      this.ball.x = this.ball.tx;
      this.ball.y = this.ball.ty;
    } else {
      this.ball.x += Math.cos(ang) * sp;
      this.ball.y += Math.sin(ang) * sp;
    }

    if (this.checkBounds()) return;
    if (this.ball.kind === "pass" && this.checkInterception()) return;
    if (this.ball.kind === "pass" && this.checkReception()) return;
    if (this.ball.kind === "shot" && this.checkShotBlock()) return;
    if (d <= sp) {
      this.ball.flying = false;
      const f = this.ball.onArrive;
      this.ball.onArrive = null;
      if (f) f();
    }
  }

  /** 0 → 1 along a lofted ball's flight (to where it was aimed). */
  // Keeper catch countdown for the renderer: 1 → 0 while the keeper holds it.
  get gkHoldInfo(): { x: number; y: number; frac: number } | null {
    const o = this.ball.owner;
    if (!o || !o.gk || !this.ball.inHands || this.gkCatchHoldMax <= 0) return null;
    return { x: o.x, y: o.y, frac: clamp(this.gkCatchHold / this.gkCatchHoldMax, 0, 1) };
  }

  // Where the #6 opens up when their own keeper has the ball: beside the box,
  // on the side AWAY from where the ball came from (or the emptier side).
  private sixOpenSpot(m: Player, gk: Player, fromX = this.gkFromX): Position {
    const own = m.side === "us" ? BOT : TOP;
    const dir = this.attackDir(m.side);
    let sgn = fromX < W / 2 - 15 ? 1 : fromX > W / 2 + 15 ? -1 : 0;
    if (!sgn) {
      const en = this.enemiesOf(m.side).filter((e) => !e.gk);
      const lft = en.filter((e) => e.x < W / 2).length, rgt = en.length - lft;
      sgn = lft <= rgt ? -1 : 1;
    }
    return { x: clamp(gk.x * 0.3 + W / 2 * 0.7 + sgn * BOX_HALF_W * 1.05, L + 25, R - 25), y: own + dir * (BOX_H + 22) };
  }

  // Where each player resets to while the keeper holds a catch.
  private catchResetTarget(m: Player, gk: Player): Position {
    if (m.side === gk.side) {
      if (this.roleKeyOf(m) === "hold") return this.sixOpenSpot(m, gk);
      const h = this.homeXY(m.side, m.home);
      return { x: h.x, y: h.y };
    }
    // Opponents: drop into their goal-kick pressing shape, behind the build-out
    // line when it's on.
    const setup = GOALKICK_SETUPS[this.goalkickSetupIdx % GOALKICK_SETUPS.length];
    const t = this.oppGoalkickSpot(m, gk.side, setup);
    // Stay on your own flank (the setups are drawn from one team's view).
    const h = this.homeXY(m.side, m.home);
    if (Math.abs(h.x - W / 2) > 40 && Math.sign(t.x - W / 2) !== Math.sign(h.x - W / 2)) t.x = W - t.x;
    return t;
  }

  get loftProgress(): number {
    const b = this.ball;
    if (!b.lofted || !b.flying) return 0;
    return clamp(Math.hypot(b.x - (b.loftSX ?? b.x), b.y - (b.loftSY ?? b.y)) / (b.loftLen ?? 1), 0, 1);
  }

  private checkInterception(): boolean {
    const passerSide = this.ball.lastTouch;
    if (this.ball.lofted) {
      if (this.loftProgress < 0.8) return false; // over everyone's heads
      // Dropping: the defending keeper can come and claim it.
      const gk = passerSide === "us" ? this.gkThem : this.gkUs;
      if (gk && Math.hypot(gk.x - this.ball.x, gk.y - this.ball.y) < 30) {
        this.ball.flying = false; this.ball.onArrive = null; this.ball.lofted = false;
        this.winBall(gk);
        this.emitCoach(gk.side === "us" ? "Your keeper claims the cross!" : "The Reds keeper comes and claims it.");
        return true;
      }
    }
    const oppTeam = passerSide === "us" ? this.teamThem : this.teamUs;
    const pool = [...oppTeam];
    if (this.you.side !== passerSide && !pool.includes(this.you)) pool.push(this.you);

    for (const p of pool) {
      if (p.gk) continue;
      if (p.frozenTimer && p.frozenTimer > 0) continue;
      if (Math.hypot(p.x - this.ball.x, p.y - this.ball.y) < this.skillFor(p.side).intercept) {
        this.ball.flying = false;
        this.ball.onArrive = null;
        this.winBall(p);
        this.emitCoach(
          p.side === "us"
            ? "Intercepted! You read the pass — great anticipation."
            : "Reds cut out the pass. Tighten your passing lanes."
        );
        return true;
      }
    }
    return false;
  }

  // A defender (not the keeper) standing in the shot's path blocks it; the
  // loose ball goes to whoever is nearest.
  private checkShotBlock(): boolean {
    const shooterSide = this.ball.lastTouch;
    const from = this.ball.shotFrom;
    if (!from || Math.hypot(this.ball.x - from.x, this.ball.y - from.y) < 20) return false;
    const pool = [...(shooterSide === "us" ? this.teamThem : this.teamUs)];
    if (this.you.side !== shooterSide && !pool.includes(this.you)) pool.push(this.you);
    for (const p of pool) {
      if (p.gk || (p.frozenTimer && p.frozenTimer > 0)) continue;
      // In the lane: blocks most shots (each frame of contact is a chance).
      if (Math.hypot(p.x - this.ball.x, p.y - this.ball.y) < 13 && Math.random() < 0.4) {
        this.ball.flying = false;
        this.ball.onArrive = null;
        this.emitCoach(shooterSide === "us" ? "Blocked! Find a clearer lane before you shoot." : "Great block!");
        this.winBall(p);
        return true;
      }
    }
    return false;
  }

  private checkBounds(): boolean {
    // A shot reaching the goal line always gets the keeper's attempt first
    // (a fast shot can cross between frames before the dive is judged).
    if (this.ball.kind === "shot" && !this.ball.gkBeaten && this.ball.flying &&
        (this.ball.y <= TOP + 2 || this.ball.y >= BOT - 2)) {
      this.keeperSave(this.ball.y <= TOP + 2 ? this.gkThem : this.gkUs);
      if (!this.ball.flying) return true; // saved
    }
    // Only SHOTS score. A pass/cross/clearance that reaches the goal mouth is
    // gathered by that goal's keeper (a back-pass is simply the keeper's ball).
    if (this.ball.kind !== "shot" && this.ball.x > GX0 - 6 && this.ball.x < GX1 + 6 &&
        (this.ball.y <= TOP + 2 || this.ball.y >= BOT - 2)) {
      const gk = this.ball.y <= TOP + 2 ? this.gkThem : this.gkUs;
      this.ball.flying = false;
      this.ball.onArrive = null;
      gk.x = clamp(this.ball.x, GX0, GX1);
      this.giveBall(gk);
      return true;
    }
    if (this.ball.y <= TOP + 2 && this.ball.x > GX0 && this.ball.x < GX1) {
      this.scoreGoal("us");
      return true;
    }
    if (this.ball.y >= BOT - 2 && this.ball.x > GX0 && this.ball.x < GX1) {
      this.scoreGoal("them");
      return true;
    }
    if (this.ball.x <= L) { this.outThrow(L + 18, this.ball.y); return true; }
    if (this.ball.x >= R) { this.outThrow(R - 18, this.ball.y); return true; }
    if (this.ball.y <= TOP) { this.endLineOut("top"); return true; }
    if (this.ball.y >= BOT) { this.endLineOut("bottom"); return true; }
    return false;
  }

  private outThrow(x: number, y: number) {
    this.ball.flying = false;
    const toTeam = this.ball.lastTouch === "us" ? "them" : "us";
    this.setRestart({
      type: "throwin", team: toTeam,
      x: clamp(x, L + 12, R - 12), y: clamp(y, TOP + 20, BOT - 20),
    });
  }

  private endLineOut(edge: "top" | "bottom") {
    this.ball.flying = false;
    const defendingTeam = edge === "top" ? "them" : "us";
    if (this.ball.lastTouch === defendingTeam) {
      const atkTeam = defendingTeam === "us" ? "them" : "us";
      const cx = this.ball.x < W / 2 ? L + 16 : R - 16;
      const cy = edge === "top" ? TOP + 18 : BOT - 18;
      this.setRestart({ type: "corner", team: atkTeam, x: cx, y: cy });
    } else {
      const cy = edge === "top" ? TOP + 40 : BOT - 40;
      this.setRestart({ type: "goalkick", team: defendingTeam, x: W / 2, y: cy });
    }
  }

  private scoreGoal(team: "us" | "them") {
    this.score[team]++;
    this.gstate = "celebrate";
    // Brief goal celebration (~1.5s, pace-independent) before the kickoff prompt
    // + 3-2-1 countdown takes over.
    this.deadTimer = 90;
    this.emitPill("GOAL!", team);
    this.emitCoach(
      team === "us"
        ? "GOOOAL! Brilliant team play. Reset for kick off."
        : "Reds scored. Heads up — we go again from kick off."
    );
    this.ball.flying = false;
    this.ball.owner = null;
    // Conceding team gets the kickoff
    this.restart = { type: "kickoff", team: team === "us" ? "them" : "us", x: W / 2, y: H / 2, _pending: true };
    this.emit({ type: "goal", team, score: { ...this.score } });
    this.emit({ type: "stateChange", state: "celebrate" });
  }

  // ---------- Player actions ----------

  doPlayerPass(): boolean {
    if (!this.youHasBall || this.gstate !== "live") return false;
    this.mustPassYou = false;
    if (this.contextualPass()) return true;

    // Include GK as a pass target
    const gk = this.you.side === "us" ? this.gkUs : this.gkThem;
    const targets = [...this.mates, gk];

    const PASS_CONE = Math.PI * 0.28; // teammates within ~50° either side of where you face
    const GK_CONE = Math.PI * 0.7;   // wider cone for back-pass to keeper
    let best: Player | null = null, bestScore = -1;
    for (const mt of targets) {
      const cone = mt.gk ? GK_CONE : PASS_CONE;
      const ang = Math.atan2(mt.y - this.you.y, mt.x - this.you.x);
      const off = angDiff(ang, this.you.face);
      if (off > cone) continue;
      const av = this.availability(mt, this.you);
      const aim = 1 - off / cone;
      const sc = av * 0.5 + aim * 0.5;
      if (sc > bestScore) { bestScore = sc; best = mt; }
    }

    if (!best) {
      // No teammate in the cone — errant pass that goes out of bounds or to no one
      const passLen = rand(100, 220);
      const tx = this.you.x + Math.cos(this.you.face) * passLen;
      const ty = this.you.y + Math.sin(this.you.face) * passLen;
      // Don't clamp — let it fly out of bounds, checkBounds will handle the restart
      this.launchBall(this.you, tx, ty, "pass", null);
      this.youHasBall = false;
      this.passCooldown = Math.round(rand(40, 70) / this.PACE);
      this.emitCoach("No one in that direction! Face a teammate before you pass.");
      this.emitActionUpdate();
      return true;
    }

    if (best.gk) {
      this.emitCoach("Back to the keeper! Good composure — let them find the open player.");
    } else {
      this.emitCoach("Good ball! You passed the way you were facing. Now find space again.");
    }
    if (best.gk) this.doPass(this.you, best);
    else {
      // Not auto-guided: the ball goes the way you're FACING, nudged at most ~12°
      // toward the teammate. Face them properly and it's perfect; face away and it
      // goes astray (and can run out of play).
      const want = Math.atan2(best.y - this.you.y, best.x - this.you.x);
      const off = Math.atan2(Math.sin(want - this.you.face), Math.cos(want - this.you.face));
      const ang = this.you.face + clamp(off, -0.21, 0.21);
      const len = Math.hypot(best.x - this.you.x, best.y - this.you.y);
      // A long forward ball (more than ~45% of the pitch, toward their goal) goes in the
      // air, over the press, like a real long ball. Shorter passes stay on the ground.
      const forward = (this.you.side === "us" ? this.you.y - best.y : best.y - this.you.y) > 0;
      const longBall = forward && len > (BOT - TOP) * 0.45;
      if (longBall) this.emitCoach("Over the top! Now push up for the second ball.");
      this.launchBall(this.you, this.you.x + Math.cos(ang) * len, this.you.y + Math.sin(ang) * len, "pass", best, longBall);
    }
    this.passCooldown = Math.round(rand(40, 70) / this.PACE);
    this.emitActionUpdate();
    return true;
  }

  // The Pass button reads the situation (no extra buttons):
  //  • wide in the final third, facing the box  → a lofted CROSS to a runner (or the penalty spot)
  //  • facing goal with a teammate ahead        → a THROUGH BALL into the space in front of them
  private contextualPass(): boolean {
    const y = this.you, face = y.face ?? 0;
    const goalY = y.side === "us" ? TOP : BOT;
    const inward = y.side === "us" ? 1 : -1;            // from the goal line into the pitch
    const toLine = Math.abs(goalY - y.y);
    const mates = this.mates.filter((m) => !(m.frozenTimer && m.frozenTimer > 0));
    const angTo = (x: number, yy: number) => Math.atan2(yy - y.y, x - y.x);
    const offFace = (a: number) => Math.abs(Math.atan2(Math.sin(a - face), Math.cos(a - face)));

    const box = { x: W / 2, y: goalY + inward * BOX_H * 0.55 };
    const wide = Math.abs(y.x - W / 2) > BOX_HALF_W * 0.8;
    if (toLine < (BOT - TOP) / 3 && wide && offFace(angTo(box.x, box.y)) < 1.0) {
      // CROSS: best runner in or arriving at the box, roughly where you're facing.
      let best: Player | null = null, bs = -1e9;
      for (const m of mates) {
        const inArea = Math.abs(m.x - W / 2) < BOX_HALF_W + 60 && Math.abs(m.y - goalY) < BOX_H * 2;
        if (!inArea || offFace(angTo(m.x, m.y)) > 1.1) continue;
        const sc = (1 - Math.abs(m.x - W / 2) / (BOX_HALF_W + 60)) + clamp(this.nearestEnemy(m.x, m.y, m.side) / 60, 0, 1);
        if (sc > bs) { bs = sc; best = m; }
      }
      const tx = best ? best.x + (W / 2 - best.x) * 0.2 : box.x - Math.sign(box.x - y.x) * 10;
      const ty = best ? best.y - inward * 12 : box.y;
      this.launchBall(y, tx, ty, "pass", best, true);
      this.passCooldown = Math.round(rand(40, 70) / this.PACE);
      this.emitCoach(best ? "Cross! Whipped in for the runner." : "Cross into the box — someone attack it!");
      this.emitActionUpdate();
      return true;
    }

    const toGoal = angTo(W / 2, goalY);
    if (toLine < (BOT - TOP) * 0.62 && offFace(toGoal) < 0.75) {
      // THROUGH BALL: a teammate further forward, within ~35° of where you face.
      let best: Player | null = null, bo = 1e9;
      for (const m of mates) {
        const ahead = (Math.abs(m.y - goalY) < toLine - 30);
        const o = offFace(angTo(m.x, m.y));
        if (ahead && o < 0.62 && o < bo) { bo = o; best = m; }
      }
      if (best) {
        // Into the space in front of them, toward goal (they run onto it).
        const ga = Math.atan2(goalY + inward * 30 - best.y, W / 2 - best.x);
        const tx = clamp(best.x + Math.cos(ga) * 60, L + 12, R - 12);
        const ty = clamp(best.y + Math.sin(ga) * 60, TOP + 12, BOT - 12);
        this.launchBall(y, tx, ty, "pass", best);
        this.passCooldown = Math.round(rand(40, 70) / this.PACE);
        this.emitCoach("Through ball! Run onto it.");
        this.emitActionUpdate();
        return true;
      }
    }
    return false;
  }

  doPlayerShoot(): boolean {
    if (this.mustPassYou) { this.emitCoach("Restarts start with a pass — tap Pass."); return false; }
    if (!this.youHasBall || this.gstate !== "live") return false;
    if (this.you.y >= SHOOT_LINE) {
      this.emitCoach("Get into the other team's half to shoot.");
      return false;
    }

    // Aim where you're facing if you're facing the goal; otherwise just shoot
    // at goal (the side you're drifting toward picks the corner).
    const fx = Math.cos(this.you.face), fy = Math.sin(this.you.face);
    const aimX = fy < -0.15 ? this.you.x + fx * (((TOP - 1) - this.you.y) / fy) : this.you.x;
    const p = this.takeShot(this.you, aimX);
    this.emitCoach(
      p >= 0.35 ? "Great shooting spot — close and central!"
        : p >= 0.15 ? "Decent chance. Closer and more central is even better."
        : "Long shot / tight angle — low chance. Get closer to goal or find a better angle."
    );
    this.emitActionUpdate();
    return true;
  }

  get canPass(): boolean {
    return this.youHasBall && this.gstate === "live";
  }

  get canShoot(): boolean {
    return this.youHasBall && this.gstate === "live" && this.you.y < SHOOT_LINE;
  }

  // ---------- Facing ----------

  private updateFacingAll() {
    const all = [...this.teamUs, ...this.teamThem];
    for (const p of all) {
      if (p === this.you) { p.px = p.x; p.py = p.y; continue; } // user facing is set by input
      const dx = p.x - (p.px ?? p.x);
      const dy = p.y - (p.py ?? p.y);
      p.px = p.x;
      p.py = p.y;
      if (p.gk || p === this.ball.owner) {
        // Keepers and AI carriers set their own facing (dives; the ball rides
        // the carrier's facing) — keep the old displacement rule for them.
        if (Math.hypot(dx, dy) > 0.4) p.face = Math.atan2(dy, dx);
        continue;
      }
      // Off-ball players face where they're running, and when standing they
      // turn to watch the ball. Turning is rate-limited so arrows sweep instead
      // of snapping. (Previously facing only updated above 0.4px/frame — faster
      // than shape-holders ever move — so players slid sideways/backwards.)
      const moving = Math.hypot(dx, dy) > 0.06;
      if (!moving && this.gstate !== "live") continue;
      const want = moving ? Math.atan2(dy, dx) : Math.atan2(this.ball.y - p.y, this.ball.x - p.x);
      const cur = p.face ?? want;
      const dA = Math.atan2(Math.sin(want - cur), Math.cos(want - cur));
      p.face = cur + clamp(dA, -0.16, 0.16);
    }
  }

  // ---------- Match end ----------

  // Post-goal: show the "restarting with a kickoff" prompt, set the teams up at
  // their kickoff spots, then start a visible 3-2-1 countdown. The countdown's GO
  // (in update()) calls kickoffKeepScore(team) to put the ball in play.
  private startKickoffCountdown(team: "us" | "them") {
    this.restart = null;
    this.pendingKickoffTeam = team;
    // Stand everyone in their kickoff shape now so the countdown plays over a set
    // pitch. positionKickoff places players without putting the ball live.
    this.positionKickoff(team);
    this.emitPill("Restarting with a kickoff", team);
    this.emitCoach(
      team === "us"
        ? "Restarting with a kickoff — get ready, here we go."
        : "Reds restart with a kickoff — stay switched on."
    );
    this.gstate = "dead";
    this.emit({ type: "stateChange", state: "dead" });
    // Kick off the 3-2-1 overlay (same mechanism as the opening whistle).
    this.countdownPhase = "3";
    this.countdownTimer = 60;
    this.emit({ type: "countdown", value: "3" });
  }

  private kickoffKeepScore(team: "us" | "them") {
    this.positionKickoff(team);
    this.setRestart({ type: "kickoff", team, x: W / 2, y: H / 2 });
  }

  // Position both teams (and keepers) in their kickoff shape for `team` taking
  // the kick. Pulled out of kickoffKeepScore so the post-goal countdown can set
  // the pitch before play resumes.
  private positionKickoff(team: "us" | "them") {
    const midY = H / 2;
    const midX = W / 2;
    const circleR = 76;
    const kickTeam = team; // team taking kickoff
    [this.you, ...this.mates].forEach((p) => {
      const h = this.homeXY(p.side, p.home);
      p.x = h.x;
      p.y = Math.max(h.y, midY + 5);
      // If blues are NOT kicking off, push out of center circle
      if (kickTeam !== "us") {
        const dx = p.x - midX, dy = p.y - midY;
        if (Math.hypot(dx, dy) < circleR) {
          const ang = Math.atan2(dy, dx);
          p.x = midX + Math.cos(ang) * circleR;
          p.y = Math.max(midY + 5, midY + Math.sin(ang) * circleR);
        }
      }
    });
    this.opps.forEach((p) => {
      const h = this.homeXY(p.side, p.home);
      p.x = h.x;
      p.y = Math.min(h.y, midY - 5);
      if (kickTeam !== "them") {
        const dx = p.x - midX, dy = p.y - midY;
        if (Math.hypot(dx, dy) < circleR) {
          const ang = Math.atan2(dy, dx);
          p.x = midX + Math.cos(ang) * circleR;
          p.y = Math.min(midY - 5, midY + Math.sin(ang) * circleR);
        }
      }
    });
    this.gkUs.x = W * 0.5; this.gkUs.y = BOT - 16;
    this.gkThem.x = W * 0.5; this.gkThem.y = TOP + 16;
  }

  private endMatch() {
    this.running = false;
    this.emit({ type: "matchEnd", score: { ...this.score } });
  }

  // ---------- Event helpers ----------

  private emitCoach(message: string) {
    this.emit({ type: "coach", message });
  }

  private emitPill(text: string, team: "us" | "them") {
    const pillType: PillState["type"] =
      text === "GOAL!" ? "dead"
        : text === "Your ball" || (team === "us" && text !== "Reds attacking") ? "att"
          : team === "them" ? "def" : "dead";
    this.emit({ type: "pill", text, pillType });
  }

  private emitActionUpdate() {
    this.lastActionSig = `${this.canPass ? 1 : 0}${this.canShoot ? 1 : 0}`;
    this.emit({ type: "actionUpdate", canPass: this.canPass, canShoot: this.canShoot });
  }

  private coachRestart(r: Restart) {
    const msgs: Record<string, string> = {
      kickoff: "Kick off! Spread out and get the ball moving.",
      throwin: r.team === "us" ? "Our throw-in. Show for it in space." : "Reds throw-in — mark up and get goal-side.",
      goalkick: r.team === "us" ? "Our goal kick. Drop into space to receive." : "Reds goal kick — press high or hold your shape.",
      corner: r.team === "us" ? "Our corner! Find a pocket of space in the box." : "Defending a corner — mark a Red and watch the ball.",
      goal: "",
      freekick: "", // the offside call writes its own message
    };
    if (msgs[r.type]) this.emitCoach(msgs[r.type]);
  }

  get clockDisplay(): string {
    const s = Math.ceil(this.timeLeft / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }
}
