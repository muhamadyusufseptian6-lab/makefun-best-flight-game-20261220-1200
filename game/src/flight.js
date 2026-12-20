// Flight model and sortie state: throttle discipline, a heavy tank that
// climbs like it means it, scoop drag on the step, heat, fuel and hull.
import { PLANE, VALLEY } from './config.js';
import { terrainFt, lakeFactor, onStrip } from './world.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, k) => a + (b - a) * k;

export function newPlane(sortie) {
  return {
    x: VALLEY.strip.x, z: VALLEY.strip.z - 620, altFt: 950,
    heading: 0, // radians, 0 = north (+z), clockwise seen from above
    speedKt: 112, throttle: 0.62, bank: 0, pitch: 0, vsFpm: 0,
    tank: 0, fuel: sortie.fuel, hull: 100, heat: 0,
    scooping: false, dropping: 0, landed: false, crashed: '',
    propAngle: 0, spray: 0,
  };
}

// controls: { bank -1..1, pitch -1..1, throttleDelta, drop }
export function stepPlane(p, controls, windKt, gustKt, t, dt) {
  if (p.crashed) return;
  p.throttle = clamp(p.throttle + controls.throttleDelta * dt * 0.55, 0, 1);
  const load = p.tank / PLANE.tankLitres; // 0 empty .. 1 full of lake

  // Bank turns the aeroplane; a full tank turns it like a loaded truck.
  const targetBank = controls.bank * 0.85;
  p.bank = lerp(p.bank, targetBank, 1 - Math.exp(-dt * 3.2));
  const turnRate = Math.sin(p.bank) * (0.62 - load * 0.18) * clamp(p.speedKt / 110, 0.4, 1.25);
  p.heading += turnRate * dt;

  // Pitch trades speed for height; throttle and load decide who wins.
  p.pitch = lerp(p.pitch, controls.pitch * 0.42, 1 - Math.exp(-dt * 2.6));
  const thrust = p.throttle * 46 - load * 13;
  const drag = 8 + p.speedKt * 0.16 + Math.abs(p.bank) * 9 + (p.scooping ? 10 : 0);
  p.speedKt = clamp(p.speedKt + (thrust - drag - Math.sin(p.pitch) * 34) * dt, 34, PLANE.maxKt);
  const lift = clamp((p.speedKt - PLANE.stallKt) / 55, -0.6, 1);
  p.vsFpm = lerp(p.vsFpm, (Math.sin(p.pitch) * p.speedKt * 11 + lift * 260 - load * 330), 1 - Math.exp(-dt * 1.8));
  if (p.speedKt < PLANE.stallKt) p.vsFpm -= (PLANE.stallKt - p.speedKt) * 22; // the stall bites
  p.altFt = clamp(p.altFt + (p.vsFpm / 60) * dt, 0, PLANE.ceilingFt);

  // Move through the valley; wind is a real push, gusts a shove.
  const v = p.speedKt * 0.42; // world units per second
  const gust = Math.sin(t * 0.9) * gustKt + Math.sin(t * 2.7 + 1.3) * gustKt * 0.4;
  p.x += (Math.sin(p.heading) * v + (windKt + gust) * 0.11) * dt;
  p.z += Math.cos(p.heading) * v * dt;
  p.x = clamp(p.x, -560, 560);
  p.z = clamp(p.z, -1150, 2100);
  p.propAngle += dt * (14 + p.throttle * 46);

  // Scoop: low, fast enough to stay on the step, over Mirror Lake.
  const agl = p.altFt - terrainFt(p.x, p.z);
  p.scooping = lakeFactor(p.x, p.z) > 0.55 && agl < 65 && p.speedKt > 78 && p.tank < PLANE.tankLitres;
  if (p.scooping) {
    p.tank = Math.min(PLANE.tankLitres, p.tank + PLANE.scoopRate * dt);
    p.spray = 1;
    p.altFt = Math.max(p.altFt, terrainFt(p.x, p.z) + 20); // planing on the step
    p.vsFpm = Math.max(p.vsFpm, -40);
    p.hull = Math.max(0, p.hull - dt * 0.7); // the step is not gentle
  } else {
    p.spray = Math.max(0, p.spray - dt * 2.2);
  }

  // Fuel burns with throttle; an empty tank of fuel is a glider with opinions.
  p.fuel = Math.max(0, p.fuel - dt * (0.16 + p.throttle * 0.5));
  if (p.fuel <= 0) p.throttle = Math.max(0, p.throttle - dt * 0.4);

  // Ground truth: strip landing, lake ditching, or the valley floor.
  p.landed = false;
  if (agl <= 14) {
    if (onStrip(p.x, p.z) && p.speedKt < 96 && Math.abs(p.bank) < 0.3) {
      p.landed = true;
      p.altFt = terrainFt(p.x, p.z) + 10;
      p.vsFpm = 0;
    } else if (lakeFactor(p.x, p.z) > 0.6 && p.speedKt < 92) {
      p.altFt = terrainFt(p.x, p.z) + 8; // floating; throttle up to take off again
      p.vsFpm = Math.max(0, p.vsFpm);
    } else if (p.vsFpm < -620 || p.speedKt > 118 || Math.abs(p.bank) > 0.55) {
      p.crashed = lakeFactor(p.x, p.z) > 0.6
        ? 'You cartwheeled on Mirror Lake. The probes found the bottom first.'
        : 'You flew Seven into the valley floor. The pines keep what they catch.';
    } else {
      p.hull = Math.max(0, p.hull - dt * 26);
      p.altFt = terrainFt(p.x, p.z) + 12;
      p.vsFpm = Math.abs(p.vsFpm) * 0.3;
    }
  }
  if (p.hull <= 0 && !p.crashed) p.crashed = 'The hull gave up before the fire did. Seven settles into the ash.';
}

// Heat soak from flying low through the fire's own weather.
export function stepHeat(p, fires, dt) {
  let worst = 0;
  for (const f of fires) {
    if (f.intensity <= 0.05) continue;
    const d = Math.hypot(p.x - f.x, p.z - f.z);
    const reach = 150 + f.intensity * 130;
    if (d < reach && p.altFt < 850) worst = Math.max(worst, f.intensity * (1 - d / reach));
  }
  p.heat = clamp(p.heat + (worst > 0.12 ? worst * dt * 13 : -dt * 9), 0, 100);
  if (p.heat > 72) p.hull = Math.max(0, p.hull - dt * (p.heat - 72) * 0.16);
  return worst;
}

export function headingDeg(p) {
  return ((Math.round(p.heading * 180 / Math.PI) % 360) + 360) % 360;
}

export function bearingTo(p, x, z) {
  const want = Math.atan2(x - p.x, z - p.z);
  let rel = want - p.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  return rel; // radians off the nose, + = target to starboard
}
