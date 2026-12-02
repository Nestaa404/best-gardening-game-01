// All drawing for MEKAR. The renderer paints the world state onto a 1280x720
// logical canvas and reports the clickable regions it drew, so input and
// painting can never disagree about where a button is.

import {
  BEDS, CROPS, FIELD, FONT, PALETTE, SEASON, STAR_THRESHOLDS,
  TOOL_HARVEST, TOOL_PLANT, TOOL_SHOVEL, TOOL_WATER,
  WEATHER_CLOUDY, WEATHER_DROUGHT, WEATHER_NAMES, WEATHER_RAIN, WEATHER_SUNNY,
} from './config.js';
import { plotRect, STAGE_DEAD, STAGE_GROWING, STAGE_MATURE, STAGE_SEED, STAGE_SPROUT } from './world.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

const PANEL_X = 872;
const PANEL_W = 384;
const TOOL_NAMES = ['Plant', 'Water', 'Harvest', 'Shovel'];
const TOOL_KEYS = ['Q', 'W', 'E', 'R'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, size, colour, align, weight) {
  ctx.font = `${weight || 700} ${size}px ${FONT}`;
  ctx.fillStyle = colour;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function coinIcon(ctx, x, y, r) {
  ctx.fillStyle = PALETTE.coin;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c9971c';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#8a6408';
  ctx.font = `900 ${r * 1.3}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('c', x, y + 1);
}

function dropIcon(ctx, x, y, s, colour) {
  ctx.fillStyle = colour || PALETTE.water;
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.bezierCurveTo(x + s * 0.8, y + s * 0.2, x + s * 0.55, y + s, x, y + s);
  ctx.bezierCurveTo(x - s * 0.55, y + s, x - s * 0.8, y + s * 0.2, x, y - s);
  ctx.fill();
}

function weatherGlyph(ctx, weather, x, y, s) {
  if (weather === WEATHER_SUNNY || weather === WEATHER_DROUGHT) {
    ctx.strokeStyle = weather === WEATHER_DROUGHT ? '#d98a2b' : '#e8a81c';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * s * 0.75, y + Math.sin(a) * s * 0.75);
      ctx.lineTo(x + Math.cos(a) * s * 1.15, y + Math.sin(a) * s * 1.15);
      ctx.stroke();
    }
    ctx.fillStyle = weather === WEATHER_DROUGHT ? '#f0a83c' : '#ffd94d';
    ctx.beginPath();
    ctx.arc(x, y, s * 0.62, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = weather === WEATHER_RAIN ? '#8fa8bf' : '#cfd8e3';
    ctx.beginPath();
    ctx.arc(x - s * 0.35, y, s * 0.5, 0, Math.PI * 2);
    ctx.arc(x + s * 0.3, y - s * 0.15, s * 0.62, 0, Math.PI * 2);
    ctx.arc(x + s * 0.55, y + s * 0.1, s * 0.42, 0, Math.PI * 2);
    ctx.fill();
    if (weather === WEATHER_RAIN) {
      ctx.strokeStyle = PALETTE.water;
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x + i * s * 0.45, y + s * 0.55);
        ctx.lineTo(x + i * s * 0.45 - 2, y + s * 1.05);
        ctx.stroke();
      }
    }
  }
}

function leaf(ctx, x, y, len, angle, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.5, -len * 0.32, len, 0);
  ctx.quadraticCurveTo(len * 0.5, len * 0.32, 0, 0);
  ctx.fill();
  ctx.restore();
}

/** One plant of a crop at a growth stage, rooted at (x, y). `s` scales it. */
function drawPlant(ctx, crop, stage, x, y, s, sway, time) {
  const wob = Math.sin(time * 1.6 + sway) * 1.6;
  if (stage === STAGE_SEED) {
    ctx.fillStyle = '#5d3f24';
    ctx.beginPath();
    ctx.ellipse(x, y, 9 * s, 4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8dcc0';
    ctx.beginPath();
    ctx.arc(x - 3 * s, y - 2 * s, 1.8 * s, 0, Math.PI * 2);
    ctx.arc(x + 3 * s, y - 2 * s, 1.8 * s, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (stage === STAGE_SPROUT) {
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + wob * 0.4, y - 8 * s, x + wob, y - 13 * s);
    ctx.stroke();
    leaf(ctx, x + wob, y - 13 * s, 10 * s, -0.7, crop.leaf);
    leaf(ctx, x + wob, y - 13 * s, 10 * s, Math.PI + 0.7, crop.leaf);
    return;
  }
  const mature = stage === STAGE_MATURE;
  const growScale = stage === STAGE_GROWING ? 0.72 : 1;
  const u = s * growScale;
  if (crop.id === 'carrot') {
    for (let i = -1; i <= 1; i += 1) leaf(ctx, x + i * 3 * u, y - 4 * u, 17 * u, -Math.PI / 2 + i * 0.42 + wob * 0.02, crop.leaf);
    if (mature) {
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.ellipse(x, y - 2 * u, 8 * u, 6 * u, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = crop.fruitDark;
      ctx.fillRect(x - 6 * u, y - 4 * u, 12 * u, 1.6 * u);
    }
  } else if (crop.id === 'tomato') {
    ctx.fillStyle = crop.leaf;
    ctx.beginPath();
    ctx.arc(x - 8 * u, y - 10 * u, 10 * u, 0, Math.PI * 2);
    ctx.arc(x + 8 * u, y - 10 * u, 10 * u, 0, Math.PI * 2);
    ctx.arc(x, y - 18 * u, 12 * u, 0, Math.PI * 2);
    ctx.fill();
    if (mature || stage === STAGE_GROWING) {
      const spots = [[-9, -12], [7, -16], [0, -6], [11, -6]];
      for (const [sx, sy] of spots) {
        ctx.fillStyle = mature ? crop.fruit : '#a8c686';
        ctx.beginPath();
        ctx.arc(x + sx * u, y + sy * u, (mature ? 5.4 : 3.6) * u, 0, Math.PI * 2);
        ctx.fill();
        if (mature) {
          ctx.fillStyle = 'rgba(255,255,255,0.5)';
          ctx.beginPath();
          ctx.arc(x + sx * u - 1.6 * u, y + sy * u - 1.6 * u, 1.5 * u, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  } else if (crop.id === 'sunflower') {
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 3 * u;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + wob, y - 22 * u, x + wob * 1.6, y - 40 * u);
    ctx.stroke();
    leaf(ctx, x, y - 14 * u, 14 * u, 0.5, crop.leaf);
    leaf(ctx, x, y - 22 * u, 13 * u, Math.PI - 0.5, crop.leaf);
    const hx = x + wob * 1.6;
    const hy = y - 44 * u;
    if (mature) {
      ctx.fillStyle = crop.fruit;
      for (let i = 0; i < 10; i += 1) {
        const a = (i / 10) * Math.PI * 2 + time * 0.05;
        ctx.beginPath();
        ctx.ellipse(hx + Math.cos(a) * 9 * u, hy + Math.sin(a) * 9 * u, 5.5 * u, 3 * u, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = crop.fruitDark;
      ctx.beginPath();
      ctx.arc(hx, hy, 7.5 * u, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = crop.leaf;
      ctx.beginPath();
      ctx.arc(hx, hy, 6 * u, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (crop.id === 'berry') {
    ctx.fillStyle = crop.leaf;
    ctx.beginPath();
    ctx.arc(x - 9 * u, y - 8 * u, 9 * u, 0, Math.PI * 2);
    ctx.arc(x + 9 * u, y - 8 * u, 9 * u, 0, Math.PI * 2);
    ctx.arc(x, y - 15 * u, 11 * u, 0, Math.PI * 2);
    ctx.fill();
    if (mature || stage === STAGE_GROWING) {
      const spots = [[-10, -10], [-4, -16], [4, -12], [10, -8], [0, -6], [7, -18]];
      for (const [sx, sy] of spots) {
        ctx.fillStyle = mature ? crop.fruit : '#b39ddb';
        ctx.beginPath();
        ctx.arc(x + sx * u, y + sy * u, (mature ? 3.6 : 2.4) * u, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (crop.id === 'pumpkin') {
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 3 * u;
    ctx.beginPath();
    ctx.moveTo(x - 16 * u, y);
    ctx.quadraticCurveTo(x, y - 10 * u, x + 16 * u, y);
    ctx.stroke();
    leaf(ctx, x - 12 * u, y - 4 * u, 13 * u, -0.4, crop.leaf);
    leaf(ctx, x + 12 * u, y - 4 * u, 13 * u, Math.PI + 0.4, crop.leaf);
    if (mature || stage === STAGE_GROWING) {
      const r = (mature ? 13 : 7.5) * u;
      ctx.fillStyle = mature ? crop.fruit : '#c5d66d';
      ctx.beginPath();
      ctx.ellipse(x, y - r * 0.55, r, r * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = mature ? crop.fruitDark : '#8a9a3c';
      ctx.lineWidth = 1.8 * u;
      for (const off of [-0.45, 0, 0.45]) {
        ctx.beginPath();
        ctx.ellipse(x + off * r, y - r * 0.55, r * 0.34, r * 0.74, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#4e7a2e';
      ctx.fillRect(x - 2 * u, y - r * 1.5, 4 * u, 5 * u);
    }
  } else {
    // melon
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 3 * u;
    ctx.beginPath();
    ctx.moveTo(x - 17 * u, y);
    ctx.quadraticCurveTo(x, y - 9 * u, x + 17 * u, y);
    ctx.stroke();
    leaf(ctx, x - 11 * u, y - 5 * u, 13 * u, -0.5, crop.leaf);
    leaf(ctx, x + 11 * u, y - 5 * u, 13 * u, Math.PI + 0.5, crop.leaf);
    if (mature || stage === STAGE_GROWING) {
      const r = (mature ? 12.5 : 7) * u;
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.ellipse(x, y - r * 0.6, r * 1.1, r * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = crop.fruitDark;
      ctx.lineWidth = 2 * u;
      for (const off of [-0.55, -0.2, 0.2, 0.55]) {
        ctx.beginPath();
        ctx.moveTo(x + off * r * 1.4, y - r * 1.3);
        ctx.quadraticCurveTo(x + off * r * 1.7, y - r * 0.6, x + off * r * 1.4, y + r * 0.12);
        ctx.stroke();
      }
    }
  }
}

function drawCaterpillar(ctx, x, y, time) {
  const wig = Math.sin(time * 6) * 1.5;
  ctx.fillStyle = '#8bc34a';
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.arc(x + i * 6 - 9, y + (i % 2 ? wig : -wig) * 0.4, 4.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#33691e';
  ctx.beginPath();
  ctx.arc(x + 11, y - 1, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#33691e';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + 12, y - 4);
  ctx.lineTo(x + 15, y - 8);
  ctx.moveTo(x + 10, y - 4);
  ctx.lineTo(x + 11, y - 9);
  ctx.stroke();
}

function drawWateringCan(ctx, x, y, tilt, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(s, s);
  ctx.fillStyle = '#2f7fb8';
  roundRect(ctx, -9, -8, 18, 15, 3);
  ctx.fill();
  ctx.fillStyle = '#57a8d8';
  roundRect(ctx, -9, -8, 18, 5, 3);
  ctx.fill();
  ctx.strokeStyle = '#2f7fb8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(9, -2);
  ctx.lineTo(19, 3);
  ctx.stroke();
  ctx.fillStyle = '#2f7fb8';
  ctx.beginPath();
  ctx.arc(20, 4, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1f5d8a';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(-2, -11, 6, Math.PI, 0);
  ctx.stroke();
  ctx.restore();
}

function drawGardener(ctx, g, tool, time) {
  const walking = Math.hypot(g.tx - g.x, g.ty - g.y) > 4;
  const bob = walking ? Math.abs(Math.sin(g.walk)) * 2.4 : Math.sin(time * 2) * 0.7;
  const legSwing = walking ? Math.sin(g.walk) * 5 : 0;
  const x = g.x;
  const y = g.y - bob;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(g.face, 1);
  // shadow
  ctx.fillStyle = 'rgba(40,60,20,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 2 + bob, 17, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // legs + boots
  ctx.strokeStyle = '#5b4a8a';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-3, -20);
  ctx.lineTo(-3 + legSwing, -4);
  ctx.moveTo(4, -20);
  ctx.lineTo(4 - legSwing, -4);
  ctx.stroke();
  ctx.fillStyle = '#7a4a21';
  ctx.fillRect(-8 + legSwing, -5, 10, 4);
  ctx.fillRect(0 - legSwing, -5, 10, 4);
  // overalls + shirt
  ctx.fillStyle = '#3d8b7a';
  roundRect(ctx, -9, -38, 19, 20, 4);
  ctx.fill();
  ctx.fillStyle = '#f4a259';
  roundRect(ctx, -10, -50, 21, 14, 5);
  ctx.fill();
  ctx.fillStyle = '#3d8b7a';
  ctx.fillRect(-7, -50, 4, 12);
  ctx.fillRect(4, -50, 4, 12);
  // back arm
  ctx.strokeStyle = '#e8a06a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-8, -46);
  ctx.lineTo(-13, -32 + (walking ? -legSwing * 0.5 : 0));
  ctx.stroke();
  // head, hair, hat
  ctx.fillStyle = '#f2b183';
  ctx.beginPath();
  ctx.arc(1, -58, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a3a1e';
  ctx.beginPath();
  ctx.arc(-6, -64, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2d06b';
  ctx.beginPath();
  ctx.ellipse(1, -65, 14, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(1, -66, 8, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#33402a';
  ctx.beginPath();
  ctx.arc(5, -58, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b06a35';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(4, -54, 3, 0.2, 1.6);
  ctx.stroke();
  // front arm + held item
  const watering = g.action && g.action.kind === 'water';
  ctx.strokeStyle = '#e8a06a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(9, -46);
  ctx.lineTo(17, -34);
  ctx.stroke();
  if (tool === TOOL_WATER) {
    drawWateringCan(ctx, 22, -30, watering ? 0.55 : 0.08, 1.05);
  } else if (tool === TOOL_PLANT) {
    ctx.fillStyle = '#b07a3f';
    roundRect(ctx, 15, -34, 13, 11, 3);
    ctx.fill();
    ctx.fillStyle = '#8a5a24';
    ctx.fillRect(15, -34, 13, 3);
    ctx.fillStyle = '#e8dcc0';
    ctx.beginPath();
    ctx.arc(20, -29, 1.8, 0, Math.PI * 2);
    ctx.arc(24, -27, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (tool === TOOL_HARVEST) {
    ctx.strokeStyle = '#8a5a24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(14, -26);
    ctx.lineTo(30, -26);
    ctx.lineTo(27, -16);
    ctx.lineTo(17, -16);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(22, -27, 7, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#e23b3b';
    ctx.beginPath();
    ctx.arc(20, -27, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f07f2e';
    ctx.beginPath();
    ctx.arc(25, -27, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#8a5a24';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(15, -38);
    ctx.lineTo(24, -22);
    ctx.stroke();
    ctx.fillStyle = '#9aa5ad';
    ctx.beginPath();
    ctx.moveTo(24, -22);
    ctx.lineTo(30, -14);
    ctx.lineTo(22, -13);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawFace(ctx, x, y, r, variant) {
  const skins = ['#f2b183', '#c68642', '#ffdbac', '#8d5524', '#f2b183', '#e0ac69'];
  const hairs = ['#5a3a1e', '#222222', '#b07a3f', '#333333', '#7a2e1d', '#444444'];
  ctx.fillStyle = skins[variant % skins.length];
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hairs[variant % hairs.length];
  ctx.beginPath();
  ctx.arc(x, y - r * 0.35, r * 0.95, Math.PI, 0);
  ctx.fill();
  if (variant % 2 === 0) {
    ctx.beginPath();
    ctx.arc(x - r * 0.7, y - r * 0.6, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#33402a';
  ctx.beginPath();
  ctx.arc(x - r * 0.32, y, r * 0.09, 0, Math.PI * 2);
  ctx.arc(x + r * 0.32, y, r * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b06a35';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x, y + r * 0.25, r * 0.4, 0.3, Math.PI - 0.3);
  ctx.stroke();
}

/** The clickable regions for the current state, shared by painting and input. */
export function layoutButtons(state, screen) {
  const buttons = [];
  if (screen === SCREEN_TITLE) {
    buttons.push({ id: 'start', x: 490, y: 492, w: 300, h: 58 });
    return buttons;
  }
  if (screen === SCREEN_OVER) {
    buttons.push({ id: 'again', x: 490, y: 566, w: 300, h: 56 });
    return buttons;
  }
  if (screen !== SCREEN_PLAY) return buttons;
  for (let i = 0; i < 4; i += 1) {
    buttons.push({ id: 'tool', index: i, x: PANEL_X + 12 + i * 92, y: 96, w: 84, h: 52 });
  }
  for (let i = 0; i < CROPS.length; i += 1) {
    const y = 186 + i * 37;
    buttons.push({ id: 'seed', index: i, x: PANEL_X + 12, y, w: 252, h: 33 });
    buttons.push({ id: 'buy', index: i, x: PANEL_X + 272, y, w: 100, h: 33 });
  }
  buttons.push({ id: 'sellall', x: PANEL_X + 272, y: 420, w: 100, h: 30 });
  for (let i = 0; i < CROPS.length; i += 1) {
    buttons.push({ id: 'sell', index: i, x: PANEL_X + 12 + (i % 3) * 86, y: 420 + Math.floor(i / 3) * 34, w: 80, h: 30 });
  }
  state.orders.forEach((order, i) => {
    buttons.push({ id: 'order', index: order.id, x: PANEL_X + 12, y: 508 + i * 44, w: 360, h: 40 });
  });
  buttons.push({ id: 'sleep', x: 1052, y: 656, w: 204, h: 44 });
  buttons.push({ id: 'pause', x: 936, y: 656, w: 104, h: 44 });
  return buttons;
}

function buttonAt(buttons, x, y) {
  for (let i = buttons.length - 1; i >= 0; i -= 1) {
    const b = buttons[i];
    if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) return b;
  }
  return null;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;

  function drawSky(state) {
    const frac = state.dayTime / SEASON.daySeconds;
    const sky = ctx.createLinearGradient(0, 0, 0, 150);
    if (state.weather === WEATHER_RAIN) {
      sky.addColorStop(0, '#7d97ad');
      sky.addColorStop(1, '#c3d4c9');
    } else if (state.weather === WEATHER_CLOUDY) {
      sky.addColorStop(0, '#a8c6de');
      sky.addColorStop(1, '#e3f0dd');
    } else if (state.weather === WEATHER_DROUGHT) {
      sky.addColorStop(0, '#7ec3ee');
      sky.addColorStop(1, '#f7e8b8');
    } else {
      sky.addColorStop(0, PALETTE.skyTop);
      sky.addColorStop(1, PALETTE.skyBottom);
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, 150);
    // sun arc
    const sunX = 90 + frac * 700;
    const sunY = 118 - Math.sin(frac * Math.PI) * 62;
    if (state.weather !== WEATHER_RAIN) weatherGlyph(ctx, WEATHER_SUNNY, sunX, sunY, 17);
    // clouds
    ctx.fillStyle = state.weather === WEATHER_RAIN ? 'rgba(120,140,160,0.9)' : 'rgba(255,255,255,0.92)';
    const drift = (state.time * 7) % 1400;
    for (const [cx, cy, s] of [[180, 52, 1], [520, 36, 0.75], [760, 62, 1.15], [1050, 44, 0.85]]) {
      const x = ((cx + drift * s) % 1400) - 60;
      ctx.beginPath();
      ctx.arc(x, cy, 20 * s, 0, Math.PI * 2);
      ctx.arc(x + 22 * s, cy - 6 * s, 25 * s, 0, Math.PI * 2);
      ctx.arc(x + 46 * s, cy, 18 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    // hills + fence
    ctx.fillStyle = '#a5d68a';
    ctx.beginPath();
    ctx.ellipse(220, 158, 330, 46, 0, Math.PI, 0);
    ctx.ellipse(760, 160, 380, 52, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#c9e8a8';
    ctx.fillRect(0, 128, 856, 22);
    ctx.fillStyle = PALETTE.wood;
    for (let x = 8; x < 856; x += 42) ctx.fillRect(x, 108, 9, 30);
    ctx.fillRect(0, 114, 856, 5);
    ctx.fillRect(0, 126, 856, 5);
    // trees
    for (const [tx, ty, s] of [[36, 108, 1], [824, 104, 0.85]]) {
      ctx.fillStyle = '#7a4a21';
      ctx.fillRect(tx - 4 * s, ty - 26 * s, 8 * s, 28 * s);
      ctx.fillStyle = '#4e9e3f';
      ctx.beginPath();
      ctx.arc(tx, ty - 44 * s, 24 * s, 0, Math.PI * 2);
      ctx.arc(tx - 18 * s, ty - 30 * s, 17 * s, 0, Math.PI * 2);
      ctx.arc(tx + 18 * s, ty - 30 * s, 17 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e23b3b';
      for (const [ax, ay] of [[-12, -40], [8, -52], [14, -32], [-4, -28]]) {
        ctx.beginPath();
        ctx.arc(tx + ax * s, ty + ay * s, 3.2 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawGarden(state, hoverPlot) {
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 150, 856, 496);
    ctx.fillStyle = PALETTE.grassDark;
    for (let i = 0; i < 46; i += 1) {
      const gx = (i * 173) % 840 + 8;
      const gy = 158 + ((i * 97) % 470);
      ctx.fillRect(gx, gy, 3, 8);
      ctx.fillRect(gx + 5, gy + 2, 3, 6);
    }
    // flower border along the bottom
    const petalColours = ['#ef6aa5', '#f6c945', '#ffffff', '#b39ddb', '#ff8a65'];
    for (let i = 0; i < 26; i += 1) {
      const fx = 18 + i * 33;
      const fy = 636 + (i % 2) * 6;
      ctx.fillStyle = petalColours[i % petalColours.length];
      for (let p = 0; p < 5; p += 1) {
        const a = (p / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(a) * 4, fy + Math.sin(a) * 4, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#f2c94c';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // plots
    for (let i = 0; i < state.plots.length; i += 1) {
      const plot = state.plots[i];
      const r = plotRect(i);
      ctx.fillStyle = PALETTE.woodDark;
      roundRect(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 8);
      ctx.fill();
      const wet = plot.moisture;
      ctx.fillStyle = wet > 0.6 ? PALETTE.soilWet : wet > 0.3 ? PALETTE.soil : PALETTE.soilDry;
      roundRect(ctx, r.x, r.y, r.w, r.h, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 2;
      for (let row = 1; row <= 3; row += 1) {
        ctx.beginPath();
        ctx.moveTo(r.x + 8, r.y + row * (r.h / 4));
        ctx.lineTo(r.x + r.w - 8, r.y + row * (r.h / 4));
        ctx.stroke();
      }
      if (plot.crop >= 0) {
        const stage = stageOfPlot(plot);
        if (stage === STAGE_DEAD) {
          ctx.strokeStyle = '#8a7a5a';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(r.x + r.w / 2, r.y + r.h - 18);
          ctx.quadraticCurveTo(r.x + r.w / 2 + 8, r.y + r.h - 42, r.x + r.w / 2 + 16, r.y + r.h - 34);
          ctx.stroke();
          text(ctx, 'wilted — shovel it', r.x + r.w / 2, r.y + 18, 12, '#e8d9b0', 'center', 600);
        } else {
          const crop = CROPS[plot.crop];
          const spots = [[-32, 34], [0, 44], [32, 34], [-16, 66], [17, 66]];
          for (let sIdx = 0; sIdx < spots.length; sIdx += 1) {
            drawPlant(ctx, crop, stage, r.x + r.w / 2 + spots[sIdx][0], r.y + spots[sIdx][1] + 26, 1.18, plot.sway + sIdx * 1.7, state.time);
          }
          // growth bar
          const frac = Math.min(1, plot.growth / crop.grow);
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          roundRect(ctx, r.x + 14, r.y + r.h - 13, r.w - 28, 7, 3);
          ctx.fill();
          ctx.fillStyle = stage === STAGE_MATURE ? '#ffd94d' : '#7ed957';
          roundRect(ctx, r.x + 14, r.y + r.h - 13, (r.w - 28) * frac, 7, 3);
          ctx.fill();
          if (stage === STAGE_MATURE) {
            const pulse = 0.75 + Math.sin(state.time * 5 + i) * 0.25;
            ctx.fillStyle = `rgba(255,217,77,${pulse})`;
            ctx.beginPath();
            ctx.arc(r.x + r.w - 14, r.y + 14, 8, 0, Math.PI * 2);
            ctx.fill();
            text(ctx, '!', r.x + r.w - 14, r.y + 15, 13, '#7a5200', 'center', 900);
          }
          if (plot.moisture <= 0.22 && stage !== STAGE_MATURE) {
            dropIcon(ctx, r.x + 15, r.y + 15, 7, '#ffd94d');
          }
          if (plot.pest) drawCaterpillar(ctx, r.x + r.w / 2 + 14, r.y + 40, state.time);
          if (plot.health < 0.55) {
            ctx.fillStyle = PALETTE.danger;
            roundRect(ctx, r.x + 14, r.y + 8, (r.w - 28) * plot.health, 5, 2);
            ctx.fill();
          }
        }
      } else {
        text(ctx, 'empty bed', r.x + r.w / 2, r.y + r.h / 2, 13, 'rgba(255,240,200,0.55)', 'center', 600);
      }
      if (i === hoverPlot) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        roundRect(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 8);
        ctx.stroke();
      }
    }
  }

  function stageOfPlot(plot) {
    if (plot.crop < 0) return -1;
    if (plot.health <= 0) return STAGE_DEAD;
    const p = plot.growth / CROPS[plot.crop].grow;
    if (p >= 1) return STAGE_MATURE;
    if (p >= 0.72) return STAGE_GROWING;
    if (p >= 0.3) return STAGE_SPROUT;
    return STAGE_SEED;
  }

  function drawTopBar(state) {
    ctx.fillStyle = '#2e4a22';
    ctx.fillRect(0, 0, FIELD.width, 64);
    ctx.fillStyle = '#3c602c';
    ctx.fillRect(0, 60, FIELD.width, 4);
    text(ctx, 'MEKAR', 18, 22, 24, '#ffe9a8', 'left', 900);
    text(ctx, 'A Season in the Garden', 18, 46, 12, '#b9d89a', 'left', 600);
    coinIcon(ctx, 196, 24, 11);
    text(ctx, `${state.coins}`, 214, 24, 22, '#ffffff', 'left', 900);
    text(ctx, `Score ${state.score}`, 196, 48, 13, '#ffe9a8', 'left', 700);
    // season calendar: 14 day cells with each day's weather
    text(ctx, `Day ${state.day} / ${SEASON.days}`, 330, 16, 15, '#ffffff', 'left', 800);
    for (let d = 0; d < SEASON.days; d += 1) {
      const cx = 330 + d * 31;
      const cy = 30;
      ctx.fillStyle = d + 1 === state.day ? '#ffd94d' : d + 1 < state.day ? '#5d7d4a' : '#41603a';
      roundRect(ctx, cx, cy, 27, 27, 5);
      ctx.fill();
      if (d + 1 === state.day) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        roundRect(ctx, cx, cy, 27, 27, 5);
        ctx.stroke();
      }
      weatherGlyph(ctx, state.weatherByDay[d], cx + 13.5, cy + 13.5, 6.5);
      text(ctx, `${d + 1}`, cx + 13.5, cy + 22, 8, d + 1 === state.day ? '#5a4300' : 'rgba(255,255,255,0.75)', 'center', 700);
    }
    weatherGlyph(ctx, state.weather, 806, 24, 11);
    text(ctx, WEATHER_NAMES[state.weather], 806, 48, 12, '#ffffff', 'center', 700);
    // water tank
    dropIcon(ctx, 852, 22, 8);
    ctx.fillStyle = '#24401c';
    roundRect(ctx, 866, 14, 110, 14, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.water;
    roundRect(ctx, 866, 14, 110 * (state.water / 12), 14, 6);
    ctx.fill();
    text(ctx, `Water ${Math.floor(state.water)}/12`, 921, 42, 12, '#cfe8ff', 'center', 700);
    // energy
    text(ctx, 'Energy', 1000, 16, 12, '#ffe9a8', 'left', 700);
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = i * 2 < state.energy ? '#ffd94d' : '#4a5d3a';
      roundRect(ctx, 1000 + i * 11, 26, 8, 14, 3);
      ctx.fill();
    }
    text(ctx, `${state.energy}`, 1000, 50, 12, '#ffffff', 'left', 700);
    // target progress
    text(ctx, `Target ${SEASON.targetCoins}`, 1148, 16, 12, '#ffe9a8', 'left', 700);
    ctx.fillStyle = '#24401c';
    roundRect(ctx, 1148, 26, 116, 12, 6);
    ctx.fill();
    ctx.fillStyle = state.coins >= SEASON.targetCoins ? '#7ed957' : PALETTE.coin;
    roundRect(ctx, 1148, 26, 116 * Math.min(1, state.coins / SEASON.targetCoins), 12, 6);
    ctx.fill();
    text(ctx, state.coins >= SEASON.targetCoins ? 'Reached!' : `${state.coins}/${SEASON.targetCoins}`, 1206, 50, 12, '#ffffff', 'center', 700);
  }

  function drawPanel(state, buttons, hoverButton) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, PANEL_X, 76, PANEL_W, 564, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    roundRect(ctx, PANEL_X, 76, PANEL_W, 564, 12);
    ctx.stroke();

    text(ctx, 'TOOLS', PANEL_X + 14, 86, 13, PALETTE.muted, 'left', 900);
    for (const b of buttons.filter((x) => x.id === 'tool')) {
      const selected = state.tool === b.index;
      ctx.fillStyle = selected ? '#ffe9a8' : '#f3ead2';
      roundRect(ctx, b.x, b.y, b.w, b.h, 8);
      ctx.fill();
      ctx.strokeStyle = selected ? '#c9971c' : '#d9c48f';
      ctx.lineWidth = selected ? 3 : 2;
      roundRect(ctx, b.x, b.y, b.w, b.h, 8);
      ctx.stroke();
      const cx = b.x + b.w / 2;
      if (b.index === TOOL_WATER) drawWateringCan(ctx, cx - 4, b.y + 20, 0.1, 0.95);
      else if (b.index === TOOL_PLANT) {
        ctx.fillStyle = '#b07a3f';
        roundRect(ctx, cx - 10, b.y + 10, 20, 16, 4);
        ctx.fill();
        leaf(ctx, cx, b.y + 10, 12, -0.8, '#3f9e4d');
        leaf(ctx, cx, b.y + 10, 12, Math.PI + 0.8, '#3f9e4d');
      } else if (b.index === TOOL_HARVEST) {
        ctx.strokeStyle = '#8a5a24';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx - 12, b.y + 18);
        ctx.lineTo(cx + 12, b.y + 18);
        ctx.lineTo(cx + 9, b.y + 28);
        ctx.lineTo(cx - 9, b.y + 28);
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = '#e23b3b';
        ctx.beginPath();
        ctx.arc(cx - 4, b.y + 16, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f07f2e';
        ctx.beginPath();
        ctx.arc(cx + 5, b.y + 16, 5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = '#8a5a24';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(cx - 6, b.y + 8);
        ctx.lineTo(cx + 4, b.y + 22);
        ctx.stroke();
        ctx.fillStyle = '#9aa5ad';
        ctx.beginPath();
        ctx.moveTo(cx + 4, b.y + 22);
        ctx.lineTo(cx + 11, b.y + 29);
        ctx.lineTo(cx - 1, b.y + 30);
        ctx.closePath();
        ctx.fill();
      }
      text(ctx, `${TOOL_NAMES[b.index]} ${TOOL_KEYS[b.index]}`, cx, b.y + 42, 11.5, PALETTE.ink, 'center', 800);
    }

    text(ctx, 'SEEDS — click to select, BUY to stock up', PANEL_X + 14, 164, 13, PALETTE.muted, 'left', 900);
    for (let i = 0; i < CROPS.length; i += 1) {
      const crop = CROPS[i];
      const b = buttons.find((x) => x.id === 'seed' && x.index === i);
      const selected = state.seedIndex === i;
      ctx.fillStyle = selected ? '#e8f5d8' : '#fdf6e3';
      roundRect(ctx, b.x, b.y, b.w, b.h, 7);
      ctx.fill();
      ctx.strokeStyle = selected ? '#5da244' : '#e3d3a3';
      ctx.lineWidth = selected ? 3 : 1.6;
      roundRect(ctx, b.x, b.y, b.w, b.h, 7);
      ctx.stroke();
      drawPlant(ctx, crop, STAGE_MATURE, b.x + 22, b.y + 27, 0.62, i * 2.1, state.time);
      text(ctx, crop.name, b.x + 44, b.y + 11, 14, PALETTE.ink, 'left', 900);
      text(ctx, `grows ~${Math.round(crop.grow * 0.8)}s · sells ${crop.sell}`, b.x + 44, b.y + 25, 11, PALETTE.muted, 'left', 600);
      text(ctx, `×${state.seeds[i]}`, b.x + b.w - 10, b.y + 17, 15, state.seeds[i] > 0 ? PALETTE.good : PALETTE.danger, 'right', 900);
      const buy = buttons.find((x) => x.id === 'buy' && x.index === i);
      const afford = state.coins >= crop.seed;
      ctx.fillStyle = afford ? '#7ed957' : '#d8d2c0';
      roundRect(ctx, buy.x, buy.y, buy.w, buy.h, 7);
      ctx.fill();
      text(ctx, `BUY ${crop.seed}`, buy.x + buy.w / 2 - 8, buy.y + buy.h / 2, 13, afford ? '#1e4620' : '#8a8474', 'center', 900);
      coinIcon(ctx, buy.x + buy.w - 16, buy.y + buy.h / 2, 7);
    }

    text(ctx, 'HARVEST — click a crop to sell one', PANEL_X + 14, 410, 13, PALETTE.muted, 'left', 900);
    for (const b of buttons.filter((x) => x.id === 'sell')) {
      const crop = CROPS[b.index];
      const n = state.harvest[b.index];
      ctx.fillStyle = n > 0 ? '#fff3c4' : '#f3ead2';
      roundRect(ctx, b.x, b.y, b.w, b.h, 7);
      ctx.fill();
      ctx.strokeStyle = '#d9c48f';
      ctx.lineWidth = 1.6;
      roundRect(ctx, b.x, b.y, b.w, b.h, 7);
      ctx.stroke();
      drawPlant(ctx, crop, STAGE_MATURE, b.x + 16, b.y + 24, 0.5, b.index * 1.3, state.time);
      text(ctx, `×${n}`, b.x + 34, b.y + 11, 13, PALETTE.ink, 'left', 900);
      text(ctx, `${crop.sell}c`, b.x + 34, b.y + 23, 10.5, PALETTE.muted, 'left', 700);
    }
    const sellAll = buttons.find((x) => x.id === 'sellall');
    const anyHarvest = state.harvest.some((n) => n > 0);
    ctx.fillStyle = anyHarvest ? PALETTE.coin : '#d8d2c0';
    roundRect(ctx, sellAll.x, sellAll.y, sellAll.w, sellAll.h, 7);
    ctx.fill();
    text(ctx, 'SELL ALL', sellAll.x + sellAll.w / 2, sellAll.y + sellAll.h / 2, 13, anyHarvest ? '#5a4300' : '#8a8474', 'center', 900);

    text(ctx, 'ORDERS — deliver for bonus coins', PANEL_X + 14, 496, 13, PALETTE.muted, 'left', 900);
    if (state.orders.length === 0) {
      text(ctx, 'No orders yet — customers will come…', PANEL_X + 192, 540, 13, PALETTE.muted, 'center', 600);
    }
    for (const b of buttons.filter((x) => x.id === 'order')) {
      const order = state.orders.find((o) => o.id === b.index);
      if (!order) continue;
      const crop = CROPS[order.crop];
      const ready = state.harvest[order.crop] >= order.qty;
      ctx.fillStyle = ready ? '#e8f5d8' : '#fdf6e3';
      roundRect(ctx, b.x, b.y, b.w, b.h, 8);
      ctx.fill();
      ctx.strokeStyle = ready ? '#5da244' : '#e3d3a3';
      ctx.lineWidth = ready ? 3 : 1.6;
      roundRect(ctx, b.x, b.y, b.w, b.h, 8);
      ctx.stroke();
      drawFace(ctx, b.x + 22, b.y + 20, 14, order.face);
      text(ctx, order.customer, b.x + 44, b.y + 12, 13, PALETTE.ink, 'left', 900);
      text(ctx, `wants ${order.qty} × ${crop.name}`, b.x + 44, b.y + 27, 11.5, PALETTE.muted, 'left', 700);
      drawPlant(ctx, crop, STAGE_MATURE, b.x + 196, b.y + 32, 0.55, order.face, state.time);
      text(ctx, `have ${state.harvest[order.crop]}/${order.qty}`, b.x + 216, b.y + 12, 11.5, ready ? PALETTE.good : PALETTE.danger, 'left', 800);
      coinIcon(ctx, b.x + 282, b.y + 12, 7);
      text(ctx, `${order.reward}`, b.x + 294, b.y + 12, 14, PALETTE.ink, 'left', 900);
      const frac = Math.max(0, order.secondsLeft / order.secondsTotal);
      ctx.fillStyle = '#e8dcc0';
      roundRect(ctx, b.x + 216, b.y + 24, 132, 7, 3);
      ctx.fill();
      ctx.fillStyle = frac > 0.35 ? '#7ed957' : PALETTE.danger;
      roundRect(ctx, b.x + 216, b.y + 24, 132 * frac, 7, 3);
      ctx.fill();
      if (ready) text(ctx, 'DELIVER →', b.x + b.w - 8, b.y + 33, 11, PALETTE.good, 'right', 900);
    }

    if (hoverButton) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      roundRect(ctx, hoverButton.x - 1, hoverButton.y - 1, hoverButton.w + 2, hoverButton.h + 2, 8);
      ctx.stroke();
    }
  }

  function drawBottomBar(state, buttons) {
    ctx.fillStyle = '#2e4a22';
    ctx.fillRect(0, 648, FIELD.width, 72);
    const toolHints = [
      `Planting ${CROPS[state.seedIndex].name} seeds — click an empty bed (keys 1–6 pick a seed, B buys)`,
      'Watering can in hand — click a dry bed; dark soil is wet, pale soil is thirsty',
      'Harvest basket ready — click a glowing crop, or click any ripe crop with any tool',
      'Shovel — click a bed to clear it (wilted crops must go before replanting)',
    ];
    text(ctx, toolHints[state.tool], 18, 670, 14.5, '#eaf5da', 'left', 700);
    text(ctx, 'Click beds to work · Q/W/E/R tools · P pause · M mute · squash caterpillars by clicking them', 18, 694, 12, '#a9c98d', 'left', 600);
    // day progress
    const frac = state.dayTime / SEASON.daySeconds;
    ctx.fillStyle = '#24401c';
    roundRect(ctx, 640, 662, 280, 12, 6);
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    roundRect(ctx, 640, 662, 280 * frac, 12, 6);
    ctx.fill();
    text(ctx, `Day ${state.day} daylight`, 780, 690, 11.5, '#cfe8b8', 'center', 700);
    for (const b of buttons.filter((x) => x.id === 'sleep' || x.id === 'pause')) {
      ctx.fillStyle = b.id === 'sleep' ? '#f2c94c' : '#41603a';
      roundRect(ctx, b.x, b.y, b.w, b.h, 9);
      ctx.fill();
      text(ctx, b.id === 'sleep' ? 'Sleep → Next Day' : 'Pause  P', b.x + b.w / 2, b.y + b.h / 2, 15, b.id === 'sleep' ? '#5a4300' : '#ffffff', 'center', 900);
    }
  }

  function drawWeatherFx(state) {
    if (state.weather === WEATHER_RAIN) {
      ctx.strokeStyle = 'rgba(120,180,230,0.55)';
      ctx.lineWidth = 2;
      const t = state.time * 420;
      for (let i = 0; i < 90; i += 1) {
        const x = (i * 149 + t * 0.35) % 1300;
        const y = (i * 211 + t) % 660;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 4, y + 16);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(70,100,140,0.12)';
      ctx.fillRect(0, 64, FIELD.width, 584);
    } else if (state.weather === WEATHER_DROUGHT) {
      ctx.fillStyle = 'rgba(255,180,60,0.10)';
      ctx.fillRect(0, 64, FIELD.width, 584);
    }
    // dusk tint as the day runs out
    const frac = state.dayTime / SEASON.daySeconds;
    if (frac > 0.78) {
      ctx.fillStyle = `rgba(60,40,90,${(frac - 0.78) * 1.1})`;
      ctx.fillRect(0, 64, FIELD.width, 584);
    }
  }

  function drawButterflies(state) {
    const colours = ['#ef6aa5', '#f6c945', '#7e57c2'];
    for (const b of state.butterflies) {
      const flap = Math.sin(state.time * 14 + b.hue * 3) * 0.7;
      ctx.fillStyle = colours[b.hue % colours.length];
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(Math.sin(b.t * 0.7) * 0.3);
      ctx.beginPath();
      ctx.ellipse(-5, 0, 6, 4 - Math.abs(flap) * 2, -flap, 0, Math.PI * 2);
      ctx.ellipse(5, 0, 6, 4 - Math.abs(flap) * 2, flap, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#33402a';
      ctx.fillRect(-1, -4, 2, 8);
      ctx.restore();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      const age = (state.time - p.born) / p.life;
      ctx.globalAlpha = Math.max(0, 1 - age);
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of state.floaters) {
      const age = state.time - f.born;
      ctx.globalAlpha = Math.max(0, 1 - age / 1.5);
      text(ctx, f.text, f.x, f.y - age * 26, 16, f.colour, 'center', 900);
    }
    ctx.globalAlpha = 1;
  }

  function drawBanner(state) {
    if (!state.banner) return;
    const age = state.banner.until - state.time;
    ctx.fillStyle = 'rgba(46,74,34,0.92)';
    roundRect(ctx, 250, 84, 356, 62, 12);
    ctx.fill();
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 2.5;
    roundRect(ctx, 250, 84, 356, 62, 12);
    ctx.stroke();
    text(ctx, state.banner.text, 428, 106, 21, '#ffe9a8', 'center', 900);
    if (state.banner.sub) text(ctx, state.banner.sub, 428, 130, 13, '#eaf5da', 'center', 600);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(30,50,20,0.45)';
    ctx.fillRect(0, 64, FIELD.width, 584);
    ctx.fillStyle = 'rgba(255,248,231,0.97)';
    roundRect(ctx, 300, 120, 680, 440, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 4;
    roundRect(ctx, 300, 120, 680, 440, 18);
    ctx.stroke();
    text(ctx, 'MEKAR', 640, 176, 62, '#3c602c', 'center', 900);
    text(ctx, 'A Season in the Garden', 640, 222, 24, '#7a9a4a', 'center', 800);
    text(ctx, `Fourteen days. Twenty-four beds. One very thirsty garden.`, 640, 262, 16, PALETTE.ink, 'center', 700);
    text(ctx, `Grow crops, fill orders, and finish the season with ${SEASON.targetCoins} coins.`, 640, 286, 16, PALETTE.ink, 'center', 700);
    const lines = [
      'Click a bed to plant, water and harvest — Sari walks over and does the work.',
      'Buy seeds in the panel (keys 1–6 select, B buys). Dark soil is wet; pale soil is thirsty.',
      'Rain waters everything. Drought dries beds fast. Squash caterpillars before they eat.',
      'Deliver customer orders for bonus coins, sell the rest at the harvest stall.',
      'Tools: Q plant · W water · E harvest · R shovel · P pause · M mute',
    ];
    lines.forEach((line, i) => text(ctx, line, 640, 322 + i * 26, 14.5, '#55663f', 'center', 600));
    const buttons = layoutButtons(state, SCREEN_TITLE);
    const b = buttons[0];
    ctx.fillStyle = '#5da244';
    roundRect(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    text(ctx, 'Start the Season  ▶', b.x + b.w / 2, b.y + b.h / 2, 22, '#ffffff', 'center', 900);
    if (best > 0) text(ctx, `Best score so far: ${best}`, 640, 584, 14, PALETTE.muted, 'center', 700);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(30,50,20,0.5)';
    ctx.fillRect(0, 64, FIELD.width, 584);
    ctx.fillStyle = 'rgba(255,248,231,0.98)';
    roundRect(ctx, 320, 130, 640, 500, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 4;
    roundRect(ctx, 320, 130, 640, 500, 18);
    ctx.stroke();
    text(ctx, state.won ? 'A Bountiful Season!' : 'The Season Ends', 640, 182, 38, state.won ? '#3c602c' : '#7a5a2e', 'center', 900);
    const stars = state.score >= STAR_THRESHOLDS[2] ? 3 : state.score >= STAR_THRESHOLDS[1] ? 2 : state.score >= STAR_THRESHOLDS[0] ? 1 : 0;
    for (let i = 0; i < 3; i += 1) {
      const sx = 580 + i * 60;
      const sy = 236;
      ctx.fillStyle = i < stars ? '#f2c94c' : '#d8d2c0';
      ctx.beginPath();
      for (let p = 0; p < 10; p += 1) {
        const a = -Math.PI / 2 + (p / 10) * Math.PI * 2;
        const r = p % 2 === 0 ? 22 : 9;
        const px = sx + Math.cos(a) * r;
        const py = sy + Math.sin(a) * r;
        if (p === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#c9971c';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    text(ctx, `Final score  ${state.score}`, 640, 292, 28, PALETTE.ink, 'center', 900);
    text(ctx, state.won ? `You reached the ${SEASON.targetCoins}-coin target — the village feasts tonight!` : `The ${SEASON.targetCoins}-coin target slipped away this season. The beds will wait for spring.`, 640, 324, 15, '#55663f', 'center', 600);
    const rows = [
      ['Coins in hand', `${state.coins}`],
      ['Coins earned all season', `${state.stats.coinsEarned}`],
      ['Crops harvested', `${state.stats.harvested}`],
      ['Orders delivered', `${state.stats.ordersDone}`],
      ['Orders missed', `${state.stats.ordersMissed}`],
      ['Caterpillars squashed', `${state.stats.pestsSquashed}`],
    ];
    rows.forEach(([label, value], i) => {
      const y = 362 + i * 30;
      text(ctx, label, 430, y, 15, PALETTE.muted, 'left', 700);
      text(ctx, value, 850, y, 16, PALETTE.ink, 'right', 900);
    });
    if (best > 0) text(ctx, `Best score: ${Math.max(best, state.score)}`, 640, 548, 14, PALETTE.muted, 'center', 700);
    const b = layoutButtons(state, SCREEN_OVER)[0];
    ctx.fillStyle = '#5da244';
    roundRect(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    text(ctx, 'Play Another Season  ↻', b.x + b.w / 2, b.y + b.h / 2, 20, '#ffffff', 'center', 900);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(30,50,20,0.55)';
    ctx.fillRect(0, 64, FIELD.width, 584);
    ctx.fillStyle = 'rgba(255,248,231,0.97)';
    roundRect(ctx, 440, 260, 400, 190, 16);
    ctx.fill();
    text(ctx, 'Paused', 640, 316, 36, '#3c602c', 'center', 900);
    text(ctx, 'The garden holds its breath…', 640, 356, 15, PALETTE.muted, 'center', 600);
    text(ctx, 'Press P or click to keep growing', 640, 396, 15, PALETTE.ink, 'center', 800);
  }

  return {
    draw(state, screen, ui) {
      const inputButtons = layoutButtons(state, screen === SCREEN_PAUSED ? SCREEN_PLAY : screen);
      const panelButtons = layoutButtons(state, SCREEN_PLAY);
      drawSky(state);
      drawGarden(state, ui ? ui.hoverPlot : -1);
      drawGardener(ctx, state.gardener, state.tool, state.time);
      drawButterflies(state);
      drawParticles(state);
      drawTopBar(state);
      drawPanel(state, panelButtons, ui ? ui.hoverButton : null);
      drawBottomBar(state, panelButtons);
      drawWeatherFx(state);
      if (screen === SCREEN_PLAY) drawBanner(state);
      if (screen === SCREEN_TITLE) drawTitle(state, ui ? ui.best : 0);
      if (screen === SCREEN_PAUSED) drawPaused();
      if (screen === SCREEN_OVER) drawOver(state, ui ? ui.best : 0);
      return inputButtons;
    },
    buttonAt,
  };
}
