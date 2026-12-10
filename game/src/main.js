// Boot and the one loop: the game is turn-based, so the loop only paints — every keypress
// is one turn handled at once. Title, play, game over and victory are the screens.
//
// ?seed=N fixes the run's seed. ?shot=cover|encounter|return|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.
import { createGame, eatRation, tryMove, waitTurn, answerEncounter } from './game.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

function announce(message) {
  status.textContent = message;
}

function runShot(name, seedValue) {
  const { state, screen } = stageShot(name, seedValue);
  let painted = 0;
  function paint() {
    renderer.draw(state, screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame(seedValue) {
  let state = createGame(seedValue);
  let screen = SCREEN_TITLE;

  function startGame() {
    state.screen = 'play';
    screen = SCREEN_PLAY;
    renderer.draw(state, screen);
    announce(`Playing. Seed ${state.seed}. Quest: ${state.quest.name}.`);
  }

  function restart(sameSeed) {
    const nextSeed = sameSeed ? state.seed : Math.floor(Math.random() * 4294967296);
    state = createGame(nextSeed);
    state.screen = 'play';
    screen = SCREEN_PLAY;
    renderer.draw(state, screen);
    announce(`New run. Seed ${state.seed}. Quest: ${state.quest.name}.`);
  }

  function syncScreen() {
    if (state.screen === 'over') screen = SCREEN_OVER;
    else if (state.screen === 'win') screen = SCREEN_WIN;
    else if (state.screen === 'play') screen = SCREEN_PLAY;
  }

  function handleKey(action) {
    if (action.type === 'confirm' && screen === SCREEN_TITLE) {
      startGame();
      return;
    }
    // After a run ends, Enter starts a fresh run on a new seed — no need to reach for R.
    if (action.type === 'confirm' && (screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      restart(false);
      return;
    }
    if (action.type === 'restart' && screen !== SCREEN_TITLE) {
      restart(true);
      return;
    }
    if (action.type === 'newSeed' && screen !== SCREEN_TITLE) {
      restart(false);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (action.type === 'move') tryMove(state, action.dx, action.dy);
    else if (action.type === 'wait') waitTurn(state);
    else if (action.type === 'eat') eatRation(state);
    else if (action.type === 'choice' && state.encounter) answerEncounter(state, action.key);
    syncScreen();
    renderer.draw(state, screen);
    if (screen === SCREEN_OVER) announce(`The mountain claims you. ${state.deathCause}.`);
    else if (screen === SCREEN_WIN) announce(state.quest.winText);
  }

  const input = createInput(handleKey);
  renderer.draw(state, screen);
  announce('When the Mountain Calls. Press Enter to begin.');
  return { input };
}

if (shot) runShot(shot, seed);
else runGame(seed);
