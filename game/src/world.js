// STARWARD SURVEY — the world: system layout, mission state, scan and
// survey rules, asteroids, and the win / lose conditions. No drawing
// here; render.js owns every pixel. Nothing in this file touches the DOM,
// so Node can import it for headless logic tests.

import {
  WORLD, MISSION_SECONDS, SHIP, SCAN, SURVEY, STAR, PLANETS, SITES,
  STATION, ASTEROID_BELT, SCORE,
} from './config.js';
import { mulberry32, range, hashString } from './random.js';

// Build the fixed system for a seed. Planets sit on their configured
// orbits; asteroids are scattered in the belt ring; the starfield is
// three parallax layers of seeded stars.
export function buildWorld(seed) {
  const rng = mulberry32(seed);
  const planets = PLANETS.map((def) => {
    const x = STAR.x + Math.cos(def.angle) * def.orbit;
    const y = STAR.y + Math.sin(def.angle) * def.orbit;
    const detailRng = mulberry32(hashString(def.name));
    const craters = [];
    for (let i = 0; i < 9; i++) {
      craters.push({
        dx: range(detailRng, -0.6, 0.6) * def.radius,
        dy: range(detailRng, -0.6, 0.6) * def.radius,
        r: range(detailRng, 0.08, 0.22) * def.radius,
      });
    }
    return { ...def, x, y, harvested: false, scanned: false, craters };
  });
  const sites = SITES.map((def) => ({ ...def, surveyed: false, scanned: false }));
  const asteroids = [];
  for (let i = 0; i < ASTEROID_BELT.count; i++) {
    const a = rng() * Math.PI * 2;
    const r = range(rng, ASTEROID_BELT.inner, ASTEROID_BELT.outer);
    asteroids.push({
      x: STAR.x + Math.cos(a) * r,
      y: STAR.y + Math.sin(a) * r,
      radius: range(rng, ASTEROID_BELT.minRadius, ASTEROID_BELT.maxRadius),
      spin: range(rng, -0.6, 0.6),
      angle: rng() * Math.PI * 2,
      seed: Math.floor(rng() * 1e9),
    });
  }
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = [260, 140, 70][layer];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rng() * WORLD.width,
        y: rng() * WORLD.height,
        r: range(rng, 0.5, 1.1 + layer * 0.6),
        tw: range(rng, 0, Math.PI * 2),
        layer,
      });
    }
  }
  return { seed, planets, sites, asteroids, stars };
}

// Fresh mission state: the ship starts docked beside Meridian Station
// with full tanks and an empty log.
export function newGame(world) {
  return {
    phase: 'title', // title | playing | paused | complete | failed
    timeLeft: MISSION_SECONDS,
    elapsed: 0,
    fuel: SHIP.fuel,
    hull: SHIP.hull,
    cargo: { alloys: 0, crystals: 0, data: 0 },
    sitesSurveyed: 0,
    planetsHarvested: 0,
    log: [],
    scanCooldown: 0,
    scanPulse: null, // {x, y, r, max} while a scan ring expands
    survey: null, // {target, kind, t} while the survey beam is running
    dockedAt: null, // 'station' | planet name | site id, while docked
    message: null, // {text, tone, until} transient banner
    failReason: '',
    score: 0,
    shake: 0,
    flash: 0,
    world,
  };
}

