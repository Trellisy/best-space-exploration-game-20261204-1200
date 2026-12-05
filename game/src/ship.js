// STARWARD SURVEY — the ship: thrust, turn, brake, drift and the
// click-to-fly autopilot. Physics only; drawing lives in render.js.
// Nothing here touches the DOM, so Node can import it for headless tests.

import { WORLD, SHIP, STAR } from './config.js';

export function newShip() {
  return {
    // Start parked just off Meridian Station, nose pointing away from
    // the star: a new player's first burn should not fly into the fire.
    x: 2800,
    y: 860,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    thrusting: false,
    braking: false,
    turning: 0, // -1 left, 0 none, +1 right
    waypoint: null, // {x, y} set by a mouse click; autopilot steers to it
    exhaust: 0, // 0..1, how hard the thruster is burning this frame
  };
}

export function clampToWorld(ship) {
  const m = 60;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > WORLD.width - m) { ship.x = WORLD.width - m; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > WORLD.height - m) { ship.y = WORLD.height - m; ship.vy = -Math.abs(ship.vy) * 0.4; }
}

// One physics step. `input` is {thrust, brake, turn} for this frame;
// the autopilot fills those in from the waypoint when the player is
// not steering by hand.
export function stepShip(ship, input, dt) {
  let thrust = input.thrust;
  let turn = input.turn;
  let brake = input.brake;

  // Autopilot: turn toward the waypoint and burn when roughly aligned.
  // Any manual key cancels the waypoint.
  if (ship.waypoint && !input.thrust && !input.brake && input.turn === 0) {
    const dx = ship.waypoint.x - ship.x;
    const dy = ship.waypoint.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d < 40) {
      ship.waypoint = null;
    } else {
      const want = Math.atan2(dy, dx);
      let diff = want - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      turn = diff > 0.08 ? 1 : diff < -0.08 ? -1 : 0;
      thrust = Math.abs(diff) < 0.5;
      if (d < 220) thrust = false; // coast in, don't overshoot the dock
    }
  } else if (input.thrust || input.brake || input.turn !== 0) {
    ship.waypoint = null;
  }

  ship.angle += turn * SHIP.turnRate * dt;
  ship.thrusting = thrust;
  ship.braking = brake;

  if (thrust) {
    ship.vx += Math.cos(ship.angle) * SHIP.accel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.accel * dt;
    ship.exhaust = Math.min(1, ship.exhaust + dt * 6);
  } else {
    ship.exhaust = Math.max(0, ship.exhaust - dt * 4);
  }
  if (brake) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 0) {
      const cut = Math.min(speed, SHIP.brake * dt);
      ship.vx -= (ship.vx / speed) * cut;
      ship.vy -= (ship.vy / speed) * cut;
    }
  }

  // Gentle drag, then the speed cap, then move.
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  clampToWorld(ship);

  return { thrust, brake, turn };
}

// Bounce off a planet: the ship never lands on a world, it holds off
// and surveys from orbit. Returns true when a bounce happened.
export function bounceOff(ship, body) {
  const dx = ship.x - body.x;
  const dy = ship.y - body.y;
  const d = Math.hypot(dx, dy);
  const min = body.radius + SHIP.radius;
  if (d >= min || d === 0) return false;
  const nx = dx / d;
  const ny = dy / d;
  ship.x = body.x + nx * min;
  ship.y = body.y + ny * min;
  const dot = ship.vx * nx + ship.vy * ny;
  if (dot < 0) {
    ship.vx -= 1.6 * dot * nx;
    ship.vy -= 1.6 * dot * ny;
  }
  return true;
}

// Bounce off an asteroid; the caller applies the hull damage.
export function bounceAsteroid(ship, rock) {
  const dx = ship.x - rock.x;
  const dy = ship.y - rock.y;
  const d = Math.hypot(dx, dy);
  const min = rock.radius + SHIP.radius;
  if (d >= min || d === 0) return false;
  const nx = dx / d;
  const ny = dy / d;
  ship.x = rock.x + nx * min;
  ship.y = rock.y + ny * min;
  const dot = ship.vx * nx + ship.vy * ny;
  if (dot < 0) {
    ship.vx -= 1.8 * dot * nx;
    ship.vy -= 1.8 * dot * ny;
  }
  return true;
}

// The star is a wall of fire: bounce off its surface rather than fly in.
export function bounceStar(ship) {
  const dx = ship.x - STAR.x;
  const dy = ship.y - STAR.y;
  const d = Math.hypot(dx, dy);
  const min = STAR.radius + SHIP.radius;
  if (d >= min || d === 0) return false;
  const nx = dx / d;
  const ny = dy / d;
  ship.x = STAR.x + nx * min;
  ship.y = STAR.y + ny * min;
  const dot = ship.vx * nx + ship.vy * ny;
  if (dot < 0) {
    ship.vx -= 1.6 * dot * nx;
    ship.vy -= 1.6 * dot * ny;
  }
  return true;
}
