// STARWARD SURVEY — every pixel: space, star, planets, sites, the ship,
// the HUD (fuel, hull, clock, cargo), the mission log, the minimap and
// the title / pause / end screens. Pure drawing: it reads game state and
// never changes it, except the camera it keeps in `view`.

import { WORLD, STAR, STATION, SHIP, COLORS, SCAN, SURVEY, ASTEROID_BELT } from './config.js';
import { formatCountdown, dist } from './world.js';

export function newView() {
  return { camX: 0, camY: 0, time: 0 };
}

// Camera follows the ship, clamped so it never shows outside the map.
export function updateCamera(view, ship, w, h) {
  const tx = ship.x - w / 2;
  const ty = ship.y - h / 2;
  view.camX += (Math.max(0, Math.min(WORLD.width - w, tx)) - view.camX) * 0.12;
  view.camY += (Math.max(0, Math.min(WORLD.height - h, ty)) - view.camY) * 0.12;
  if (WORLD.width <= w) view.camX = (WORLD.width - w) / 2;
  if (WORLD.height <= h) view.camY = (WORLD.height - h) / 2;
}

// The clickable buttons, in screen space. input.js hit-tests these rects
// and render.js draws them, so there is exactly one source of truth.
export function getButtons(w, h, game) {
  const buttons = [];
  if (game.phase === 'title') {
    buttons.push({ id: 'start', x: w / 2 - 110, y: h - 108, w: 220, h: 52, label: 'LAUNCH MISSION', enabled: true });
  }
  if (game.phase === 'playing') {
    buttons.push({ id: 'scan', x: w - 356, y: h - 52, w: 104, h: 36, label: 'SCAN  [E]', enabled: game.scanCooldown <= 0 && game.fuel >= SCAN.scanFuelCost });
    buttons.push({ id: 'dock', x: w - 240, y: h - 52, w: 104, h: 36, label: 'SURVEY  [F]', enabled: !!game.nearTarget && !game.survey });
    buttons.push({ id: 'pause', x: w - 124, y: h - 52, w: 104, h: 36, label: 'PAUSE  [P]', enabled: true });
  }
  if (game.phase === 'paused') {
    buttons.push({ id: 'resume', x: w / 2 - 110, y: h / 2 + 30, w: 220, h: 48, label: 'RESUME', enabled: true });
  }
  if (game.phase === 'complete' || game.phase === 'failed') {
    buttons.push({ id: 'restart', x: w / 2 - 110, y: h - 92, w: 220, h: 48, label: 'FLY AGAIN  [R]', enabled: true });
  }
  return buttons;
}

export function draw(ctx, game, ship, view, w, h) {
  view.time += 1 / 60;
  ctx.clearRect(0, 0, w, h);
  const shakeX = game.shake > 0 ? (Math.random() - 0.5) * game.shake : 0;
  const shakeY = game.shake > 0 ? (Math.random() - 0.5) * game.shake : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawSpace(ctx, game, view, w, h);
  drawStar(ctx, view);
  for (const p of game.world.planets) drawPlanet(ctx, game, ship, view, p, w, h);
  for (const s of game.world.sites) drawSite(ctx, game, view, s, w, h);
  drawStation(ctx, view);
  drawAsteroids(ctx, game, view, w, h);
  drawWaypoint(ctx, ship, view);
  if (game.scanPulse) drawScanPulse(ctx, view, game.scanPulse);
  if (game.survey) drawSurveyBeam(ctx, view, game, ship);
  drawShip(ctx, view, ship);
  ctx.restore();

  if (game.flash > 0) {
    ctx.fillStyle = `rgba(255, 60, 60, ${game.flash * 0.25})`;
    ctx.fillRect(0, 0, w, h);
  }
  if (game.phase !== 'title') drawHud(ctx, game, ship, view, w, h);
  if (game.phase === 'title') drawTitle(ctx, game, w, h);
  if (game.phase === 'paused') drawPaused(ctx, w, h);
  if (game.phase === 'complete') drawEnd(ctx, game, w, h, true);
  if (game.phase === 'failed') drawEnd(ctx, game, w, h, false);
  drawButtons(ctx, game, w, h);
}

