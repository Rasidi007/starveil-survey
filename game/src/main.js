// Starveil Survey — the game loop and the state machine that ties the modules
// together: title → play → win/lose, with pause. Physics, scanning and collisions
// run on a fixed step so the survey plays the same at any refresh rate; drawing
// happens once per animation frame. In ?shot= mode one staged scene is drawn
// instead, which is how the entry's screenshots are taken.

import { SURVEY } from './config.js';
import { generateSector, stepAsteroids, SITE_BEACON } from './world.js';
import { createShip, stepShip, shipSpeed, collideAsteroids, touchesSingularity } from './ship.js';
import {
  createSurvey, addLog, nearestScannable, nearestSite, stepScan,
  dockAtRelay, hasReturnedHome,
} from './discoveries.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawFrame, SCREEN_TITLE, SCREEN_PLAY, SCREEN_WIN, SCREEN_LOSE, SCREEN_PAUSE } from './render.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const input = createInput(canvas);
const audio = createAudio();

/** A whole game: sector, ship, survey, screen and transient effects. */
function newGame() {
  const sector = generateSector();
  const ship = createShip(sector.relay);
  const survey = createSurvey();
  addLog(survey, 'Departure: Meridian Relay. The Veiled Expanse lies uncharted beyond the veil.');
  addLog(survey, 'Contract: chart 10 worlds, recover 4 lost beacons, return home. Fuel and hull are finite.');
  return {
    sector,
    ship,
    survey,
    screen: SCREEN_TITLE,
    loseReason: '',
    effects: [],
    hud: { nearest: null, scanSite: null },
    camera: { x: 0, y: 0, playW: 0 },
    strandedSeconds: 0,
    dryWarned: false,
    dockReady: true,
  };
}

let game = newGame();

// A small handle for automated play-tests and curious players in devtools.
window.starveil = { get game() { return game; } };

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const inShotMode = shotName !== null;
if (inShotMode) stageShot(shotName, game);

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function announce(text) {
  if (status) status.textContent = text;
}

/** One fixed simulation step of play. */
function stepPlay(dt) {
  const { ship, sector, survey } = game;
  survey.clock += dt;

  const thrust = input.thrustVector();
  // Aim: the nose follows the mouse in world space; with no mouse move yet it
  // follows the velocity, and with neither it keeps its last heading.
  let aim = ship.angle;
  const cam = game.camera;
  if (cam.playW > 0) {
    const worldMouseX = cam.x + input.mouse.x;
    const worldMouseY = cam.y + input.mouse.y;
    if (worldMouseX !== ship.x || worldMouseY !== ship.y) {
      aim = Math.atan2(worldMouseY - ship.y, worldMouseX - ship.x);
    }
  }
  const events = stepShip(ship, dt, { ...thrust, boost: input.boostHeld() }, aim, sector);
  if (events.includes('dry') && !game.dryWarned) {
    game.dryWarned = true;
    audio.alarm();
    addLog(survey, 'Tanks dry. Drift, scan a fuel world, or pray for a depot — thrust is gone.');
  }
  audio.setThrust(ship.thrusting, ship.boosting);

  stepAsteroids(sector, dt);

  const damage = collideAsteroids(ship, sector);
  if (damage > 0) {
    audio.thud();
    addLog(survey, `Impact! An asteroid strike costs ${damage} hull. The belt does not forgive a straight line.`);
  }

  const scanHeld = input.scanHeld();
  const scanResult = stepScan(ship, sector, survey, dt, scanHeld);
  if (scanResult?.kind === 'channel' && Math.random() < dt * 6) audio.scanChirp(ship.scanProgress);
  if (scanResult?.kind === 'scanned') {
    const site = scanResult.site;
    game.effects.push({ x: site.x, y: site.y, t: 0, max: 1.1, kind: 'ring' });
    if (site.kind === SITE_BEACON) audio.beaconChime();
    else audio.discoveryChime();
    announce(`Discovered: ${site.name}. ${site.survey}`);
  }

  // Docking shares the scan key: in dock range with nothing to scan, E docks.
  const near = nearestSite(ship, sector);
  const inDock = near.site.kind === 'relay' && near.dist <= SURVEY.dockRange;
  if (inDock && scanHeld && game.dockReady && nearestScannable(ship, sector) === null) {
    if (dockAtRelay(ship, sector, survey)) audio.dockClank();
    game.dockReady = false;
  }
  if (!inDock) game.dockReady = true;

  game.hud.nearest = near;
  game.hud.scanSite = nearestScannable(ship, sector);

  if (hasReturnedHome(ship, sector, survey)) {
    game.screen = SCREEN_WIN;
    game.survey.finished = true;
    audio.victoryFanfare();
    audio.setThrust(false, false);
    announce('Survey complete. The Cartographer has come home.');
    return;
  }
  if (touchesSingularity(ship, sector)) {
    game.screen = SCREEN_LOSE;
    game.loseReason = 'The Hollow took the Cartographer at its event horizon. No signal returns.';
  } else if (ship.hull <= 0) {
    game.screen = SCREEN_LOSE;
    game.loseReason = 'Hull integrity failed among the rocks. The survey ends in a debris field.';
  } else if (ship.fuel <= 0 && shipSpeed(ship) < 4) {
    game.strandedSeconds += dt;
    if (game.strandedSeconds > 3) {
      game.screen = SCREEN_LOSE;
      game.loseReason = 'Out of fuel and adrift, the Cartographer sails on without a helm. The survey ends in silence.';
    }
  } else {
    game.strandedSeconds = 0;
  }
  if (game.screen === SCREEN_LOSE) {
    audio.setThrust(false, false);
    announce(`The survey is lost. ${game.loseReason}`);
  }
}

/** Handle the keys that switch screens: launch, pause, restart. */
function stepScreens() {
  if (inShotMode) return;
  if (game.screen === SCREEN_TITLE && (input.wasPressed('enter') || input.mouse.down)) {
    game.screen = SCREEN_PLAY;
    audio.unlock();
  } else if (game.screen === SCREEN_PLAY && input.wasPressed('p')) {
    game.screen = SCREEN_PAUSE;
    audio.setThrust(false, false);
  } else if (game.screen === SCREEN_PAUSE && input.wasPressed('p')) {
    game.screen = SCREEN_PLAY;
  } else if ((game.screen === SCREEN_WIN || game.screen === SCREEN_LOSE) && input.wasPressed('r')) {
    game = newGame();
    game.screen = SCREEN_PLAY;
  }
}

let last = performance.now();
let accumulator = 0;

function frame(now) {
  requestAnimationFrame(frame);
  let elapsed = (now - last) / 1000;
  last = now;
  if (elapsed > 0.25) elapsed = 0.25;
  const time = now / 1000;

  stepScreens();
  if (!inShotMode && game.screen === SCREEN_PLAY) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      stepPlay(STEP);
      accumulator -= STEP;
      if (game.screen !== SCREEN_PLAY) {
        accumulator = 0;
        break;
      }
    }
  }
  for (const fx of game.effects) fx.t += elapsed;
  game.effects = game.effects.filter((fx) => fx.t < fx.max);
  if (inShotMode) {
    // Keep the staged scan channel and log exactly as staged, frame after frame.
    game.hud.nearest = nearestSite(game.ship, game.sector);
    game.hud.scanSite = nearestScannable(game.ship, game.sector);
  }
  input.clearPressed();
  drawFrame(ctx, game, window.innerWidth, window.innerHeight, time);
}

requestAnimationFrame(frame);
