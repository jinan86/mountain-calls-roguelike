// Keyboard input: one keypress is one action. Movement is arrows, WASD or hjkl; '.' or
// Space waits a turn; E eats a ration; 1-4 answer an encounter; Enter starts; R restarts
// the same seed; N rolls a new seed.
export const ACTION_CONFIRM = 1;
export const ACTION_RESTART = 2;
export const ACTION_NEW_SEED = 4;

const MOVES = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  w: [0, -1],
  s: [0, 1],
  a: [-1, 0],
  d: [1, 0],
  W: [0, -1],
  S: [0, 1],
  A: [-1, 0],
  D: [1, 0],
  k: [0, -1],
  j: [0, 1],
  h: [-1, 0],
  l: [1, 0],
  K: [0, -1],
  J: [0, 1],
  H: [-1, 0],
  L: [1, 0],
};

export function createInput(onKey) {
  function handler(event) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key;
    if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      onKey({ type: key === 'Enter' ? 'confirm' : 'wait' });
      return;
    }
    if (key === 'r' || key === 'R') {
      onKey({ type: 'restart' });
      return;
    }
    if (key === 'n' || key === 'N') {
      onKey({ type: 'newSeed' });
      return;
    }
    if (key === 'e' || key === 'E') {
      onKey({ type: 'eat' });
      return;
    }
    if (key === '.' || key === '5') {
      onKey({ type: 'wait' });
      return;
    }
    if (key >= '1' && key <= '4') {
      onKey({ type: 'choice', key });
      return;
    }
    const move = MOVES[key];
    if (move) {
      event.preventDefault();
      onKey({ type: 'move', dx: move[0], dy: move[1] });
    }
  }
  window.addEventListener('keydown', handler);
  return { detach() { window.removeEventListener('keydown', handler); } };
}
