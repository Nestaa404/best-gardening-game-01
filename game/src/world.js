// The garden simulation: plots, crops, soil moisture, weather, orders, pests,
// the gardener walking between beds, and the season clock. Pure rules — no drawing.
// Events are returned as a bitmask so the shell can play sounds and announcements.

import {
  BEDS, CROPS, CUSTOMERS, ENERGY_MAX, MOISTURE_RATE, ORDER, PEST, SEASON, START,
  TOOL_HARVEST, TOOL_PLANT, TOOL_SHOVEL, TOOL_WATER, WATER_REFILL_PER_SEC,
  WEATHER_CLOUDY, WEATHER_DROUGHT, WEATHER_NAMES, WEATHER_RAIN, WEATHER_SUNNY,
} from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_COIN = 8;
export const EVENT_ORDER_DONE = 16;
export const EVENT_ORDER_NEW = 32;
export const EVENT_PEST = 64;
export const EVENT_DAY = 128;
export const EVENT_SEASON_END = 256;
export const EVENT_DENIED = 512;
export const EVENT_PEST_GONE = 1024;

export const STAGE_EMPTY = -1;
export const STAGE_SEED = 0;
export const STAGE_SPROUT = 1;
export const STAGE_GROWING = 2;
export const STAGE_MATURE = 3;
export const STAGE_DEAD = 4;

export function plotRect(index) {
  const col = index % BEDS.cols;
  const row = Math.floor(index / BEDS.cols);
  return {
    x: BEDS.x + col * (BEDS.w + BEDS.gap),
    y: BEDS.y + row * (BEDS.h + BEDS.gap),
    w: BEDS.w,
    h: BEDS.h,
    col,
    row,
  };
}

export function plotAt(x, y) {
  for (let i = 0; i < BEDS.cols * BEDS.rows; i += 1) {
    const r = plotRect(i);
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return i;
  }
  return -1;
}

function stageOf(plot) {
  if (plot.crop < 0) return STAGE_EMPTY;
  if (plot.health <= 0) return STAGE_DEAD;
  const p = plot.growth / CROPS[plot.crop].grow;
  if (p >= 1) return STAGE_MATURE;
  if (p >= 0.72) return STAGE_GROWING;
  if (p >= 0.3) return STAGE_SPROUT;
  return STAGE_SEED;
}

