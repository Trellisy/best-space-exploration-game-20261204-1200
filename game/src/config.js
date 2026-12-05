// STARWARD SURVEY — tuning, world layout and content tables.
// Every number that shapes how the game feels lives here, so balancing
// is one file. All names, places and flavour are original to this game.

export const WORLD = {
  width: 5600,
  height: 3600,
  seed: 20261204,
};

// Mission clock: 8 minutes of ship time to survey every anomaly site.
export const MISSION_SECONDS = 480;

export const SHIP = {
  radius: 14,
  accel: 170, // px/s^2 while the main thruster burns
  turnRate: 3.4, // rad/s
  maxSpeed: 330,
  drag: 0.12, // gentle space drag so a runaway ship can be caught
  brake: 220, // retro-thruster deceleration
  thrustFuelPerSec: 0.85,
  idleFuelPerSec: 0.04,
  hull: 100,
  fuel: 100,
};

export const SCAN = {
  radius: 760,
  cooldownSec: 4,
  revealRange: 900,
  scanFuelCost: 2, // fuel a scan burns; scanning is a decision, not a reflex
};

export const SURVEY = {
  range: 110, // must be this close and slow to dock / survey
  maxSpeed: 70,
  channelSec: 3, // seconds the survey beam runs before the yield lands
};

// The star at the middle of the map. Inside the heat radius the hull cooks.
export const STAR = {
  x: WORLD.width / 2,
  y: WORLD.height / 2,
  radius: 250,
  heatRadius: 720,
  heatDamagePerSec: 6,
};

// Planets: fixed orbits so the map is the same every run (fair, learnable).
// yield is what one harvest run takes home; scanned is revealed by scanning.
export const PLANETS = [
  { name: 'Thalassa', color: '#2fa8a0', dark: '#0d5c58', radius: 92, orbit: 640, angle: 0.6, kind: 'ocean', yield: { alloys: 22, data: 14, fuel: 0, crystals: 0 }, blurb: 'Shallow seas hide old survey beacons.' },
  { name: 'Pyrrhos', color: '#e0582a', dark: '#7a2408', radius: 78, orbit: 980, angle: 2.4, kind: 'volcanic', yield: { alloys: 34, data: 8, fuel: 0, crystals: 6 }, blurb: 'Lava tubes lined with raw metal.' },
  { name: 'Sable', color: '#d9a45b', dark: '#8a5f22', radius: 66, orbit: 1240, angle: 4.4, kind: 'desert', yield: { alloys: 18, data: 10, fuel: 0, crystals: 4 }, blurb: 'Dune seas, and something buried under them.' },
  { name: 'Glacies', color: '#a8d8f0', dark: '#4d7ea6', radius: 84, orbit: 1560, angle: 1.2, kind: 'ice', yield: { alloys: 10, data: 12, fuel: 34, crystals: 0 }, blurb: 'Fuel ice under a cracked white shell.' },
  { name: 'Viridis', color: '#58b368', dark: '#1f6b34', radius: 96, orbit: 1880, angle: 3.3, kind: 'jungle', yield: { alloys: 16, data: 26, fuel: 0, crystals: 8 }, blurb: 'Canopy signals that should not be there.' },
  { name: 'Ferrum', color: '#9aa3ad', dark: '#4c545e', radius: 72, orbit: 2180, angle: 5.5, kind: 'metal', yield: { alloys: 40, data: 6, fuel: 0, crystals: 10 }, blurb: 'A stripped world, all ore and old mines.' },
  { name: 'Nereid', color: '#8a6fd0', dark: '#463a7d', radius: 150, orbit: 2560, angle: 2.9, kind: 'gas giant', yield: { alloys: 12, data: 20, fuel: 12, crystals: 26 }, blurb: 'Storm bands rich in xenocrystals.' },
];

// The six anomaly sites the mission must survey. Each is a place with a
// story and a one-off yield; surveying all six completes the mission.
export const SITES = [
  { id: 'halcyon', name: 'Derelict Halcyon', kind: 'derelict', x: 1180, y: 980, yield: { alloys: 30, data: 30, fuel: 0, crystals: 12 }, blurb: 'A colony ship, dark for forty years. Her logs are intact.' },
  { id: 'monolith', name: 'The Monolith', kind: 'monolith', x: 4420, y: 1080, yield: { alloys: 0, data: 44, fuel: 0, crystals: 18 }, blurb: 'A black slab older than the system. It hums when scanned.' },
  { id: 'icarus', name: 'Comet Icarus-9', kind: 'comet', x: 980, y: 2760, yield: { alloys: 8, data: 16, fuel: 30, crystals: 6 }, blurb: 'A slow comet trailing fuel ice and old dust.' },
  { id: 'relay', name: 'Ancient Relay', kind: 'relay', x: 4680, y: 2620, yield: { alloys: 14, data: 38, fuel: 0, crystals: 14 }, blurb: 'A relay that still answers, in no language we know.' },
  { id: 'caves', name: 'Crystal Caves', kind: 'caves', x: 3560, y: 620, yield: { alloys: 6, data: 18, fuel: 0, crystals: 30 }, blurb: 'Xenocrystals grown like a forest under the ice.' },
  { id: 'signal', name: 'Void Signal', kind: 'signal', x: 5200, y: 1900, yield: { alloys: 0, data: 52, fuel: 0, crystals: 10 }, blurb: 'A repeating signal from beyond the edge of the chart.' },
];

export const STATION = {
  name: 'Meridian Station',
  x: 2800, y: 940, // above the star, a short hop from the start
  radius: 46,
};

// Home base: refuel and repair here, free, but the clock keeps running.
export const ASTEROID_BELT = {
  inner: 2280, // ring radius from the star
  outer: 2460,
  count: 110,
  damage: 9, // hull lost per hit
  minRadius: 6,
  maxRadius: 18,
};

// Scoring: data is the mission's real cargo, crystals are rare, alloys
// are bulk. Fuel left and time left are a bonus, not the goal.
export const SCORE = {
  perData: 10,
  perCrystal: 5,
  perAlloy: 1,
  perFuelLeft: 2,
  perSecondLeft: 1,
};

export const COLORS = {
  spaceTop: '#04060f',
  spaceBottom: '#0a1030',
  hudPanel: 'rgba(6, 12, 28, 0.78)',
  hudBorder: 'rgba(120, 180, 255, 0.35)',
  hudText: '#d8e8ff',
  hudDim: '#8fa8cc',
  accent: '#ffd166',
  good: '#5ee6a0',
  warn: '#ffb454',
  bad: '#ff6b6b',
  scan: '#6ee7ff',
};
