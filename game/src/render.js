// All drawing for Starveil Survey: the sector, its worlds, the ship, and the
// instrument panels around them. The canvas is the whole window; the world is
// drawn through a camera that follows the ship, the top bar and the ship's log
// are drawn in screen space over it, and a minimap keeps the whole Expanse in
// view. Nothing here changes the game: it only reads state and paints it.

import { WORLD, VIEW, SURVEY, CONTROLS_HINT } from './config.js';
import { SITE_BEACON } from './world.js';
import { shipSpeed } from './ship.js';
import { objectivesMet, finalScore } from './discoveries.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_WIN = 'win';
export const SCREEN_LOSE = 'lose';
export const SCREEN_PAUSE = 'pause';

/** The camera: centred on the ship, clamped to the sector, leaving room for the log. */
export function cameraFor(ship, viewW, viewH) {
  const playW = viewW - VIEW.logWidth;
  const x = clamp(ship.x - playW / 2, 0, Math.max(0, WORLD.width - playW));
  const y = clamp(ship.y - viewH / 2, 0, Math.max(0, WORLD.height - viewH));
  return { x, y, playW };
}

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

/** Wrap a string to lines of at most `chars` characters, on word boundaries. */
export function wrapText(text, chars) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > chars && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = (line + ' ' + word).trim();
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

// ---------------------------------------------------------------- the world