// The mission log: every discovery lands here with the ship clock, and
// the log is what the screenshots prove the game keeps.
export function addLog(game, text) {
  const clock = formatClock(game.elapsed);
  game.log.push({ time: clock, text });
  if (game.log.length > 40) game.log.shift();
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `SOL ${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatCountdown(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// Final score: data first, crystals next, alloys bulk, plus what is
// left in the tanks and on the clock.
export function computeScore(game) {
  return Math.round(
    game.cargo.data * SCORE.perData +
    game.cargo.crystals * SCORE.perCrystal +
    game.cargo.alloys * SCORE.perAlloy +
    Math.max(0, game.fuel) * SCORE.perFuelLeft +
    Math.max(0, game.timeLeft) * SCORE.perSecondLeft,
  );
}

// --- Scanning ---------------------------------------------------------
// A scan reveals every unscanned body within range and logs what it
// found. Scanning costs fuel and has a cooldown, so it is a decision,
// not a button to mash.

export function canScan(game) {
  return game.phase === 'playing' && game.scanCooldown <= 0 && game.fuel >= SCAN.scanFuelCost;
}

export function doScan(game, ship) {
  if (!canScan(game)) return false;
  game.fuel -= SCAN.scanFuelCost;
  game.scanCooldown = SCAN.cooldownSec;
  game.scanPulse = { x: ship.x, y: ship.y, r: 30, max: SCAN.radius };
  let found = 0;
  for (const p of game.world.planets) {
    if (!p.scanned && dist(ship.x, ship.y, p.x, p.y) <= SCAN.revealRange + p.radius) {
      p.scanned = true;
      found++;
      addLog(game, `Scanned ${p.name} (${p.kind}): ${describeYield(p.yield)}`);
    }
  }
  for (const s of game.world.sites) {
    if (!s.scanned && dist(ship.x, ship.y, s.x, s.y) <= SCAN.revealRange) {
      s.scanned = true;
      found++;
      addLog(game, `Scanned ${s.name}: ${s.blurb}`);
    }
  }
  if (found === 0) addLog(game, 'Scan complete — nothing new in range.');
  return true;
}

export function describeYield(y) {
  const parts = [];
  if (y.alloys) parts.push(`${y.alloys} alloys`);
  if (y.crystals) parts.push(`${y.crystals} xenocrystals`);
  if (y.data) parts.push(`${y.data} data`);
  if (y.fuel) parts.push(`+${y.fuel} fuel`);
  return parts.length ? parts.join(', ') : 'no cargo';
}

// --- Surveying / harvesting / docking ---------------------------------
// The nearest surveyable body: a planet, a site, or the station. The
// ship must be close and slow; the survey beam then runs for a few
// seconds before the yield lands.

export function nearestTarget(game, ship) {
  const st = STATION;
  if (dist(ship.x, ship.y, st.x, st.y) <= SURVEY.range + st.radius) {
    return { kind: 'station', ref: st, label: st.name };
  }
  let best = null;
  let bestD = Infinity;
  for (const p of game.world.planets) {
    if (p.harvested) continue;
    const d = dist(ship.x, ship.y, p.x, p.y) - p.radius;
    if (d < bestD) { bestD = d; best = { kind: 'planet', ref: p, label: p.name }; }
  }
  for (const s of game.world.sites) {
    if (s.surveyed) continue;
    const d = dist(ship.x, ship.y, s.x, s.y);
    if (d < bestD) { bestD = d; best = { kind: 'site', ref: s, label: s.name }; }
  }
  if (best && bestD <= SURVEY.range) return best;
  return null;
}

export function canSurvey(game, ship) {
  if (game.phase !== 'playing' || game.survey) return false;
  const target = nearestTarget(game, ship);
  if (!target) return false;
  return shipSpeed(ship) <= SURVEY.maxSpeed;
}

export function startSurvey(game, ship) {
  const target = nearestTarget(game, ship);
  if (!target || shipSpeed(ship) > SURVEY.maxSpeed) return false;
  game.survey = { target, t: 0 };
  return true;
}

// Advance an in-progress survey beam; the yield lands when it finishes.
export function tickSurvey(game, dt) {
  if (!game.survey) return;
  game.survey.t += dt;
  if (game.survey.t < SURVEY.channelSec) return;
  const { kind, ref, label } = game.survey.target;
  game.survey = null;
  if (kind === 'station') {
    game.fuel = SHIP.fuel;
    game.hull = SHIP.hull;
    game.dockedAt = 'station';
    addLog(game, `Docked at ${label}: tanks full, hull patched.`);
    setMessage(game, 'Refuelled and repaired at Meridian Station', 'good');
    return;
  }
  if (kind === 'planet') {
    ref.harvested = true;
    game.planetsHarvested++;
    applyYield(game, ref.yield);
    addLog(game, `Harvested ${label}: ${describeYield(ref.yield)}.`);
    setMessage(game, `${label} harvested — ${describeYield(ref.yield)}`, 'good');
    return;
  }
  // Anomaly site: the mission's real cargo.
  ref.surveyed = true;
  game.sitesSurveyed++;
  applyYield(game, ref.yield);
  addLog(game, `Surveyed ${label}: ${describeYield(ref.yield)}. (${game.sitesSurveyed}/6 sites)`);
  setMessage(game, `Discovery: ${label} — ${ref.blurb}`, 'good');
  if (game.sitesSurveyed >= SITES.length) completeMission(game);
}

export function applyYield(game, y) {
  game.cargo.alloys += y.alloys || 0;
  game.cargo.crystals += y.crystals || 0;
  game.cargo.data += y.data || 0;
  if (y.fuel) game.fuel = Math.min(SHIP.fuel, game.fuel + y.fuel);
}

// --- Hazards ----------------------------------------------------------
// Asteroid hits and the star's heat zone. Both are checked every tick
// in main.js; this is the damage side of it.

export function hitAsteroid(game, asteroid) {
  game.hull -= ASTEROID_BELT.damage;
  game.shake = 14;
  game.flash = 0.5;
  addLog(game, `Hull hit in the asteroid belt — ${ASTEROID_BELT.damage} damage.`);
  setMessage(game, `Asteroid strike! Hull ${Math.max(0, Math.round(game.hull))}%`, 'bad');
  if (game.hull <= 0) failMission(game, 'Hull destroyed in the asteroid belt.');
}

export function tickStarHeat(game, ship, dt) {
  const d = dist(ship.x, ship.y, STAR.x, STAR.y);
  if (d < STAR.heatRadius) {
    game.hull -= STAR.heatDamagePerSec * dt;
    if (game.hull <= 0) failMission(game, 'The ship burned too close to Veyra.');
    return true;
  }
  return false;
}

// --- Mission end ------------------------------------------------------

export function completeMission(game) {
  game.phase = 'complete';
  game.score = computeScore(game);
  addLog(game, `All six sites surveyed. Mission complete — score ${game.score}.`);
}

export function failMission(game, reason) {
  if (game.phase !== 'playing') return;
  game.phase = 'failed';
  game.failReason = reason;
  game.score = computeScore(game);
  addLog(game, `Mission failed: ${reason}`);
}

export function setMessage(game, text, tone) {
  game.message = { text, tone: tone || 'info', until: game.elapsed + 4 };
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
