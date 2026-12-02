// The screenshot scenes behind ?shot=cover|action|rain|end. Each one plays the
// real rules forward — planting, watering, harvesting, ordering — with the
// staging hooks in world.js, so every frame is a garden the game itself grew
// and the same seed always gives the same frame.

import { STEP, TOOL_HARVEST, TOOL_WATER, WEATHER_RAIN, WEATHER_SUNNY } from './config.js';
import { plotRect } from './world.js';

function run(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) world.step(STEP);
}

/** Fill the beds with a living mix: ripe, growing, sprouting and just-sown. */
function lushGarden(world, variant) {
  const s = world.stage;
  // crop index: 0 carrot, 1 tomato, 2 sunflower, 3 berry, 4 pumpkin, 5 melon
  const plan = variant === 'rain'
    ? [
      [2, 1, 0.95], [1, 0.85, 0.9], [4, 0.8, 0.92], [0, 1, 0.88], [3, 0.6, 0.9], [5, 0.45, 0.9],
      [1, 1, 0.9], [2, 0.75, 0.85], [0, 0.5, 0.9], [4, 1, 0.9], [3, 0.9, 0.88], [1, 0.35, 0.85],
      [5, 0.7, 0.9], [0, 0.2, 0.9], [3, 1, 0.9], [2, 0.5, 0.85], [1, 0.65, 0.9], [4, 0.3, 0.88],
      [0, 0.85, 0.9], [5, 1, 0.9], [2, 0.25, 0.85], [3, 0.4, 0.9], [1, 0.12, 0.9], [0, 0.6, 0.88],
    ]
    : [
      [2, 1, 0.8], [1, 0.8, 0.65], [4, 0.75, 0.7], [0, 1, 0.75], [3, 0.55, 0.6], [5, 0.4, 0.7],
      [1, 1, 0.7], [2, 0.7, 0.55], [0, 0.45, 0.65], [4, 1, 0.8], [3, 0.85, 0.5], [1, 0.3, 0.6],
      [5, 0.65, 0.7], [0, 0.15, 0.8], [3, 1, 0.75], [2, 0.45, 0.6], [1, 0.6, 0.45], [4, 0.25, 0.7],
      [0, 0.8, 0.65], [5, 1, 0.8], [2, 0.2, 0.75], [3, 0.35, 0.6], [1, 0.1, 0.7], [0, 0.55, 0.5],
    ];
  plan.forEach(([crop, frac, moisture], i) => s.plantDirect(i, crop, frac, moisture));
}

function stockUp(world, coins) {
  const s = world.stage;
  s.setCoins(coins);
  s.give(0, 5, 3);
  s.give(1, 4, 4);
  s.give(2, 3, 1);
  s.give(3, 2, 2);
  s.give(4, 2, 1);
  s.give(5, 1, 0);
}

export function stageShot(name, world) {
  const s = world.stage;
  if (name === 'action') {
    s.setDay(4, WEATHER_SUNNY);
    lushGarden(world, 'sunny');
    stockUp(world, 173);
    s.addOrder(1, 3, 'Nadia', 0, 74); // ready: 4 tomatoes in the basket
    s.addOrder(4, 2, 'Bima', 1, 118);
    // A real harvest: Sari walks to the ripe sunflowers and picks them.
    const target = 0;
    const r = plotRect(target);
    s.moveGardener(r.x + r.w / 2, r.y + r.h - 6, TOOL_HARVEST);
    world.state.tool = TOOL_HARVEST;
    world.workPlot(target);
    run(world, 0.55);
    // Then she waters the thirsty tomatoes beside her.
    s.moveGardener(plotRect(5).x + 64, plotRect(5).y + plotRect(5).h - 6, TOOL_WATER);
    s.waterBurst(5);
    run(world, 0.12);
    return { screen: 1, best: 0 };
  }
  if (name === 'rain') {
    s.setDay(9, WEATHER_RAIN);
    lushGarden(world, 'rain');
    stockUp(world, 318);
    s.setPest(8);
    s.addOrder(3, 4, 'Rara', 2, 26); // nearly out of time — red timer
    world.state.orders[0].secondsTotal = 120;
    s.addOrder(0, 3, 'Dimas', 3, 96);
    const r = plotRect(14);
    s.moveGardener(r.x + r.w / 2, r.y + r.h - 6, TOOL_WATER);
    run(world, 1.4);
    return { screen: 1, best: 0 };
  }
  if (name === 'end') {
    s.setDay(14, WEATHER_SUNNY);
    lushGarden(world, 'sunny');
    stockUp(world, 512);
    run(world, 0.4);
    s.finishSeason(512, 86, 11);
    return { screen: 3, best: 512 };
  }
  // cover: a bright day-6 garden in full swing
  s.setDay(6, WEATHER_SUNNY);
  lushGarden(world, 'sunny');
  stockUp(world, 268);
  s.setPest(17);
  s.addOrder(1, 3, 'Nadia', 0, 82);
  s.addOrder(2, 2, 'Putri', 4, 121);
  // Sari waters the thirsty tomatoes in the third row (plot 16, still growing).
  const r = plotRect(16);
  s.moveGardener(r.x + r.w / 2, r.y + r.h - 6, TOOL_WATER);
  world.state.tool = TOOL_WATER;
  world.workPlot(16);
  run(world, 0.5);
  s.waterBurst(16);
  run(world, 0.1);
  return { screen: 1, best: 0 };
}
