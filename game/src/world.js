// The Veiled Expanse: one fixed sector of space, generated once from a seed.
// It holds the home relay, ten chartable worlds (each with its own look, survey text and
// reward), four lost beacons, drifting asteroid fields and one hungry singularity.
// Nothing here moves the ship or draws anything: this module only describes the place.

import { WORLD } from './config.js';
import { makeRng, range, intRange } from './random.js';

export const SITE_WORLD = 'world';
export const SITE_BEACON = 'beacon';
export const SITE_RELAY = 'relay';

// The ten worlds of the Expanse. Positions are hand-placed so a route is a real
// decision — the rich worlds sit far from home, past the asteroid belts — while the
// small seeded jitter keeps their coastlines and crater patterns organic.
const WORLD_DEFS = [
  {
    id: 'pelagia', name: 'Pelagia', type: 'ocean', x: 760, y: 520, radius: 46,
    palette: ['#1d6fb8', '#3fa7d6', '#9be3ff'],
    survey: 'Pelagia: a warm ocean world. Thermal vents in the shallows host glass eels that sing at 40 Hz.',
    reward: { data: 2, salvage: 0, fuel: 0, hull: 0 },
  },
  {
    id: 'cinderfall', name: 'Cinderfall', type: 'ember', x: 1450, y: 300, radius: 38,
    palette: ['#8a2f16', '#d95d28', '#ffb35c'],
    survey: 'Cinderfall: lava rivers braid a basalt plain. Heat-shimmer mirages fooled the first survey drones.',
    reward: { data: 2, salvage: 15, fuel: 0, hull: 0 },
  },
  {
    id: 'verdance', name: 'Verdance', type: 'jungle', x: 520, y: 1420, radius: 50,
    palette: ['#14532d', '#22c55e', '#bbf7d0'],
    survey: 'Verdance: canopy jungles a kilometre deep. Something below the leaves answers our hail in prime numbers.',
    reward: { data: 3, salvage: 0, fuel: 0, hull: 0 },
  },
  {
    id: 'khaldun', name: 'Khaldun', type: 'desert', x: 1750, y: 1050, radius: 44,
    palette: ['#92600f', '#d9a441', '#fde9b8'],
    survey: 'Khaldun: singing dunes and a buried arcology. Its water vaults are sealed, dated 400 years before any colony ship.',
    reward: { data: 2, salvage: 25, fuel: 0, hull: 0 },
  },
  {
    id: 'prismere', name: 'Prismere', type: 'crystal', x: 2380, y: 620, radius: 42,
    palette: ['#5b21b6', '#a78bfa', '#ede9fe'],
    survey: 'Prismere: crystal spires refract starlight into standing rainbows. The spires grow toward the ship as we watch.',
    reward: { data: 3, salvage: 20, fuel: 0, hull: 0 },
  },
  {
    id: 'thistledown', name: 'Thistledown', type: 'verdant', x: 1150, y: 2050, radius: 48,
    palette: ['#155e63', '#2dd4bf', '#ccfbf1'],
    survey: 'Thistledown: meadow seas of silver grass. Pollen drifts in tides; the whole planet breathes on a 9-hour cycle.',
    reward: { data: 2, salvage: 10, fuel: 0, hull: 0 },
  },
  {
    id: 'ossuary', name: 'The Ossuary', type: 'ringed', x: 3050, y: 1150, radius: 52,
    palette: ['#6b7280', '#d1d5db', '#f9fafb'],
    survey: 'The Ossuary: a dead world ringed by the sorted bones of a fleet. Every hull in the ring faces the same way: outward.',
    reward: { data: 3, salvage: 40, fuel: 0, hull: 0 },
  },
  {
    id: 'vaelith', name: 'Vaelith', type: 'gasgiant', x: 3450, y: 420, radius: 66,
    palette: ['#7c2d12', '#ea8c3c', '#fed7aa'],
    survey: 'Vaelith: a banded gas giant. Its upper clouds hide a slow, continent-sized storm shaped like an eye. Fuel siphon open.',
    reward: { data: 2, salvage: 0, fuel: 45, hull: 0 },
  },
  {
    id: 'sorrowmere', name: 'Sorrowmere', type: 'ice', x: 2750, y: 2150, radius: 46,
    palette: ['#164e7e', '#7dd3fc', '#f0f9ff'],
    survey: 'Sorrowmere: a frozen sea over a dark ocean. Under the ice, lights move in procession and never surface.',
    reward: { data: 3, salvage: 15, fuel: 0, hull: 0 },
  },
  {
    id: 'ashenmoor', name: 'Ashenmoor', type: 'volcanic', x: 3750, y: 1750, radius: 50,
    palette: ['#3f1d1d', '#b3402a', '#fca55c'],
    survey: 'Ashenmoor: the last world. Ash plains, one impossible garden at the pole, watered by a spring that flows uphill.',
    reward: { data: 4, salvage: 30, fuel: 20, hull: 0 },
  },
];