// --- Space ------------------------------------------------------------

function drawSpace(ctx, game, view, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, COLORS.spaceTop);
  g.addColorStop(1, COLORS.spaceBottom);
  ctx.fillStyle = g;
  ctx.fillRect(-20, -20, w + 40, h + 40);
  // Three parallax star layers drift at different rates against the camera.
  for (const s of game.world.stars) {
    const par = [0.25, 0.5, 0.85][s.layer];
    let x = (s.x - view.camX * par) % WORLD.width;
    let y = (s.y - view.camY * par) % WORLD.height;
    if (x < 0) x += WORLD.width;
    if (y < 0) y += WORLD.height;
    // Wrap the layer into the screen: only draw stars that land on it.
    const sx = x % (w + 40) - 20;
    const sy = y % (h + 40) - 20;
    if (sx < -4 || sx > w + 4 || sy < -4 || sy > h + 4) continue;
    const twinkle = 0.55 + 0.45 * Math.sin(view.time * 1.7 + s.tw);
    ctx.globalAlpha = twinkle * (0.5 + s.layer * 0.25);
    ctx.fillStyle = s.layer === 2 ? '#cfe4ff' : '#ffffff';
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function toScreen(view, x, y) {
  return [x - view.camX, y - view.camY];
}

function onScreen(view, x, y, r, w, h) {
  const [sx, sy] = toScreen(view, x, y);
  return sx > -r && sx < w + r && sy > -r && sy < h + r;
}

// --- Bodies -----------------------------------------------------------

function drawStar(ctx, view) {
  const [sx, sy] = toScreen(view, STAR.x, STAR.y);
  const glow = ctx.createRadialGradient(sx, sy, STAR.radius * 0.4, sx, sy, STAR.radius * 2.4);
  glow.addColorStop(0, 'rgba(255, 214, 120, 0.55)');
  glow.addColorStop(0.35, 'rgba(255, 150, 60, 0.22)');
  glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, STAR.radius * 2.4, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(sx - 40, sy - 40, 20, sx, sy, STAR.radius);
  body.addColorStop(0, '#fff6c8');
  body.addColorStop(0.5, '#ffd166');
  body.addColorStop(1, '#ff7b2f');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, STAR.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VEYRA', sx, sy + STAR.radius + 22);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#ffb454';
  ctx.fillText('heat zone — keep clear', sx, sy + STAR.radius + 38);
}

function drawPlanet(ctx, game, ship, view, p, w, h) {
  if (!onScreen(view, p.x, p.y, p.radius + 60, w, h)) return;
  const [sx, sy] = toScreen(view, p.x, p.y);
  const g = ctx.createRadialGradient(sx - p.radius * 0.35, sy - p.radius * 0.4, p.radius * 0.1, sx, sy, p.radius);
  g.addColorStop(0, p.color);
  g.addColorStop(1, p.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, p.radius, 0, Math.PI * 2);
  ctx.fill();
  // Seeded craters and bands give each world a surface that reads.
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (const c of p.craters) {
    ctx.beginPath();
    ctx.arc(sx + c.dx, sy + c.dy, c.r, 0, Math.PI * 2);
    ctx.fill();
  }
  if (p.kind === 'gas giant') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(sx, sy, p.radius * 1.5, p.radius * 0.32, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (p.kind === 'ice') {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sx - p.radius * 0.7, sy + p.radius * 0.2);
    ctx.lineTo(sx + p.radius * 0.5, sy - p.radius * 0.4);
    ctx.stroke();
  }
  // Name tag: always for scanned worlds, and for any world the ship is near.
  const near = dist(ship.x, ship.y, p.x, p.y) < 500;
  if (p.scanned || near || p.harvested) {
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eaf3ff';
    ctx.fillText(p.name.toUpperCase(), sx, sy - p.radius - 10);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = p.harvested ? '#8fa8cc' : COLORS.accent;
    ctx.fillText(p.harvested ? 'harvested' : p.scanned ? p.kind : '?', sx, sy - p.radius + 6);
  }
}

function drawSite(ctx, game, view, s, w, h) {
  if (!onScreen(view, s.x, s.y, 80, w, h)) return;
  const [sx, sy] = toScreen(view, s.x, s.y);
  const pulse = 1 + 0.12 * Math.sin(view.time * 2.4);
  ctx.save();
  ctx.translate(sx, sy);
  if (s.surveyed) {
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = COLORS.good;
  } else {
    ctx.strokeStyle = COLORS.accent;
    ctx.fillStyle = 'rgba(255, 209, 102, 0.12)';
    ctx.beginPath();
    ctx.arc(0, 0, 34 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineWidth = 2;
  // Each site kind draws its own little marker: wreck, slab, comet, dish,
  // crystal cluster, or signal rings.
  if (s.kind === 'derelict') {
    ctx.strokeRect(-16, -7, 32, 14);
    ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-26, -10); ctx.moveTo(16, 0); ctx.lineTo(26, 8); ctx.stroke();
  } else if (s.kind === 'monolith') {
    ctx.fillStyle = '#2b3550';
    ctx.fillRect(-7, -18, 14, 36);
    ctx.strokeStyle = '#8fa8cc';
    ctx.strokeRect(-7, -18, 14, 36);
  } else if (s.kind === 'comet') {
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-8, 4); ctx.lineTo(-30, 16); ctx.moveTo(-6, -4); ctx.lineTo(-28, -14); ctx.stroke();
  } else if (s.kind === 'relay') {
    ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -20); ctx.moveTo(0, -20); ctx.lineTo(-8, -12); ctx.moveTo(0, -20); ctx.lineTo(8, -12); ctx.stroke();
  } else if (s.kind === 'caves') {
    ctx.beginPath(); ctx.moveTo(-14, 10); ctx.lineTo(-6, -14); ctx.lineTo(0, 4); ctx.lineTo(7, -16); ctx.lineTo(14, 10); ctx.closePath(); ctx.stroke();
  } else {
    for (let r = 8; r <= 24; r += 8) { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke(); }
  }
  ctx.restore();
  if (s.scanned || s.surveyed) {
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = s.surveyed ? COLORS.good : COLORS.accent;
    ctx.fillText((s.surveyed ? '✓ ' : '') + s.name.toUpperCase(), sx, sy + 48);
  } else {
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb454';
    ctx.fillText('?  ANOMALY', sx, sy + 48);
  }
}

