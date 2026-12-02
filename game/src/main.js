// Boot, input and the one loop for MEKAR. The world advances in fixed 1/60 s
// steps; the renderer paints what is there. Screens: title, play, paused, over.
//
// ?seed=N fixes the garden's luck. ?shot=cover|action|rain|end (with &seed=N)
// stages that scene through the real rules, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, CROPS, FIELD, STEP, TOOL_HARVEST, TOOL_PLANT, TOOL_SHOVEL, TOOL_WATER } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_COIN, EVENT_DAY, EVENT_DENIED, EVENT_HARVEST, EVENT_ORDER_DONE,
  EVENT_ORDER_NEW, EVENT_PEST, EVENT_PEST_GONE, EVENT_PLANT, EVENT_SEASON_END, EVENT_WATER, plotAt,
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
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, { hoverPlot: -1, hoverButton: null, best: scene.best });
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
    announce(`Season started. Day 1 of 14. Reach 400 coins by the last sunset.`);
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
    if (events & EVENT_HARVEST) audio.harvest();
    if (events & EVENT_COIN) audio.coin();
    if (events & EVENT_ORDER_DONE) audio.order();
    if (events & EVENT_ORDER_NEW) {
      audio.click();
      const order = world.state.orders[world.state.orders.length - 1];
      if (order) announce(`New order: ${order.customer} wants ${order.qty} ${CROPS[order.crop].name}.`);
    }
    if (events & EVENT_PEST) {
      audio.pest();
      announce('A caterpillar is eating a crop! Click it to squash it.');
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
    if (screen === SCREEN_TITLE) {
      if (button && button.id === 'start') {
        audio.click();
        startGame();
      }
      return;
    }
    if (screen === SCREEN_OVER) {
      if (button && button.id === 'again') {
        audio.click();
        startGame();
      }
      return;
    }
    if (screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      return;
    }
    if (button) {
      if (button.id === 'tool') {
        world.state.tool = button.index;
        audio.click();
      } else if (button.id === 'seed') {
        world.state.seedIndex = button.index;
        world.state.tool = TOOL_PLANT;
        audio.click();
      } else if (button.id === 'buy') {
        handleEvents(world.buySeed(button.index, event.shiftKey ? 5 : 1));
      } else if (button.id === 'sell') {
        handleEvents(world.sellHarvest(button.index, event.shiftKey));
      } else if (button.id === 'sellall') {
        handleEvents(world.sellAll());
      } else if (button.id === 'order') {
        handleEvents(world.deliverOrder(button.index));
      } else if (button.id === 'sleep') {
        audio.click();
        handleEvents(world.nextDay());
        if (world.state.over) endGame();
      } else if (button.id === 'pause') {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      }
      return;
    }
    const plot = plotAt(p.x, p.y);
    if (plot >= 0) handleEvents(world.workPlot(plot));
  });

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (key === ' ' || key.startsWith('arrow')) event.preventDefault();
    audio.unlock();
    if (key === 'm') {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
      return;
    }
    if (screen === SCREEN_TITLE && (key === 'enter' || key === ' ')) {
      startGame();
      return;
    }
    if (screen === SCREEN_OVER && (key === 'enter' || key === 'r')) {
      startGame();
      return;
    }
    if (key === 'p' || key === 'escape') {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (key >= '1' && key <= '6') {
      world.state.seedIndex = Number(key) - 1;
      world.state.tool = TOOL_PLANT;
      audio.click();
    } else if (key === 'q') world.state.tool = TOOL_PLANT;
    else if (key === 'w') world.state.tool = TOOL_WATER;
    else if (key === 'e') world.state.tool = TOOL_HARVEST;
    else if (key === 'r') world.state.tool = TOOL_SHOVEL;
    else if (key === 'b') handleEvents(world.buySeed(world.state.seedIndex, event.shiftKey ? 5 : 1));
    else if (key === 's') handleEvents(world.sellAll());
    else if (key === ' ') {
      handleEvents(world.nextDay());
      if (world.state.over) endGame();
    }
  });

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        handleEvents(world.step(STEP));
        accumulator -= STEP;
      }
      if (world.state.over && screen === SCREEN_PLAY) endGame();
    } else {
      accumulator = 0;
      if (screen === SCREEN_TITLE) {
        // Behind the title, the garden idles: butterflies drift, crops sway.
        world.step(STEP * 0.25);
      }
    }
    lastButtons = renderer.draw(world.state, screen, { hoverPlot, hoverButton, best });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A handle for automated playtests; harmless in normal play.
  window.__game = {
    get world() { return world; },
    get screen() { return screen; },
    start: startGame,
  };

  announce('MEKAR. Press Enter or click Start to begin the season.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
