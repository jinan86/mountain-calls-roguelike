// Screenshot scenes behind ?shot=cover|encounter|return|end. Each one plays the real rules
// forward from a fresh run for the given seed, steered by a deterministic autopilot that
// pathfinds with BFS (never through a danger it has no gear for), picks up gear, answers
// encounters and eats when hurt — so every frame is what a short real game looks like, and
// the same seed always gives the same frame. Scenes are synchronous at load.
import { MAP_H, MAP_W, TILES } from './map.js';
import { answerEncounter, createGame, eatRation, tryMove, waitTurn } from './game.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

/** Can the adventurer step onto `tile` with the gear it carries? */
function passable(state, tile) {
  if (tile === TILES.FLOOR || tile === TILES.GATE_EAST || tile === TILES.GATE_WEST) return true;
  if (tile === TILES.THORN) return state.gear.thorncutter;
  if (tile === TILES.FOG) return state.gear.lantern;
  if (tile === TILES.CHASM) return state.gear.rope;
  return false;
}

/**
 * BFS from the player to the nearest tile where `isTarget(x, y)` holds, stepping only on
 * passable tiles. Returns the step list ([dx, dy] pairs) or null when unreachable.
 */
function bfs(state, isTarget) {
  const start = [state.player.x, state.player.y];
  if (isTarget(start[0], start[1])) return [];
  const seen = new Set([`${start[0]},${start[1]}`]);
  const queue = [[start, []]];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (queue.length > 0) {
    const [[x, y], path] = queue.shift();
    for (const [dx, dy] of dirs) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      if (seen.has(`${nx},${ny}`)) continue;
      seen.add(`${nx},${ny}`);
      // Foes are not stepped on: walking onto one opens an encounter instead.
      if (state.region.enemies.some((e) => e.x === nx && e.y === ny)) continue;
      if (!passable(state, state.region.grid[ny][nx])) continue;
      const next = [...path, [dx, dy]];
      if (isTarget(nx, ny)) return next;
      queue.push([[nx, ny], next]);
    }
  }
  return null;
}

/** Take one BFS step toward `isTarget`; false when no path exists. */
function stepToward(state, isTarget) {
  const path = bfs(state, isTarget);
  if (!path || path.length === 0) return false;
  const [dx, dy] = path[0];
  tryMove(state, dx, dy);
  return true;
}

function gateEastTarget(state) {
  return (x, y) => state.region.grid[y][x] === TILES.GATE_EAST;
}

function gateWestTarget(state) {
  return (x, y) => state.region.grid[y][x] === TILES.GATE_WEST;
}

/** Answer an open encounter the careful way: torch or lure when hurt, else attack. */
function resolveCareful(state) {
  const foe = state.encounter.enemy;
  if (state.gear.torch) answerEncounter(state, '4');
  else if (state.player.hp <= 12 && state.player.rations > 0) answerEncounter(state, '2');
  else if (foe.hp <= 4) answerEncounter(state, '1');
  else if (state.player.hp <= 8 && state.player.rations > 0) answerEncounter(state, '2');
  else answerEncounter(state, '1');
}

/** Answer an open encounter the reckless way: always trade blows. */
function resolveReckless(state) {
  answerEncounter(state, '1');
}

/** Climb from Region 1 to the Region 9 objective, carefully. Returns false if stuck. */
function climbToObjective(state, resolve, maxSteps) {
  let stuck = 0;
  for (let i = 0; i < maxSteps; i += 1) {
    if (state.screen !== 'play' || state.objectiveDone) return true;
    if (state.encounter) {
      resolve(state);
      continue;
    }
    if (state.player.hp < 14 && state.player.rations > 0 && resolve === resolveCareful) {
      eatRation(state);
      continue;
    }
    const gear = state.region.items.find((it) => it.kind === 'gear');
    let moved = false;
    if (gear) moved = stepToward(state, (x, y) => x === gear.x && y === gear.y);
    if (!moved && state.regionIndex === 9 && state.region.objective) {
      const obj = state.region.objective;
      moved = stepToward(state, (x, y) => x === obj.x && y === obj.y);
    }
    if (!moved && state.regionIndex < 9) moved = stepToward(state, gateEastTarget(state));
    if (!moved) {
      stuck += 1;
      if (stuck >= 3) return false;
      waitTurn(state);
    } else {
      stuck = 0;
    }
  }
  return state.objectiveDone;
}

