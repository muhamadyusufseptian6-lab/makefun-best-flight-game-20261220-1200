// TANKER SEVEN — game loop and sortie logic. Fixed-step simulation at 60 Hz
// so flight feel is identical on every machine; rendering reads the state.
import { PLANE, SORTIES } from './config.js';
import { buildWorld, stepFires, applyDrop, hottestFire, containmentOf } from './world.js';
import { newPlane, stepPlane, stepHeat } from './flight.js';
import { drawScene } from './render.js';
import { drawHud, drawTitle, drawDebrief, drawPause } from './hud.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { shotScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const input = makeInput(canvas);
const audio = makeAudio();

let mode = 'title'; // title | flying | paused | debrief
let sortieIndex = 0;
let state = null;
let dropCooldown = 0;
let radioTimer = 0;
let wasScooping = false;

function startSortie(index) {
  sortieIndex = index;
  const sortie = SORTIES[index];
  const world = buildWorld(sortie, 20261220 + index * 977);
  state = {
    sortie, sortieIndex: index, world, plane: newPlane(sortie),
    t: 0, clockSec: sortie.minutes * 60, containment: 0,
    windKt: sortie.wind, score: 0, drops: 0, scoops: 0, litresDropped: 0,
    radio: sortie.radio, ringTarget: hottestFire(world),
    particles: [], activeSystems: new Set(['wind']),
    outcome: '', outcomeLine: '',
  };
  mode = 'flying';
  radioTimer = 9;
  dropCooldown = 0;
  wasScooping = false;
  audio.start();
  audio.squelch();
}

function say(line, seconds = 6) {
  state.radio = line;
  radioTimer = seconds;
  audio.squelch();
}

function spawnParticles(n, make) {
  for (let i = 0; i < n; i++) state.particles.push(make(i));
}

function doDrop() {
  const p = state.plane;
  if (p.tank < 500 || dropCooldown > 0 || p.landed) {
    if (p.tank < 500) say('Seven: "Doors open on air. The lake, first."', 4);
    return;
  }
  const litres = p.tank;
  // Water carries forward and drifts downwind: aim short and upwind.
  const carry = p.speedKt * 0.55;
  const landX = p.x + Math.sin(p.heading) * carry + state.windKt * 1.9;
  const landZ = p.z + Math.cos(p.heading) * carry;
  const knocked = applyDrop(state.world, landX, landZ, litres);
  p.tank = 0;
  p.dropping = 1;
  dropCooldown = 1.6;
  state.drops++;
  state.litresDropped += litres;
  state.score += Math.round(knocked * 620 + (knocked > 0.4 ? 150 : 0));
  audio.drop();
  spawnParticles(52, (i) => ({
    x: landX + (i * 37 % 130) - 65, z: landZ + (i * 53 % 130) - 65,
    altFt: Math.max(30, p.altFt - (i * 29 % 320)), size: 3.6,
    age: 0, life: 1.5, colour: '#bfe6f2', alpha: 0.85,
  }));
  if (knocked > 0.85) say(`${state.sortie.town}: "That one drowned a whole flank, Seven!"`);
  else if (knocked > 0.3) say('Pinehollow tower: "Good hit. The line is bending."');
  else say('Seven: "That water fed the pines. Shorter next time."', 4.5);
}

function endSortie(outcome, line) {
  state.outcome = outcome;
  state.outcomeLine = line;
  if (outcome === 'won') {
    state.score += Math.round(state.clockSec) * 4 + Math.round(state.plane.hull) * 6;
  }
  mode = 'debrief';
  audio.squelch();
}

