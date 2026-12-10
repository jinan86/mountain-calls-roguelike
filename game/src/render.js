// Painting: the whole game is text on one canvas — a 48x20 ASCII map on the left, a
// legible status panel on the right, the log and the credits below. Every screen (title,
// play, encounter, game over, victory) is drawn here, so a screenshot is the game itself.
import { MAP_H, MAP_W, TILES } from './map.js';
import { CHOICES, choiceUsable } from './encounter.js';
import { outcomeLines, regionName } from './game.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const CREDITS = 'When the Mountain Calls — an original ASCII roguelike by Jinan (@jinan86). ASCII only; no external art.';

const TILE_COLORS = {
  [TILES.WALL]: '#6b5a44',
  [TILES.FLOOR]: '#7d8590',
  [TILES.THORN]: '#3fae5a',
  [TILES.CHASM]: '#4a90d9',
  [TILES.FOG]: '#b48ce0',
  [TILES.ROCKFALL]: '#c0392b',
  [TILES.GATE_EAST]: '#f2c14e',
  [TILES.GATE_WEST]: '#f2c14e',
};

const MAP_X = 16;
const MAP_Y = 72;
const CELL_H = 23;
const PANEL_X = 624;
const LOG_Y = 566;
const LOG_LINES = 6;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const measure = ctx.measureText('@');
  const cellW = Math.max(10, Math.round(measure.width));
  // Re-measure with the map font, which is what the grid is drawn in.
  ctx.font = '20px "Courier New", Courier, monospace';
  const mapCellW = Math.max(11, Math.ceil(ctx.measureText('@').width));

  function text(x, y, str, color, font = '16px "Courier New", Courier, monospace', align = 'left') {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'top';
    ctx.fillText(str, x, y);
  }

  function hpBar(x, y, hp, maxHp) {
    const width = 180;
    const filled = Math.round((hp / maxHp) * width);
    ctx.fillStyle = '#2a2f38';
    ctx.fillRect(x, y, width, 14);
    ctx.fillStyle = hp > maxHp / 2 ? '#3fae5a' : hp > maxHp / 4 ? '#f2c14e' : '#c0392b';
    ctx.fillRect(x, y, Math.max(0, filled), 14);
    ctx.strokeStyle = '#555c66';
    ctx.strokeRect(x + 0.5, y + 0.5, width, 14);
    text(x + width + 10, y - 1, `${hp}/${maxHp}`, '#e8e6df');
  }

  function drawHeader(state) {
    text(640, 10, 'WHEN THE MOUNTAIN CALLS', '#f2c14e', 'bold 28px "Courier New", Courier, monospace', 'center');
    text(640, 44, 'an original ASCII roguelike', '#9aa5b1', '15px "Courier New", Courier, monospace', 'center');
    ctx.strokeStyle = '#333a44';
    ctx.beginPath();
    ctx.moveTo(16, 64);
    ctx.lineTo(1264, 64);
    ctx.stroke();
  }

  function drawMap(state) {
    const region = state.region;
    for (let y = 0; y < MAP_H; y += 1) {
      for (let x = 0; x < MAP_W; x += 1) {
        const tile = region.grid[y][x];
        const color = TILE_COLORS[tile] ?? '#7d8590';
        text(MAP_X + x * mapCellW, MAP_Y + y * CELL_H, tile, color, '20px "Courier New", Courier, monospace');
      }
    }
    // Gear and rations.
    for (const it of region.items) {
      const color = it.kind === 'gear' ? '#ffd700' : '#e08a3c';
      const glyph = it.kind === 'gear' ? '!' : 'o';
      text(MAP_X + it.x * mapCellW, MAP_Y + it.y * CELL_H, glyph, color, 'bold 20px "Courier New", Courier, monospace');
    }
    // The quest objective in Region 9.
    if (state.regionIndex === 9 && region.objective && !state.objectiveDone) {
      const glyph = state.quest.objectiveTile;
      const color = state.quest.id === 'BEAST' ? '#ff5d5d' : state.quest.id === 'CURSE' ? '#7ef0c1' : '#ffe066';
      text(MAP_X + region.objective.x * mapCellW, MAP_Y + region.objective.y * CELL_H, glyph, color, 'bold 20px "Courier New", Courier, monospace');
    }
    // Foes.
    for (const foe of region.enemies) {
      const glyph = foe.kind === 'wight' ? 'W' : 'w';
      const color = foe.kind === 'wight' ? '#c77dff' : '#9aa5b1';
      text(MAP_X + foe.x * mapCellW, MAP_Y + foe.y * CELL_H, glyph, color, 'bold 20px "Courier New", Courier, monospace');
    }
    // The adventurer, bright, on a dark halo so @ never hides.
    const px = MAP_X + state.player.x * mapCellW;
    const py = MAP_Y + state.player.y * CELL_H;
    ctx.fillStyle = '#2c3440';
    ctx.fillRect(px - 1, py - 1, mapCellW + 2, CELL_H - 1);
    text(px, py, '@', '#ffffff', 'bold 20px "Courier New", Courier, monospace');
  }

  function wrap(str, width) {
    const words = str.split(' ');
    const lines = [''];
    for (const word of words) {
      if ((lines[lines.length - 1] + ' ' + word).trim().length > width) lines.push(word);
      else lines[lines.length - 1] = (lines[lines.length - 1] + ' ' + word).trim();
    }
    return lines;
  }

  function drawPanel(state) {
    let y = MAP_Y;
    const label = '#8a919c';
    const value = '#e8e6df';
    text(PANEL_X, y, 'SEED', label, 'bold 16px "Courier New", Courier, monospace');
    text(PANEL_X + 130, y, String(state.seed), value, 'bold 16px "Courier New", Courier, monospace');
    y += 28;
    text(PANEL_X, y, 'REGION', label, 'bold 16px "Courier New", Courier, monospace');
    text(PANEL_X + 130, y, `${state.regionIndex}/9 — ${regionName(state)}`, value, 'bold 16px "Courier New", Courier, monospace');
    y += 28;
    text(PANEL_X, y, 'QUEST', label, 'bold 16px "Courier New", Courier, monospace');
    text(PANEL_X + 130, y, state.quest.name, '#ffe066', 'bold 16px "Courier New", Courier, monospace');
    y += 28;
    text(PANEL_X, y, 'CLUE', label, 'bold 16px "Courier New", Courier, monospace');
    const clueLines = wrap(`CLUE: ${state.quest.clue}`, 46);
    for (const line of clueLines) {
      text(PANEL_X + 130, y, line, '#7ef0c1', '16px "Courier New", Courier, monospace');
      y += 24;
    }
    y += 4;
    text(PANEL_X, y, 'HP', label, 'bold 16px "Courier New", Courier, monospace');
    hpBar(PANEL_X + 130, y, state.player.hp, state.player.maxHp);
    y += 28;
    text(PANEL_X, y, 'TURNS', label, 'bold 16px "Courier New", Courier, monospace');
    text(PANEL_X + 130, y, String(state.turns), value, '16px "Courier New", Courier, monospace');
    text(PANEL_X + 300, y, 'RATIONS', label, 'bold 16px "Courier New", Courier, monospace');
    text(PANEL_X + 410, y, String(state.player.rations), value, '16px "Courier New", Courier, monospace');
    y += 28;
    text(PANEL_X, y, 'GEAR', label, 'bold 16px "Courier New", Courier, monospace');
    const gearNames = Object.entries(state.gear)
      .filter(([, owned]) => owned)
      .map(([g]) => ({ thorncutter: 'Thorncutter', lantern: 'Lantern', rope: 'Rope', torch: 'Torch', wolfhorn: 'Wolfhorn' })[g]);
    if (state.hasRelic) gearNames.push('Sun Relic');
    text(PANEL_X + 130, y, gearNames.length > 0 ? gearNames.join(', ') : '— none yet —', '#ffd700', '16px "Courier New", Courier, monospace');
    y += 28;
    text(PANEL_X, y, 'PASS', label, 'bold 16px "Courier New", Courier, monospace');
    text(
      PANEL_X + 130, y,
      state.changed ? 'CHANGED — the way back is not the way up' : 'OPEN',
      state.changed ? '#ff9d5c' : value,
      'bold 16px "Courier New", Courier, monospace',
    );
    y += 28;
    text(PANEL_X, y, 'OBJECTIVE', label, 'bold 16px "Courier New", Courier, monospace');
    text(
      PANEL_X + 130, y,
      state.objectiveDone ? 'SETTLED — return to Region 1!' : `${state.quest.objectiveName} waits in Region 9`,
      state.objectiveDone ? '#7ef0c1' : value,
      '16px "Courier New", Courier, monospace',
    );
    y += 44;
    ctx.strokeStyle = '#333a44';
    ctx.beginPath();
    ctx.moveTo(PANEL_X, y);
    ctx.lineTo(1264, y);
    ctx.stroke();
    y += 12;
    const help = [
      'Move: Arrows / WASD / hjkl    Wait: . or Space',
      'Eat ration: E    Restart run: R    New seed: N',
      'Gear gates danger: thorn, fog, chasm.',
      'A foe next to you opens an encounter: 1-4.',
    ];
    for (const line of help) {
      text(PANEL_X, y, line, '#8a919c', '15px "Courier New", Courier, monospace');
      y += 22;
    }
  }

  function drawLegend() {
    const y = MAP_Y + MAP_H * CELL_H + 8;
    text(
      MAP_X, y,
      '# rock   . trail   T thorn   ~ chasm   F fog   X rockfall   > < gates   ! gear   o ration   w/W foe   @ you',
      '#6b7280', '14px "Courier New", Courier, monospace',
    );
  }

  function drawBanner(state) {
    if (!state.changed) return;
    const y = MAP_Y + MAP_H * CELL_H + 34;
    ctx.fillStyle = '#3d1f16';
    ctx.fillRect(MAP_X - 4, y - 4, 1248, 30);
    text(
      MAP_X + 8, y,
      '!!! THE PASS HAS CHANGED — rockfall blocks the old road; a side passage has opened; foes grow stronger; the fog thickens !!!',
      '#ffb347', 'bold 15px "Courier New", Courier, monospace',
    );
  }

  function drawLog(state) {
    const lines = state.log.slice(-LOG_LINES);
    // The changed-pass banner occupies the line above the log; drop the log below it.
    let y = state.changed ? LOG_Y + 40 : LOG_Y;
    for (const line of lines) {
      text(MAP_X, y, line.length > 104 ? line.slice(0, 101) + '...' : line, '#b9bec7', '15px "Courier New", Courier, monospace');
      y += 22;
    }
  }

  function drawFooter() {
    ctx.strokeStyle = '#333a44';
    ctx.beginPath();
    ctx.moveTo(16, 772);
    ctx.lineTo(1264, 772);
    ctx.stroke();
    text(640, 780, CREDITS, '#8a919c', '13px "Courier New", Courier, monospace', 'center');
  }

  function drawEncounter(state) {
    const enc = state.encounter;
    if (!enc) return;
    const foe = enc.enemy;
    const boxX = 220;
    const boxY = 150;
    const boxW = 840;
    const boxH = 300;
    ctx.fillStyle = 'rgba(12, 14, 18, 0.94)';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = '#f2c14e';
    ctx.lineWidth = 2;
    ctx.strokeRect(boxX + 1, boxY + 1, boxW - 2, boxH - 2);
    ctx.lineWidth = 1;
    const foeName = foe.kind === 'wight' ? 'WIGHT' : 'WOLF';
    text(boxX + 24, boxY + 18, `ENCOUNTER — ${foeName}  (HP ${foe.hp}/${foe.maxHp})`, '#ff5d5d', 'bold 22px "Courier New", Courier, monospace');
    let y = boxY + 62;
    if (enc.telegraph) {
      const warn = foe.kind === 'wight'
        ? 'The wight raises its arm — it strikes next turn, twice as hard!'
        : 'The wolf bares its teeth — it lunges next turn, twice as hard!';
      text(boxX + 24, y, warn, '#ff9d5c', 'bold 17px "Courier New", Courier, monospace');
      y += 30;
    } else {
      text(boxX + 24, y, 'It circles you, waiting for an opening.', '#b9bec7', '17px "Courier New", Courier, monospace');
      y += 30;
    }
    text(boxX + 24, y, 'Choose — press 1, 2, 3 or 4:', '#e8e6df', 'bold 17px "Courier New", Courier, monospace');
    y += 34;
    for (const choice of CHOICES) {
      const usable = choiceUsable(state, choice.key);
      const color = usable ? '#e8e6df' : '#555c66';
      text(boxX + 24, y, `[${choice.key}] ${choice.name}`, usable ? '#ffe066' : color, 'bold 18px "Courier New", Courier, monospace');
      text(boxX + 300, y, `— ${choice.desc}`, color, '16px "Courier New", Courier, monospace');
      y += 30;
    }
    text(boxX + 24, y + 6, 'Your HP matters: attacking trades blows; luring and torch cost nothing but a ration or a flame.', '#8a919c', '14px "Courier New", Courier, monospace');
  }

  function drawTitle(state) {
    text(640, 120, 'WHEN THE MOUNTAIN', '#f2c14e', 'bold 44px "Courier New", Courier, monospace', 'center');
    text(640, 176, 'CALLS', '#f2c14e', 'bold 44px "Courier New", Courier, monospace', 'center');
    text(640, 240, '   /\\       /\\  ', '#6b5a44', 'bold 28px "Courier New", Courier, monospace', 'center');
    text(640, 272, '  /  \\ /\\  /  \\ ', '#6b5a44', 'bold 28px "Courier New", Courier, monospace', 'center');
    text(640, 304, ' /    \\/  \\/    \\', '#6b5a44', 'bold 28px "Courier New", Courier, monospace', 'center');
    text(640, 352, 'Nine regions. One @. One quest per seed.', '#e8e6df', '20px "Courier New", Courier, monospace', 'center');
    text(640, 388, `SEED ${state.seed} — Quest: ${state.quest.name}`, '#ffe066', 'bold 20px "Courier New", Courier, monospace', 'center');
    text(640, 420, `CLUE: ${state.quest.clue}`, '#7ef0c1', '18px "Courier New", Courier, monospace', 'center');
    text(640, 472, 'Move: Arrows / WASD / hjkl      Wait: . or Space      Eat ration: E', '#b9bec7', '17px "Courier New", Courier, monospace', 'center');
    text(640, 502, 'Gear gates danger: Thorncutter, Lantern, Rope, Torch, Wolfhorn.', '#b9bec7', '17px "Courier New", Courier, monospace', 'center');
    text(640, 532, 'Settle the quest in Region 9, then come home to Region 1.', '#b9bec7', '17px "Courier New", Courier, monospace', 'center');
    text(640, 592, '— Press ENTER to begin —', '#ffffff', 'bold 22px "Courier New", Courier, monospace', 'center');
    text(640, 648, CREDITS, '#8a919c', '14px "Courier New", Courier, monospace', 'center');
  }

  function drawEnd(state, won) {
    const title = won ? 'THE PASS IS YOURS' : 'THE MOUNTAIN CLAIMS YOU';
    const color = won ? '#7ef0c1' : '#ff5d5d';
    text(640, 150, title, color, 'bold 40px "Courier New", Courier, monospace', 'center');
    text(640, 214, won ? state.quest.winText : 'Your run ends here.', '#e8e6df', '20px "Courier New", Courier, monospace', 'center');
    let y = 300;
    for (const line of outcomeLines(state)) {
      text(640, y, line, '#b9bec7', '19px "Courier New", Courier, monospace', 'center');
      y += 34;
    }
    y += 30;
    text(640, y, `Seed ${state.seed} — Quest: ${state.quest.name}`, '#ffe066', '18px "Courier New", Courier, monospace', 'center');
    y += 44;
    text(640, y, 'Press R for a new seed', '#ffffff', 'bold 22px "Courier New", Courier, monospace', 'center');
    text(640, 700, CREDITS, '#8a919c', '14px "Courier New", Courier, monospace', 'center');
  }

  function draw(state, screen) {
    ctx.fillStyle = '#0c0e12';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (screen === SCREEN_TITLE) {
      drawTitle(state);
      return;
    }
    if (screen === SCREEN_OVER || screen === SCREEN_WIN) {
      drawEnd(state, screen === SCREEN_WIN);
      return;
    }
    drawHeader(state);
    drawMap(state);
    drawPanel(state);
    drawLegend();
    drawBanner(state);
    drawLog(state);
    drawFooter();
    drawEncounter(state);
  }

  return { draw, cellW: mapCellW };
}
