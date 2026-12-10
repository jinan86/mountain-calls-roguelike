// The rules of the climb: movement, gear-gated danger, gates between regions, the quest
// objective, the changed pass on the way back, and death. One keyboard move is one turn;
// after it, nearby foes step toward the adventurer.
import { createRng, rollInt } from './rng.js';
import { genRegion, MAP_H, MAP_W, nearFloor, TILES } from './map.js';
import { questForSeed } from './quest.js';
import { resolveChoice, startEncounter } from './encounter.js';

export const PLAYER_MAX_HP = 30;

/** A fresh run for `seed`. */
export function createGame(seed) {
  const state = {
    seed,
    quest: questForSeed(seed),
    rng: createRng(seed ^ 0x6d2b79f5),
    regionIndex: 1,
    region: null,
    regionCache: {},
    player: { x: 2, y: Math.floor(MAP_H / 2), hp: PLAYER_MAX_HP, maxHp: PLAYER_MAX_HP, rations: 2 },
    gear: { thorncutter: false, lantern: false, rope: false, torch: false, wolfhorn: false },
    hasRelic: false,
    objectiveDone: false,
    changed: false,
    turns: 0,
    log: [],
    encounter: null,
    screen: 'title',
    deathCause: null,
    highestRegion: 1,
  };
  loadRegion(state, 1);
  state.player.x = state.region.start[0];
  state.player.y = state.region.start[1];
  pushLog(state, `Seed ${seed}. Quest: ${state.quest.name}.`);
  pushLog(state, `CLUE: ${state.quest.clue}`);
  pushLog(state, 'Arrows/WASD/hjkl to move. E eats a ration. R restarts.');
  return state;
}

export function pushLog(state, line) {
  state.log.push(line);
  if (state.log.length > 200) state.log.splice(0, state.log.length - 200);
}

/** Load (or reuse the cached) region `n`; `entry` is 'west' | 'east' | 'start'. */
export function loadRegion(state, n, entry = 'start') {
  const cacheKey = `${n}:${state.changed ? 'changed' : 'open'}`;
  let region = state.regionCache[cacheKey];
  if (!region) {
    region = genRegion(state.seed, n, state.changed);
    // Gear already carried does not wait in the pass again.
    region.items = region.items.filter(
      (it) => !(it.kind === 'gear' && state.gear[it.gear]),
    );
    state.regionCache[cacheKey] = region;
  }
  state.regionIndex = n;
  state.region = region;
  state.highestRegion = Math.max(state.highestRegion, n);
  if (entry === 'west') {
    const [x, y] = nearFloor(region, 1, region.gateWest[1]);
    state.player.x = x;
    state.player.y = y;
  } else if (entry === 'east') {
    const [x, y] = nearFloor(region, MAP_W - 2, region.gateEast[1]);
    state.player.x = x;
    state.player.y = y;
  } else {
    state.player.x = region.start[0];
    state.player.y = region.start[1];
  }
}

/** What the pass becomes once the objective is settled: the way back is not the way up. */
function triggerChange(state) {
  state.changed = true;
  pushLog(state, 'THE PASS HAS CHANGED');
  pushLog(state, 'Rockfall blocks the old road behind you.');
  pushLog(state, 'A side passage has opened along the north edge.');
  pushLog(state, 'The remaining foes grow stronger. The fog thickens.');
}

/** Step onto the quest objective in Region 9. */
function settleObjective(state) {
  const q = state.quest;
  if (q.id === 'BEAST' && !state.gear.wolfhorn) {
    state.player.hp -= 4;
    pushLog(state, 'The beast mauls you! You need the Wolfhorn (Region 6).');
    checkDeath(state, 'mauled by the beast of Region 9');
    return false;
  }
  if (q.id === 'RELIC') state.hasRelic = true;
  state.objectiveDone = true;
  pushLog(state, q.doneText);
  pushLog(state, 'Now carry it home: return to Region 1.');
  triggerChange(state);
  return true;
}

