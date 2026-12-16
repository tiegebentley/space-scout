import type { Player, Ball, ZoneRule, ZoneCondition } from "@/types/game";
import type { GameEngine } from "./GameEngine";
import { W, H, L, R, TOP, BOT, GX0, GX1, THIRD_1_Y, THIRD_2_Y } from "./constants";

const CONDITION_LABEL: Record<Exclude<ZoneCondition, "always" | "carrier_is">, string> = {
  attacking: "ATK",
  defending: "DEF",
  ball_own_half: "ball own ½",
  ball_opp_half: "ball opp ½",
};

function conditionTag(rule: ZoneRule): string {
  const when = rule.when;
  if (!when || when === "always") return "";
  if (when === "carrier_is") {
    const who = rule.carrierTeam === "us" ? "our" : "their";
    return `  [${who} ${rule.carrierRole ?? "?"} has ball]`;
  }
  return `  [${CONDITION_LABEL[when]}]`;
}

export function renderFrame(ctx: CanvasRenderingContext2D, engine: GameEngine) {
  ctx.clearRect(0, 0, W, H);
  drawPitch(ctx, engine.showBuildoutLines);
  if (!engine.you) return;
  zonePulse++; // advance the receive-zone pulse one step per rendered frame
  drawObjectiveZone(ctx, engine);
  drawCarryLine(ctx, engine);
  if (engine.showZoneEditor) drawWingerZones(ctx, engine);
  // Zone-rule boundary boxes are an authoring aid — hidden during live play so the
  // pitch stays clean. The rules still fully govern movement (clampToZoneRules /
  // roamInZone in the engine); only their visual overlay is gated to the editor.
  if (engine.showZoneEditor) drawZoneRules(ctx, engine);
  drawOffsideLine(ctx, engine);
  drawPassLane(ctx, engine);
  drawKeepers(ctx, engine);
  drawGkHold(ctx, engine);
  drawOutfield(ctx, engine);
  drawYou(ctx, engine);
  drawBall(ctx, engine);
  if ((engine as any).countdownPhase) drawCountdown(ctx, (engine as any).countdownPhase);
}

// Offside line: a dotted yellow line across the pitch, level with the
// second-to-last defender (GK included) of the team defending right now.
// Only drawn when offside is on and the line is set to visible.
function drawOffsideLine(ctx: CanvasRenderingContext2D, engine: GameEngine) {
  const y = engine.offsideLineY;
  if (y == null) return;
  ctx.save();
  ctx.setLineDash([10, 8]);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "rgba(255, 214, 10, 0.95)";
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 3;
  ctx.beginPath();
  ctx.moveTo(L, y);
  ctx.lineTo(R, y);
  ctx.stroke();
  ctx.restore();
}

// Pulse phase for the receive-zone highlight. Advanced once per rendered frame
// in renderFrame (no Date.now/Math.random — keeps rendering deterministic).
let zonePulse = 0;

