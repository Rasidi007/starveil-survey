// The screenshot scenes behind ?shot=cover|scan|deep|win. Each one stages the real
// game state — discoveries are made through the same completeScan the player uses,
// so the log, counts and rewards in the frame are exactly what play produces —
// then main.js draws that frame. The same staging always gives the same picture.

import { completeScan } from './discoveries.js';
import { SCREEN_PLAY, SCREEN_WIN } from './render.js';

function worldById(sector, id) {
  return sector.worlds.find((world) => world.id === id);
}

function beaconById(sector, id) {
  return sector.beacons.find((beacon) => beacon.id === id);
}

/** Scan a list of sites in order, advancing the mission clock between finds. */
function surveySites(game, sites, clockStart, clockStep) {
  game.survey.clock = clockStart;
  for (const site of sites) {
    completeScan(site, game.ship, game.survey);
    game.survey.clock += clockStep;
    game.effects.push({ x: site.x, y: site.y, t: 0.55, max: 1.1, kind: 'ring' });
  }
}

function placeShip(game, x, y, angle, vx, vy, thrusting, boosting) {
  game.ship.x = x;
  game.ship.y = y;
  game.ship.angle = angle;
  game.ship.vx = vx;
  game.ship.vy = vy;
  game.ship.thrusting = thrusting;
  game.ship.boosting = boosting;
}

/** Set `game` to the named scene. Any other name is the cover scene. */
export function stageShot(name, game) {
  const { sector, ship, survey } = game;
  survey.log.length = 0;
  game.effects.length = 0;

  if (name === 'scan') {
    surveySites(game, [
      worldById(sector, 'pelagia'),
      worldById(sector, 'cinderfall'),
      beaconById(sector, 'beacon-1'),
      worldById(sector, 'verdance'),
      worldById(sector, 'khaldun'),
    ], 95, 74);
    ship.fuel = 63;
    ship.hull = 88;
    const prismere = worldById(sector, 'prismere');
    placeShip(game, prismere.x - 128, prismere.y + 62, -0.5, 12, -4, false, false);
    ship.scanTarget = prismere;
    ship.scanProgress = 0.55;
    game.screen = SCREEN_PLAY;
    return;
  }

  if (name === 'deep') {
    surveySites(game, [
      worldById(sector, 'pelagia'),
      worldById(sector, 'cinderfall'),
      beaconById(sector, 'beacon-1'),
      worldById(sector, 'verdance'),
      worldById(sector, 'khaldun'),
      worldById(sector, 'prismere'),
      worldById(sector, 'thistledown'),
      beaconById(sector, 'beacon-2'),
      worldById(sector, 'ossuary'),
    ], 110, 96);
    ship.fuel = 31;
    ship.hull = 64;
    const vaelith = worldById(sector, 'vaelith');
    placeShip(game, vaelith.x - 190, vaelith.y + 120, -0.35, 46, -18, true, true);
    game.screen = SCREEN_PLAY;
    return;
  }

  if (name === 'win') {
    surveySites(game, [
      ...sector.worlds,
      ...sector.beacons,
    ], 120, 88);
    ship.fuel = 57;
    ship.hull = 81;
    placeShip(game, sector.relay.x + 62, sector.relay.y - 18, -0.9, 0, 0, false, false);
    game.screen = SCREEN_WIN;
    return;
  }

  // cover: early in the survey, closing on Khaldun with two worlds and a beacon found.
  surveySites(game, [
    worldById(sector, 'pelagia'),
    beaconById(sector, 'beacon-1'),
    worldById(sector, 'cinderfall'),
  ], 84, 81);
  ship.fuel = 74;
  ship.hull = 92;
  const khaldun = worldById(sector, 'khaldun');
  placeShip(game, khaldun.x - 148, khaldun.y + 96, -0.42, 38, -14, true, false);
  game.screen = SCREEN_PLAY;
}