function drawStation(ctx, view) {
  const [sx, sy] = toScreen(view, STATION.x, STATION.y);
  ctx.strokeStyle = '#9fd8ff';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(sx, sy, STATION.radius, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(sx, sy, STATION.radius * 0.55, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(sx - STATION.radius, sy); ctx.lineTo(sx + STATION.radius, sy);
  ctx.moveTo(sx, sy - STATION.radius); ctx.lineTo(sx, sy + STATION.radius);
  ctx.stroke();
  ctx.fillStyle = '#d8e8ff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MERIDIAN STATION', sx, sy - STATION.radius - 10);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#8fa8cc';
  ctx.fillText('dock to refuel + repair', sx, sy - STATION.radius + 5);
}

function drawAsteroids(ctx, game, view, w, h) {
  ctx.fillStyle = '#8d97a5';
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  for (const a of game.world.asteroids) {
    if (!onScreen(view, a.x, a.y, a.radius + 10, w, h)) continue;
    const [sx, sy] = toScreen(view, a.x, a.y);
    ctx.beginPath();
    const points = 7;
    for (let i = 0; i <= points; i++) {
      const ang = (i / points) * Math.PI * 2 + a.angle;
      const rr = a.radius * (0.75 + 0.25 * Math.sin(a.seed + i * 2.3));
      const px = sx + Math.cos(ang) * rr;
      const py = sy + Math.sin(ang) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawWaypoint(ctx, ship, view) {
  if (!ship.waypoint) return;
  const [sx, sy] = toScreen(view, ship.waypoint.x, ship.waypoint.y);
  ctx.strokeStyle = COLORS.scan;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.beginPath(); ctx.arc(sx, sy, 12, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(sx - 18, sy); ctx.lineTo(sx + 18, sy);
  ctx.moveTo(sx, sy - 18); ctx.lineTo(sx, sy + 18);
  ctx.stroke();
}

function drawScanPulse(ctx, view, pulse) {
  const [sx, sy] = toScreen(view, pulse.x, pulse.y);
  const alpha = Math.max(0, 1 - pulse.r / pulse.max);
  ctx.strokeStyle = `rgba(110, 231, 255, ${0.8 * alpha})`;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(sx, sy, pulse.r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = `rgba(110, 231, 255, ${0.35 * alpha})`;
  ctx.beginPath(); ctx.arc(sx, sy, pulse.r * 0.7, 0, Math.PI * 2); ctx.stroke();
}

function drawSurveyBeam(ctx, view, game, ship) {
  const target = game.survey.target.ref;
  const [sx, sy] = toScreen(view, ship.x, ship.y);
  const [tx, ty] = toScreen(view, target.x, target.y);
  const progress = game.survey.t / SURVEY.channelSec;
  ctx.strokeStyle = `rgba(94, 230, 160, ${0.5 + 0.5 * progress})`;
  ctx.lineWidth = 2 + 3 * progress;
  ctx.setLineDash([8, 6]);
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke();
  ctx.setLineDash([]);
  // Progress ring around the ship while the beam runs.
  ctx.strokeStyle = COLORS.good;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(sx, sy, 26, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
  ctx.stroke();
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.good;
  ctx.fillText(`SURVEYING ${game.survey.target.label.toUpperCase()}… ${Math.round(progress * 100)}%`, (sx + tx) / 2, (sy + ty) / 2 - 14);
}

// The ship: a dart silhouette you can pick out at a glance, with a
// thruster flame that grows with the burn and a soft engine glow.
function drawShip(ctx, view, ship) {
  const [sx, sy] = toScreen(view, ship.x, ship.y);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const len = 16 + 14 * ship.exhaust + Math.random() * 6;
    const flame = ctx.createLinearGradient(-12, 0, -12 - len, 0);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(1, 'rgba(255, 110, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - len, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8f1ff';
  ctx.strokeStyle = '#5a7ba6';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-6, -4);
  ctx.lineTo(-12, 0);
  ctx.lineTo(-6, 4);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#6ee7ff';
  ctx.beginPath();
  ctx.arc(6, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Soft shield ring while a survey runs, so the docked state reads.
  if (ship.waypoint) {
    ctx.strokeStyle = 'rgba(110, 231, 255, 0.25)';
    ctx.beginPath(); ctx.arc(sx, sy, 22, 0, Math.PI * 2); ctx.stroke();
  }
}

// --- HUD --------------------------------------------------------------

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudPanel;
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(0, w * Math.min(1, Math.max(0, frac))), h, 4); ctx.fill();
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, x + 6, y + h - 4);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 6, y + h - 4);
}

function drawHud(ctx, game, ship, view, w, h) {
  // Top bar: fuel + hull left, clock + sites centre, cargo right.
  panel(ctx, 8, 8, w - 16, 44);
  bar(ctx, 18, 18, 170, 24, game.fuel / SHIP.fuel, game.fuel < 25 ? COLORS.bad : COLORS.accent, 'FUEL', `${Math.round(game.fuel)}%`);
  bar(ctx, 198, 18, 130, 24, game.hull / SHIP.hull, game.hull < 30 ? COLORS.bad : COLORS.good, 'HULL', `${Math.round(game.hull)}%`);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = game.timeLeft < 60 ? COLORS.bad : COLORS.hudText;
  ctx.fillText(`T-${formatCountdown(game.timeLeft)}`, w / 2 - 40, 34);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText(`SITES ${game.sitesSurveyed}/6`, w / 2 + 60, 33);
  ctx.textAlign = 'right';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = COLORS.hudText;
  ctx.fillText(`⬡ ${game.cargo.alloys} ALLOYS    ◆ ${game.cargo.crystals} XENO    ▤ ${game.cargo.data} DATA`, w - 18, 34);

  drawMinimap(ctx, game, ship, view, w, h);
  drawLog(ctx, game, w, h);
  // Controls hint, bottom right, above the buttons so it never collides
  // with the scan-cooldown chip or the near-target prompt.
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText('W/↑ thrust · A/D turn · S brake · E scan · F survey · click to fly · P pause', w - 16, h - 100);
  // Transient banner under the top bar.
  if (game.inHeat && game.phase === 'playing') {
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.bad;
    ctx.fillText('⚠ STAR HEAT — HULL BURNING — FLY CLEAR OF VEYRA', w / 2, 74);
  } else if (game.message && game.elapsed < game.message.until) {
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = game.message.tone === 'bad' ? COLORS.bad : game.message.tone === 'good' ? COLORS.good : COLORS.hudText;
    ctx.fillText(game.message.text, w / 2, 74);
  }
  // Near-target prompt above the buttons.
  if (game.nearTarget && !game.survey && game.phase === 'playing') {
    const speed = Math.hypot(ship.vx, ship.vy);
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = speed <= SURVEY.maxSpeed ? COLORS.good : COLORS.warn;
    ctx.fillText(
      speed <= SURVEY.maxSpeed
        ? `Press F to survey ${game.nearTarget.label}`
        : `Slow down to survey ${game.nearTarget.label} (speed ${Math.round(speed)})`,
      w / 2, h - 66,
    );
  }
  // Scan cooldown chip.
  if (game.scanCooldown > 0 && game.phase === 'playing') {
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.hudDim;
    ctx.fillText(`scan ready in ${game.scanCooldown.toFixed(1)}s`, w - 304, h - 60);
  }
}

function drawMinimap(ctx, game, ship, view, w, h) {
  const mw = 200;
  const mh = 118;
  const mx = w - mw - 10;
  const my = 60;
  panel(ctx, mx, my, mw, mh);
  const kx = mw / WORLD.width;
  const ky = mh / WORLD.height;
  const px = (x) => mx + x * kx;
  const py = (y) => my + y * ky;
  // Star, planets, sites, station, asteroids belt, ship.
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(px(STAR.x), py(STAR.y), 5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.arc(px(STAR.x), py(STAR.y), ((ASTEROID_BELT.inner + ASTEROID_BELT.outer) / 2) * kx, 0, Math.PI * 2); ctx.stroke();
  for (const p of game.world.planets) {
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(px(p.x), py(p.y), 3, 0, Math.PI * 2); ctx.fill();
  }
  for (const s of game.world.sites) {
    ctx.fillStyle = s.surveyed ? COLORS.good : COLORS.accent;
    ctx.fillRect(px(s.x) - 2.5, py(s.y) - 2.5, 5, 5);
  }
  ctx.strokeStyle = '#9fd8ff';
  ctx.beginPath(); ctx.arc(px(STATION.x), py(STATION.y), 4, 0, Math.PI * 2); ctx.stroke();
  // Viewport rectangle: the part of the map currently on screen.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.strokeRect(px(view.camX), py(view.camY), w * kx, h * ky);
  // The ship, bright and blinking.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(px(ship.x), py(ship.y), 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText('VEYRA SYSTEM', mx + 8, my + 12);
}

function drawLog(ctx, game, w, h) {
  const lw = 430;
  const lh = 118;
  const lx = 8;
  const ly = h - lh - 8;
  panel(ctx, lx, ly, lw, lh);
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.accent;
  ctx.fillText('— SHIP LOG —', lx + 10, ly + 16);
  ctx.font = '12px system-ui, sans-serif';
  const entries = game.log.slice(-4);
  entries.forEach((e, i) => {
    const y = ly + 36 + i * 20;
    ctx.fillStyle = COLORS.hudDim;
    ctx.fillText(e.time, lx + 10, y);
    ctx.fillStyle = COLORS.hudText;
    ctx.fillText(truncate(e.text, 56), lx + 78, y);
  });
  if (game.log.length === 0) {
    ctx.fillStyle = COLORS.hudDim;
    ctx.fillText('No discoveries yet. Scan, then survey.', lx + 10, ly + 36);
  }
}

function truncate(text, max) {
  return text.length > max ? text.slice(0, max - 1) + '…' : text;
}

// --- Screens ----------------------------------------------------------

function dim(ctx, w, h, alpha) {
  ctx.fillStyle = `rgba(2, 4, 12, ${alpha})`;
  ctx.fillRect(0, 0, w, h);
}

function drawTitle(ctx, game, w, h) {
  dim(ctx, w, h, 0.62);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('STARWARD SURVEY', w / 2, 118);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('A deep-survey run in the Veyra system  ·  SSV Kestrel', w / 2, 148);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Six anomaly sites are waiting out there. Scan them, fly to them,', w / 2, 196);
  ctx.fillText('survey them — and mind your fuel: coasting is free, burning is not.', w / 2, 218);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('W / ↑ thrust    A / D turn    S brake    E scan    F survey    click a point to fly there', w / 2, 258);
  ctx.fillText('Dock at Meridian Station to refuel and repair. Survey all 6 sites before the clock runs out.', w / 2, 280);
  ctx.fillStyle = COLORS.warn;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('Hazards: the asteroid belt bites, and Veyra herself burns.', w / 2, 308);
}

function drawPaused(ctx, w, h) {
  dim(ctx, w, h, 0.55);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('PAUSED', w / 2, h / 2 - 30);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Press P or click RESUME to keep flying.', w / 2, h / 2 + 2);
}

function drawEnd(ctx, game, w, h, won) {
  dim(ctx, w, h, 0.66);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? COLORS.good : COLORS.bad;
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(won ? 'MISSION COMPLETE' : 'MISSION FAILED', w / 2, 92);
  if (!won) {
    ctx.fillStyle = COLORS.hudText;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(game.failReason, w / 2, 122);
  }
  const rows = [
    ['Anomaly sites surveyed', `${game.sitesSurveyed} / 6`],
    ['Planets harvested', `${game.planetsHarvested}`],
    ['Survey data', `${game.cargo.data}  (×10)`],
    ['Xenocrystals', `${game.cargo.crystals}  (×5)`],
    ['Alloys', `${game.cargo.alloys}  (×1)`],
    ['Fuel remaining', `${Math.round(Math.max(0, game.fuel))}%  (×2)`],
    ['Time remaining', `${formatCountdown(game.timeLeft)}  (×1/s)`],
  ];
  ctx.font = '15px system-ui, sans-serif';
  rows.forEach(([label, value], i) => {
    const y = 158 + i * 26;
    ctx.fillStyle = COLORS.hudDim;
    ctx.textAlign = 'right';
    ctx.fillText(label, w / 2 - 20, y);
    ctx.fillStyle = COLORS.hudText;
    ctx.textAlign = 'left';
    ctx.fillText(value, w / 2 + 20, y);
  });
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`FINAL SCORE  ${game.score}`, w / 2, 158 + rows.length * 26 + 18);
}

function drawButtons(ctx, game, w, h) {
  for (const b of getButtons(w, h, game)) {
    ctx.fillStyle = b.enabled ? 'rgba(255, 209, 102, 0.92)' : 'rgba(120, 130, 150, 0.5)';
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.stroke();
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = b.enabled ? '#1a1206' : '#e8e8e8';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 5);
  }
}