// Highlight the receiveInZone objective's target box so the player can see where
// to show for the ball. Drawn under the players (called early in renderFrame).
// Coords are ENGINE coords (W×H), identical to the canvas, so we draw directly.
// passCount carryLineY: an amber dashed line across the pitch ("Dribble past
// this line"), green once you're past it with the ball ("Now release it").
function drawCarryLine(ctx: CanvasRenderingContext2D, engine: GameEngine) {
  const cl = engine.carryLine;
  if (!cl) return;
  const t = (Math.sin(zonePulse * 0.08) + 1) / 2;
  const rgb = cl.done ? "43,138,78" : "255,193,7";
  ctx.save();
  ctx.shadowColor = `rgba(${rgb},.9)`;
  ctx.shadowBlur = 8 + t * 10;
  ctx.lineWidth = 5;
  ctx.strokeStyle = `rgba(${rgb},${0.8 + t * 0.2})`;
  ctx.setLineDash([22, 12]);
  ctx.lineDashOffset = -zonePulse * 0.8;
  ctx.beginPath(); ctx.moveTo(L, cl.y); ctx.lineTo(R, cl.y); ctx.stroke();
  ctx.setLineDash([]); ctx.shadowBlur = 0;
  const label = cl.hint ?? (cl.done ? (cl.keep ? "✓ Now keep it" : "✓ Now release it") : "Dribble past this line");
  const ink = cl.hint ? "176,40,32" : cl.done ? "16,94,54" : "120,72,0";
  ctx.font = "800 22px Fredoka, system-ui, sans-serif";
  const tw = ctx.measureText(label).width;
  const pillW = tw + 28, pillH = 32, cx = (L + R) / 2, cy = cl.y + 26;
  ctx.fillStyle = `rgba(${ink},${0.85 + t * 0.15})`;
  roundRect(ctx, cx - pillW / 2, cy - pillH / 2, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(label, cx, cy + 1);
  ctx.restore();
}

function drawObjectiveZone(ctx: CanvasRenderingContext2D, engine: GameEngine) {
  // receiveInZone target (hidden once received) or a scenario startZone (hidden
  // once the rep starts).
  const z = engine.highlightZone;
  if (!z) return;
  const cx = z.x + z.w / 2, cy = z.y + z.h / 2;

  // 0..1 pulse (~1.3s cycle @ 60fps). Drives glow, fill, and the marching-ants
  // dash offset so the box reads as a live "go here" target.
  const t = (Math.sin(zonePulse * 0.08) + 1) / 2;

  // Live feedback: is the player we control standing in the target? When yes the
  // box flips to a solid "✓ in the zone" green so the cue is unmistakable.
  const you = engine.you;
  const inZone = !!you && you.x >= z.x && you.x <= z.x + z.w && you.y >= z.y && you.y <= z.y + z.h;

  // High-contrast amber target (stands out against the green pitch); solid green
  // once you're inside it.
  const rgb = inZone ? "43,138,78" : "255,193,7";
  const ink = inZone ? "16,94,54" : "120,72,0";

  ctx.save();

  // Glowing pulsing fill
  ctx.shadowColor = `rgba(${rgb},.95)`;
  ctx.shadowBlur = 18 + t * 22;
  ctx.fillStyle = `rgba(${rgb},${(inZone ? 0.28 : 0.16) + t * 0.12})`;
  roundRect(ctx, z.x, z.y, z.w, z.h, 16);
  ctx.fill();

  // Thick solid border
  ctx.shadowBlur = 10 + t * 14;
  ctx.lineWidth = 5;
  ctx.strokeStyle = `rgba(${rgb},${0.85 + t * 0.15})`;
  roundRect(ctx, z.x, z.y, z.w, z.h, 16);
  ctx.stroke();

  // Marching-ants inner dashed line (animated, no glow) for the "active" feel
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = `rgba(255,255,255,${0.55 + t * 0.35})`;
  ctx.setLineDash([16, 10]);
  ctx.lineDashOffset = -zonePulse * 0.8;
  roundRect(ctx, z.x + 6, z.y + 6, z.w - 12, z.h - 12, 12);
  ctx.stroke();
  ctx.setLineDash([]);

  // Corner brackets — a target-reticle look that reads instantly as "aim here".
  const bl = Math.min(26, z.w / 3, z.h / 3); // bracket arm length
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.strokeStyle = `rgba(${rgb},1)`;
  ctx.shadowColor = `rgba(${rgb},.95)`;
  ctx.shadowBlur = 12;
  const corner = (x: number, y: number, dx: number, dy: number) => {
    ctx.beginPath();
    ctx.moveTo(x, y + dy * bl); ctx.lineTo(x, y); ctx.lineTo(x + dx * bl, y);
    ctx.stroke();
  };
  corner(z.x, z.y, 1, 1);                 // top-left
  corner(z.x + z.w, z.y, -1, 1);          // top-right
  corner(z.x, z.y + z.h, 1, -1);          // bottom-left
  corner(z.x + z.w, z.y + z.h, -1, -1);   // bottom-right
  ctx.shadowBlur = 0;

  // Label pill centered in the box
  const label = inZone ? "✓ In the zone" : engine.objective?.type === "receiveInZone" ? "Receive here" : "Get here";
  ctx.font = "800 22px Fredoka, system-ui, sans-serif";
  const tw = ctx.measureText(label).width;
  const pillW = tw + 28, pillH = 32;
  ctx.fillStyle = `rgba(${ink},${0.82 + t * 0.18})`;
  roundRect(ctx, cx - pillW / 2, cy - pillH / 2, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, cx, cy + 1);

  ctx.restore();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function depthToY(side: "us" | "them", depth: number): number {
  return side === "us" ? (BOT - (BOT - TOP) * depth) : (TOP + (BOT - TOP) * depth);
}

function drawZoneRules(ctx: CanvasRenderingContext2D, engine: GameEngine) {
  const rules = engine.zoneRules;
  if (!rules || rules.length === 0) return;

  ctx.save();
  for (const rule of rules) {
    const x0 = L + (R - L) * rule.xMin;
    const x1 = L + (R - L) * rule.xMax;
    const y0 = depthToY(rule.team, rule.yMax);
    const y1 = depthToY(rule.team, rule.yMin);
    const yLo = Math.min(y0, y1);
    const yHi = Math.max(y0, y1);
    const w = x1 - x0;
    const h = yHi - yLo;

    // Conditional rules dim out when their condition isn't currently met, so you
    // can see at a glance which layer is governing each player this frame.
    const active = engine.isZoneRuleActive(rule);
    const a = active ? 1 : 0.28;

    const c = rule.team === "us" ? "46,111,224" : "224,70,59";
    ctx.fillStyle = `rgba(${c},${0.10 * a})`;
    ctx.fillRect(x0, yLo, w, h);
    ctx.strokeStyle = `rgba(${c},${0.6 * a})`;
    ctx.lineWidth = active ? 2.5 : 1.5;
    ctx.setLineDash(active ? [8, 5] : [3, 4]);
    ctx.strokeRect(x0, yLo, w, h);
    ctx.setLineDash([]);

    const cond = conditionTag(rule);
    ctx.fillStyle = `rgba(${c},${0.8 * a})`;
    ctx.font = "bold 10px Nunito, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(rule.label + cond, x0 + w / 2, yLo + 13);
  }
  ctx.restore();
}

function drawCountdown(ctx: CanvasRenderingContext2D, phase: "3" | "2" | "1" | "GO") {
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,.45)";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = phase === "GO" ? "900 72px Fredoka, sans-serif" : "900 96px Fredoka, sans-serif";
  ctx.shadowColor = "rgba(0,0,0,.5)";
  ctx.shadowBlur = 18;
  ctx.fillText(phase, W / 2, H / 2);
  ctx.restore();
}

function drawPitch(ctx: CanvasRenderingContext2D, buildoutLines = false) {
  const bands = 10, bh = H / bands;
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = i % 2 ? "#2F9354" : "#2B8A4E";
    ctx.fillRect(0, i * bh, W, bh);
  }
  ctx.strokeStyle = "rgba(255,255,255,.85)";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(L, TOP, R - L, BOT - TOP);
  ctx.beginPath(); ctx.moveTo(L, H / 2); ctx.lineTo(R, H / 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 72, 0, Math.PI * 2); ctx.stroke();
  const boxW = 260, boxH = 70;
  ctx.strokeRect(W / 2 - boxW / 2, TOP, boxW, boxH);
  ctx.strokeRect(W / 2 - boxW / 2, BOT - boxH, boxW, boxH);

  // goals
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#ffffff";
  ctx.beginPath(); ctx.moveTo(GX0, TOP); ctx.lineTo(GX1, TOP); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(GX0, BOT); ctx.lineTo(GX1, BOT); ctx.stroke();

  // net hint
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(255,255,255,.4)";
  for (let n = GX0; n <= GX1; n += 10) {
    ctx.beginPath(); ctx.moveTo(n, TOP); ctx.lineTo(n, TOP - 9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(n, BOT); ctx.lineTo(n, BOT + 9); ctx.stroke();
  }

  // Buildout lines (thirds)
  if (buildoutLines) {
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,.45)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.moveTo(L, THIRD_1_Y); ctx.lineTo(R, THIRD_1_Y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(L, THIRD_2_Y); ctx.lineTo(R, THIRD_2_Y); ctx.stroke();
    ctx.restore();
  }
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, stroke?: string, sw = 2) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = sw;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function arrow(ctx: CanvasRenderingContext2D, p: Player, r: number, color: string) {
  if (p.face == null) return;
  const a = p.face;
  const x0 = p.x + Math.cos(a) * (r + 2);
  const y0 = p.y + Math.sin(a) * (r + 2);
  const x1 = p.x + Math.cos(a) * (r + 11);
  const y1 = p.y + Math.sin(a) * (r + 11);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();

  const ah = 4;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - Math.cos(a - 0.5) * ah, y1 - Math.sin(a - 0.5) * ah);
  ctx.lineTo(x1 - Math.cos(a + 0.5) * ah, y1 - Math.sin(a + 0.5) * ah);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPassLane(ctx: CanvasRenderingContext2D, engine: GameEngine) {
  const { ball, you, gstate } = engine;
  if (!ball.owner || ball.owner.side !== "us" || ball.owner === you || ball.flying || gstate !== "live") return;

  const av = (engine as any).availability
    ? (engine as any).availability(you, ball.owner)
    : 0.5;

  ctx.save();
  ctx.setLineDash([7, 7]);
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.strokeStyle = av > 0.55 ? "rgba(255,197,49,.9)" : "rgba(255,160,150,.5)";
  ctx.globalAlpha = av > 0.35 ? 1 : 0.5;
  ctx.beginPath();
  ctx.moveTo(ball.owner.x, ball.owner.y);
  ctx.lineTo(you.x, you.y);
  ctx.stroke();
  ctx.restore();
}

function playerNumber(ctx: CanvasRenderingContext2D, x: number, y: number, num: number) {
  ctx.fillStyle = "#fff";
  ctx.font = "800 9px Nunito, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(num), x, y);
  ctx.textBaseline = "alphabetic";
}

function drawKeepers(ctx: CanvasRenderingContext2D, engine: GameEngine) {
  const { gkThem, gkUs } = engine;
  dot(ctx, gkThem.x, gkThem.y, 12, "#E0463B", "#5a120d", 2.5);
  dot(ctx, gkUs.x, gkUs.y, 12, "#2E6FE0", "#08285e", 2.5);
  playerNumber(ctx, gkThem.x, gkThem.y, gkThem.number);
  playerNumber(ctx, gkUs.x, gkUs.y, gkUs.number);
}

// Keeper holding a catch: a white ring that runs down until they release it.
function drawGkHold(ctx: CanvasRenderingContext2D, engine: GameEngine) {
  const h = engine.gkHoldInfo;
  if (!h) return;
  ctx.save();
  ctx.beginPath();
  ctx.arc(h.x, h.y, 19, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(255,255,255,.22)";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(h.x, h.y, 19, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * h.frac);
  ctx.strokeStyle = "rgba(255,255,255,.95)";
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.restore();
}

function drawFrozenRing(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 17, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(140,220,255,.85)";
  ctx.setLineDash([5, 4]);
  ctx.stroke();
  ctx.restore();
}

function drawOutfield(ctx: CanvasRenderingContext2D, engine: GameEngine) {
  for (const p of engine.opps) {
    if (p.frozenTimer && p.frozenTimer > 0) drawFrozenRing(ctx, p.x, p.y);
    dot(ctx, p.x, p.y, 12, "#E0463B", "#8E1F18", 2);
    arrow(ctx, p, 12, "rgba(142,31,24,.9)");
    playerNumber(ctx, p.x, p.y, p.number);
  }
  for (const p of engine.mates) {
    if (p.frozenTimer && p.frozenTimer > 0) drawFrozenRing(ctx, p.x, p.y);
    dot(ctx, p.x, p.y, 12, "#2E6FE0", "#0F3C8C", 2);
    arrow(ctx, p, 12, "rgba(15,60,140,.9)");
    playerNumber(ctx, p.x, p.y, p.number);
  }
}

function drawYou(ctx: CanvasRenderingContext2D, engine: GameEngine) {
  const { you } = engine;
  if (you.frozenTimer && you.frozenTimer > 0) {
    drawFrozenRing(ctx, you.x, you.y);
  }
  ctx.save();
  ctx.beginPath();
  ctx.arc(you.x, you.y, 18, 0, Math.PI * 2);
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#FFC531";
  ctx.stroke();
  ctx.restore();

  dot(ctx, you.x, you.y, 14, "#2E6FE0", "#0F3C8C", 2.5);
  arrow(ctx, you, 18, "#FFC531");
  playerNumber(ctx, you.x, you.y, you.number);
}

function drawBall(ctx: CanvasRenderingContext2D, engine: GameEngine) {
  const { ball } = engine;
  const pr = engine.loftProgress;
  if (pr > 0) {
    // In the air: shadow on the grass, ball raised and bigger at the top of the arc.
    const h = Math.sin(pr * Math.PI);
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,.25)";
    ctx.beginPath(); ctx.ellipse(ball.x, ball.y, 6, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    dot(ctx, ball.x, ball.y - h * 16, 6 + h * 3, "#fff", "#0F3C8C", 1.4);
    return;
  }
  dot(ctx, ball.x, ball.y, 6, "#fff", "#0F3C8C", 1.4);
}

function drawWingerZones(ctx: CanvasRenderingContext2D, engine: GameEngine) {
  const { wingerBounds } = engine;
  const pitchW = R - L;

  // LW zone (blue, left side)
  const lwX0 = L + pitchW * wingerBounds.lw.min;
  const lwX1 = L + pitchW * wingerBounds.lw.max;
  ctx.save();
  ctx.fillStyle = "rgba(46,111,224,.12)";
  ctx.fillRect(lwX0, TOP, lwX1 - lwX0, BOT - TOP);
  ctx.strokeStyle = "rgba(46,111,224,.5)";
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(lwX0, TOP, lwX1 - lwX0, BOT - TOP);
  // Inner edge handle (the draggable side)
  ctx.setLineDash([]);
  ctx.strokeStyle = "rgba(46,111,224,.85)";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(lwX1, TOP + 20); ctx.lineTo(lwX1, BOT - 20); ctx.stroke();
  // Label
  ctx.fillStyle = "rgba(46,111,224,.8)";
  ctx.font = "bold 11px Nunito, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("#11 LW", (lwX0 + lwX1) / 2, TOP + 16);
  ctx.restore();

  // RW zone (blue, right side)
  const rwX0 = L + pitchW * wingerBounds.rw.min;
  const rwX1 = L + pitchW * wingerBounds.rw.max;
  ctx.save();
  ctx.fillStyle = "rgba(46,111,224,.12)";
  ctx.fillRect(rwX0, TOP, rwX1 - rwX0, BOT - TOP);
  ctx.strokeStyle = "rgba(46,111,224,.5)";
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(rwX0, TOP, rwX1 - rwX0, BOT - TOP);
  ctx.setLineDash([]);
  ctx.strokeStyle = "rgba(46,111,224,.85)";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(rwX0, TOP + 20); ctx.lineTo(rwX0, BOT - 20); ctx.stroke();
  ctx.fillStyle = "rgba(46,111,224,.8)";
  ctx.font = "bold 11px Nunito, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("#7 RW", (rwX0 + rwX1) / 2, TOP + 16);
  ctx.restore();
}

// Hit-test for zone editor drag handles — returns which edge is being grabbed
export function hitTestZoneEdge(
  fieldX: number, fieldY: number,
  wingerBounds: { lw: { min: number; max: number }; rw: { min: number; max: number } },
): "lw-max" | "rw-min" | null {
  const pitchW = R - L;
  const lwInnerX = L + pitchW * wingerBounds.lw.max;
  const rwInnerX = L + pitchW * wingerBounds.rw.min;
  const threshold = 14;

  if (Math.abs(fieldX - lwInnerX) < threshold && fieldY > TOP && fieldY < BOT) return "lw-max";
  if (Math.abs(fieldX - rwInnerX) < threshold && fieldY > TOP && fieldY < BOT) return "rw-min";
  return null;
}

// Convert a field X position to a winger bound fraction
export function fieldXToBoundFx(fieldX: number): number {
  return Math.max(0.02, Math.min(0.98, (fieldX - L) / (R - L)));
}
