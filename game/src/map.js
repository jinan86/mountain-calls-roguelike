// The mountain pass: nine connected regions, one grid each, generated from the seed.
// A region is a rectangle of floor with a carved winding trail from its west gate (<) to its
// east gate (>) so the pass is always crossable; rocks, thorns, fog and chasms are scattered
// off the trail, and the dangers that gate the trail sit on it on purpose. When the pass
// changes (after the quest objective), the same region is rebuilt from a different salt:
// rockfall blocks the old trail, a new side passage opens, the fog thickens.
import { createRng, pick, rollInt, shuffle } from './rng.js';

export const MAP_W = 48;
export const MAP_H = 20;

// Tile glyphs. '#' rock wall, '.' floor, 'T' thorn wall, '~' chasm, 'F' cursed fog,
// 'X' rockfall (changed pass only), '>' gate east, '<' gate west, '!' gear, 'o' ration,
// 'w' wolf, 'W' wight, 'R' relic, 'S' shrine, 'B' beast, '@' the adventurer.
export const TILES = {
  WALL: '#',
  FLOOR: '.',
  THORN: 'T',
  CHASM: '~',
  FOG: 'F',
  ROCKFALL: 'X',
  GATE_EAST: '>',
  GATE_WEST: '<',
  GEAR: '!',
  RATION: 'o',
  WOLF: 'w',
  WIGHT: 'W',
  RELIC: 'R',
  SHRINE: 'S',
  BEAST: 'B',
};

export const REGION_NAMES = [
  'Pinefoot',
  'Thornbrake',
  'Lantern Hollow',
  'Ropebridge Span',
  'Ember Shelf',
  'Wolfhorn Rise',
  'The Long Stair',
  'Storm Teeth',
  'The Summit Shrine',
];

// Which gear waits in each region (1-based). Region 9 holds the quest objective instead.
export const REGION_GEAR = {
  2: 'thorncutter',
  3: 'lantern',
  4: 'rope',
  5: 'torch',
  6: 'wolfhorn',
};

export const GEAR_INFO = {
  thorncutter: { name: 'Thorncutter', glyph: '!', blurb: 'Cuts thorn walls' },
  lantern: { name: 'Lantern', glyph: '!', blurb: 'Passes cursed fog, reveals hidden ways' },
  rope: { name: 'Rope', glyph: '!', blurb: 'Crosses chasms' },
  torch: { name: 'Torch', glyph: '!', blurb: 'Drives off beasts in encounters' },
  wolfhorn: { name: 'Wolfhorn', glyph: '!', blurb: 'Sounds the horn; the beast flees' },
};

// The danger that gates each region's trail, and the gear that opens it.
export const REGION_DANGER = {
  2: 'T',
  3: 'F',
  4: '~',
  5: 'T',
  6: 'F',
  7: '~',
  8: 'T',
};

function key(x, y) {
  return `${x},${y}`;
}

/** Carve a winding trail from (x0,y0) to (x1,y1) into `grid`, returning its tile list. */
function carveTrail(rng, grid, x0, y0, x1, y1) {
  const trail = [];
  let x = x0;
  let y = y0;
  const mark = () => {
    if (grid[y][x] === TILES.WALL) grid[y][x] = TILES.FLOOR;
    trail.push([x, y]);
  };
  mark();
  while (x !== x1 || y !== y1) {
    const dx = Math.sign(x1 - x);
    const dy = Math.sign(y1 - y);
    // Prefer the longer axis, wander sometimes, never step out of the border.
    const goX = dx !== 0 && (dy === 0 || rng() < 0.62);
    if (goX) x += dx;
    else y += dy;
    if (x < 1) x = 1;
    if (x > MAP_W - 2) x = MAP_W - 2;
    if (y < 1) y = 1;
    if (y > MAP_H - 2) y = MAP_H - 2;
    mark();
  }
  return trail;
}

/**
 * Build region `n` (1..9) for `seed`. `changed` rebuilds it as the pass looks after the quest
 * objective: a different trail, rockfall on the old one, thicker fog, stronger foes.
 * Returns { grid, trail, enemies, items, objective, gateWest, gateEast, start }.
 */
