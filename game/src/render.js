// Chase-view renderer: one canvas, painter's order, no engine. The valley is
// projected from the aeroplane's own heading so turns swing the whole world,
// the lake glints, the fire line smokes, and Seven sits big in frame.
import { COLOURS, VALLEY } from './config.js';
import { terrainFt, biomeAt, lakeFactor } from './world.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function makeCamera(plane) {
  const back = 46;
  return {
    x: plane.x - Math.sin(plane.heading) * back,
    z: plane.z - Math.cos(plane.heading) * back,
    altU: plane.altFt / 10 + 13,
    heading: plane.heading,
  };
}

// World point -> screen. Returns null behind the camera.
export function project(cam, W, H, x, z, altFt) {
  const dx = x - cam.x, dz = z - cam.z;
  const sin = Math.sin(cam.heading), cos = Math.cos(cam.heading);
  const fwd = dx * sin + dz * cos;
  const right = dx * cos - dz * sin;
  if (fwd < 9) return null;
  const f = H * 0.95;
  const horizon = H * 0.40;
  return {
    x: W / 2 + (right / fwd) * f,
    y: horizon + ((cam.altU - altFt / 10) / fwd) * f + fwd * 0.012,
    fwd, scale: f / fwd,
  };
}

function poly(ctx, pts, fill) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

const BIOME_FILL = {
  lake: COLOURS.lake, strip: '#4c4c52', burning: '#4a2c1c', scar: COLOURS.scar,
  rock: '#7a7f88', meadow: COLOURS.meadow, dry: COLOURS.meadowDry, forest: COLOURS.forestFloor,
};

function drawSky(ctx, W, H, cam, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.55);
  g.addColorStop(0, COLOURS.skyTop);
  g.addColorStop(0.55, COLOURS.skyMid);
  g.addColorStop(1, COLOURS.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Sun low over the saddle, drifting against the heading like it should.
  const sunRel = ((0.5 - cam.heading) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
  const sx = W / 2 + Math.tan(clamp(sunRel, -1.2, 1.2)) * W * 0.42;
  const sy = H * 0.30;
  const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, 190);
  halo.addColorStop(0, 'rgba(255,243,207,0.95)');
  halo.addColorStop(0.25, 'rgba(255,214,140,0.45)');
  halo.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sx - 200, sy - 200, 400, 400);
  ctx.fillStyle = COLOURS.sun;
  ctx.beginPath(); ctx.arc(sx, sy, 26, 0, Math.PI * 2); ctx.fill();
  // Smoke haze band over the fire side of the valley.
  ctx.fillStyle = 'rgba(90,70,58,0.20)';
  ctx.fillRect(0, H * 0.30, W, H * 0.16);
  void t;
}

function drawRidges(ctx, W, H, cam) {
  for (const [dist, lift, colour] of [[2400, 300, COLOURS.ridgeFar], [1700, 210, COLOURS.ridgeNear]]) {
    ctx.beginPath();
    ctx.moveTo(-40, H * 0.46);
    for (let i = 0; i <= 24; i++) {
      const a = cam.heading + (i / 24 - 0.5) * 1.9;
      const wx = cam.x + Math.sin(a) * dist;
      const wz = cam.z + Math.cos(a) * dist;
      const peak = terrainFt(wx, wz) / 10;
      const sx = (i / 24) * (W + 80) - 40;
      const sy = H * 0.46 - clamp(peak, 0, lift) * (H / 900) - Math.sin(i * 2.3 + dist) * 12;
      ctx.lineTo(sx, sy);
    }
    ctx.lineTo(W + 40, H * 0.46);
    ctx.closePath();
    ctx.fillStyle = colour;
    ctx.fill();
  }
}

