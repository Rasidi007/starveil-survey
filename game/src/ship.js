// The survey ship SSV Cartographer: position, velocity, fuel and hull.
// Movement is honest Newtonian drift — thrust adds velocity, nothing stops the ship
// but a whisper of drag — so a route is flown, not driven, and fuel is spent on
// every change of mind. Collisions and the singularity's pull are applied here too.

import { SHIP, WORLD } from './config.js';

/** A fresh ship, docked at Meridian Relay with tanks nearly full. */
export function createShip(relay) {
  return {
    x: relay.x + 90,
    y: relay.y - 40,
    vx: 0,
    vy: 0,
    angle: -0.6,
    radius: SHIP.radius,
    fuel: SHIP.startFuel,
    hull: SHIP.maxHull,
    thrusting: false,
    boosting: false,
    hitCooldown: 0,
    scanTarget: null,
    scanProgress: 0,
  };
}

/**
 * Advance the ship one step. `input` is {x, y, boost} with x/y in -1..1 (the
 * thrust direction in world space); `aimAngle` turns the nose. Returns the
 * events that happened: 'dry' when the tanks run empty mid-burn.
 */
export function stepShip(ship, dt, input, aimAngle, sector) {
  const events = [];
  ship.angle = aimAngle;
  ship.thrusting = false;
  ship.boosting = false;

  const wantsThrust = input.x !== 0 || input.y !== 0;
  if (wantsThrust && ship.fuel > 0) {
    const boost = input.boost && ship.fuel > 1;
    const accel = boost ? SHIP.boostThrust : SHIP.thrust;
    const len = Math.hypot(input.x, input.y) || 1;
    ship.vx += (input.x / len) * accel * dt;
    ship.vy += (input.y / len) * accel * dt;
    ship.fuel = Math.max(0, ship.fuel - (boost ? SHIP.boostBurnPerSecond : SHIP.fuelBurnPerSecond) * dt);
    ship.thrusting = true;
    ship.boosting = boost;
    if (ship.fuel === 0) events.push('dry');
  }

  // The Hollow pulls: near the singularity the ship gains velocity toward it.
  const hole = sector.singularity;
  const hdx = hole.x - ship.x;
  const hdy = hole.y - ship.y;
  const holeDist = Math.hypot(hdx, hdy);
  if (holeDist < hole.pullRadius && holeDist > 1) {
    const pull = 90 * (1 - holeDist / hole.pullRadius);
    ship.vx += (hdx / holeDist) * pull * dt;
    ship.vy += (hdy / holeDist) * pull * dt;
  }

  const drag = Math.max(0, 1 - SHIP.dampingPerSecond * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The sector edge is a soft wall of warning buoys: bounce gently, lose a little way.
  if (ship.x < ship.radius) { ship.x = ship.radius; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.width - ship.radius) { ship.x = WORLD.width - ship.radius; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < ship.radius) { ship.y = ship.radius; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.height - ship.radius) { ship.y = WORLD.height - ship.radius; ship.vy = -Math.abs(ship.vy) * 0.5; }

  if (ship.hitCooldown > 0) ship.hitCooldown -= dt;
  return events;
}

/** Speed in px per second, for the HUD readout. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/**
 * Asteroid impacts: the first rock the ship overlaps costs hull and knocks the
 * ship away; a short cooldown keeps one belt crossing from shredding the hull
 * in a single second. Returns damage dealt (0 when none).
 */
export function collideAsteroids(ship, sector) {
  if (ship.hitCooldown > 0) return 0;
  for (const rock of sector.asteroids) {
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const dist = Math.hypot(dx, dy);
    if (dist < ship.radius + rock.r * 0.85 && dist > 0.01) {
      const damage = 7;
      ship.hull = Math.max(0, ship.hull - damage);
      const push = 130;
      ship.vx = (dx / dist) * push;
      ship.vy = (dy / dist) * push;
      ship.hitCooldown = 1.2;
      return damage;
    }
  }
  return 0;
}

/** Singularity contact: crossing the event horizon is the end of the survey. */
export function touchesSingularity(ship, sector) {
  const hole = sector.singularity;
  return Math.hypot(ship.x - hole.x, ship.y - hole.y) < hole.radius + ship.radius * 0.4;
}