export function genRegion(seed, n, changed) {
  const salt = changed ? 0x9e3779b9 : 0x51ed270b;
  const rng = createRng((seed ^ (n * 2654435761) ^ salt) >>> 0);
  const grid = [];
  for (let y = 0; y < MAP_H; y += 1) {
    const row = [];
    for (let x = 0; x < MAP_W; x += 1) {
      row.push(x === 0 || y === 0 || x === MAP_W - 1 || y === MAP_H - 1 ? TILES.WALL : TILES.FLOOR);
    }
    grid.push(row);
  }

  const gateWest = [0, 2 + rollInt(rng, MAP_H - 5)];
  const gateEast = [MAP_W - 1, 2 + rollInt(rng, MAP_H - 5)];
  const start = n === 1 ? [2, Math.floor(MAP_H / 2)] : [1, gateWest[1]];
  const trail = carveTrail(rng, grid, 1, gateWest[1], MAP_W - 2, gateEast[1]);
  const trailSet = new Set(trail.map(([x, y]) => key(x, y)));
  grid[gateWest[1]][0] = TILES.GATE_WEST;
  grid[gateEast[1]][MAP_W - 1] = TILES.GATE_EAST;

  // Scatter rocks off the trail; never seal the trail.
  const rockCount = changed ? 46 : 34;
  for (let i = 0; i < rockCount; i += 1) {
    const x = 1 + rollInt(rng, MAP_W - 2);
    const y = 1 + rollInt(rng, MAP_H - 2);
    if (!trailSet.has(key(x, y))) grid[y][x] = TILES.WALL;
  }

  // The region's danger sits ON the trail, gating it: cross only with the right gear.
  const danger = REGION_DANGER[n];
  if (danger) {
    const mid = trail[Math.floor(trail.length * (0.45 + rng() * 0.2))];
    grid[mid[1]][mid[0]] = danger;
    // A second patch of the same danger further along, for the later regions.
    if (n >= 5) {
      const mid2 = trail[Math.floor(trail.length * (0.7 + rng() * 0.15))];
      grid[mid2[1]][mid2[0]] = danger;
    }
  }

  // Fog drifts off-trail too (thicker once the pass has changed).
  const fogCount = changed ? 16 : 6;
  for (let i = 0; i < fogCount; i += 1) {
    const x = 1 + rollInt(rng, MAP_W - 2);
    const y = 1 + rollInt(rng, MAP_H - 2);
    if (!trailSet.has(key(x, y)) && grid[y][x] === TILES.FLOOR) grid[y][x] = TILES.FOG;
  }

  // Rockfall: only in the changed pass, piled across the old trail's middle.
  if (changed) {
    const at = Math.floor(trail.length * 0.5);
    for (let i = -1; i <= 1; i += 1) {
      const [x, y] = trail[Math.max(0, Math.min(trail.length - 1, at + i))];
      if (grid[y][x] !== TILES.GATE_EAST && grid[y][x] !== TILES.GATE_WEST) grid[y][x] = TILES.ROCKFALL;
    }
    // A fresh side passage: carve a second trail high along the north edge.
    carveTrail(rng, grid, 1, 1, MAP_W - 2, 1);
  }

  const enemies = [];
  const items = [];
  const freeFloor = () => {
    for (let tries = 0; tries < 200; tries += 1) {
      const x = 1 + rollInt(rng, MAP_W - 2);
      const y = 1 + rollInt(rng, MAP_H - 2);
      if (grid[y][x] === TILES.FLOOR && !trailSet.has(key(x, y))) return [x, y];
    }
    return null;
  };

  // Gear waits off-trail in its region, so the player must search before the gate.
  const gearKind = REGION_GEAR[n];
  if (gearKind) {
    const spot = freeFloor();
    if (spot) items.push({ kind: 'gear', gear: gearKind, x: spot[0], y: spot[1] });
  }

  // Rations: food for the lure, scattered in most regions.
  const rationCount = n === 1 ? 2 : 1 + rollInt(rng, 2);
  for (let i = 0; i < rationCount; i += 1) {
    const spot = freeFloor();
    if (spot) items.push({ kind: 'ration', x: spot[0], y: spot[1] });
  }

  // Foes: wolves low, wights high; more of them, and stronger, once the pass has changed.
  const foeCount = n === 1 ? 1 : Math.min(4, 1 + Math.floor(n / 2) + (changed ? 1 : 0));
  for (let i = 0; i < foeCount; i += 1) {
    const spot = freeFloor();
    if (!spot) continue;
    const wight = n >= 4 ? rng() < 0.45 : rng() < 0.15;
    enemies.push({
      kind: wight ? 'wight' : 'wolf',
      x: spot[0],
      y: spot[1],
      hp: (wight ? 8 : 6) + (changed ? 3 : 0),
      maxHp: (wight ? 8 : 6) + (changed ? 3 : 0),
      dmg: (wight ? 3 : 2) + (changed ? 1 : 0),
      telegraph: false,
    });
  }

  // The quest objective waits in Region 9, at the far end of the trail.
  let objective = null;
  if (n === 9) {
    const [ox, oy] = trail[trail.length - 2];
    objective = { x: ox, y: oy };
  }

  return { grid, trail, enemies, items, objective, gateWest, gateEast, start, changed };
}

/** A floor tile near `from` that is not on the trail, for placing the player after a gate. */
export function nearFloor(region, x, y) {
  const candidates = [];
  for (let dy = -2; dy <= 2; dy += 1) {
    for (let dx = -2; dx <= 2; dx += 1) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx > 0 && ny > 0 && nx < MAP_W - 1 && ny < MAP_H - 1 && region.grid[ny][nx] === TILES.FLOOR) {
        candidates.push([nx, ny]);
      }
    }
  }
  return candidates.length > 0 ? candidates[0] : [x, y];
}

export { pick, rollInt, shuffle };
