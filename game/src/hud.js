// Instruments and screens. Altitude, speed and heading are always on the
// glass, big enough to read shrunk; the six systems light up as they work;
// the clock names what happens when it runs out.
import { COLOURS, GAME_TITLE, GAME_PITCH, PLANE, SORTIES, SYSTEMS, VALLEY } from './config.js';
import { headingDeg, bearingTo } from './flight.js';
import { terrainFt } from './world.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLOURS.panel;
  ctx.strokeStyle = COLOURS.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill(); ctx.stroke();
}

function text(ctx, str, x, y, size, colour, align = 'left', weight = 700) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
}

export function drawCompass(ctx, W, plane, target) {
  const w = Math.min(460, W * 0.42), x = W / 2 - w / 2, y = 14;
  panel(ctx, x, y, w, 44);
  const deg = headingDeg(plane);
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 6, y + 4, w - 12, 36); ctx.clip();
  const snapped = Math.round(deg / 15) * 15;
  for (let d = -60; d <= 60; d += 15) {
    const hd = ((snapped + d) % 360 + 360) % 360;
    const px = W / 2 + (snapped + d - deg) * (w / 130);
    const label = hd === 0 ? 'N' : hd === 90 ? 'E' : hd === 180 ? 'S' : hd === 270 ? 'W' : String(Math.round(hd / 10)).padStart(2, '0');
    text(ctx, label, px, y + 30, hd % 90 === 0 ? 19 : 13, hd % 90 === 0 ? COLOURS.hudAmber : COLOURS.hudDim, 'center', 800);
  }
  ctx.restore();
  ctx.fillStyle = COLOURS.hudAmber;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 8, y + 44); ctx.lineTo(W / 2 + 8, y + 44); ctx.lineTo(W / 2, y + 32);
  ctx.closePath(); ctx.fill();
  text(ctx, `HDG ${String(deg).padStart(3, '0')}°`, W / 2, y + 68, 17, COLOURS.hudInk, 'center', 900);
  if (target) {
    const rel = bearingTo(plane, target.x, target.z);
    const px = W / 2 + clamp(rel, -1.05, 1.05) * (w / 2.2);
    ctx.fillStyle = COLOURS.hudRed;
    ctx.beginPath();
    ctx.moveTo(px, y + 50); ctx.lineTo(px - 7, y + 62); ctx.lineTo(px + 7, y + 62);
    ctx.closePath(); ctx.fill();
  }
}

// Vertical tape: speed on the left, altitude on the right, value boxed centre.
function drawTape(ctx, x, y, h, value, step, unit, warnBelow) {
  panel(ctx, x, y, 86, h);
  const cy = y + h / 2;
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 3, y + 3, 80, h - 6); ctx.clip();
  const base = Math.round(value / step) * step;
  for (let i = -5; i <= 5; i++) {
    const v = base + i * step;
    if (v < 0) continue;
    const py = cy - (v - value) * (h / (step * 7));
    text(ctx, String(v), x + 43, py + 5, 14, COLOURS.hudDim, 'center', 700);
    ctx.strokeStyle = COLOURS.panelEdge;
    ctx.beginPath(); ctx.moveTo(x + 8, py); ctx.lineTo(x + 22, py); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 64, py); ctx.lineTo(x + 78, py); ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = value < warnBelow ? COLOURS.hudRed : COLOURS.hudAmber;
  ctx.beginPath(); ctx.roundRect(x + 8, cy - 17, 70, 34, 6); ctx.fill();
  text(ctx, String(Math.round(value)), x + 43, cy + 7, 21, '#14202c', 'center', 900);
  text(ctx, unit, x + 43, y + h - 9, 12, COLOURS.hudDim, 'center', 800);
}

function gauge(ctx, x, y, w, label, frac, colour, readout) {
  text(ctx, label, x, y + 4, 13, COLOURS.hudDim, 'left', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x + 74, y - 9, w, 15, 4); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x + 74, y - 9, w * clamp(frac, 0, 1), 15, 4); ctx.fill();
  text(ctx, readout, x + 80 + w, y + 4, 14, COLOURS.hudInk, 'left', 900);
}