function checkDeath(state, cause) {
  if (state.player.hp <= 0) {
    state.player.hp = 0;
    state.deathCause = cause;
    state.screen = 'over';
    pushLog(state, 'THE MOUNTAIN CLAIMS YOU');
  }
}

/** Try to move the adventurer by (dx, dy). One call is one turn. */
export function tryMove(state, dx, dy) {
  if (state.screen !== 'play' || state.encounter) return;
  const nx = state.player.x + dx;
  const ny = state.player.y + dy;
  const region = state.region;
  if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) return;
  const tile = region.grid[ny][nx];

  // A foe in the way: the encounter opens instead of moving.
  const foe = region.enemies.find((e) => e.x === nx && e.y === ny);
  if (foe) {
    state.encounter = startEncounter(state, foe);
    pushLog(state, `A ${foe.kind} bars the way!`);
    return;
  }

  // Gates between regions.
  if (tile === TILES.GATE_EAST) {
    if (state.regionIndex === 9) {
      pushLog(state, 'The summit ends here. Only the sky beyond.');
      return;
    }
    state.turns += 1;
    loadRegion(state, state.regionIndex + 1, 'west');
    pushLog(state, `Region ${state.regionIndex}/9 — ${regionName(state)}.`);
    afterStep(state);
    return;
  }
  if (tile === TILES.GATE_WEST) {
    if (state.regionIndex === 1) {
      if (state.objectiveDone) {
        state.screen = 'win';
        pushLog(state, state.quest.winText);
        return;
      }
      pushLog(state, 'The trailhead. The mountain waits above.');
      return;
    }
    state.turns += 1;
    loadRegion(state, state.regionIndex - 1, 'east');
    pushLog(state, `Region ${state.regionIndex}/9 — ${regionName(state)}.`);
    afterStep(state);
    return;
  }

  // Gear-gated danger.
  if (tile === TILES.WALL) {
    pushLog(state, 'Rock blocks the way.');
    return;
  }
  if (tile === TILES.ROCKFALL) {
    pushLog(state, 'Rockfall blocks the old road. Find the side passage.');
    return;
  }
  if (tile === TILES.THORN) {
    if (!state.gear.thorncutter) {
      pushLog(state, 'Thorns bar the way. You need a Thorncutter (Region 2).');
      return;
    }
    region.grid[ny][nx] = TILES.FLOOR;
    pushLog(state, 'You cut through the thorns.');
  }
  if (tile === TILES.FOG) {
    if (!state.gear.lantern) {
      pushLog(state, 'Cursed fog turns you back. You need a Lantern (Region 3).');
      return;
    }
  }
  if (tile === TILES.CHASM) {
    if (!state.gear.rope) {
      pushLog(state, 'A chasm yawns below. You need a Rope (Region 4).');
      return;
    }
    pushLog(state, 'You cross the chasm on your rope.');
  }

  state.player.x = nx;
  state.player.y = ny;
  state.turns += 1;

  // Pickups.
  const itemIdx = region.items.findIndex((it) => it.x === nx && it.y === ny);
  if (itemIdx !== -1) {
    const it = region.items[itemIdx];
    region.items.splice(itemIdx, 1);
    if (it.kind === 'gear') {
      state.gear[it.gear] = true;
      pushLog(state, `You take the ${gearName(it.gear)}.`);
    } else if (it.kind === 'ration') {
      state.player.rations += 1;
      pushLog(state, 'You pocket a ration. (+1 ration)');
    }
  }

  // The quest objective waits on its tile in Region 9.
  if (state.regionIndex === 9 && region.objective && nx === region.objective.x && ny === region.objective.y) {
    const settled = settleObjective(state);
    if (!settled) return; // mauled; the step does not count as a clean move
    afterStep(state);
    return;
  }

  afterStep(state);
}

/** After a successful step: foes stir, and an adjacent foe opens an encounter. */
function afterStep(state) {
  moveEnemies(state);
  if (state.screen !== 'play') return;
  checkAdjacent(state);
}

