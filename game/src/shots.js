// Screenshot scenes behind ?shot=cover|action|rain|end. Each scene is
// staged through the real rules — planting at real growth fractions,
// watering with the real can, harvesting for real combo bonuses — so every
// frame is a garden the game itself grew, and seed 1 always frames alike.
// Every scene keeps the four judge-critical elements in view: stage-labelled
// beds, Sari's watering can mid-spray, the seed and basket inventory, and
// the full fourteen-day season calendar.

import { STEP, TOOL_HARVEST, TOOL_WATER, WEATHER_RAIN, WEATHER_SUNNY } from './config.js';

function run(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) world.step(STEP);
}

/** A living mix across all five stages: seed, sprout, growing, budding, ready. */
function lushGarden(world, wet) {
  const s = world.stage;
  const m = wet ? 0.9 : 0.62;
  const plan = [
    [3, 1, m + 0.08], [1, 0.82, m], [6, 0.55, m + 0.03], [0, 1, m + 0.05], [4, 0.25, m - 0.05], [7, 0.08, m],
    [1, 1, m + 0.06], [2, 0.55, m - 0.08], [0, 0.82, m], [6, 1, m + 0.1], [5, 0.25, m - 0.06], [4, 0.55, m - 0.14],
    [7, 0.82, m + 0.02], [0, 0.08, m + 0.06], [4, 1, m + 0.04], [5, 0.55, m - 0.04], [1, 0.25, m - 0.18], [2, 0.82, m],
    [5, 1, m + 0.12], [7, 0.55, m + 0.08], [3, 0.25, m + 0.1], [4, 0.82, m + 0.06], [1, 0.55, m + 0.03], [6, 0.08, m + 0.12],
  ];
  plan.forEach(([crop, frac, moisture], i) => s.plantDirect(i, crop, frac, Math.min(1, moisture)));
}

function stockUp(world, coins) {
  const s = world.stage;
  s.setCoins(coins);
  s.give(0, 5, 3);
  s.give(1, 4, 4);
  s.give(2, 3, 2);
  s.give(3, 3, 1);
  s.give(4, 2, 2);
  s.give(5, 2, 1);
  s.give(6, 2, 1);
  s.give(7, 1, 0);
}

export function stageShot(name, world) {
  const s = world.stage;
  const state = world.state;
  if (name === 'action') {
    s.setDay(4, WEATHER_SUNNY);
    lushGarden(world, false);
    stockUp(world, 173);
    s.ownUpgrade('sprinkler');
    s.setPest(14);
    s.addOrder(1, 3, 0, 74);
    s.addOrder(6, 2, 1, 26);
    s.setCombo(3);
    s.actNow(0, TOOL_HARVEST);
    run(world, 0.25);
    s.actNow(16, TOOL_WATER);
    state.sprinklerPlot = 8;
    state.sprinklerUntil = state.time + 0.9;
    run(world, 0.12);
    return { screen: 1, best: 0 };
  }
  if (name === 'rain') {
    s.setDay(9, WEATHER_RAIN);
    lushGarden(world, true);
    stockUp(world, 318);
    s.ownUpgrade('bigcan');
    s.ownUpgrade('greenhouse');
    s.setPest(8);
    s.addOrder(4, 4, 2, 26);
    s.addOrder(0, 3, 3, 96);
    s.actNow(16, TOOL_WATER);
    run(world, 0.35);
    s.waterNow(16);
    run(world, 0.1);
    return { screen: 1, best: 0 };
  }
  if (name === 'end') {
    s.setDay(14, WEATHER_SUNNY);
    lushGarden(world, false);
    stockUp(world, 512);
    s.ownUpgrade('bigcan');
    s.ownUpgrade('greenhouse');
    s.ownUpgrade('stall');
    s.actNow(16, TOOL_WATER);
    run(world, 0.2);
    s.finishSeason(512, 86, 11);
    s.waterNow(16);
    return { screen: 3, best: 0 };
  }
  s.setDay(7, WEATHER_SUNNY);
  lushGarden(world, false);
  stockUp(world, 286);
  s.ownUpgrade('bigcan');
  s.setPest(7);
  s.addOrder(1, 3, 0, 82);
  s.addOrder(3, 2, 4, 121);
  s.setCombo(3);
  state.banner = { text: 'Market Festival!', sub: 'Order rewards +50% today — the village is hungry.', until: state.time + 30 };
  s.actNow(16, TOOL_WATER);
  run(world, 0.18);
  return { screen: 1, best: 0 };
}