export function drawHud(ctx, W, H, state) {
  const { plane, sortie } = state;
  drawCompass(ctx, W, plane, state.ringTarget);
  drawTape(ctx, 16, H * 0.30, H * 0.36, plane.speedKt, 20, 'KNOTS', PLANE.stallKt + 8);
  drawTape(ctx, W - 102, H * 0.30, H * 0.36, plane.altFt, 200, 'FEET', 260);
  const agl = Math.max(0, Math.round(plane.altFt - terrainFt(plane.x, plane.z)));
  text(ctx, `AGL ${agl} FT`, W - 59, H * 0.30 + H * 0.36 + 24, 14, agl < 90 ? COLOURS.hudAmber : COLOURS.hudDim, 'center', 900);
  text(ctx, plane.vsFpm > 60 ? `▲ ${Math.round(plane.vsFpm)} FPM` : plane.vsFpm < -60 ? `▼ ${Math.round(-plane.vsFpm)} FPM` : 'LEVEL',
    W - 59, H * 0.30 - 14, 14, COLOURS.hudDim, 'center', 900);

  // Mission clock with its consequence named, top-left.
  panel(ctx, 16, 14, 318, 104);
  text(ctx, sortie.name, 30, 42, 17, COLOURS.hudInk, 'left', 900);
  const left = Math.max(0, state.clockSec);
  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(Math.floor(left % 60)).padStart(2, '0');
  text(ctx, `FIRE REACHES ${sortie.town.toUpperCase()} IN ${mm}:${ss}`, 30, 68, 16,
    left < 75 ? COLOURS.hudRed : COLOURS.hudAmber, 'left', 900);
  text(ctx, `CONTAINMENT ${state.containment}%   WIND ${Math.round(state.windKt)} KT →`, 30, 92, 15, COLOURS.hudDim, 'left', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(30, 100, 290, 8, 4); ctx.fill();
  ctx.fillStyle = COLOURS.hudGreen;
  ctx.beginPath(); ctx.roundRect(30, 100, 290 * state.containment / 100, 8, 4); ctx.fill();

  // The six systems, numbered, lit while they work. Top-right.
  panel(ctx, W - 316, 14, 300, 150);
  text(ctx, 'SEVEN — SYSTEMS', W - 300, 38, 14, COLOURS.hudDim, 'left', 900);
  SYSTEMS.forEach((sys, i) => {
    const y = 60 + i * 17;
    const active = state.activeSystems.has(sys.id);
    ctx.fillStyle = active ? COLOURS.hudGreen : 'rgba(159,195,217,0.35)';
    ctx.beginPath(); ctx.arc(W - 292, y - 4, 5, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${sys.n} ${sys.name}`, W - 280, y, 14, active ? COLOURS.hudInk : COLOURS.hudDim, 'left', active ? 900 : 700);
    if (sys.id === 'tank') text(ctx, `${Math.round(plane.tank)} L`, W - 30, y, 14, COLOURS.hudAmber, 'right', 900);
    if (sys.id === 'wind') text(ctx, `${Math.round(state.windKt)} KT`, W - 30, y, 14, COLOURS.hudInk, 'right', 900);
    if (sys.id === 'heat') text(ctx, `${Math.round(plane.heat)}°`, W - 30, y, 14, plane.heat > 60 ? COLOURS.hudRed : COLOURS.hudInk, 'right', 900);
  });

  // Airframe gauges, bottom-left.
  panel(ctx, 16, H - 118, 330, 102);
  gauge(ctx, 30, H - 92, 128, 'FUEL', plane.fuel / 100, plane.fuel < 22 ? COLOURS.hudRed : COLOURS.hudAmber, `${Math.round(plane.fuel)}%`);
  gauge(ctx, 30, H - 64, 128, 'HULL', plane.hull / 100, plane.hull < 35 ? COLOURS.hudRed : COLOURS.hudGreen, `${Math.round(plane.hull)}%`);
  gauge(ctx, 30, H - 36, 128, 'THROTTLE', plane.throttle, COLOURS.hudInk, `${Math.round(plane.throttle * 100)}%`);

  // Tank state and the one order that matters right now, bottom-right.
  panel(ctx, W - 346, H - 118, 330, 102);
  gauge(ctx, W - 332, H - 92, 128, 'TANK', plane.tank / PLANE.tankLitres, '#57b6e3', `${Math.round(plane.tank)} L`);
  const order = plane.scooping ? 'SCOOPING — HOLD HER ON THE STEP'
    : plane.tank > 900 ? 'TANK LOADED — SPACE OVER THE RING'
    : plane.landed ? 'STRIP CREW WORKING — THROTTLE UP TO GO'
    : 'SKIM MIRROR LAKE UNDER 60 FT TO SCOOP';
  text(ctx, order, W - 332, H - 58, 15, plane.scooping ? COLOURS.hudGreen : COLOURS.hudAmber, 'left', 900);
  text(ctx, `SCORE ${state.score}   DROPS ${state.drops}   SCOOPS ${state.scoops}`, W - 332, H - 32, 15, COLOURS.hudDim, 'left', 800);

  // Radio line: the valley talking, not instructions.
  if (state.radio) {
    ctx.fillStyle = 'rgba(10,22,34,0.62)';
    const w = Math.min(W * 0.58, 740);
    ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, H - 158, w, 34, 8); ctx.fill();
    text(ctx, state.radio, W / 2, H - 135, 16, '#ffe9b8', 'center', 700);
  }
  if (plane.speedKt < PLANE.stallKt + 6 && !plane.landed) {
    text(ctx, 'STALL — NOSE DOWN, THROTTLE UP', W / 2, H * 0.24, 24, COLOURS.hudRed, 'center', 900);
  }
  if (plane.heat > 66) {
    text(ctx, 'HEAT SOAK — CLIMB OUT OF THE FIRE WEATHER', W / 2, H * 0.24 + 30, 20, COLOURS.hudRed, 'center', 900);
  }
}

function dim(ctx, W, H) {
  ctx.fillStyle = 'rgba(8,16,26,0.55)';
  ctx.fillRect(0, 0, W, H);
}

export function drawTitle(ctx, W, H, sortieIndex) {
  dim(ctx, W, H);
  text(ctx, GAME_TITLE, W / 2, H * 0.20, 92, '#ffffff', 'center', 900);
  text(ctx, GAME_PITCH, W / 2, H * 0.20 + 44, 19, '#ffe9b8', 'center', 700);
  const bw = Math.min(880, W * 0.86), bx = W / 2 - bw / 2;
  panel(ctx, bx, H * 0.34, bw, 238);
  SORTIES.forEach((s, i) => {
    const y = H * 0.34 + 44 + i * 50;
    const picked = i === sortieIndex;
    if (picked) {
      ctx.fillStyle = 'rgba(255,179,64,0.18)';
      ctx.beginPath(); ctx.roundRect(bx + 14, y - 28, bw - 28, 44, 8); ctx.fill();
    }
    text(ctx, `${picked ? '▶' : ' '} ${s.name}`, bx + 30, y, 20, picked ? COLOURS.hudAmber : COLOURS.hudInk, 'left', 900);
    text(ctx, `${s.fires} fire cells · wind ${s.wind} kt · ${s.minutes}:00 to save ${s.town}`, bx + bw - 30, y, 16, COLOURS.hudDim, 'right', 700);
  });
  text(ctx, 'WASD / ARROWS / MOUSE fly · SHIFT+CTRL throttle · SPACE drop · P pause · R restart', W / 2, H * 0.34 + 272, 17, COLOURS.hudInk, 'center', 800);
  text(ctx, '1–4 pick a sortie · ENTER or CLICK to take off from Strip 09', W / 2, H * 0.34 + 302, 19, COLOURS.hudGreen, 'center', 900);
  text(ctx, `${VALLEY.name} · ${VALLEY.lakeName} · ${VALLEY.towns.join(' · ')}`, W / 2, H - 30, 15, COLOURS.hudDim, 'center', 700);
}

export function drawDebrief(ctx, W, H, state) {
  dim(ctx, W, H);
  const won = state.outcome === 'won';
  text(ctx, won ? `${state.sortie.town.toUpperCase()} STANDS` : 'THE VALLEY KEEPS THE SCORE',
    W / 2, H * 0.26, 54, won ? COLOURS.hudGreen : COLOURS.hudRed, 'center', 900);
  text(ctx, state.outcomeLine, W / 2, H * 0.26 + 42, 19, '#ffe9b8', 'center', 700);
  const bw = 560, bx = W / 2 - bw / 2, by = H * 0.40;
  panel(ctx, bx, by, bw, 196);
  const rows = [
    ['Containment', `${state.containment}%`],
    ['Water dropped', `${state.drops} loads · ${Math.round(state.litresDropped)} L`],
    ['Scoops on the step', `${state.scoops}`],
    ['Hull brought home', `${Math.round(state.plane.hull)}%`],
    ['Score', `${state.score}`],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, bx + 34, by + 42 + i * 34, 18, COLOURS.hudDim, 'left', 700);
    text(ctx, v, bx + bw - 34, by + 42 + i * 34, 18, COLOURS.hudInk, 'right', 900);
  });
  text(ctx, won && state.sortieIndex < SORTIES.length - 1
    ? 'ENTER — next sortie · R — fly this one again'
    : 'ENTER or R — fly it again, cleaner', W / 2, by + 246, 19, COLOURS.hudGreen, 'center', 900);
}

export function drawPause(ctx, W, H) {
  dim(ctx, W, H);
  text(ctx, 'PAUSED — SEVEN HOLDS HER BREATH', W / 2, H * 0.42, 36, '#ffffff', 'center', 900);
  text(ctx, 'P to resume · R to restart the sortie', W / 2, H * 0.42 + 42, 18, COLOURS.hudDim, 'center', 700);
}
