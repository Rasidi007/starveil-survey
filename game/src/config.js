// Starveil Survey — tuning constants: the sector, the ship, and the survey contract.
// Every number the other modules share lives here so the game's balance is read in one place.

export const WORLD = {
  width: 4200,
  height: 3000,
  seed: 20261204,
};

export const SHIP = {
  radius: 13,
  thrust: 165,          // px per second^2 of main-drive acceleration
  boostThrust: 330,     // px per second^2 while boosting
  turnTowardMouse: true,
  dampingPerSecond: 0.35, // gentle drag so drift settles instead of sliding forever
  maxFuel: 100,
  maxHull: 100,
  fuelBurnPerSecond: 2.6,
  boostBurnPerSecond: 6.5,
  startFuel: 92,
};

export const SURVEY = {
  worldsToChart: 10,
  beaconsToRecover: 4,
  scanRange: 185,       // px from a site's centre where a scan will answer
  dockRange: 120,       // px from Meridian Relay where docking counts
  scanSeconds: 1.1,     // a scan is a short channelled pulse, not an instant click
};

export const SCORING = {
  perWorld: 120,
  perBeacon: 200,
  perDataCore: 25,
  perSalvage: 2,
  hullBonusPerPoint: 3,
  fuelBonusPerPoint: 2,
};

export const VIEW = {
  logWidth: 300,
  topBarHeight: 58,
  bottomBarHeight: 46,
};

export const CONTROLS_HINT =
  'W A S D / arrows — thrust · mouse — aim · E — scan / dock · Shift — boost · P — pause · R — restart';