const BEACON_DEFS = [
  { id: 'beacon-1', name: 'Beacon of the First Watch', x: 980, y: 880 },
  { id: 'beacon-2', name: 'Beacon of the Cartographers', x: 2050, y: 1650 },
  { id: 'beacon-3', name: 'Beacon of the Long Night', x: 3250, y: 2600 },
  { id: 'beacon-4', name: 'Beacon of the Return', x: 3900, y: 850 },
];

const BEACON_TEXT =
  'A lost beacon of the old survey. Its memory core still holds a star chart older than the Relay itself.';

/** Build the whole sector: stars, nebulae, worlds, beacons, asteroids, the singularity. */
export function generateSector() {
  const rng = makeRng(WORLD.seed);

  const stars = [];
  for (let i = 0; i < 520; i += 1) {
    stars.push({
      x: range(rng, 0, WORLD.width),
      y: range(rng, 0, WORLD.height),
      r: range(rng, 0.6, 2.1),
      twinkle: range(rng, 0, Math.PI * 2),
      warm: rng() > 0.72,
    });
  }

  const nebulae = [];
  const nebulaPalette = ['#23306e', '#3b1d5e', '#0f3a4d', '#4d1d3a', '#1d3a2a'];
  for (let i = 0; i < 9; i += 1) {
    nebulae.push({
      x: range(rng, 200, WORLD.width - 200),
      y: range(rng, 200, WORLD.height - 200),
      r: range(rng, 260, 560),
      color: nebulaPalette[i % nebulaPalette.length],
    });
  }

  const worlds = WORLD_DEFS.map((def) => ({
    ...def,
    kind: SITE_WORLD,
    discovered: false,
    craters: Array.from({ length: 7 }, () => ({
      dx: range(rng, -0.55, 0.55),
      dy: range(rng, -0.55, 0.55),
      r: range(rng, 0.1, 0.26),
    })),
    bands: intRange(rng, 3, 5),
    seedPhase: range(rng, 0, Math.PI * 2),
  }));

  const beacons = BEACON_DEFS.map((def) => ({
    ...def,
    kind: SITE_BEACON,
    radius: 16,
    discovered: false,
    survey: BEACON_TEXT,
    reward: { data: 1, salvage: 10, fuel: 0, hull: 0 },
  }));

  const relay = {
    id: 'meridian-relay',
    name: 'Meridian Relay',
    kind: SITE_RELAY,
    x: 300,
    y: 2350,
    radius: 34,
  };

  // Two asteroid belts arc between home and the far worlds: free salvage in the
  // rocks, but a careless line through them costs hull.
  const asteroids = [];
  const belt = (cx, cy, spreadX, spreadY, count) => {
    for (let i = 0; i < count; i += 1) {
      asteroids.push({
        x: cx + range(rng, -spreadX, spreadX),
        y: cy + range(rng, -spreadY, spreadY),
        r: range(rng, 6, 17),
        vx: range(rng, -4, 4),
        vy: range(rng, -3, 3),
        spin: range(rng, 0, Math.PI * 2),
        spinRate: range(rng, -0.25, 0.25),
        jag: Array.from({ length: 8 }, () => range(rng, 0.72, 1.12)),
      });
    }
  };
  belt(1900, 1500, 620, 260, 64);
  belt(3050, 1750, 420, 520, 52);
  belt(700, 1050, 260, 200, 26);

  const singularity = { x: 3520, y: 2680, radius: 30, pullRadius: 240, name: 'The Hollow' };

  return { stars, nebulae, worlds, beacons, relay, asteroids, singularity };
}

/** Every site a scan can answer: the worlds first, then the beacons. */
export function allSites(sector) {
  return [...sector.worlds, ...sector.beacons];
}

/** Drift the asteroids and spin them; called once per fixed step. */
export function stepAsteroids(sector, dt) {
  for (const rock of sector.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.spin += rock.spinRate * dt;
    if (rock.x < 20) rock.vx = Math.abs(rock.vx);
    if (rock.x > WORLD.width - 20) rock.vx = -Math.abs(rock.vx);
    if (rock.y < 20) rock.vy = Math.abs(rock.vy);
    if (rock.y > WORLD.height - 20) rock.vy = -Math.abs(rock.vy);
  }
}