/** Wait one turn in place (foes still move). */
export function waitTurn(state) {
  if (state.screen !== 'play' || state.encounter) return;
  state.turns += 1;
  pushLog(state, 'You wait, listening to the wind.');
  afterStep(state);
}

/** Eat a ration to recover 6 HP. */
export function eatRation(state) {
  if (state.screen !== 'play' || state.encounter) return;
  if (state.player.rations <= 0) {
    pushLog(state, 'No rations left.');
    return;
  }
  if (state.player.hp >= state.player.maxHp) {
    pushLog(state, 'Already at full health. Save the ration.');
    return;
  }
  state.player.rations -= 1;
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + 6);
  pushLog(state, 'You eat a ration. (+6 HP)');
  state.turns += 1;
  afterStep(state);
}

function moveEnemies(state) {
  const { player } = state;
  for (const foe of state.region.enemies) {
    const dist = Math.abs(foe.x - player.x) + Math.abs(foe.y - player.y);
    if (dist > 6 || dist <= 1) continue;
    const dx = Math.sign(player.x - foe.x);
    const dy = Math.sign(player.y - foe.y);
    // Step along the longer axis; break ties with the seeded stream.
    let stepX = 0;
    let stepY = 0;
    if (Math.abs(player.x - foe.x) > Math.abs(player.y - foe.y)) stepX = dx;
    else if (Math.abs(player.y - foe.y) > Math.abs(player.x - foe.x)) stepY = dy;
    else if (rollInt(state.rng, 2) === 0) stepX = dx;
    else stepY = dy;
    const nx = foe.x + stepX;
    const ny = foe.y + stepY;
    if (nx <= 0 || ny <= 0 || nx >= MAP_W - 1 || ny >= MAP_H - 1) continue;
    if (state.region.grid[ny][nx] !== TILES.FLOOR) continue;
    if (state.region.enemies.some((e) => e !== foe && e.x === nx && e.y === ny)) continue;
    if (nx === player.x && ny === player.y) continue;
    foe.x = nx;
    foe.y = ny;
  }
}

function checkAdjacent(state) {
  const { player } = state;
  const foe = state.region.enemies.find(
    (e) => Math.abs(e.x - player.x) + Math.abs(e.y - player.y) === 1,
  );
  if (foe) {
    state.encounter = startEncounter(state, foe);
    pushLog(state, `A ${foe.kind} closes in!`);
  }
}

/** Answer the encounter's menu with key '1'..'4'. */
export function answerEncounter(state, key) {
  if (!state.encounter) return;
  const lines = resolveChoice(state, key);
  for (const line of lines) pushLog(state, line);
  checkDeath(state, 'slain in an encounter');
  if (state.screen === 'play' && !state.encounter) {
    state.turns += 1;
    moveEnemies(state);
    checkAdjacent(state);
  }
}

export function regionName(state) {
  const names = [
    'Pinefoot', 'Thornbrake', 'Lantern Hollow', 'Ropebridge Span', 'Ember Shelf',
    'Wolfhorn Rise', 'The Long Stair', 'Storm Teeth', 'The Summit Shrine',
  ];
  return names[state.regionIndex - 1];
}

function gearName(gear) {
  return { thorncutter: 'Thorncutter', lantern: 'Lantern', rope: 'Rope', torch: 'Torch', wolfhorn: 'Wolfhorn' }[gear];
}

export function outcomeLines(state) {
  const quest = state.quest.name;
  const region = `Region ${state.highestRegion}/9 (${regionName({ regionIndex: state.highestRegion })})`;
  return [
    `Quest: ${quest} — ${state.objectiveDone ? 'objective settled' : 'unfinished'}`,
    `Reached: ${region}`,
    `Turns: ${state.turns}   HP: ${state.player.hp}/${state.player.maxHp}`,
    state.screen === 'over'
      ? `Cause of death: ${state.deathCause ?? 'the mountain'}`
      : 'You came home. The pass is yours.',
  ];
}