function drawGround(ctx, W, H, cam, world) {
  // Base earth below the horizon so near cells behind the camera never leave
  // sky showing where the valley floor should be.
  const base = ctx.createLinearGradient(0, H * 0.40, 0, H);
  base.addColorStop(0, '#5d7d4c');
  base.addColorStop(0.45, '#4c6b3e');
  base.addColorStop(1, '#3a5731');
  ctx.fillStyle = base;
  ctx.fillRect(0, H * 0.40, W, H * 0.60);
  const step = 58;
  const cells = [];
  const gx0 = Math.floor((cam.x - 1150) / step), gx1 = Math.ceil((cam.x + 1150) / step);
  const gz0 = Math.floor((cam.z - 500) / step), gz1 = Math.ceil((cam.z + 1900) / step);
  for (let gx = gx0; gx <= gx1; gx++) {
    for (let gz = gz0; gz <= gz1; gz++) {
      const x = gx * step, z = gz * step;
      const c = project(cam, W, H, x + step / 2, z + step / 2, terrainFt(x, z));
      if (!c || c.fwd > 2100) continue;
      cells.push({ x, z, fwd: c.fwd });
    }
  }
  cells.sort((a, b) => b.fwd - a.fwd);
  for (const cell of cells) {
    const { x, z } = cell;
    const corners = [[x, z], [x + step, z], [x + step, z + step], [x, z + step]]
      .map(([cx, cz]) => project(cam, W, H, cx, cz, terrainFt(cx, cz)));
    if (corners.some((p) => !p)) continue;
    const biome = biomeAt(x + step / 2, z + step / 2, world.fires);
    let fill = BIOME_FILL[biome];
    if (biome === 'forest' && ((x / step + z / step) % 2 === 0)) fill = '#3d5c35';
    if (biome === 'meadow' && ((x / step) % 3 === 0)) fill = '#8aa85c';
    poly(ctx, corners, fill);
    if (biome === 'lake' && cell.fwd < 900) {
      // Sun glints: short bright strokes that sell water at a glance.
      const c = corners[0];
      ctx.strokeStyle = 'rgba(191,230,242,0.5)';
      ctx.lineWidth = Math.max(1, 90 / cell.fwd);
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(c.x + (corners[1].x - c.x) * 0.55, c.y + (corners[1].y - c.y) * 0.55);
      ctx.stroke();
    }
  }
}

