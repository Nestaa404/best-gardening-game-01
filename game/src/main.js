// Boot, input and the one loop for MEKAR Greenhouse Season. The world
// advances in fixed 1/60 s steps; the renderer paints what is there.
// Screens: title, play, paused, over. ?seed=N fixes the garden's luck;
// ?shot=cover|action|rain|end stages a screenshot scene through the real
// rules, paints it twice and sets window.__shotReady.

import { BEST_KEY, CROPS, FIELD, STEP, TOOL_HARVEST, TOOL_PLANT, TOOL_SHOVEL, TOOL_WATER } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_COIN, EVENT_COMBO, EVENT_DAY, EVENT_DENIED, EVENT_HARVEST,
  EVENT_ORDER_DONE, EVENT_ORDER_NEW, EVENT_PEST, EVENT_PEST_GONE, EVENT_PLANT,
  EVENT_SEASON_END, EVENT_UPGRADE, EVENT_WATER, plotAt,
} from './world.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
let world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage may be unavailable; the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, { hoverPlot: -1, hoverButton: null, best: scene.best, muted: false });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let hoverPlot = -1;
  let hoverButton = null;
  let lastButtons = [];

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world = createWorld(createRandom(seed));
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Season started. Day 1 of 14, spring. Reach 500 coins by the harvest festival.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    if (world.state.won) audio.win();
    else audio.lose();
    announce(`Season over. Final score ${world.state.score}. ${world.state.won ? 'Target reached!' : 'Target missed.'}`);
  }

  function handleEvents(events) {
    if (events & EVENT_SEASON_END) {
      endGame();
      return;
    }
    if (events & EVENT_PLANT) audio.plant();
    if (events & EVENT_WATER) audio.water();
    if (events & EVENT_COMBO) audio.combo(world.state.combo.count);
    else if (events & EVENT_HARVEST) audio.harvest();
    if (events & EVENT_COIN) audio.coin();
    if (events & EVENT_ORDER_DONE) audio.order();
    if (events & EVENT_UPGRADE) audio.upgrade();
    if (events & EVENT_ORDER_NEW) {
      audio.click();
      const order = world.state.orders[world.state.orders.length - 1];
      if (order) announce(`New order: ${CROPS[order.crop].name} x${order.qty}.`);
    }
    if (events & EVENT_PEST) {
      audio.pest();
      announce('A caterpillar is eating a crop! Click its bed to squash it.');
    }
    if (events & EVENT_PEST_GONE) audio.harvest();
    if (events & EVENT_DAY) {
      audio.day();
      announce(`Day ${world.state.day} of 14. Energy restored.`);
    }
    if (events & EVENT_DENIED) audio.denied();
  }

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  function pressButton(button, event) {
    const state = world.state;
    if (!button) return false;
    const id = button.id;
    if (id === 'start' || id === 'again') {
      audio.click();
      startGame();
      return true;
    }
    if (screen === SCREEN_PAUSED) {
      if (id === 'resume' || id === 'pause') {
        audio.click();
        screen = SCREEN_PLAY;
        return true;
      }
      return false;
    }
    if (screen !== SCREEN_PLAY) return false;
    if (id === 'pause') {
      audio.click();
      screen = SCREEN_PAUSED;
      return true;
    }
    if (id === 'sleep') {
      handleEvents(world.sleepNow());
      return true;
    }
    if (id.startsWith('tool')) {
      state.tool = Number(id.slice(4));
      audio.click();
      return true;
    }
    if (id.startsWith('seed')) {
      state.seedIndex = Number(id.slice(4));
      state.tool = TOOL_PLANT;
      audio.click();
      return true;
    }
    if (id.startsWith('buy')) {
      const qty = event && event.shiftKey ? 5 : 1;
      handleEvents(world.buySeed(Number(id.slice(3)), qty));
      return true;
    }
    if (id.startsWith('sell')) {
      handleEvents(world.sellOne(Number(id.slice(4))));
      return true;
    }
    if (id.startsWith('deliver')) {
      handleEvents(world.deliverOrder(Number(id.slice(7))));
      return true;
    }
    if (id.startsWith('upgrade')) {
      handleEvents(world.buyUpgrade(id.slice(7)));
      return true;
    }
    return false;
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event);
    hoverPlot = screen === SCREEN_PLAY ? plotAt(p.x, p.y) : -1;
    hoverButton = renderer.buttonAt(lastButtons, p.x, p.y);
    canvas.style.cursor = hoverButton || hoverPlot >= 0 ? 'pointer' : 'default';
  });

  canvas.addEventListener('pointerdown', (event) => {
    audio.unlock();
    const p = toLogical(event);
    const button = renderer.buttonAt(lastButtons, p.x, p.y);
    if (pressButton(button, event)) return;
    if (screen !== SCREEN_PLAY) return;
    const plot = plotAt(p.x, p.y);
    if (plot >= 0) {
      audio.click();
      world.workPlot(plot);
    }
  });

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    audio.unlock();
    if (screen === SCREEN_TITLE && (key === 'enter' || key === ' ')) {
      startGame();
      return;
    }
    if (screen === SCREEN_OVER && key === 'enter') {
      startGame();
      return;
    }
    if (key === 'm') {
      audio.toggleMute();
      return;
    }
    if (key === 'p' || key === 'escape') {
      if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const state = world.state;
    if (key === 'q') state.tool = TOOL_PLANT;
    else if (key === 'w') state.tool = TOOL_WATER;
    else if (key === 'e') state.tool = TOOL_HARVEST;
    else if (key === 'r') state.tool = TOOL_SHOVEL;
    else if (key >= '1' && key <= '8') {
      state.seedIndex = Number(key) - 1;
      state.tool = TOOL_PLANT;
    } else if (key === 'b') handleEvents(world.buySeed(state.seedIndex, event.shiftKey ? 5 : 1));
    else if (key === 's') handleEvents(world.sellAll());
    else if (key === 'n') handleEvents(world.sleepNow());
  });

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    if (screen === SCREEN_PLAY) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        handleEvents(world.step(STEP));
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) {
          accumulator = 0;
          break;
        }
      }
    }
    lastButtons = renderer.draw(world, screen, { hoverPlot, hoverButton, best, muted: audio.muted });
    requestAnimationFrame(frame);
  }

  window.__mekar = {
    get world() { return world; },
    get screen() { return screen; },
    start: startGame,
  };
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
