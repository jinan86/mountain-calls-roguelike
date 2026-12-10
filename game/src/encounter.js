// Ordinary encounters: the tactical heart of the game. When a wolf or wight stands next to
// the adventurer, the game stops and offers four real choices, each with a visible cost:
// attack trades blows, lure spends a ration to end it bloodlessly, falling back gives ground
// while the foe advances, and a torch drives the foe off untouched. Foes telegraph: a raised
// arm means the next strike hits twice as hard, so dodging it matters.
import { rollInt } from './rng.js';

export const CHOICES = [
  { key: '1', name: 'Attack', desc: 'Trade blows. You deal 4 damage; it strikes back.' },
  { key: '2', name: 'Lure with ration', desc: 'Spend 1 ration. The foe leaves, no damage.' },
  { key: '3', name: 'Fall back', desc: 'Step back 1 tile. The foe advances into your place.' },
  { key: '4', name: 'Torch', desc: 'Needs a torch. Drive it off, no damage.' },
];

/** Start an encounter with `enemy`. Returns the encounter state. */
export function startEncounter(state, enemy) {
  const enc = { enemy, telegraph: false, log: [] };
  // A foe may raise its arm the moment you meet it.
  maybeTelegraph(state, enc);
  return enc;
}

function maybeTelegraph(state, enc) {
  if (enc.enemy.hp <= 0) return;
  if (rollInt(state.rng, 3) === 0) {
    enc.telegraph = true;
    enc.log.push(
      enc.enemy.kind === 'wight'
        ? 'The wight raises its arm — it strikes next turn!'
        : 'The wolf bares its teeth — it lunges next turn!',
    );
  } else {
    enc.telegraph = false;
  }
}

/**
 * Resolve choice `key` ('1'..'4') in the active encounter. Mutates the game state and returns
 * a list of log lines describing what happened.
 */
export function resolveChoice(state, key) {
  const enc = state.encounter;
  if (!enc) return [];
  const foe = enc.enemy;
  const lines = [];
  const foeName = foe.kind === 'wight' ? 'wight' : 'wolf';

  if (key === '1') {
    // Attack: the player strikes first, then the foe answers — harder if it telegraphed.
    const dmg = 4;
    foe.hp -= dmg;
    lines.push(`You strike the ${foeName} for ${dmg}.`);
    if (foe.hp <= 0) {
      lines.push(`The ${foeName} falls. The pass is quiet again.`);
      if (rollInt(state.rng, 2) === 0) {
        state.player.rations += 1;
        lines.push('It drops a ration. (+1 ration)');
      }
      endEncounter(state, foe);
      return lines;
    }
    const hit = enc.telegraph ? foe.dmg * 2 : foe.dmg;
    state.player.hp -= hit;
    lines.push(
      enc.telegraph
        ? `Its raised arm comes down! The ${foeName} hits you for ${hit}.`
        : `The ${foeName} snaps back for ${hit}.`,
    );
    enc.telegraph = false;
    maybeTelegraph(state, enc);
    lines.push(...enc.log);
    enc.log = [];
  } else if (key === '2') {
    if (state.player.rations <= 0) {
      lines.push('No rations left — you cannot lure it. Choose again.');
      return lines;
    }
    state.player.rations -= 1;
    lines.push(`You toss a ration aside. The ${foeName} snatches it and lopes off. No blood spilled.`);
    endEncounter(state, foe);
  } else if (key === '3') {
    // Fall back: step one tile directly away from the foe; the foe steps into the player's tile.
    const dx = Math.sign(state.player.x - foe.x);
    const dy = Math.sign(state.player.y - foe.y);
    const backX = state.player.x + (dx !== 0 ? dx : 0);
    const backY = state.player.y + (dy !== 0 ? dy : 0);
    const region = state.region;
    const canStep =
      backX > 0 && backY > 0 && backX < 48 - 1 && backY < 20 - 1 && region.grid[backY][backX] === '.';
    if (canStep) {
      const oldX = state.player.x;
      const oldY = state.player.y;
      state.player.x = backX;
      state.player.y = backY;
      foe.x = oldX;
      foe.y = oldY;
      lines.push(`You fall back. The ${foeName} advances into your place.`);
    } else {
      lines.push('No room to fall back — rock at your heels. The foe closes in.');
    }
    // Falling back dodges the telegraphed strike entirely.
    if (enc.telegraph) lines.push('Its raised arm falls on empty air.');
    endEncounter(state, foe);
  } else if (key === '4') {
    if (!state.gear.torch) {
      lines.push('You have no torch. Choose again.');
      return lines;
    }
    lines.push(`You thrust the torch forward. The ${foeName} shies from the flame and flees.`);
    endEncounter(state, foe);
  }
  return lines;
}

function endEncounter(state, foe) {
  const region = state.region;
  const idx = region.enemies.indexOf(foe);
  if (idx !== -1) region.enemies.splice(idx, 1);
  state.encounter = null;
}

/** Is choice `key` usable right now? (Torch needs a torch; lure needs a ration.) */
export function choiceUsable(state, key) {
  if (key === '2') return state.player.rations > 0;
  if (key === '4') return Boolean(state.gear.torch);
  return true;
}
