// STARWARD SURVEY — boot, the game loop and the state machine.
// One frame: read input, step the ship, run the mission clock, check
// hazards, then draw. Shot scenes (?shot=) freeze the simulation after
// staging, so the screenshot catches the staged frame exactly.

import { WORLD, SHIP, SCAN, SURVEY } from './config.js';
import { buildWorld, newGame, addLog, doScan, canScan, canSurvey, startSurvey, tickSurvey, nearestTarget, hitAsteroid, tickStarHeat, failMission, setMessage, dist } from './world.js';
import { newShip, stepShip, bounceOff, bounceAsteroid, bounceStar } from './ship.js';
import { newView, updateCamera, draw } from './render.js';
import { newInput, attachInput, readHeld, consumeClick } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || WORLD.seed);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const world = buildWorld(seed);
let game = newGame(world);
let ship = newShip();
const view = newView();
const input = newInput();

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function screenSize() {
  return [window.innerWidth, window.innerHeight];
}

function toWorld(sx, sy) {
  return [sx + view.camX, sy + view.camY];
}

// --- Actions ----------------------------------------------------------

function startMission() {
  const freshWorld = buildWorld(seed);
  game = newGame(freshWorld);
  ship = newShip();
  game.phase = 'playing';
  addLog(game, 'Launched from Meridian Station. All systems green.');
  setMessage(game, 'Survey all 6 anomaly sites before the clock runs out', 'info');
}

function restart() {
  startMission();
}

function pauseToggle() {
  if (game.phase === 'playing') game.phase = 'paused';
  else if (game.phase === 'paused') game.phase = 'playing';
}

function tryScan() {
  if (canScan(game)) doScan(game, ship);
}

function trySurvey() {
  if (game.survey) return;
  if (canSurvey(game, ship)) {
    startSurvey(game, ship);
  } else {
    const target = nearestTarget(game, ship);
    if (target) setMessage(game, `Too fast to survey ${target.label} — brake first`, 'warn');
  }
}

input.onKey = (code) => {
  if (code === 'Space' || code === 'Enter') {
    if (game.phase === 'title') startMission();
    else if (game.phase === 'complete' || game.phase === 'failed') restart();
    else if (game.phase === 'paused') pauseToggle();
    return;
  }
  if (code === 'KeyE') { if (game.phase === 'playing') tryScan(); return; }
  if (code === 'KeyF') { if (game.phase === 'playing') trySurvey(); return; }
  if (code === 'KeyP') { pauseToggle(); return; }
  if (code === 'KeyR') {
    if (game.phase !== 'title') restart();
    return;
  }
};

input.onButton = (id) => {
  if (id === 'start') startMission();
  else if (id === 'scan') tryScan();
  else if (id === 'dock') trySurvey();
  else if (id === 'pause') pauseToggle();
  else if (id === 'resume') pauseToggle();
  else if (id === 'restart') restart();
};

input.onWaypoint = (wx, wy) => {
  ship.waypoint = { x: Math.max(0, Math.min(WORLD.width, wx)), y: Math.max(0, Math.min(WORLD.height, wy)) };
};

attachInput(canvas, input);

// --- Shot mode --------------------------------------------------------
// A ?shot= scene is staged once, then the loop renders it forever
// without stepping the world, so the frame never drifts from the stage.
let frozen = false;
if (shotName) {
  if (stageShot(game, ship, shotName)) {
    frozen = true;
    const [w, h] = screenSize();
    updateCamera(view, ship, w, h);
    view.camX = Math.max(0, Math.min(WORLD.width - w, ship.x - w / 2));
    view.camY = Math.max(0, Math.min(WORLD.height - h, ship.y - h / 2));
  }
}

// --- The loop ---------------------------------------------------------

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const [w, h] = screenSize();

  if (!frozen) {
    consumeClick(input, game, w, h, toWorld);

    if (game.phase === 'playing') {
      game.elapsed += dt;
      game.timeLeft -= dt;
      if (game.timeLeft <= 0) {
        game.timeLeft = 0;
        failMission(game, 'The survey window closed with sites still uncharted.');
      }
      // Fuel: burning costs, coasting is nearly free.
      const held = readHeld(input);
      const stepped = stepShip(ship, held, dt);
      if (stepped.thrust) game.fuel -= SHIP.thrustFuelPerSec * dt;
      else game.fuel -= SHIP.idleFuelPerSec * dt;
      if (game.fuel <= 0) {
        game.fuel = 0;
        failMission(game, 'Out of fuel, adrift between the worlds.');
      }

      // Cooldowns, pulses and the survey beam.
      if (game.scanCooldown > 0) game.scanCooldown -= dt;
      if (game.scanPulse) {
        game.scanPulse.r += dt * 620;
        if (game.scanPulse.r >= game.scanPulse.max) game.scanPulse = null;
      }
      tickSurvey(game, dt);

      // Collisions: planets and the star bounce, asteroids bite.
      for (const p of game.world.planets) bounceOff(ship, p);
      bounceStar(ship);
      for (const rock of game.world.asteroids) {
        if (bounceAsteroid(ship, rock)) {
          hitAsteroid(game, rock);
          break; // one hit per frame is enough
        }
      }
      // The star's heat cooks the hull inside its heat zone.
      if (game.phase === 'playing') game.inHeat = tickStarHeat(game, ship, dt);

      // What can the ship survey right now? The HUD reads this.
      game.nearTarget = nearestTarget(game, ship);
      if (game.survey) {
        // Drifting away breaks the beam.
        const t = game.survey.target.ref;
        if (dist(ship.x, ship.y, t.x, t.y) > SURVEY.range + (t.radius || 0) + 60) {
          game.survey = null;
          setMessage(game, 'Survey interrupted — you drifted away', 'warn');
        }
      }
      game.dockedAt = null;

      if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 30);
      if (game.flash > 0) game.flash = Math.max(0, game.flash - dt * 1.4);
      if (game.message && game.elapsed >= game.message.until) game.message = null;
    }
    updateCamera(view, ship, w, h);
  }

  draw(ctx, game, ship, view, w, h);
  if (frozen && !window.__shotReady) window.__shotReady = true;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// A tiny handle for the automated play test: it reads the live state.
window.__starward = {
  state: () => ({ phase: game.phase, fuel: game.fuel, hull: game.hull, sites: game.sitesSurveyed, log: game.log.length, score: game.score }),
};
