// STARWARD SURVEY — staged screenshot scenes.
// Each scene builds a fixed, deterministic game state and freezes it, so
// the screenshot the browser takes is exactly the staged frame (the live
// loop keeps rendering — stars twinkle — but the simulation never steps).
// These scenes are real renders of the game's own code, not composites:
// they set state through the same fields real play writes.

import { SCAN, STAR } from './config.js';
import { addLog } from './world.js';

function baseLog(game) {
  game.log = [];
  game.elapsed = 243; // SOL 04:03 on the ship clock
  addLog(game, 'Launched from Meridian Station. All systems green.');
  addLog(game, 'Scanned Thalassa (ocean): 22 alloys, 14 data.');
  addLog(game, 'Scanned Derelict Halcyon: her logs are intact.');
}

function byName(planets, name) {
  return planets.find((p) => p.name === name);
}

function byId(sites, id) {
  return sites.find((s) => s.id === id);
}

// The cover: mid-flight near Thalassa, scan ring expanding, cargo aboard,
// log full, minimap and HUD all reading. This is the first screenshot
// by name, so it carries the whole game at a glance.
function stageCover(game, ship) {
  baseLog(game);
  game.phase = 'playing';
  const th = byName(game.world.planets, 'Thalassa');
  th.scanned = true;
  byName(game.world.planets, 'Pyrrhos').scanned = true;
  byId(game.world.sites, 'halcyon').scanned = true;
  byId(game.world.sites, 'monolith').scanned = true;
  ship.x = th.x + 320;
  ship.y = th.y - 140;
  ship.vx = 120;
  ship.vy = 60;
  ship.angle = 0.5;
  ship.thrusting = true;
  ship.exhaust = 0.9;
  ship.waypoint = { x: th.x - 120, y: th.y - 160 };
  game.fuel = 68;
  game.hull = 92;
  game.cargo = { alloys: 34, crystals: 6, data: 22 };
  game.timeLeft = 237;
  game.sitesSurveyed = 0;
  game.scanPulse = { x: ship.x, y: ship.y, r: 420, max: SCAN.radius };
  game.scanCooldown = 1.8;
  addLog(game, 'Scan complete — 2 new bodies revealed.');
}

// The survey: docked at the Monolith, beam at 62%, the discovery about
// to land. Shows the survey mechanic and a site up close.
function stageSurvey(game, ship) {
  baseLog(game);
  game.phase = 'playing';
  const mono = byId(game.world.sites, 'monolith');
  mono.scanned = true;
  byName(game.world.planets, 'Ferrum').scanned = true;
  byName(game.world.planets, 'Nereid').scanned = true;
  ship.x = mono.x - 88;
  ship.y = mono.y + 30;
  ship.vx = 0;
  ship.vy = 0;
  ship.angle = 0.1;
  ship.thrusting = false;
  ship.exhaust = 0;
  game.fuel = 54;
  game.hull = 88;
  game.cargo = { alloys: 56, crystals: 12, data: 41 };
  game.timeLeft = 168;
  game.sitesSurveyed = 2;
  game.survey = { target: { kind: 'site', ref: mono, label: mono.name }, t: 1.9 };
  game.nearTarget = { kind: 'site', ref: mono, label: mono.name };
  game.scanCooldown = 0;
  addLog(game, 'Surveyed Derelict Halcyon: 30 alloys, 30 data, 12 xenocrystals. (1/6 sites)');
  addLog(game, 'Surveyed Crystal Caves: 6 alloys, 18 data, 30 xenocrystals. (2/6 sites)');
}

// The scan: open space between worlds, a fresh scan pulse rolling out
// and three worlds already revealed with their yields in the log.
function stageScan(game, ship) {
  baseLog(game);
  game.phase = 'playing';
  byName(game.world.planets, 'Glacies').scanned = true;
  byName(game.world.planets, 'Viridis').scanned = true;
  byName(game.world.planets, 'Ferrum').scanned = true;
  byId(game.world.sites, 'caves').scanned = true;
  byId(game.world.sites, 'relay').scanned = true;
  ship.x = STAR.x + 1500;
  ship.y = STAR.y - 700;
  ship.vx = 180;
  ship.vy = -40;
  ship.angle = -0.2;
  ship.thrusting = true;
  ship.exhaust = 1;
  game.fuel = 71;
  game.hull = 100;
  game.cargo = { alloys: 22, crystals: 0, data: 14 };
  game.timeLeft = 301;
  game.sitesSurveyed = 0;
  game.scanPulse = { x: ship.x, y: ship.y, r: 180, max: SCAN.radius };
  game.scanCooldown = 3.1;
  addLog(game, 'Scanned Glacies (ice): 10 alloys, 12 data, +34 fuel.');
  addLog(game, 'Scanned Ancient Relay: it still answers, in no language we know.');
}

// The finish: all six sites surveyed, the tally up. Proves the loop
// closes and shows the final score screen.
function stageComplete(game, ship) {
  baseLog(game);
  game.phase = 'complete';
  for (const p of game.world.planets) p.scanned = true;
  for (const s of game.world.sites) { s.scanned = true; s.surveyed = true; }
  ship.x = byId(game.world.sites, 'signal').x - 120;
  ship.y = byId(game.world.sites, 'signal').y + 60;
  ship.vx = 0;
  ship.vy = 0;
  ship.angle = 0.4;
  ship.thrusting = false;
  game.fuel = 31;
  game.hull = 76;
  game.cargo = { alloys: 148, crystals: 96, data: 214 };
  game.timeLeft = 96;
  game.elapsed = 384;
  game.sitesSurveyed = 6;
  game.planetsHarvested = 3;
  game.score = 214 * 10 + 96 * 5 + 148 + 31 * 2 + 96;
  addLog(game, 'Surveyed Void Signal: 52 data, 10 xenocrystals. (6/6 sites)');
  addLog(game, `All six sites surveyed. Mission complete — score ${game.score}.`);
}

const SCENES = { cover: stageCover, survey: stageSurvey, scan: stageScan, complete: stageComplete };

// Stage a named scene. Returns true when the name is a real scene.
export function stageShot(game, ship, name) {
  const fn = SCENES[name];
  if (!fn) return false;
  fn(game, ship);
  return true;
}

export function shotNames() {
  return Object.keys(SCENES);
}