export function createWorld(random) {
  const state = {
    time: 0,
    day: 1,
    dayTime: 0, // seconds into the current day
    weather: WEATHER_SUNNY,
    weatherByDay: [],
    coins: START.coins,
    energy: START.energy,
    water: START.water,
    tool: TOOL_PLANT,
    seedIndex: 0,
    seeds: CROPS.map(() => 0),
    harvest: CROPS.map(() => 0),
    plots: [],
    orders: [],
    orderTimer: 8,
    pestTimer: PEST.every,
    gardener: { x: 430, y: 610, tx: 430, ty: 610, face: 1, walk: 0, action: null, actionTimer: 0 },
    particles: [],
    floaters: [],
    butterflies: [],
    banner: null, // { text, sub, until }
    stats: { planted: 0, harvested: 0, sold: 0, ordersDone: 0, ordersMissed: 0, coinsEarned: 0, pestsSquashed: 0 },
    targetAnnounced: false,
    over: false,
    won: false,
    score: 0,
  };
  state.seeds[0] = 6;
  state.seeds[1] = 4;
  for (let i = 0; i < BEDS.cols * BEDS.rows; i += 1) {
    state.plots.push({ crop: -1, growth: 0, moisture: 0.55, health: 1, pest: false, sway: random.range(0, Math.PI * 2) });
  }
  for (let d = 0; d < SEASON.days; d += 1) {
    if (d === 0) state.weatherByDay.push(WEATHER_SUNNY);
    else {
      const roll = random.next();
      state.weatherByDay.push(roll < 0.45 ? WEATHER_SUNNY : roll < 0.7 ? WEATHER_CLOUDY : roll < 0.9 ? WEATHER_RAIN : WEATHER_DROUGHT);
    }
  }
  state.weather = state.weatherByDay[0];
  for (let i = 0; i < 3; i += 1) {
    state.butterflies.push({ x: random.range(80, 800), y: random.range(140, 420), t: random.range(0, 9), hue: i });
  }

  function banner(text, sub, seconds) {
    state.banner = { text, sub: sub || '', until: state.time + seconds };
  }

  function floater(x, y, text, colour) {
    state.floaters.push({ x, y, text, colour, born: state.time });
    if (state.floaters.length > 24) state.floaters.shift();
  }

  function burst(x, y, colour, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = random.range(0, Math.PI * 2);
      const v = random.range(speed * 0.3, speed);
      state.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
        born: state.time, life: random.range(0.4, 0.9), colour, size: random.range(2, 4.5),
      });
    }
    if (state.particles.length > 260) state.particles.splice(0, state.particles.length - 260);
  }

  function droplets(x, y) {
    for (let i = 0; i < 16; i += 1) {
      state.particles.push({
        x: x + random.range(-34, 34), y: y - random.range(26, 44),
        vx: random.range(-14, 14), vy: random.range(60, 130),
        born: state.time, life: random.range(0.3, 0.55), colour: '#5db9e8', size: random.range(1.6, 3),
      });
    }
  }

  function spendEnergy() {
    if (state.energy <= 0) return false;
    state.energy -= 1;
    return true;
  }

  function plantAt(index) {
    const plot = state.plots[index];
    if (plot.crop >= 0) return EVENT_DENIED;
    if (state.seeds[state.seedIndex] <= 0) return EVENT_DENIED;
    if (!spendEnergy()) return EVENT_DENIED;
    state.seeds[state.seedIndex] -= 1;
    plot.crop = state.seedIndex;
    plot.growth = 0;
    plot.health = 1;
    plot.pest = false;
    state.stats.planted += 1;
    const r = plotRect(index);
    burst(r.x + r.w / 2, r.y + r.h / 2, '#a9805a', 8, 60);
    floater(r.x + r.w / 2, r.y + 16, CROPS[plot.crop].name, '#fff3c4');
    return EVENT_PLANT;
  }

  function waterAt(index) {
    const plot = state.plots[index];
    if (state.water < 1) return EVENT_DENIED;
    if (!spendEnergy()) return EVENT_DENIED;
    state.water -= 1;
    plot.moisture = 1;
    const r = plotRect(index);
    droplets(r.x + r.w / 2, r.y + r.h / 2);
    return EVENT_WATER;
  }

  function harvestAt(index) {
    const plot = state.plots[index];
    if (stageOf(plot) !== STAGE_MATURE) return EVENT_DENIED;
    if (!spendEnergy()) return EVENT_DENIED;
    const crop = CROPS[plot.crop];
    state.harvest[plot.crop] += crop.yield;
    state.stats.harvested += crop.yield;
    const r = plotRect(index);
    burst(r.x + r.w / 2, r.y + r.h / 2, crop.fruit, 14, 110);
    floater(r.x + r.w / 2, r.y + 14, `+${crop.yield} ${crop.name}`, '#ffffff');
    plot.crop = -1;
    plot.growth = 0;
    plot.pest = false;
    return EVENT_HARVEST;
  }

  function shovelAt(index) {
    const plot = state.plots[index];
    if (plot.crop < 0) return EVENT_DENIED;
    if (!spendEnergy()) return EVENT_DENIED;
    const r = plotRect(index);
    burst(r.x + r.w / 2, r.y + r.h / 2, '#8a6a44', 8, 70);
    plot.crop = -1;
    plot.growth = 0;
    plot.pest = false;
    plot.health = 1;
    return EVENT_PLANT;
  }

  function squashPest(index) {
    const plot = state.plots[index];
    if (!plot.pest) return EVENT_DENIED;
    plot.pest = false;
    state.stats.pestsSquashed += 1;
    const r = plotRect(index);
    burst(r.x + r.w / 2, r.y + r.h / 2, '#9ccc65', 8, 80);
    floater(r.x + r.w / 2, r.y + 14, 'Pest gone!', '#dff5c8');
    return EVENT_PEST_GONE;
  }

  /** Queue the gardener to walk to a plot and work it. Returns the events of any instant action. */
  function workPlot(index) {
    const plot = state.plots[index];
    const r = plotRect(index);
    if (plot.pest) return squashPest(index);
    if (stageOf(plot) === STAGE_MATURE && state.tool !== TOOL_SHOVEL) {
      state.gardener.action = { kind: 'harvest', index };
    } else if (state.tool === TOOL_PLANT) state.gardener.action = { kind: 'plant', index };
    else if (state.tool === TOOL_WATER) state.gardener.action = { kind: 'water', index };
    else if (state.tool === TOOL_HARVEST) state.gardener.action = { kind: 'harvest', index };
    else state.gardener.action = { kind: 'shovel', index };
    state.gardener.tx = r.x + r.w / 2;
    state.gardener.ty = r.y + r.h - 6;
    return 0;
  }

  function buySeed(index, count) {
    const crop = CROPS[index];
    const n = count || 1;
    if (state.coins < crop.seed * n) return EVENT_DENIED;
    state.coins -= crop.seed * n;
    state.seeds[index] += n;
    state.seedIndex = index;
    state.tool = TOOL_PLANT;
    return EVENT_COIN;
  }

  function sellHarvest(index, all) {
    const crop = CROPS[index];
    const n = all ? state.harvest[index] : Math.min(1, state.harvest[index]);
    if (n <= 0) return EVENT_DENIED;
    state.harvest[index] -= n;
    const gain = n * crop.sell;
    state.coins += gain;
    state.stats.sold += n;
    state.stats.coinsEarned += gain;
    floater(1064, 470, `+${gain}`, '#ffe27a');
    return EVENT_COIN;
  }

  function sellAll() {
    let events = 0;
    for (let i = 0; i < CROPS.length; i += 1) events |= sellHarvest(i, true);
    return events === 0 ? EVENT_DENIED : events;
  }

  function canDeliver(order) {
    return state.harvest[order.crop] >= order.qty;
  }

  function deliverOrder(id) {
    const at = state.orders.findIndex((o) => o.id === id);
    if (at < 0) return EVENT_DENIED;
    const order = state.orders[at];
    if (!canDeliver(order)) return EVENT_DENIED;
    state.harvest[order.crop] -= order.qty;
    state.coins += order.reward;
    state.stats.ordersDone += 1;
    state.stats.coinsEarned += order.reward;
    state.orders.splice(at, 1);
    floater(1064, 560, `+${order.reward} order!`, '#b6f0a0');
    burst(1064, 560, '#f2c94c', 12, 90);
    return EVENT_ORDER_DONE | EVENT_COIN;
  }

  function spawnOrder() {
    if (state.orders.length >= ORDER.maxOpen) return 0;
    const crop = random.int(0, CROPS.length - 1);
    const qty = random.int(ORDER.minQty, ORDER.maxQty);
    const reward = Math.round(qty * CROPS[crop].sell * ORDER.rewardFactor);
    state.orders.push({
      id: Math.floor(random.range(1, 1e9)),
      crop, qty, reward,
      customer: random.pick(CUSTOMERS),
      face: random.int(0, 5),
      secondsLeft: random.range(ORDER.minSeconds, ORDER.maxSeconds),
      secondsTotal: 0,
    });
    const order = state.orders[state.orders.length - 1];
    order.secondsTotal = order.secondsLeft;
    return EVENT_ORDER_NEW;
  }

  function computeScore() {
    let inventoryValue = 0;
    for (let i = 0; i < CROPS.length; i += 1) inventoryValue += state.harvest[i] * CROPS[i].sell;
    return state.coins + inventoryValue + state.stats.ordersDone * 15 + state.stats.harvested * 2;
  }

  function endSeason() {
    state.over = true;
    state.score = computeScore();
    state.won = state.coins >= SEASON.targetCoins;
    banner(state.won ? 'Season complete — target reached!' : 'Season complete', '', 9999);
    return EVENT_SEASON_END;
  }

  function nextDay() {
    if (state.day >= SEASON.days) return endSeason();
    state.day += 1;
    state.dayTime = 0;
    state.energy = ENERGY_MAX;
    state.water = Math.min(START.waterCap, state.water + 6);
    state.weather = state.weatherByDay[state.day - 1];
    // Overnight: crops drink the dew and grow a little; pests may move in.
    for (const plot of state.plots) {
      if (plot.crop >= 0 && plot.health > 0) {
        plot.moisture = Math.min(1, plot.moisture + 0.25);
        plot.growth = Math.min(CROPS[plot.crop].grow, plot.growth + CROPS[plot.crop].grow * 0.08);
      }
    }
    banner(`Day ${state.day} of ${SEASON.days}`, `${WEATHER_NAMES[state.weather]} today — energy restored`, 2.6);
    return EVENT_DAY;
  }

  function step(dt) {
    if (state.over) return 0;
    let events = 0;
    state.time += dt;
    state.dayTime += dt;
    if (state.dayTime >= SEASON.daySeconds) events |= nextDay();
    if (state.over) return events;

    // Water trickles back from the well.
    state.water = Math.min(START.waterCap, state.water + WATER_REFILL_PER_SEC * dt);

    // The gardener walks to her work, then does it.
    const g = state.gardener;
    const dx = g.tx - g.x;
    const dy = g.ty - g.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 4) {
      const speed = 330;
      g.x += (dx / dist) * speed * dt;
      g.y += (dy / dist) * speed * dt;
      g.face = dx >= 0 ? 1 : -1;
      g.walk += dt * 11;
    } else if (g.action) {
      g.actionTimer += dt;
      if (g.actionTimer >= 0.22) {
        const action = g.action;
        g.action = null;
        g.actionTimer = 0;
        if (action.kind === 'plant') events |= plantAt(action.index);
        else if (action.kind === 'water') events |= waterAt(action.index);
        else if (action.kind === 'harvest') events |= harvestAt(action.index);
        else events |= shovelAt(action.index);
      }
    }

    // Soil, growth, thirst, pests.
    const rate = MOISTURE_RATE[state.weather];
    for (const plot of state.plots) {
      const thirst = plot.crop >= 0 ? CROPS[plot.crop].thirst : 1;
      plot.moisture = Math.max(0, Math.min(1, plot.moisture + rate * (rate < 0 ? thirst : 1) * dt));
      if (plot.crop < 0 || plot.health <= 0) continue;
      const crop = CROPS[plot.crop];
      if (plot.moisture > 0.22) {
        plot.growth = Math.min(crop.grow, plot.growth + dt * (0.55 + plot.moisture * 0.75));
        plot.health = Math.min(1, plot.health + dt * 0.01);
      } else {
        plot.health -= dt * 0.016; // parched: slowly wilts
      }
      if (plot.pest) plot.health -= PEST.drainPerSec * dt;
      if (plot.health <= 0) {
        plot.health = 0;
        plot.pest = false;
      }
    }

    // Pests arrive now and then, from day 2.
    if (state.day >= PEST.fromDay) {
      state.pestTimer -= dt;
      if (state.pestTimer <= 0) {
        state.pestTimer = PEST.every * random.range(0.7, 1.3);
        const candidates = state.plots.map((p, i) => (p.crop >= 0 && p.health > 0 && !p.pest && stageOf(p) !== STAGE_MATURE ? i : -1)).filter((i) => i >= 0);
        if (candidates.length > 0 && random.chance(PEST.chance)) {
          state.plots[random.pick(candidates)].pest = true;
          events |= EVENT_PEST;
        }
      }
    }

    // Orders tick down; new ones arrive.
    state.orderTimer -= dt;
    if (state.orderTimer <= 0) {
      state.orderTimer = ORDER.spawnEvery * random.range(0.75, 1.25);
      events |= spawnOrder();
    }
    for (let i = state.orders.length - 1; i >= 0; i -= 1) {
      state.orders[i].secondsLeft -= dt;
      if (state.orders[i].secondsLeft <= 0) {
        state.orders.splice(i, 1);
        state.stats.ordersMissed += 1;
        floater(1064, 560, 'Order expired', '#ffb3a7');
      }
    }

    // Reaching the coin target mid-season is worth a fanfare, once.
    if (!state.targetAnnounced && state.coins >= SEASON.targetCoins) {
      state.targetAnnounced = true;
      banner('Target reached!', 'Keep growing — every extra coin raises your stars', 3.2);
      events |= EVENT_ORDER_DONE;
    }

    // Butterflies wander; particles and floaters age out.
    for (const b of state.butterflies) {
      b.t += dt;
      b.x += Math.sin(b.t * 0.7 + b.hue * 2) * 26 * dt + 9 * dt;
      b.y += Math.cos(b.t * 1.1 + b.hue) * 18 * dt;
      if (b.x > 860) b.x = 40;
      b.y = Math.max(120, Math.min(600, b.y));
    }
    state.particles = state.particles.filter((p) => state.time - p.born < p.life);
    for (const p of state.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 130 * dt;
    }
    state.floaters = state.floaters.filter((f) => state.time - f.born < 1.5);
    if (state.banner && state.time > state.banner.until && !state.over) state.banner = null;

    state.score = computeScore();
    return events;
  }

  return {
    state,
    step,
    workPlot,
    buySeed,
    sellHarvest,
    sellAll,
    deliverOrder,
    canDeliver,
    nextDay,
    stageOf,
    banner,
    // Staging hooks for the screenshot scenes: they drive the same rules, just faster.
    stage: {
      setDay(day, weather) {
        state.day = day;
        state.weather = weather;
        state.weatherByDay[day - 1] = weather;
        state.dayTime = SEASON.daySeconds * 0.32;
        state.energy = ENERGY_MAX;
      },
      plantDirect(index, crop, growthFraction, moisture) {
        const plot = state.plots[index];
        plot.crop = crop;
        plot.growth = CROPS[crop].grow * growthFraction;
        plot.moisture = moisture;
        plot.health = 1;
        plot.pest = false;
      },
      setPest(index) {
        state.plots[index].pest = true;
      },
      give(crop, seeds, harvested) {
        state.seeds[crop] = seeds;
        state.harvest[crop] = harvested;
      },
      setCoins(n) {
        state.coins = n;
      },
      addOrder(crop, qty, customer, face, secondsLeft) {
        state.orders.push({
          id: Math.floor(random.range(1, 1e9)), crop, qty,
          reward: Math.round(qty * CROPS[crop].sell * ORDER.rewardFactor),
          customer, face, secondsLeft, secondsTotal: secondsLeft,
        });
      },
      moveGardener(x, y, tool) {
        state.gardener.x = x;
        state.gardener.y = y;
        state.gardener.tx = x;
        state.gardener.ty = y;
        state.tool = tool;
      },
      waterBurst(index) {
        const r = plotRect(index);
        droplets(r.x + r.w / 2, r.y + r.h / 2);
        state.plots[index].moisture = 1;
      },
      harvestBurst(index) {
        const r = plotRect(index);
        burst(r.x + r.w / 2, r.y + r.h / 2, CROPS[state.plots[index].crop].fruit, 16, 120);
        floater(r.x + r.w / 2, r.y + 14, `+${CROPS[state.plots[index].crop].yield} ${CROPS[state.plots[index].crop].name}`, '#ffffff');
      },
      finishSeason(coins, harvested, ordersDone) {
        state.coins = coins;
        state.stats.harvested = harvested;
        state.stats.ordersDone = ordersDone;
        state.stats.coinsEarned = coins + 120;
        state.day = SEASON.days;
        endSeason();
      },
    },
  };
}
