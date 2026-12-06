// The survey itself: scanning sites, the ship's log, and the contract's progress.
// A scan is channelled — hold position inside scan range for a moment — and what it
// finds is written to the log, paid out in data cores, salvage and fuel, and counted
// toward the two objectives: chart every world, recover every beacon, come home.

import { SURVEY, SCORING } from './config.js';
import { allSites, SITE_WORLD, SITE_BEACON, SITE_RELAY } from './world.js';

/** The running record of the voyage: resources, counts and log lines. */
export function createSurvey() {
  return {
    data: 0,
    salvage: 0,
    worldsCharted: 0,
    beaconsRecovered: 0,
    clock: 0,
    log: [],
    finished: false,
  };
}

/** Add a line to the ship's log, stamped with the mission clock. */
export function addLog(survey, text) {
  const minutes = Math.floor(survey.clock / 60);
  const seconds = Math.floor(survey.clock % 60);
  const stamp = `T+${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  survey.log.push({ stamp, text });
  if (survey.log.length > 40) survey.log.shift();
}

/** The nearest unscanned site inside scan range, or null. */
export function nearestScannable(ship, sector) {
  let best = null;
  let bestDist = Infinity;
  for (const site of allSites(sector)) {
    if (site.discovered) continue;
    const dist = Math.hypot(ship.x - site.x, ship.y - site.y);
    if (dist < SURVEY.scanRange && dist < bestDist) {
      best = site;
      bestDist = dist;
    }
  }
  return best;
}

/** The nearest site of any kind (scanned or not), for the helm readout. */
export function nearestSite(ship, sector) {
  let best = null;
  let bestDist = Infinity;
  for (const site of [...allSites(sector), sector.relay]) {
    const dist = Math.hypot(ship.x - site.x, ship.y - site.y);
    if (dist < bestDist) {
      best = site;
      bestDist = dist;
    }
  }
  return { site: best, dist: bestDist };
}

/**
 * Channel a scan for one step. Returns 'scanned' (with the site) on the step the
 * pulse completes, 'channel' while it builds, and null when there is nothing to
 * scan or the ship drifted out of range (which resets the channel).
 */
export function stepScan(ship, sector, survey, dt, scanHeld) {
  const target = nearestScannable(ship, sector);
  if (!scanHeld || target === null) {
    ship.scanTarget = null;
    ship.scanProgress = 0;
    return null;
  }
  if (ship.scanTarget !== target) {
    ship.scanTarget = target;
    ship.scanProgress = 0;
  }
  ship.scanProgress += dt / SURVEY.scanSeconds;
  if (ship.scanProgress < 1) return { kind: 'channel', site: target };
  ship.scanTarget = null;
  ship.scanProgress = 0;
  completeScan(target, ship, survey);
  return { kind: 'scanned', site: target };
}

/** Apply a finished scan: mark the site, pay its reward, write the log. */
export function completeScan(site, ship, survey) {
  site.discovered = true;
  const reward = site.reward ?? { data: 0, salvage: 0, fuel: 0, hull: 0 };
  survey.data += reward.data;
  survey.salvage += reward.salvage;
  if (reward.fuel > 0) ship.fuel = Math.min(100, ship.fuel + reward.fuel);
  if (reward.hull > 0) ship.hull = Math.min(100, ship.hull + reward.hull);
  if (site.kind === SITE_WORLD) {
    survey.worldsCharted += 1;
    addLog(survey, site.survey);
    if (reward.fuel > 0) addLog(survey, `${site.name}: fuel reserves recovered — tanks +${reward.fuel}.`);
  } else if (site.kind === SITE_BEACON) {
    survey.beaconsRecovered += 1;
    addLog(survey, `${site.name} recovered. ${site.survey}`);
  }
}

/** Docking at the Relay refuels and repairs a little on every visit. */
export function dockAtRelay(ship, sector, survey) {
  const relay = sector.relay;
  const dist = Math.hypot(ship.x - relay.x, ship.y - relay.y);
  if (dist > SURVEY.dockRange) return false;
  const refuelled = ship.fuel < 100 || ship.hull < 100;
  ship.fuel = 100;
  ship.hull = Math.min(100, ship.hull + 25);
  if (refuelled) addLog(survey, 'Meridian Relay: tanks topped, hull patched. The dockmaster waves you on.');
  return true;
}

/** Both objectives met: the survey can be closed by returning home. */
export function objectivesMet(survey) {
  return survey.worldsCharted >= SURVEY.worldsToChart && survey.beaconsRecovered >= SURVEY.beaconsToRecover;
}

/** Victory check: objectives met and the ship is back inside dock range. */
export function hasReturnedHome(ship, sector, survey) {
  if (!objectivesMet(survey)) return false;
  const relay = sector.relay;
  return Math.hypot(ship.x - relay.x, ship.y - relay.y) <= SURVEY.dockRange;
}

/** The final score, shown on the victory screen. */
export function finalScore(ship, survey) {
  return Math.round(
    survey.worldsCharted * SCORING.perWorld +
    survey.beaconsRecovered * SCORING.perBeacon +
    survey.data * SCORING.perDataCore +
    survey.salvage * SCORING.perSalvage +
    ship.hull * SCORING.hullBonusPerPoint +
    ship.fuel * SCORING.fuelBonusPerPoint,
  );
}

export { SITE_WORLD, SITE_BEACON, SITE_RELAY };