function step(dt) {
  const p = state.plane;
  state.t += dt;
  state.clockSec -= dt;
  dropCooldown = Math.max(0, dropCooldown - dt);
  radioTimer -= dt;
  if (radioTimer <= 0) state.radio = '';
  p.dropping = Math.max(0, p.dropping - dt * 1.4);

  const controls = input.controls();
  stepPlane(p, controls, state.windKt, state.sortie.gust, state.t, dt);
  const fireInfo = stepFires(state.world, state.sortie, state.windKt, dt, state.t);
  state.containment = fireInfo.containment;
  const heatNow = stepHeat(p, state.world.fires, dt);
  state.ringTarget = hottestFire(state.world);
  state.windKt = state.sortie.wind + Math.sin(state.t * 0.23) * state.sortie.gust * 0.5;

  if (p.scooping && !wasScooping) {
    state.scoops++;
    say('Seven: "Probes down. Six thousand litres of lake, coming aboard."', 4);
  }
  if (!p.scooping && wasScooping && p.tank >= PLANE.tankLitres - 1) {
    state.score += 120;
    say('Pinehollow tower: "Full tank, Seven. She climbs heavy — give her room."', 4.5);
  }
  wasScooping = p.scooping;

  // Strip crew: landed means fuel and patches, at the price of the clock.
  if (p.landed) {
    const before = p.fuel;
    p.fuel = Math.min(100, p.fuel + dt * 16);
    p.hull = Math.min(100, p.hull + dt * 7);
    if (before < 99 && p.fuel >= 99) say('Strip crew: "Full and patched. The valley is yours again."', 4);
  }

  // Ember and smoke particles off living fire cells.
  if (state.t % 0.12 < dt) {
    for (const f of state.world.fires) {
      if (f.intensity <= 0.05) continue;
      spawnParticles(1, () => ({
        x: f.x + (Math.sin(state.t * 13 + f.phase) * 30),
        z: f.z + (Math.cos(state.t * 11 + f.phase) * 30),
        altFt: 120 + f.intensity * 260, size: 2.6, age: 0, life: 2.2,
        colour: '#ffb340', alpha: 0.9,
      }));
    }
  }
  for (const pt of state.particles) {
    pt.age += dt;
    pt.altFt = Math.max(12, pt.altFt - dt * 190);
    pt.x += state.windKt * dt * 0.5;
  }
  state.particles = state.particles.filter((pt) => pt.age < pt.life);

  state.activeSystems = new Set(['wind']);
  if (p.scooping) state.activeSystems.add('scoop');
  if (p.tank > 200) state.activeSystems.add('tank');
  if (p.dropping > 0.1) state.activeSystems.add('doors');
  if (heatNow > 0.1 || p.heat > 25) state.activeSystems.add('heat');
  if (p.landed) state.activeSystems.add('strip');

  audio.update(p.throttle, p.speedKt, p.scooping);

  if (input.take('Space') || input.take('MouseDrop')) doDrop();

  if (p.crashed) endSortie('lost', p.crashed);
  else if (state.containment >= 100 || fireInfo.alive === 0) {
    endSortie('won', `The line is out. ${state.sortie.town} keeps its roofs, and Seven keeps her name.`);
  } else if (state.clockSec <= 0) {
    endSortie('lost', `The fire reached ${state.sortie.town} at ${state.containment}% contained. The valley rebuilds; so do you.`);
  }
}

function draw() {
  drawScene(ctx, W, H, state);
  if (mode === 'title') drawTitle(ctx, W, H, sortieIndex);
  else {
    drawHud(ctx, W, H, state);
    if (mode === 'paused') drawPause(ctx, W, H);
    if (mode === 'debrief') drawDebrief(ctx, W, H, state);
  }
}

// Screenshot mode: pose the real game and hold the frame.
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  state = shotScene(shot);
  mode = shot === 'title' ? 'title' : 'flying';
  sortieIndex = state.sortieIndex;
  draw();
  document.title = `TANKER SEVEN — ${shot}`;
} else {
  state = shotScene('title');
  let last = performance.now();
  let acc = 0;
  const frame = (now) => {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (mode === 'title') {
      state.t += elapsed;
      state.plane.propAngle += elapsed * 30;
      for (let i = 1; i <= 4; i++) if (input.take(`Digit${i}`)) sortieIndex = i - 1;
      if (input.anyStart()) startSortie(sortieIndex);
    } else if (mode === 'flying') {
      if (input.take('KeyP')) mode = 'paused';
      else if (input.take('KeyR')) startSortie(sortieIndex);
      else {
        acc += elapsed;
        while (acc >= 1 / 60) { step(1 / 60); acc -= 1 / 60; if (mode !== 'flying') break; }
      }
    } else if (mode === 'paused') {
      if (input.take('KeyP')) mode = 'flying';
      if (input.take('KeyR')) startSortie(sortieIndex);
    } else if (mode === 'debrief') {
      if (input.take('KeyR')) startSortie(sortieIndex);
      else if (input.anyStart()) {
        startSortie(state.outcome === 'won' && sortieIndex < SORTIES.length - 1 ? sortieIndex + 1 : sortieIndex);
      }
    }
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

export { containmentOf };