function drawStrip(ctx, W, H, cam, t) {
  const S = VALLEY.strip;
  const hw = S.width / 2, hl = S.length / 2;
  const corners = [[S.x - hw, S.z - hl], [S.x + hw, S.z - hl], [S.x + hw, S.z + hl], [S.x - hw, S.z + hl]]
    .map(([x, z]) => project(cam, W, H, x, z, terrainFt(x, z) + 4));
  if (corners.some((p) => !p)) return;
  poly(ctx, corners, '#3c3f45');
  // Centreline dashes and the big 09 numerals at the threshold.
  ctx.strokeStyle = '#f5f2e6';
  for (let i = 0; i < 9; i++) {
    const z0 = S.z - hl + 24 + i * 36;
    const a = project(cam, W, H, S.x, z0, terrainFt(S.x, z0) + 6);
    const b = project(cam, W, H, S.x, z0 + 18, terrainFt(S.x, z0 + 18) + 6);
    if (!a || !b) continue;
    ctx.lineWidth = clamp(a.scale * 0.55, 1, 7);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  const num = project(cam, W, H, S.x, S.z - hl + 42, terrainFt(S.x, S.z) + 6);
  if (num && num.fwd < 1100) {
    ctx.fillStyle = '#f5f2e6';
    ctx.font = `900 ${clamp(num.scale * 15, 8, 64)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('09', num.x, num.y);
  }
  // Edge lights, blinking in sequence toward the threshold.
  for (let i = 0; i <= 10; i++) {
    const z = S.z - hl + i * (S.length / 10);
    for (const side of [-1, 1]) {
      const p = project(cam, W, H, S.x + side * (hw + 3), z, terrainFt(S.x, z) + 14);
      if (!p || p.fwd > 1500) continue;
      const on = Math.sin(t * 4 - i * 0.7) > 0;
      ctx.fillStyle = on ? '#ffd23e' : '#8a6d2a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, clamp(p.scale * 1.5, 1.2, 5), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawTown(ctx, W, H, cam, world) {
  const items = [];
  for (const h of world.houses) {
    const p = project(cam, W, H, h.x, h.z, terrainFt(h.x, h.z));
    if (p && p.fwd < 1700) items.push({ h, p });
  }
  items.sort((a, b) => b.p.fwd - a.p.fwd);
  for (const { h, p } of items) {
    const w = clamp(p.scale * h.w, 2, 90);
    const hh = clamp(p.scale * h.h, 2, 60);
    ctx.fillStyle = h.roof > 0.5 ? '#8a5a44' : '#6d6a63';
    ctx.fillRect(p.x - w / 2, p.y - hh, w, hh);
    ctx.fillStyle = h.roof > 0.5 ? '#5d3a2a' : '#45423d';
    ctx.beginPath();
    ctx.moveTo(p.x - w * 0.62, p.y - hh);
    ctx.lineTo(p.x, p.y - hh * 1.55);
    ctx.lineTo(p.x + w * 0.62, p.y - hh);
    ctx.closePath(); ctx.fill();
    if (h.lit && p.fwd < 900) {
      ctx.fillStyle = '#ffd98a';
      const ww = Math.max(1.5, w * 0.16);
      ctx.fillRect(p.x - w * 0.28, p.y - hh * 0.62, ww, ww);
      ctx.fillRect(p.x + w * 0.14, p.y - hh * 0.62, ww, ww);
    }
  }
}

function drawTrees(ctx, W, H, cam, world) {
  const items = [];
  for (const tr of world.trees) {
    const p = project(cam, W, H, tr.x, tr.z, terrainFt(tr.x, tr.z));
    if (p && p.fwd < 1500) items.push({ tr, p });
  }
  items.sort((a, b) => b.p.fwd - a.p.fwd);
  for (const { tr, p } of items) {
    const h = clamp(p.scale * tr.h * 0.72, 2, 92);
    const w = h * 0.34;
    ctx.fillStyle = tr.tone > 0.6 ? COLOURS.pineLit : COLOURS.pine;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - h);
    ctx.lineTo(p.x - w, p.y);
    ctx.lineTo(p.x + w, p.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,160,0.35)';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - h);
    ctx.lineTo(p.x + w * 0.35, p.y - h * 0.25);
    ctx.lineTo(p.x + w, p.y);
    ctx.closePath(); ctx.fill();
  }
}

function drawFires(ctx, W, H, cam, world, t, windKt) {
  const items = [];
  for (const f of world.fires) {
    const p = project(cam, W, H, f.x, f.z, terrainFt(f.x, f.z));
    if (p && p.fwd < 2000) items.push({ f, p });
  }
  items.sort((a, b) => b.p.fwd - a.p.fwd);
  for (const { f, p } of items) {
    const base = clamp(p.scale * (20 + f.intensity * 26), 3, 118);
    if (f.intensity <= 0.03) {
      // Soaked scar: steam wisps instead of flame.
      ctx.fillStyle = 'rgba(220,228,232,0.4)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - base * 0.3, base * 0.8, base * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    // Smoke column leaning downwind.
    const lean = windKt * base * 0.012;
    for (let i = 0; i < 4; i++) {
      const k = i / 4;
      ctx.fillStyle = `rgba(66,58,54,${0.42 - k * 0.09})`;
      ctx.beginPath();
      ctx.ellipse(
        p.x + lean * k * 3 + Math.sin(t * 0.8 + f.phase + i) * base * 0.08,
        p.y - base * (0.9 + k * 1.5),
        base * (0.55 + k * 0.75), base * (0.34 + k * 0.4), 0, 0, Math.PI * 2,
      );
      ctx.fill();
    }
    // Three tongues of flame, core brightest.
    for (const [off, hs, colour] of [[-0.42, 0.8, COLOURS.flameEdge], [0, 1.15, COLOURS.flameMid], [0.4, 0.72, COLOURS.flameEdge], [0, 0.66, COLOURS.flameCore]]) {
      const flick = 0.88 + 0.22 * Math.sin(t * 11 + f.phase * 7 + off * 9);
      const fh = base * hs * flick * (0.5 + f.intensity * 0.7);
      const fw = base * 0.34;
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(p.x + off * base - fw, p.y);
      ctx.quadraticCurveTo(p.x + off * base - fw * 0.3, p.y - fh * 0.6, p.x + off * base + lean * 0.4, p.y - fh);
      ctx.quadraticCurveTo(p.x + off * base + fw * 0.5, p.y - fh * 0.55, p.x + off * base + fw, p.y);
      ctx.closePath(); ctx.fill();
    }
    // Ember glow on the ground.
    ctx.fillStyle = 'rgba(240,127,19,0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, base * 0.95, base * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// The drop ring: a target ellipse over the hottest cell plus a light pillar,
// so "where the water goes" is readable in one glance at any size.
export function drawDropRing(ctx, W, H, cam, target, t) {
  if (!target) return;
  const alt = terrainFt(target.x, target.z);
  const c = project(cam, W, H, target.x, target.z, alt + 10);
  if (!c) return;
  const r = clamp(c.scale * 62, 14, 300);
  ctx.strokeStyle = COLOURS.hudAmber;
  ctx.lineWidth = clamp(r * 0.045, 2, 7);
  ctx.setLineDash([r * 0.22, r * 0.13]);
  ctx.lineDashOffset = -t * 60;
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, r, r * 0.34, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  const top = project(cam, W, H, target.x, target.z, alt + 620);
  if (top) {
    const grad = ctx.createLinearGradient(0, top.y, 0, c.y);
    grad.addColorStop(0, 'rgba(255,179,64,0)');
    grad.addColorStop(1, 'rgba(255,179,64,0.30)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(c.x - r * 0.5, c.y);
    ctx.lineTo(top.x - r * 0.12, top.y);
    ctx.lineTo(top.x + r * 0.12, top.y);
    ctx.lineTo(c.x + r * 0.5, c.y);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = COLOURS.hudAmber;
  ctx.font = `800 ${clamp(r * 0.24, 11, 30)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('DROP HERE', c.x, c.y - r * 0.5);
}

// Scoop lane buoys on Mirror Lake: two lines of orange floats to skim between.
function drawScoopLane(ctx, W, H, cam, t) {
  const L = VALLEY.lake;
  for (let i = 0; i < 9; i++) {
    const z = L.z - L.rz * 0.8 + i * (L.rz * 1.6 / 8);
    for (const side of [-1, 1]) {
      const x = L.x + side * 46;
      const p = project(cam, W, H, x, z, terrainFt(x, z) + 16 + Math.sin(t * 2 + i) * 3);
      if (!p || p.fwd > 1600) continue;
      const r = clamp(p.scale * 2.2, 1.4, 7);
      ctx.fillStyle = i % 2 ? '#f4f1e8' : COLOURS.hullOrange;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  const label = project(cam, W, H, L.x, L.z + L.rz * 0.55, 240);
  if (label && label.fwd < 1700 && lakeFactor(L.x, L.z) > 0) {
    ctx.fillStyle = 'rgba(234,246,255,0.92)';
    ctx.font = `800 ${clamp(label.scale * 13, 10, 30)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('MIRROR LAKE — SCOOP LANE', label.x, label.y);
  }
}

export function drawParticles(ctx, W, H, cam, particles) {
  for (const pt of particles) {
    const p = project(cam, W, H, pt.x, pt.z, pt.altFt);
    if (!p) continue;
    const r = clamp(p.scale * pt.size, 1, 26) * (1 - pt.age / pt.life * 0.4);
    ctx.fillStyle = pt.colour;
    ctx.globalAlpha = clamp(1 - pt.age / pt.life, 0, 1) * pt.alpha;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Seven herself, chase view: high wing, twin props, floats, belly doors,
// orange cheatline, tail number. Bank rolls her; the tank doors open on drop.
export function drawPlane(ctx, W, H, plane, t) {
  const cx = W / 2;
  const cy = H * 0.66 + Math.sin(t * 1.6) * 3 - plane.pitch * H * 0.05;
  const s = H / 720;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.bank * 0.72);
  ctx.scale(s, s);
  // Soft shadow blob is drawn on the ground pass; here: spray and slipstream.
  if (plane.spray > 0.05) {
    ctx.fillStyle = 'rgba(200,235,250,0.75)';
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1;
      const k = (i * 37 % 100) / 100;
      ctx.beginPath();
      ctx.ellipse(side * (60 + k * 190), 66 + k * 58, 16 + k * 30, 6 + k * 9, side * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Tailplane and fin.
  ctx.fillStyle = COLOURS.hullOrange;
  ctx.beginPath();
  ctx.moveTo(-102, 20); ctx.lineTo(102, 20); ctx.lineTo(84, 36); ctx.lineTo(-84, 36);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = COLOURS.hullWhite;
  ctx.beginPath();
  ctx.moveTo(-13, 34); ctx.lineTo(0, -58); ctx.lineTo(15, 34);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = COLOURS.hullDark;
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('7', 1, 22);
  // Main wing with orange tips and lit nav lights.
  const wingGrad = ctx.createLinearGradient(-330, 0, 330, 0);
  wingGrad.addColorStop(0, COLOURS.hullOrange);
  wingGrad.addColorStop(0.16, COLOURS.hullWhite);
  wingGrad.addColorStop(0.5, '#d9d4c6');
  wingGrad.addColorStop(0.84, COLOURS.hullWhite);
  wingGrad.addColorStop(1, COLOURS.hullOrange);
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-338, -34); ctx.lineTo(-64, -52); ctx.lineTo(64, -52); ctx.lineTo(338, -34);
  ctx.lineTo(322, -8); ctx.lineTo(64, -22); ctx.lineTo(-64, -22); ctx.lineTo(-322, -8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff5347';
  ctx.beginPath(); ctx.arc(-332, -26, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#57e389';
  ctx.beginPath(); ctx.arc(332, -26, 7, 0, Math.PI * 2); ctx.fill();
  // Engine nacelles and spinning props (blurred disc + blade ghosts).
  for (const side of [-1, 1]) {
    const ex = side * 148;
    ctx.fillStyle = COLOURS.hullDark;
    ctx.beginPath();
    ctx.ellipse(ex, -30, 27, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(38,48,58,0.30)';
    ctx.beginPath(); ctx.ellipse(ex, -30, 15, 74, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(20,26,34,0.85)';
    ctx.lineWidth = 7;
    for (let b = 0; b < 3; b++) {
      const a = plane.propAngle * (side > 0 ? 1 : -1) + b * (Math.PI * 2 / 3);
      ctx.beginPath();
      ctx.moveTo(ex, -30);
      ctx.lineTo(ex + Math.sin(a) * 13, -30 + Math.cos(a) * 72);
      ctx.stroke();
    }
    ctx.fillStyle = COLOURS.hullOrange;
    ctx.beginPath(); ctx.arc(ex, -30, 9, 0, Math.PI * 2); ctx.fill();
  }
  // Fuselage: boat hull, cockpit glass, cheatline, belly doors.
  const bodyGrad = ctx.createLinearGradient(0, -92, 0, 84);
  bodyGrad.addColorStop(0, '#ffffff');
  bodyGrad.addColorStop(0.55, COLOURS.hullWhite);
  bodyGrad.addColorStop(1, '#c9c2b2');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-46, 58);
  ctx.quadraticCurveTo(-58, -30, -34, -72);
  ctx.quadraticCurveTo(0, -96, 34, -72);
  ctx.quadraticCurveTo(58, -30, 46, 58);
  ctx.quadraticCurveTo(0, 84, -46, 58);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = COLOURS.hullOrange;
  ctx.beginPath();
  ctx.moveTo(-52, 6); ctx.lineTo(52, 6); ctx.lineTo(48, 30); ctx.lineTo(-48, 30);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#17384f';
  ctx.beginPath();
  ctx.moveTo(-30, -58);
  ctx.quadraticCurveTo(0, -80, 30, -58);
  ctx.lineTo(24, -34); ctx.lineTo(-24, -34);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(191,230,242,0.75)';
  ctx.beginPath();
  ctx.moveTo(-22, -56); ctx.lineTo(-4, -70); ctx.lineTo(2, -40); ctx.lineTo(-16, -38);
  ctx.closePath(); ctx.fill();
  // Belly doors: shut, or swung open with water sheeting out.
  const open = clamp(plane.dropping, 0, 1);
  ctx.fillStyle = COLOURS.hullDark;
  ctx.save();
  ctx.translate(-8, 62); ctx.rotate(open * 0.9);
  ctx.fillRect(-34, 0, 34, 12);
  ctx.restore();
  ctx.save();
  ctx.translate(8, 62); ctx.rotate(-open * 0.9);
  ctx.fillRect(0, 0, 34, 12);
  ctx.restore();
  if (open > 0.1) {
    ctx.fillStyle = 'rgba(160,220,245,0.55)';
    ctx.beginPath();
    ctx.moveTo(-30, 66); ctx.lineTo(30, 66); ctx.lineTo(64, 196); ctx.lineTo(-64, 196);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(230,248,255,0.8)';
    for (let i = 0; i < 18; i++) {
      const k = (i * 53 % 100) / 100;
      ctx.beginPath();
      ctx.ellipse((k - 0.5) * 120, 90 + k * 130, 7 + k * 13, 12 + k * 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Wing floats on struts.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = COLOURS.hullDark;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(side * 196, -14); ctx.lineTo(side * 206, 26);
    ctx.stroke();
    ctx.fillStyle = COLOURS.hullOrange;
    ctx.beginPath();
    ctx.ellipse(side * 208, 38, 11, 25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.ellipse(side * 204, 30, 4, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawScene(ctx, W, H, state) {
  const cam = makeCamera(state.plane);
  drawSky(ctx, W, H, cam, state.t);
  drawRidges(ctx, W, H, cam);
  drawGround(ctx, W, H, cam, state.world);
  drawStrip(ctx, W, H, cam, state.t);
  drawTown(ctx, W, H, cam, state.world);
  drawTrees(ctx, W, H, cam, state.world);
  drawScoopLane(ctx, W, H, cam, state.t);
  drawFires(ctx, W, H, cam, state.world, state.t, state.windKt);
  drawDropRing(ctx, W, H, cam, state.ringTarget, state.t);
  drawParticles(ctx, W, H, cam, state.particles);
  drawPlane(ctx, W, H, state.plane, state.t);
  return cam;
}
