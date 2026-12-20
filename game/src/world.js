// The valley itself: seeded terrain, pine stands, three towns, Mirror Lake,
// Strip 09, and a fire line that spreads downwind whether you watch it or not.
import { VALLEY } from './config.js';

// Deterministic RNG so every screenshot and every replay is the same valley.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Ridge height in feet: valley walls east and west, a saddle at the far end.
export function terrainFt(x, z) {
  const wall = Math.pow(Math.abs(x) / 430, 2.6) * 2400;
  const saddle = Math.max(0, (z - 1500) / 900) * 900;
  const roll = Math.sin(x * 0.011 + z * 0.004) * 90 + Math.cos(z * 0.009 - x * 0.006) * 70;
  let h = Math.max(0, wall + saddle + roll * clamp(Math.abs(x) / 300, 0.15, 1));
  const lake = lakeFactor(x, z);
  if (lake > 0.25) h = h * (1 - lake) + 0 * lake; // Mirror Lake sits flat at datum
  if (Math.abs(x) < 240 && z > -700 && z < 240) h *= 0.25; // town meadow + strip bench
  return h;
}

// 1 inside Mirror Lake, fading to 0 at the shore.
export function lakeFactor(x, z) {
  const L = VALLEY.lake;
  const d = ((x - L.x) / L.rx) ** 2 + ((z - L.z) / L.rz) ** 2;
  return clamp(1.15 - d, 0, 1);
}

export function onStrip(x, z) {
  const S = VALLEY.strip;
  return Math.abs(x - S.x) < S.width / 2 && Math.abs(z - S.z) < S.length / 2;
}

// What colour a ground patch wears, by place rather than by noise alone.
export function biomeAt(x, z, fires) {
  if (lakeFactor(x, z) > 0.55) return 'lake';
  if (onStrip(x, z)) return 'strip';
  for (const f of fires) {
    const d2 = (x - f.x) ** 2 + (z - f.z) ** 2;
    if (d2 < f.scarR * f.scarR) return f.intensity > 0.12 ? 'burning' : 'scar';
  }
  const h = terrainFt(x, z);
  if (h > 1950) return 'rock';
  if (Math.abs(x) < 190 && z < 150) return 'meadow';
  return (Math.sin(x * 0.05) + Math.cos(z * 0.043)) > 1.45 ? 'dry' : 'forest';
}

export function buildWorld(sortie, seed) {
  const rng = makeRng(seed);
  const trees = [];
  for (let i = 0; i < 900; i++) {
    const x = (rng() - 0.5) * 980;
    const z = -950 + rng() * 2900;
    if (lakeFactor(x, z) > 0.3 || onStrip(x, z)) continue;
    if (Math.abs(x) < 170 && z < 120) continue; // the town meadow stays clear
    trees.push({ x, z, h: 26 + rng() * 30, tone: rng() });
  }
  const houses = [];
  const townAt = [
    { name: VALLEY.towns[0], x: 60, z: -180, n: 26 },
    { name: VALLEY.towns[1], x: 250, z: 430, n: 16 },
    { name: VALLEY.towns[2], x: -40, z: 1180, n: 18 },
  ];
  for (const t of townAt) {
    for (let i = 0; i < t.n; i++) {
      houses.push({
        town: t.name,
        x: t.x + (rng() - 0.5) * 170,
        z: t.z + (rng() - 0.5) * 190,
        w: 12 + rng() * 10, h: 9 + rng() * 8,
        roof: rng(), lit: rng() > 0.45,
      });
    }
  }
  // Fire cells seeded on the east forest, marching toward the towns.
  const fires = [];
  for (let i = 0; i < sortie.fires; i++) {
    fires.push({
      x: 170 + rng() * 190,
      z: 60 + (i / Math.max(1, sortie.fires - 1)) * 1250 + (rng() - 0.5) * 130,
      intensity: 0.75 + rng() * 0.45, // 1 = full crown fire
      scarR: 46 + rng() * 30,
      phase: rng() * Math.PI * 2,
      wet: 0,
    });
  }
  return { trees, houses, townAt, fires, rng };
}

// One fixed step of fire behaviour: spread downwind, breathe, die when soaked.
export function stepFires(world, sortie, windKt, dt, t) {
  let total = 0, alive = 0;
  for (const f of world.fires) {
    if (f.intensity <= 0.02) { f.intensity = 0; continue; }
    alive++;
    const breathe = Math.sin(t * 1.7 + f.phase) * 0.004;
    f.intensity = clamp(f.intensity + breathe * dt + sortie.spread * dt * 0.006, 0, 1.25);
    f.x -= windKt * dt * 0.16;          // the line walks toward the towns
    f.z += Math.sin(t * 0.4 + f.phase) * dt * 1.4;
    f.scarR = Math.min(120, f.scarR + dt * 0.55 * f.intensity);
    f.wet = Math.max(0, f.wet - dt * 0.05);
    total += f.intensity;
  }
  return { alive, total, containment: containmentOf(world) };
}

export function containmentOf(world) {
  const start = world.fires.length;
  if (!start) return 100;
  const left = world.fires.reduce((a, f) => a + Math.min(1, f.intensity), 0);
  return clamp(Math.round((1 - left / start) * 100), 0, 100);
}

// A drop lands as a disc of water; cells under it lose intensity by coverage.
export function applyDrop(world, x, z, litres) {
  const radius = 55 + litres / 90;
  let hit = 0;
  for (const f of world.fires) {
    const d = Math.hypot(x - f.x, z - f.z);
    if (d < radius + f.scarR * 0.4) {
      const cover = clamp(1 - d / (radius + f.scarR * 0.4), 0.15, 1);
      const before = f.intensity;
      f.intensity = Math.max(0, f.intensity - cover * (litres / 2100));
      f.wet = 1;
      hit += before - f.intensity;
    }
  }
  return hit; // intensity knocked down; drives score and the radio call
}

// Nearest living fire cell — the drop ring and the HUD arrow point at it.
export function hottestFire(world) {
  let best = null;
  for (const f of world.fires) {
    if (f.intensity > 0.05 && (!best || f.intensity > best.intensity)) best = f;
  }
  return best;
}
