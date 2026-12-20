// TANKER SEVEN — sortie definitions, named places, and the six flight systems.
// Every number the HUD shows is defined here so the screens and the sim agree.

export const GAME_TITLE = 'TANKER SEVEN';
export const GAME_PITCH =
  'Scoop the lake, drown the fire line, keep Pinehollow standing: ' +
  '4 sorties, 6 systems, 3 towns, 1 valley, 0 runways long enough.';

export const VALLEY = {
  name: 'Cinder Creek Valley',
  lakeName: 'Mirror Lake',
  stripName: 'Pinehollow Strip 09',
  towns: ['Pinehollow', 'Sawmill Row', 'Juniper Flats'],
  // world units: 1 unit = 10 m. x east, z north, y altitude in feet / 10.
  width: 900,
  length: 2600,
  lake: { x: -210, z: 620, rx: 150, rz: 330 },
  strip: { x: 150, z: -420, heading: 0, length: 340, width: 26 },
};

// The six numbered systems. The HUD lights each one as it works, so a single
// frame reads as a machine with parts, not a sprite over a backdrop.
export const SYSTEMS = [
  { id: 'scoop',  n: 1, name: 'SCOOP PROBES',  blurb: 'skim Mirror Lake under 60 ft to fill' },
  { id: 'tank',   n: 2, name: 'BELLY TANK',    blurb: '6,000 L aboard; heavy planes climb slow' },
  { id: 'doors',  n: 3, name: 'DROP DOORS',    blurb: 'SPACE dumps the load on the fire line' },
  { id: 'wind',   n: 4, name: 'VALLEY WIND',   blurb: 'gusts push smoke, spray and the airframe' },
  { id: 'heat',   n: 5, name: 'HEAT SOAK',     blurb: 'low over flame cooks the hull' },
  { id: 'strip',  n: 6, name: 'STRIP CREW',    blurb: 'land slow on Strip 09: fuel + patches' },
];

// Four sorties, four different problems. Wind is knots from the west (+x push).
export const SORTIES = [
  {
    id: 'first-smoke', name: 'SORTIE 1 — FIRST SMOKE', town: 'Pinehollow',
    brief: 'A lightning strike above Sawmill Row. Learn the scoop, mind the clock.',
    fires: 7, wind: 6, gust: 3, minutes: 5, fuel: 100, spread: 0.55,
    radio: 'Pinehollow tower: "Seven, smoke over the sawmill. Bring the lake with you."',
  },
  {
    id: 'wind-shift', name: 'SORTIE 2 — THE WIND TURNS', town: 'Sawmill Row',
    brief: 'Afternoon gusts shove the fire line east and your spray with it. Aim upwind.',
    fires: 10, wind: 14, gust: 9, minutes: 5, fuel: 92, spread: 0.8,
    radio: 'Sawmill Row: "Seven, the wind just turned on us. Hurry, but aim true."',
  },
  {
    id: 'two-fronts', name: 'SORTIE 3 — TWO FRONTS', town: 'Juniper Flats',
    brief: 'The line split in the night. One tank, two towns, no time to admire either.',
    fires: 13, wind: 10, gust: 6, minutes: 6, fuel: 88, spread: 1.0,
    radio: 'Juniper Flats: "Seven, we can see both fronts from the water tower."',
  },
  {
    id: 'last-light', name: 'SORTIE 4 — LAST LIGHT', town: 'Pinehollow',
    brief: 'Dusk, a full tank of wind, and the whole valley watching your landing lights.',
    fires: 16, wind: 18, gust: 12, minutes: 6, fuel: 84, spread: 1.25,
    radio: 'Pinehollow tower: "Seven, last light. Bring her home lit, like always."',
  },
];

export const PLANE = {
  name: 'Seven', type: 'twin-prop water bomber',
  stallKt: 62, cruiseKt: 118, maxKt: 168,
  tankLitres: 6000, scoopRate: 1500, // litres per second on the step
  ceilingFt: 4200,
};

export const COLOURS = {
  skyTop: '#2b4a73', skyMid: '#7fa8c9', skyLow: '#f2c98a', sun: '#fff3cf',
  ridgeFar: '#5d7591', ridgeNear: '#3e5a4a',
  meadow: '#7d9b52', meadowDry: '#99a35c', forestFloor: '#47663c',
  lake: '#2e7fa8', lakeGlint: '#bfe6f2', scar: '#3a3230', ash: '#6b625c',
  pine: '#2c5233', pineLit: '#4a7a44', trunk: '#5a4030',
  flameCore: '#ffd23e', flameMid: '#f07f13', flameEdge: '#c63d0e',
  smoke: 'rgba(70,64,60,0.55)', spray: 'rgba(190,230,245,0.85)',
  hullWhite: '#f4f1e8', hullOrange: '#e8641b', hullDark: '#26303a',
  hudInk: '#eaf6ff', hudDim: '#9fc3d9', hudAmber: '#ffb340', hudRed: '#ff5347',
  hudGreen: '#57e389', panel: 'rgba(10,22,34,0.72)', panelEdge: 'rgba(159,195,217,0.5)',
};