function drawBackdrop(ctx, sector, cam, viewW, viewH, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, viewH);
  grad.addColorStop(0, '#04060f');
  grad.addColorStop(0.55, '#070d24');
  grad.addColorStop(1, '#0a0718');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, viewW, viewH);

  for (const neb of sector.nebulae) {
    const sx = neb.x - cam.x;
    const sy = neb.y - cam.y;
    if (sx < -neb.r || sy < -neb.r || sx > viewW + neb.r || sy > viewH + neb.r) continue;
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, neb.r);
    glow.addColorStop(0, neb.color + '55');
    glow.addColorStop(1, neb.color + '00');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - neb.r, sy - neb.r, neb.r * 2, neb.r * 2);
  }

  for (const star of sector.stars) {
    const sx = star.x - cam.x;
    const sy = star.y - cam.y;
    if (sx < -4 || sy < -4 || sx > viewW + 4 || sy > viewH + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + star.twinkle);
    ctx.globalAlpha = tw;
    ctx.fillStyle = star.warm ? '#ffd9a0' : '#dbeafe';
    ctx.beginPath();
    ctx.arc(sx, sy, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function planetBody(ctx, site, sx, sy, time) {
  const [deep, mid, lite] = site.palette;
  const r = site.radius;
  const grad = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.4, r * 0.15, sx, sy, r);
  grad.addColorStop(0, lite);
  grad.addColorStop(0.45, mid);
  grad.addColorStop(1, deep);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.clip();
  if (site.type === 'gasgiant') {
    for (let i = 0; i < site.bands + 3; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.13)' : 'rgba(60,20,0,0.16)';
      const by = sy - r + (i * 2 * r) / (site.bands + 3);
      ctx.fillRect(sx - r, by, r * 2, r / (site.bands + 2));
    }
    ctx.fillStyle = 'rgba(120,30,10,0.5)';
    ctx.beginPath();
    ctx.ellipse(sx + r * 0.25, sy + r * 0.2, r * 0.3, r * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (site.type === 'crystal') {
    ctx.strokeStyle = 'rgba(237,233,254,0.65)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i += 1) {
      const a = site.seedPhase + (i * Math.PI * 2) / 9;
      ctx.beginPath();
      ctx.moveTo(sx + Math.cos(a) * r * 0.3, sy + Math.sin(a) * r * 0.3);
      ctx.lineTo(sx + Math.cos(a) * r * 1.02, sy + Math.sin(a) * r * 1.02);
      ctx.stroke();
    }
  } else if (site.type === 'ember' || site.type === 'volcanic') {
    ctx.strokeStyle = 'rgba(255,140,50,0.8)';
    ctx.lineWidth = 1.6;
    for (const crater of site.craters) {
      ctx.beginPath();
      ctx.moveTo(sx + crater.dx * r - r * 0.2, sy + crater.dy * r);
      ctx.lineTo(sx + crater.dx * r, sy + crater.dy * r + r * 0.14);
      ctx.lineTo(sx + crater.dx * r + r * 0.22, sy + crater.dy * r + r * 0.05);
      ctx.stroke();
    }
  } else if (site.type === 'ice') {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.2;
    for (const crater of site.craters) {
      ctx.beginPath();
      ctx.moveTo(sx + crater.dx * r, sy + crater.dy * r);
      ctx.lineTo(sx + crater.dx * r + r * 0.3, sy + crater.dy * r + r * 0.18);
      ctx.stroke();
    }
  } else if (site.type === 'desert') {
    ctx.strokeStyle = 'rgba(120,72,10,0.4)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.arc(sx, sy + r * 0.5, r * (0.35 + i * 0.22), Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  } else {
    // Continents / canopy / meadow mottling for ocean, jungle and verdant worlds.
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    for (const crater of site.craters) {
      ctx.beginPath();
      ctx.arc(sx + crater.dx * r, sy + crater.dy * r, crater.r * r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (const crater of site.craters) {
      ctx.beginPath();
      ctx.arc(sx - crater.dx * r * 0.7, sy - crater.dy * r * 0.7, crater.r * r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Night side shading.
  const shade = ctx.createLinearGradient(sx - r, sy, sx + r, sy);
  shade.addColorStop(0.55, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(2,4,16,0.5)');
  ctx.fillStyle = shade;
  ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
  ctx.restore();

  if (site.type === 'ringed') {
    ctx.strokeStyle = 'rgba(229,231,235,0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 1.55, r * 0.42, -0.32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(156,163,175,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 1.8, r * 0.5, -0.32, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Atmosphere rim.
  ctx.strokeStyle = site.palette[2] + '88';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(sx, sy, r + 2, 0, Math.PI * 2);
  ctx.stroke();
}

function siteLabel(ctx, site, sx, sy) {
  ctx.textAlign = 'center';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = '#e5eefc';
  ctx.fillText(site.name.toUpperCase(), sx, sy + site.radius + 20);
  ctx.font = '10px system-ui, sans-serif';
  if (site.discovered) {
    ctx.fillStyle = '#7CFC9A';
    ctx.fillText(site.kind === SITE_BEACON ? '✓ BEACON RECOVERED' : '✓ CHARTED', sx, sy + site.radius + 35);
  } else {
    ctx.fillStyle = '#8fa3c8';
    ctx.fillText(site.kind === SITE_BEACON ? 'LOST BEACON — SCAN TO RECOVER' : 'UNCHARTED — SCAN TO CHART', sx, sy + site.radius + 35);
  }
}

function drawRelay(ctx, sector, cam, time) {
  const relay = sector.relay;
  const sx = relay.x - cam.x;
  const sy = relay.y - cam.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.strokeStyle = 'rgba(103,232,249,0.5)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, SURVEY.dockRange, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.rotate(time * 0.12);
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(-time * 0.12);
  ctx.fillStyle = '#164e63';
  ctx.fillRect(-34, -6, 20, 12);
  ctx.fillRect(14, -6, 20, 12);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(-32, -4, 16, 8);
  ctx.fillRect(16, -4, 16, 8);
  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = Math.sin(time * 4) > 0 ? '#f87171' : '#7f1d1d';
  ctx.beginPath();
  ctx.arc(0, -16, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = '#a5f3fc';
  ctx.fillText('MERIDIAN RELAY — HOME', sx, sy + 58);
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillStyle = '#8fa3c8';
  ctx.fillText('DOCK TO REFUEL · RETURN HERE TO COMPLETE THE SURVEY', sx, sy + 73);
}

function drawBeacon(ctx, site, cam, time) {
  const sx = site.x - cam.x;
  const sy = site.y - cam.y;
  if (!site.discovered) {
    const pulse = (time % 1.6) / 1.6;
    ctx.strokeStyle = `rgba(250,204,21,${0.65 * (1 - pulse)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 14 + pulse * 42, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = site.discovered ? '#78716c' : '#facc15';
  ctx.fillRect(-8, -8, 16, 16);
  ctx.fillStyle = site.discovered ? '#44403c' : '#fef08a';
  ctx.fillRect(-4, -4, 8, 8);
  ctx.restore();
  siteLabel(ctx, site, sx, sy);
}

function drawAsteroids(ctx, sector, cam, viewW, viewH) {
  ctx.fillStyle = '#8d8577';
  for (const rock of sector.asteroids) {
    const sx = rock.x - cam.x;
    const sy = rock.y - cam.y;
    if (sx < -30 || sy < -30 || sx > viewW + 30 || sy > viewH + 30) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rock.spin);
    ctx.beginPath();
    for (let i = 0; i < rock.jag.length; i += 1) {
      const a = (i * Math.PI * 2) / rock.jag.length;
      const rr = rock.r * rock.jag[i];
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = '#7a7264';
    ctx.fill();
    ctx.strokeStyle = '#575046';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
}

function drawSingularity(ctx, sector, cam, time) {
  const hole = sector.singularity;
  const sx = hole.x - cam.x;
  const sy = hole.y - cam.y;
  const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, hole.pullRadius);
  glow.addColorStop(0, 'rgba(168,85,247,0.30)');
  glow.addColorStop(0.25, 'rgba(88,28,135,0.16)');
  glow.addColorStop(1, 'rgba(88,28,135,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - hole.pullRadius, sy - hole.pullRadius, hole.pullRadius * 2, hole.pullRadius * 2);
  ctx.strokeStyle = 'rgba(216,180,254,0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(sx, sy, hole.radius * 1.9, hole.radius * 0.62, time * 0.4 % 0.6 - 0.3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.arc(sx, sy, hole.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = '#d8b4fe';
  ctx.fillText('THE HOLLOW — KEEP CLEAR', sx, sy + hole.radius + 22);
}

function drawShip(ctx, ship, cam, time) {
  const sx = ship.x - cam.x;
  const sy = ship.y - cam.y;
  ctx.save();
  ctx.translate(sx, sy);
  // Local frame: the nose is -y, so after this rotation the ship's heading is
  // (cos angle, sin angle) in world space and the engine flame trails at +y.
  ctx.rotate(ship.angle + Math.PI / 2);
  if (ship.thrusting) {
    const flick = 0.75 + Math.random() * 0.5;
    const len = (ship.boosting ? 30 : 20) * flick;
    const flame = ctx.createLinearGradient(0, 10, 0, 10 + len);
    flame.addColorStop(0, 'rgba(125,211,252,0.95)');
    flame.addColorStop(0.4, 'rgba(249,115,22,0.9)');
    flame.addColorStop(1, 'rgba(249,115,22,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-6, 10);
    ctx.lineTo(6, 10);
    ctx.lineTo(0, 10 + len);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a clean arrowhead silhouette with swept wings and a lit cockpit.
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(6, 2);
  ctx.lineTo(15, 13);
  ctx.lineTo(6, 10);
  ctx.lineTo(3, 14);
  ctx.lineTo(-3, 14);
  ctx.lineTo(-6, 10);
  ctx.lineTo(-15, 13);
  ctx.lineTo(-6, 2);
  ctx.closePath();
  const hullGrad = ctx.createLinearGradient(0, -17, 0, 14);
  hullGrad.addColorStop(0, '#f1f5f9');
  hullGrad.addColorStop(0.6, '#94a3b8');
  hullGrad.addColorStop(1, '#64748b');
  ctx.fillStyle = hullGrad;
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(0, -5, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f97316';
  ctx.fillRect(-13, 10, 4, 3);
  ctx.fillRect(9, 10, 4, 3);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = '#bae6fd';
  ctx.fillText('SSV CARTOGRAPHER', sx, sy - 26);
}

// ---------------------------------------------------------------- the panels

function meter(ctx, x, y, w, label, value, color) {
  ctx.textAlign = 'left';
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.fillStyle = '#8fa3c8';
  ctx.fillText(label, x, y - 3);
  ctx.fillStyle = 'rgba(148,163,184,0.25)';
  ctx.fillRect(x, y, w, 9);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * clamp(value, 0, 100) / 100, 9);
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillStyle = '#e5eefc';
  ctx.fillText(String(Math.round(value)), x + w + 7, y + 9);
}

function drawTopBar(ctx, ship, survey, viewW) {
  ctx.fillStyle = 'rgba(4,8,20,0.88)';
  ctx.fillRect(0, 0, viewW, VIEW.topBarHeight);
  ctx.fillStyle = '#1e3a5f';
  ctx.fillRect(0, VIEW.topBarHeight, viewW, 2);
  ctx.textAlign = 'left';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText('STARVEIL SURVEY', 14, 26);
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillStyle = '#8fa3c8';
  ctx.fillText('THE VEILED EXPANSE', 14, 44);

  meter(ctx, 218, 22, 104, 'FUEL', ship.fuel, ship.fuel < 25 ? '#ef4444' : '#38bdf8');
  meter(ctx, 218, 44, 104, 'HULL', ship.hull, ship.hull < 30 ? '#ef4444' : '#4ade80');

  // Two rows of survey figures: everything the contract counts, nothing clipped.
  ctx.fillStyle = '#e5eefc';
  const rows = [
    [`⬡ DATA  ${survey.data}`, `SALVAGE  ${survey.salvage} cr`, `WORLDS  ${survey.worldsCharted}/${SURVEY.worldsToChart}`],
    [`BEACONS  ${survey.beaconsRecovered}/${SURVEY.beaconsToRecover}`, `SCORE  ${finalScore(ship, survey)}`],
  ];
  rows.forEach((stats, rowIndex) => {
    ctx.font = '700 12px system-ui, sans-serif';
    let x = 398;
    for (const line of stats) {
      ctx.fillText(line, x, rowIndex === 0 ? 27 : 46);
      x += ctx.measureText(line).width + 20;
    }
  });
  const minutes = Math.floor(survey.clock / 60);
  const seconds = Math.floor(survey.clock % 60);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#facc15';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText(`T+${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`, viewW - VIEW.logWidth - 14, 28);
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillStyle = '#8fa3c8';
  ctx.fillText(`VELOCITY ${Math.round(shipSpeed(ship))} m/s`, viewW - VIEW.logWidth - 14, 45);
}

function drawLog(ctx, survey, viewW, viewH) {
  const x = viewW - VIEW.logWidth;
  ctx.fillStyle = 'rgba(4,8,20,0.88)';
  ctx.fillRect(x, VIEW.topBarHeight + 2, VIEW.logWidth, viewH - VIEW.topBarHeight - 2);
  ctx.fillStyle = '#1e3a5f';
  ctx.fillRect(x, VIEW.topBarHeight + 2, 2, viewH);
  ctx.textAlign = 'left';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText("SHIP'S LOG — DISCOVERIES", x + 14, VIEW.topBarHeight + 28);
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillStyle = '#8fa3c8';
  ctx.fillText(`${survey.worldsCharted + survey.beaconsRecovered} ENTRIES · ${survey.data} DATA CORES BANKED`, x + 14, VIEW.topBarHeight + 45);

  // Show the most recent entries that fit, oldest of them first: a long voyage
  // must never push its newest discovery off the bottom of the log.
  const maxY = viewH - 16;
  const budget = maxY - (VIEW.topBarHeight + 68);
  const wrapped = survey.log.map((entry) => ({ stamp: entry.stamp, lines: wrapText(entry.text, 38) }));
  let used = 0;
  let firstShown = wrapped.length;
  while (firstShown > 0) {
    const cost = wrapped[firstShown - 1].lines.length * 14 + 7;
    if (used + cost > budget && firstShown < wrapped.length) break;
    used += cost;
    firstShown -= 1;
  }
  let y = VIEW.topBarHeight + 68;
  for (let i = firstShown; i < wrapped.length; i += 1) {
    const entry = wrapped[i];
    ctx.font = '700 10px ui-monospace, monospace';
    ctx.fillStyle = '#facc15';
    ctx.fillText(entry.stamp, x + 14, y);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#dbe7fa';
    for (const line of entry.lines) {
      ctx.fillText(line, x + 66, y);
      y += 14;
    }
    y += 7;
  }
}

function drawMinimap(ctx, sector, ship, viewH) {
  const w = 216;
  const h = 156;
  const x = 12;
  const y = viewH - h - VIEW.bottomBarHeight - 10;
  ctx.fillStyle = 'rgba(4,8,20,0.82)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#1e3a5f';
  ctx.strokeRect(x, y, w, h);
  ctx.font = '700 9px system-ui, sans-serif';
  ctx.fillStyle = '#8fa3c8';
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR CHART', x + 8, y + 13);
  const px = (wx) => x + 8 + (wx / WORLD.width) * (w - 16);
  const py = (wy) => y + 18 + (wy / WORLD.height) * (h - 26);
  for (const world of sector.worlds) {
    ctx.fillStyle = world.discovered ? '#7CFC9A' : world.palette[1];
    ctx.beginPath();
    ctx.arc(px(world.x), py(world.y), 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const beacon of sector.beacons) {
    ctx.fillStyle = beacon.discovered ? '#78716c' : '#facc15';
    ctx.fillRect(px(beacon.x) - 2.6, py(beacon.y) - 2.6, 5.2, 5.2);
  }
  ctx.fillStyle = '#c084fc';
  ctx.beginPath();
  ctx.arc(px(sector.singularity.x), py(sector.singularity.y), 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#67e8f9';
  ctx.beginPath();
  ctx.arc(px(sector.relay.x), py(sector.relay.y), 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(px(ship.x), py(ship.y), 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.stroke();
}

function drawBottomBar(ctx, game, viewW, viewH) {
  const y = viewH - VIEW.bottomBarHeight;
  ctx.fillStyle = 'rgba(4,8,20,0.88)';
  ctx.fillRect(0, y, viewW - VIEW.logWidth, VIEW.bottomBarHeight);
  ctx.fillStyle = '#1e3a5f';
  ctx.fillRect(0, y, viewW - VIEW.logWidth, 2);
  ctx.textAlign = 'left';
  ctx.font = '12px system-ui, sans-serif';
  const { nearest, scanSite } = game.hud;
  if (objectivesMet(game.survey) && game.screen === SCREEN_PLAY) {
    ctx.fillStyle = '#7CFC9A';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText('▸ SURVEY COMPLETE — RETURN TO MERIDIAN RELAY TO DOCK AND BANK THE CHART', 14, y + 28);
    return;
  }
  if (scanSite !== null) {
    ctx.fillStyle = '#7CFC9A';
    ctx.font = '700 13px system-ui, sans-serif';
    const verb = scanSite.kind === SITE_BEACON ? 'RECOVER' : 'SCAN';
    ctx.fillText(`▸ HOLD  E  TO ${verb}  ${scanSite.name.toUpperCase()}`, 14, y + 28);
  } else if (nearest !== null) {
    ctx.fillStyle = '#dbe7fa';
    ctx.fillText(`Nearest: ${nearest.site.name} — ${Math.round(nearest.dist)} m   ·   ${CONTROLS_HINT}`, 14, y + 28);
  } else {
    ctx.fillStyle = '#dbe7fa';
    ctx.fillText(CONTROLS_HINT, 14, y + 28);
  }
}

// ---------------------------------------------------------------- overlays

function overlayPanel(ctx, viewW, viewH, title, titleColor, lines, footer) {
  ctx.fillStyle = 'rgba(2,4,12,0.72)';
  ctx.fillRect(0, 0, viewW, viewH);
  const w = 640;
  const h = 150 + lines.length * 24 + 60;
  const x = (viewW - w) / 2;
  const y = (viewH - h) / 2;
  ctx.fillStyle = 'rgba(6,12,28,0.95)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#2b5ea7';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.textAlign = 'center';
  ctx.font = '800 40px system-ui, sans-serif';
  ctx.fillStyle = titleColor;
  ctx.fillText(title, viewW / 2, y + 62);
  ctx.font = '14px system-ui, sans-serif';
  let ly = y + 100;
  for (const line of lines) {
    ctx.fillStyle = line.color ?? '#dbe7fa';
    ctx.font = line.bold ? '700 15px system-ui, sans-serif' : '14px system-ui, sans-serif';
    ctx.fillText(line.text, viewW / 2, ly);
    ly += 24;
  }
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillStyle = '#facc15';
  ctx.fillText(footer, viewW / 2, y + h - 24);
}

/** Paint one whole frame. `game` carries ship, sector, survey, screen, effects, hud. */
export function drawFrame(ctx, game, viewW, viewH, time) {
  const { ship, sector, survey } = game;
  const cam = cameraFor(ship, viewW, viewH);
  game.camera = cam;

  drawBackdrop(ctx, sector, cam, viewW, viewH, time);
  drawSingularity(ctx, sector, cam, time);
  drawRelay(ctx, sector, cam, time);
  for (const world of sector.worlds) {
    const sx = world.x - cam.x;
    const sy = world.y - cam.y;
    if (sx < -120 || sy < -120 || sx > viewW + 120 || sy > viewH + 120) continue;
    planetBody(ctx, world, sx, sy, time);
    siteLabel(ctx, world, sx, sy);
  }
  for (const beacon of sector.beacons) drawBeacon(ctx, beacon, cam, time);
  drawAsteroids(ctx, sector, cam, viewW, viewH);

  // Scan beam and channel ring.
  if (ship.scanTarget !== null) {
    const sx = ship.x - cam.x;
    const sy = ship.y - cam.y;
    const tx = ship.scanTarget.x - cam.x;
    const ty = ship.scanTarget.y - cam.y;
    ctx.strokeStyle = 'rgba(125,252,165,0.55)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#7CFC9A';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(tx, ty, ship.scanTarget.radius + 14, -Math.PI / 2, -Math.PI / 2 + ship.scanProgress * Math.PI * 2);
    ctx.stroke();
  }

  // One-shot effects: expanding rings where a discovery landed.
  for (const fx of game.effects) {
    const p = fx.t / fx.max;
    const sx = fx.x - cam.x;
    const sy = fx.y - cam.y;
    ctx.strokeStyle = `rgba(250,204,21,${0.85 * (1 - p)})`;
    ctx.lineWidth = 3 * (1 - p) + 0.5;
    ctx.beginPath();
    ctx.arc(sx, sy, 12 + p * 90, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawShip(ctx, ship, cam, time);
  drawTopBar(ctx, ship, survey, viewW);
  drawLog(ctx, survey, viewW, viewH);
  drawMinimap(ctx, sector, ship, viewH);
  drawBottomBar(ctx, game, viewW, viewH);

  if (game.screen === SCREEN_TITLE) {
    overlayPanel(ctx, viewW, viewH, 'STARVEIL SURVEY', '#7dd3fc', [
      { text: 'You fly the SSV Cartographer, last survey ship of the Meridian Relay.', bold: true },
      { text: 'Beyond the veil lies an uncharted expanse of ten worlds and four beacons' },
      { text: 'lost with the first expedition. Chart them all — and come home.' },
      { text: '' },
      { text: 'FLY  W A S D / arrows thrust · mouse aims the nose · Shift boosts', color: '#7dd3fc' },
      { text: 'SCAN  Hold E (or hold the mouse) near a world or beacon', color: '#7dd3fc' },
      { text: 'SURVIVE  Mind your fuel: thrust burns it, Vaelith siphons more,', color: '#fda4af' },
      { text: 'the Relay refuels. Asteroids cost hull. The Hollow costs everything.', color: '#fda4af' },
    ], 'PRESS ENTER OR CLICK TO LAUNCH');
  } else if (game.screen === SCREEN_WIN) {
    overlayPanel(ctx, viewW, viewH, 'SURVEY COMPLETE', '#7CFC9A', [
      { text: 'The Cartographer docks at Meridian Relay with a full chart of the Veiled Expanse.', bold: true },
      { text: '' },
      { text: `Worlds charted  ${survey.worldsCharted}/${SURVEY.worldsToChart}   ·   Beacons recovered  ${survey.beaconsRecovered}/${SURVEY.beaconsToRecover}` },
      { text: `Data cores banked  ${survey.data}   ·   Salvage  ${survey.salvage} cr` },
      { text: `Hull ${Math.round(ship.hull)}%  ·  Fuel ${Math.round(ship.fuel)}%  ·  Mission time ${Math.floor(survey.clock / 60)}m ${Math.floor(survey.clock % 60)}s` },
      { text: `FINAL SCORE  ${finalScore(ship, survey)}`, bold: true, color: '#facc15' },
    ], 'PRESS R TO FLY THE SURVEY AGAIN');
  } else if (game.screen === SCREEN_LOSE) {
    overlayPanel(ctx, viewW, viewH, 'THE SURVEY IS LOST', '#f87171', [
      { text: game.loseReason, bold: true },
      { text: '' },
      { text: `Worlds charted  ${survey.worldsCharted}/${SURVEY.worldsToChart}   ·   Beacons recovered  ${survey.beaconsRecovered}/${SURVEY.beaconsToRecover}` },
      { text: `Data cores banked  ${survey.data}   ·   Salvage  ${survey.salvage} cr` },
      { text: 'The Relay logs what the Cartographer found, and names a star for her.' },
    ], 'PRESS R TO TRY AGAIN');
  } else if (game.screen === SCREEN_PAUSE) {
    overlayPanel(ctx, viewW, viewH, 'PAUSED', '#e5eefc', [
      { text: 'The Cartographer holds station, engines warm.' },
      { text: CONTROLS_HINT, color: '#7dd3fc' },
    ], 'PRESS P TO RESUME');
  }
}
