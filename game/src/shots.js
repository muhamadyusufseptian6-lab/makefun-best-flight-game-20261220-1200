// Deterministic screenshot scenes: ?shot=cover|scoop|strip|title poses the
// real game mid-action (same sim, same renderer) so the maker's screenshots
// are renders of the game itself, never mock-ups.
import { SORTIES } from './config.js';
import { buildWorld, hottestFire } from './world.js';
import { newPlane } from './flight.js';

export function shotScene(name) {
  const sortie = SORTIES[1]; // wind-shift: the valley at its most honest
  const world = buildWorld(sortie, 20261220);
  const plane = newPlane(sortie);
  const base = {
    sortie, sortieIndex: 1, world, plane,
    t: 42.5, clockSec: 187, containment: 46, windKt: 14,
    score: 1840, drops: 3, scoops: 4, litresDropped: 16200,
    radio: sortie.radio, ringTarget: hottestFire(world),
    particles: [], activeSystems: new Set(['tank', 'wind']),
    outcome: '', outcomeLine: '',
  };
  if (name === 'cover') {
    // Mid-drop over the hottest cell: doors open, water sheeting, ring ahead.
    const f = base.ringTarget;
    plane.x = f.x - 88; plane.z = f.z - 360; plane.altFt = 780;
    plane.heading = 0.10; plane.speedKt = 124; plane.throttle = 0.58;
    plane.bank = -0.16; plane.pitch = 0.06; plane.vsFpm = 240;
    plane.tank = 3850; plane.fuel = 71; plane.hull = 88; plane.heat = 44;
    plane.dropping = 1;
    base.activeSystems = new Set(['tank', 'doors', 'wind', 'heat']);
    base.radio = 'Sawmill Row: "Seven, we see the doors. Bring the rain."';
    for (let i = 0; i < 46; i++) {
      base.particles.push({
        x: plane.x + (i * 29 % 70) - 35, z: plane.z + 30 + (i * 41 % 190),
        altFt: 720 - (i * 37 % 520), size: 1.7, age: 0.2, life: 1.4,
        colour: '#bfe6f2', alpha: 0.75,
      });
    }
  } else if (name === 'scoop') {
    // On the step across Mirror Lake, probes down, spray flying, tank filling.
    plane.x = -212; plane.z = 470; plane.altFt = 46;
    plane.heading = 0.03; plane.speedKt = 96; plane.throttle = 0.86;
    plane.bank = 0.05; plane.pitch = 0.10; plane.vsFpm = 60;
    plane.tank = 2940; plane.fuel = 83; plane.hull = 94; plane.heat = 0;
    plane.scooping = true; plane.spray = 1;
    base.containment = 18; base.clockSec = 252;
    base.activeSystems = new Set(['scoop', 'tank', 'wind']);
    base.radio = 'Pinehollow tower: "Seven, lake is glass. Fill her and climb."';
  } else if (name === 'strip') {
    // Short final for Strip 09: runway, numerals and sequenced lights ahead.
    plane.x = 146; plane.z = -845; plane.altFt = 335;
    plane.heading = 0.01; plane.speedKt = 88; plane.throttle = 0.34;
    plane.bank = 0.04; plane.pitch = -0.08; plane.vsFpm = -420;
    plane.tank = 0; plane.fuel = 19; plane.hull = 76; plane.heat = 6;
    base.containment = 63; base.clockSec = 141;
    base.activeSystems = new Set(['strip', 'wind']);
    base.radio = 'Strip crew: "Seven, hose is out, patches ready. Bring her in slow."';
    base.ringTarget = null;
  } else if (name === 'title') {
    plane.x = 40; plane.z = -260; plane.altFt = 1150;
    plane.heading = 0.22; plane.speedKt = 118; plane.throttle = 0.62;
    plane.bank = 0.22; plane.tank = 6000; plane.fuel = 92; plane.hull = 100;
    base.activeSystems = new Set(['tank', 'wind']);
  }
  return base;
}