/** Head back west until `stopRegion`; the pass has changed by then. */
function headHome(state, resolve, stopRegion, maxSteps) {
  let stuck = 0;
  for (let i = 0; i < maxSteps; i += 1) {
    if (state.screen !== 'play') return true;
    if (state.regionIndex <= stopRegion) return true;
    if (state.encounter) {
      resolve(state);
      continue;
    }
    if (state.player.hp < 14 && state.player.rations > 0 && resolve === resolveCareful) {
      eatRation(state);
      continue;
    }
    const moved = stepToward(state, gateWestTarget(state));
    if (!moved) {
      stuck += 1;
      if (stuck >= 3) return false;
      waitTurn(state);
    } else {
      stuck = 0;
    }
  }
  return state.regionIndex <= stopRegion;
}

/**
 * Stage `name` (cover, encounter, return or end) from a fresh run at `seed`, and return the
 * screen to draw over it.
 */
export function stageShot(name, seed) {
  const state = createGame(seed);
  state.screen = 'play';

  if (name === 'cover') {
    // A few steps into Region 1: map, panel (seed / region / quest / clue / gear) and log.
    for (let i = 0; i < 8 && state.screen === 'play' && !state.encounter; i += 1) {
      stepToward(state, gateEastTarget(state));
    }
    return { state, screen: SCREEN_PLAY };
  }

  if (name === 'encounter') {
    // Walk up to the nearest foe until it opens its menu of choices.
    for (let i = 0; i < 200 && state.screen === 'play' && !state.encounter; i += 1) {
      if (state.region.enemies.length === 0) {
        if (!stepToward(state, gateEastTarget(state))) break;
        continue;
      }
      const moved = stepToward(state, (x, y) =>
        state.region.enemies.some((e) => Math.abs(e.x - x) + Math.abs(e.y - y) === 1),
      );
      if (!moved) {
        // No floor next to a foe is reachable: step east and let foes close in.
        if (!stepToward(state, gateEastTarget(state))) break;
      }
    }
    if (!state.encounter) {
      // Fallback: wait until a foe wanders adjacent, then take the menu as it comes.
      for (let i = 0; i < 30 && !state.encounter && state.screen === 'play'; i += 1) waitTurn(state);
    }
    return { state, screen: state.encounter ? SCREEN_PLAY : SCREEN_PLAY };
  }

  if (name === 'return') {
    climbToObjective(state, resolveCareful, 900);
    if (state.objectiveDone && state.screen === 'play') {
      // Two regions back down the changed pass, banner and rockfall on screen.
      headHome(state, resolveCareful, 7, 400);
    }
    return { state, screen: SCREEN_PLAY };
  }

  // end: climb carefully, then come home recklessly — death or victory, with its outcome.
  climbToObjective(state, resolveCareful, 900);
  if (state.screen === 'play' && state.objectiveDone) {
    headHome(state, resolveReckless, 1, 700);
    // In Region 1 after the quest: walk the west gate home.
    for (let i = 0; i < 120 && state.screen === 'play' && state.regionIndex === 1; i += 1) {
      if (state.encounter) resolveReckless(state);
      else if (!stepToward(state, gateWestTarget(state))) waitTurn(state);
    }
  }
  if (state.screen === 'play') {
    // Still alive and not home: keep fighting recklessly until the mountain decides.
    for (let i = 0; i < 400 && state.screen === 'play'; i += 1) {
      if (state.encounter) resolveReckless(state);
      else if (!stepToward(state, gateEastTarget(state))) waitTurn(state);
    }
  }
  const screen = state.screen === 'over' ? SCREEN_OVER : state.screen === 'win' ? SCREEN_WIN : SCREEN_PLAY;
  return { state, screen };
}

export { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN };
