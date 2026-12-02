// The garden simulation for MEKAR Greenhouse Season: 24 beds with labelled
// growth stages, soil moisture, a season calendar of weather, a glass
// greenhouse row, timed market orders, caterpillar pests, harvest combos,
// buyable upgrades and the gardener Sari walking bed to bed with her big
// watering can. Pure rules only — drawing lives in render.js. Step returns
// an event bitmask so the shell can play sounds and announcements.

import {
  BEDS, COMBO, CROPS, CUSTOMERS, ENERGY_MAX, FESTIVAL_DAYS, GREENHOUSE_ROW,
  MOISTURE_RATE, ORDER, PEST, PHASES, SEASON, START, TOOL_HARVEST, TOOL_PLANT,
  TOOL_SHOVEL, TOOL_WATER, UPGRADES, WATER_REFILL_PER_SEC, WEATHER_CLOUDY,
  WEATHER_DROUGHT, WEATHER_NAMES, WEATHER_RAIN, WEATHER_SUNNY,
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
export const EVENT_UPGRADE = 2048;
export const EVENT_COMBO = 4096;

export const STAGE_EMPTY = -1;
export const STAGE_SEED = 0;
export const STAGE_SPROUT = 1;
export const STAGE_GROWING = 2;
export const STAGE_BUDDING = 3;
export const STAGE_READY = 4;
export const STAGE_DEAD = 5;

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

export function stageOf(plot) {
  if (plot.crop < 0) return STAGE_EMPTY;
  if (plot.health <= 0) return STAGE_DEAD;
  const p = plot.growth / CROPS[plot.crop].grow;
  if (p >= 1) return STAGE_READY;
  if (p >= 0.72) return STAGE_BUDDING;
  if (p >= 0.42) return STAGE_GROWING;
  if (p >= 0.16) return STAGE_SPROUT;
  return STAGE_SEED;
}

export function phaseOf(day) {
  for (const phase of PHASES) {
    if (day >= phase.from && day <= phase.to) return phase;
  }
  return PHASES[PHASES.length - 1];
}

export function isFestival(day) {
  return FESTIVAL_DAYS.includes(day);
}

export function createWorld(random) {
  const state = {
    time: 0,
    day: 1,
    dayTime: 0,
    weather: WEATHER_SUNNY,
    weatherByDay: [],
    coins: START.coins,
    energy: START.energy,
    water: START.water,
    waterCap: START.waterCap,
    tool: TOOL_WATER,
    seedIndex: 0,
    seeds: CROPS.map(() => 0),
    harvest: CROPS.map(() => 0),
    plots: [],
    orders: [],
    nextOrderId: 1,
    orderTimer: 9,
    pestTimer: PEST.every,
    sprinklerTimer: 5,
    sprinklerPlot: -1,
    sprinklerUntil: 0,
    gardener: { x: 400, y: 560, tx: 400, ty: 560, face: 1, walk: 0, moving: false, pendingPlot: -1, actionTimer: 0 },
    spraying: { plot: -1, until: 0 },
    particles: [],
    floaters: [],
    butterflies: [],
    banner: null,
    hint: 'Watering can in hand — click a thirsty bed. Dark soil is wet, pale soil is thirsty.',
    combo: { count: 0, until: 0 },
    upgrades: { bigcan: false, greenhouse: false, sprinkler: false, stall: false },
    stats: { planted: 0, harvested: 0, sold: 0, ordersDone: 0, ordersMissed: 0, coinsEarned: 0, pestsSquashed: 0, comboBest: 0, comboBonus: 0 },
    over: false,
    won: false,
    score: 0,
  };
  state.seeds[0] = 6;
  state.seeds[1] = 4;
  state.seeds[2] = 3;
  for (let i = 0; i < BEDS.cols * BEDS.rows; i += 1) {
    const row = Math.floor(i / BEDS.cols);
    state.plots.push({
      crop: -1, growth: 0, moisture: 0.55, health: 1, pest: false,
      greenhouse: row === GREENHOUSE_ROW, sway: random.range(0, Math.PI * 2),
    });
  }
  for (let d = 0; d < SEASON.days; d += 1) {
    if (d === 0) state.weatherByDay.push(WEATHER_SUNNY);
    else {
      const roll = random.next();
      state.weatherByDay.push(roll < 0.44 ? WEATHER_SUNNY : roll < 0.68 ? WEATHER_CLOUDY : roll < 0.9 ? WEATHER_RAIN : WEATHER_DROUGHT);
    }
  }
  state.weather = state.weatherByDay[0];
  for (let i = 0; i < 4; i += 1) {
    state.butterflies.push({ x: random.range(60, 760), y: random.range(150, 480), t: random.range(0, 9), hue: i % 3 });
  }

  function banner(text, sub, seconds) {
    state.banner = { text, sub: sub || '', until: state.time + seconds };
  }

  function floater(x, y, text, colour, big) {
    state.floaters.push({ x, y, text, colour, big: !!big, born: state.time });
    if (state.floaters.length > 26) state.floaters.shift();
  }

  function burst(x, y, colour, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = random.range(0, Math.PI * 2);
      const v = random.range(speed * 0.3, speed);
      state.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 46,
        born: state.time, life: random.range(0.4, 0.95), colour, size: random.range(2, 4.6),
      });
    }
    if (state.particles.length > 320) state.particles.splice(0, state.particles.length - 320);
  }

  function droplets(x, y, count) {
    for (let i = 0; i < count; i += 1) {
      state.particles.push({
        x: x + random.range(-46, 46), y: y - random.range(30, 58),
        vx: random.range(-16, 16), vy: random.range(70, 150),
        born: state.time, life: random.range(0.3, 0.6), colour: '#5db9e8', size: random.range(1.8, 3.4),
      });
    }
  }

  function sellPrice(cropIndex) {
    const base = CROPS[cropIndex].sell;
    return state.upgrades.stall ? Math.round(base * 1.25) : base;
  }

  function harvestValue() {
    let total = 0;
    for (let i = 0; i < CROPS.length; i += 1) total += state.harvest[i] * sellPrice(i);
    return total;
  }

  function recomputeScore() {
    state.score = state.coins + harvestValue() + state.stats.ordersDone * 15 + state.stats.comboBonus;
  }

  function spendEnergy() {
    if (state.energy <= 0) {
      state.hint = 'Sari is tired — press Sleep to start the next day with fresh energy.';
      return false;
    }
    state.energy -= 1;
    return true;
  }

  function plantAt(index) {
    const plot = state.plots[index];
    if (plot.crop >= 0) { state.hint = 'That bed is already planted — pick an empty bed.'; return EVENT_DENIED; }
    if (state.seeds[state.seedIndex] <= 0) { state.hint = `No ${CROPS[state.seedIndex].name} seeds — buy more in the seed shop.`; return EVENT_DENIED; }
    if (!spendEnergy()) return EVENT_DENIED;
    state.seeds[state.seedIndex] -= 1;
    plot.crop = state.seedIndex;
    plot.growth = 0;
    plot.health = 1;
    plot.pest = false;
    state.stats.planted += 1;
    const r = plotRect(index);
    burst(r.x + r.w / 2, r.y + r.h / 2, '#a5d6a7', 8, 70);
    state.hint = `${CROPS[state.seedIndex].name} sown. Water it to start growing.`;
    return EVENT_PLANT;
  }

  function waterAt(index) {
    const plot = state.plots[index];
    if (state.water < 1) { state.hint = 'The watering can is empty — it refills at the well, faster in rain.'; return EVENT_DENIED; }
    if (!spendEnergy()) return EVENT_DENIED;
    state.water -= 1;
    plot.moisture = Math.min(1, plot.moisture + (state.upgrades.bigcan ? 0.58 : 0.44));
    state.spraying = { plot: index, until: state.time + 0.85 };
    const r = plotRect(index);
    droplets(r.x + r.w / 2, r.y + r.h / 2, 26);
    state.hint = 'Watered! Wet soil grows crops; watch the stage label climb to READY!.';
    return EVENT_WATER;
  }

  function harvestAt(index) {
    const plot = state.plots[index];
    if (stageOf(plot) !== STAGE_READY) { state.hint = 'Not ready yet — harvest when the label says READY!.'; return EVENT_DENIED; }
    if (!spendEnergy()) return EVENT_DENIED;
    const crop = CROPS[plot.crop];
    state.harvest[plot.crop] += crop.yield;
    state.stats.harvested += crop.yield;
    const r = plotRect(index);
    burst(r.x + r.w / 2, r.y + 30, crop.fruit, 16, 110);
    floater(r.x + r.w / 2, r.y + 24, `+${crop.yield} ${crop.name}`, '#2e7d32', true);
    let events = EVENT_HARVEST;
    if (state.time <= state.combo.until) {
      state.combo.count += 1;
      const bonus = Math.min(state.combo.count, COMBO.maxLevel) * COMBO.bonusPerLevel;
      state.coins += bonus;
      state.stats.comboBonus += bonus;
      state.stats.comboBest = Math.max(state.stats.comboBest, state.combo.count);
      floater(r.x + r.w / 2, r.y + 46, `COMBO x${state.combo.count} +${bonus}`, '#e65100', true);
      events |= EVENT_COMBO | EVENT_COIN;
    } else {
      state.combo.count = 1;
    }
    state.combo.until = state.time + COMBO.windowSeconds;
    plot.crop = -1;
    plot.growth = 0;
    plot.pest = false;
    state.hint = 'Harvested! Chain ripe beds quickly to build a combo bonus.';
    recomputeScore();
    return events;
  }

  function shovelAt(index) {
    const plot = state.plots[index];
    if (plot.crop < 0) { state.hint = 'Nothing to shovel — that bed is empty.'; return EVENT_DENIED; }
    if (!spendEnergy()) return EVENT_DENIED;
    plot.crop = -1;
    plot.growth = 0;
    plot.health = 1;
    plot.pest = false;
    const r = plotRect(index);
    burst(r.x + r.w / 2, r.y + r.h / 2, '#b08968', 10, 80);
    state.hint = 'Bed cleared and ready for a fresh seed.';
    return EVENT_PLANT;
  }

  function squashAt(index) {
    const plot = state.plots[index];
    if (!plot.pest) return EVENT_DENIED;
    plot.pest = false;
    state.stats.pestsSquashed += 1;
    state.coins += 2;
    const r = plotRect(index);
    burst(r.x + r.w / 2, r.y + 34, '#8bc34a', 12, 90);
    floater(r.x + r.w / 2, r.y - 2, 'Squashed! +2', '#558b2f', false);
    state.hint = 'Caterpillar squashed — the crop can grow in peace again.';
    recomputeScore();
    return EVENT_PEST_GONE | EVENT_COIN;
  }

  function actOnPlot(index) {
    const plot = state.plots[index];
    if (plot.pest) return squashAt(index);
    if (stageOf(plot) === STAGE_READY) return harvestAt(index);
    if (state.tool === TOOL_PLANT) return plantAt(index);
    if (state.tool === TOOL_WATER) return waterAt(index);
    if (state.tool === TOOL_HARVEST) return harvestAt(index);
    return shovelAt(index);
  }

  function workPlot(index) {
    if (state.over) return 0;
    const r = plotRect(index);
    const g = state.gardener;
    g.tx = r.x + r.w / 2;
    g.ty = r.y + r.h - 4;
    g.face = g.tx >= g.x ? 1 : -1;
    g.moving = true;
    g.pendingPlot = index;
    return 0;
  }

  function spawnOrder() {
    if (state.orders.length >= ORDER.maxOpen) return 0;
    const crop = random.int(0, CROPS.length - 1);
    const qty = random.int(ORDER.minQty, ORDER.maxQty);
    const customer = random.int(0, CUSTOMERS.length - 1);
    const seconds = random.range(ORDER.minSeconds, ORDER.maxSeconds);
    let reward = Math.round(CROPS[crop].sell * qty * ORDER.rewardFactor);
    if (isFestival(state.day)) reward = Math.round(reward * 1.5);
    if (state.upgrades.stall) reward = Math.round(reward * 1.2);
    state.orders.push({
      id: state.nextOrderId, crop, qty, customer,
      secondsLeft: seconds, secondsTotal: seconds, reward,
    });
    state.nextOrderId += 1;
    return EVENT_ORDER_NEW;
  }

  function nextDay() {
    state.day += 1;
    state.dayTime = 0;
    if (state.day > SEASON.days) {
      finishSeason();
      return EVENT_SEASON_END;
    }
    state.energy = ENERGY_MAX;
    state.weather = state.weatherByDay[state.day - 1];
    for (const plot of state.plots) {
      if (state.weather === WEATHER_RAIN) plot.moisture = Math.min(1, plot.moisture + 0.35);
      else plot.moisture = Math.max(0, plot.moisture - 0.07);
      if (plot.crop >= 0 && plot.health > 0 && plot.moisture > 0.3) {
        plot.growth = Math.min(CROPS[plot.crop].grow, plot.growth + 6);
      }
    }
    const phase = phaseOf(state.day);
    if (isFestival(state.day)) {
      banner(state.day === 7 ? 'Market Festival!' : 'Harvest Festival!', 'Order rewards +50% today — the village is hungry.', 4);
    } else {
      banner(`Day ${state.day} — ${phase.name}`, `${WEATHER_NAMES[state.weather]} today. Energy restored.`, 3.2);
    }
    state.hint = `Day ${state.day} of 14 — ${phase.name}, ${WEATHER_NAMES[state.weather]}. Check the season calendar.`;
    return EVENT_DAY;
  }

  function finishSeason() {
    state.over = true;
    recomputeScore();
    state.won = state.score >= SEASON.targetCoins;
  }

  function step(dt) {
    if (state.over) return 0;
    let events = 0;
    state.time += dt;
    state.dayTime += dt;
    if (state.dayTime >= SEASON.daySeconds) {
      events |= nextDay();
      if (state.over) return events;
    }

    const moistureBase = MOISTURE_RATE[state.weather];
    for (const plot of state.plots) {
      let rate = moistureBase;
      if (plot.crop >= 0) rate *= CROPS[plot.crop].thirst;
      if (plot.greenhouse && state.weather === WEATHER_DROUGHT) rate *= 0.45;
      if (plot.greenhouse && state.weather === WEATHER_RAIN) rate *= 0.8;
      plot.moisture = Math.max(0, Math.min(1, plot.moisture + rate * dt));
      if (plot.crop >= 0 && plot.health > 0) {
        if (plot.pest) {
          plot.health = Math.max(0, plot.health - PEST.drainPerSec * 0.5 * dt);
        } else if (plot.moisture > 0.22) {
          const speed = (plot.greenhouse ? 1.35 : 1) * (plot.moisture > 0.55 ? 1 : 0.5);
          plot.growth = Math.min(CROPS[plot.crop].grow, plot.growth + dt * speed);
          plot.health = Math.min(1, plot.health + dt * 0.02);
        }
        if (plot.moisture <= 0.1) plot.health = Math.max(0, plot.health - dt * 0.018);
      }
    }

    const refill = WATER_REFILL_PER_SEC + (state.weather === WEATHER_RAIN ? 0.3 : 0);
    state.water = Math.min(state.waterCap, state.water + refill * dt);

    if (state.time > state.combo.until && state.combo.count > 0) state.combo.count = 0;

    state.orderTimer -= dt;
    if (state.orderTimer <= 0) {
      events |= spawnOrder();
      state.orderTimer = isFestival(state.day) ? ORDER.festivalSpawnEvery : ORDER.spawnEvery;
    }
    for (let i = state.orders.length - 1; i >= 0; i -= 1) {
      state.orders[i].secondsLeft -= dt;
      if (state.orders[i].secondsLeft <= 0) {
        state.orders.splice(i, 1);
        state.stats.ordersMissed += 1;
        state.hint = 'A customer left hungry — deliver orders before their timers run out.';
      }
    }

    if (state.day >= PEST.fromDay) {
      state.pestTimer -= dt;
      if (state.pestTimer <= 0) {
        state.pestTimer = PEST.every;
        const candidates = state.plots.map((p, i) => (p.crop >= 0 && !p.pest && !p.greenhouse ? i : -1)).filter((i) => i >= 0);
        if (candidates.length > 0 && random.chance(PEST.chance)) {
          const idx = candidates[random.int(0, candidates.length - 1)];
          state.plots[idx].pest = true;
          events |= EVENT_PEST;
        }
      }
    }

    if (state.upgrades.sprinkler) {
      state.sprinklerTimer -= dt;
      if (state.sprinklerTimer <= 0) {
        state.sprinklerTimer = 6;
        let driest = -1;
        let lowest = 2;
        state.plots.forEach((p, i) => {
          if (p.crop >= 0 && p.moisture < lowest) { lowest = p.moisture; driest = i; }
        });
        if (driest >= 0) {
          state.plots[driest].moisture = Math.min(1, state.plots[driest].moisture + 0.4);
          state.sprinklerPlot = driest;
          state.sprinklerUntil = state.time + 0.9;
          const r = plotRect(driest);
          droplets(r.x + r.w / 2, r.y + r.h / 2, 18);
        }
      }
    }

    const g = state.gardener;
    const dx = g.tx - g.x;
    const dy = g.ty - g.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 6) {
      const speed = 300 * dt;
      g.x += (dx / dist) * Math.min(speed, dist);
      g.y += (dy / dist) * Math.min(speed, dist);
      g.walk += dt * 11;
      g.moving = true;
      if (Math.abs(dx) > 4) g.face = dx >= 0 ? 1 : -1;
    } else if (g.pendingPlot >= 0) {
      const idx = g.pendingPlot;
      g.pendingPlot = -1;
      g.moving = false;
      g.actionTimer = 0.55;
      events |= actOnPlot(idx);
    } else {
      g.moving = false;
    }
    if (g.actionTimer > 0) g.actionTimer -= dt;

    for (const b of state.butterflies) {
      b.t += dt;
      b.x += Math.sin(b.t * 0.7 + b.hue) * 22 * dt;
      b.y += Math.cos(b.t * 1.1 + b.hue * 2) * 14 * dt;
      b.x = Math.max(30, Math.min(780, b.x));
      b.y = Math.max(140, Math.min(520, b.y));
    }

    state.particles = state.particles.filter((p) => state.time - p.born < p.life);
    state.floaters = state.floaters.filter((f) => state.time - f.born < 1.6);
    if (state.banner && state.time > state.banner.until) state.banner = null;
    recomputeScore();
    return events;
  }

  function buySeed(cropIndex, qty) {
    const cost = CROPS[cropIndex].seed * qty;
    if (state.coins < cost) { state.hint = `Not enough coins for ${qty} ${CROPS[cropIndex].name} seeds.`; return EVENT_DENIED; }
    state.coins -= cost;
    state.seeds[cropIndex] += qty;
    state.hint = `Bought ${qty} ${CROPS[cropIndex].name} seeds.`;
    recomputeScore();
    return EVENT_COIN;
  }

  function sellOne(cropIndex) {
    if (state.harvest[cropIndex] <= 0) return EVENT_DENIED;
    state.harvest[cropIndex] -= 1;
    const price = sellPrice(cropIndex);
    state.coins += price;
    state.stats.sold += 1;
    state.stats.coinsEarned += price;
    recomputeScore();
    return EVENT_COIN;
  }

  function sellAll() {
    let total = 0;
    for (let i = 0; i < CROPS.length; i += 1) {
      total += state.harvest[i] * sellPrice(i);
      state.stats.sold += state.harvest[i];
      state.harvest[i] = 0;
    }
    if (total <= 0) { state.hint = 'The harvest basket is empty — harvest READY! beds first.'; return EVENT_DENIED; }
    state.coins += total;
    state.stats.coinsEarned += total;
    floater(200, 560, `Sold for ${total} coins!`, '#e65100', true);
    state.hint = `Sold the whole basket for ${total} coins.`;
    recomputeScore();
    return EVENT_COIN;
  }

  function deliverOrder(orderId) {
    const at = state.orders.findIndex((o) => o.id === orderId);
    if (at < 0) return EVENT_DENIED;
    const order = state.orders[at];
    if (state.harvest[order.crop] < order.qty) {
      state.hint = `${CUSTOMERS[order.customer].name} needs ${order.qty} ${CROPS[order.crop].name} — you have ${state.harvest[order.crop]}.`;
      return EVENT_DENIED;
    }
    state.harvest[order.crop] -= order.qty;
    state.coins += order.reward;
    state.stats.ordersDone += 1;
    state.stats.coinsEarned += order.reward;
    state.orders.splice(at, 1);
    floater(200, 548, `${CUSTOMERS[order.customer].name} paid ${order.reward}!`, '#2e7d32', true);
    burst(200, 560, '#f2c94c', 18, 120);
    state.hint = 'Order delivered! Happy customers pay bonus coins.';
    recomputeScore();
    return EVENT_ORDER_DONE | EVENT_COIN;
  }

  function buyUpgrade(upgradeId) {
    const upgrade = UPGRADES.find((u) => u.id === upgradeId);
    if (!upgrade || state.upgrades[upgradeId]) return EVENT_DENIED;
    if (state.coins < upgrade.cost) { state.hint = `${upgrade.name} costs ${upgrade.cost} coins.`; return EVENT_DENIED; }
    state.coins -= upgrade.cost;
    state.upgrades[upgradeId] = true;
    if (upgradeId === 'bigcan') {
      state.waterCap = 24;
      state.water = 24;
    }
    if (upgradeId === 'greenhouse') {
      state.plots.forEach((p, i) => {
        if (Math.floor(i / BEDS.cols) >= GREENHOUSE_ROW - 1) p.greenhouse = true;
      });
    }
    state.hint = `${upgrade.name} installed — ${upgrade.blurb}.`;
    recomputeScore();
    return EVENT_UPGRADE | EVENT_COIN;
  }

  function sleepNow() {
    if (state.over) return 0;
    return nextDay();
  }

  const stage = {
    setDay(day, weather) {
      state.day = day;
      state.dayTime = SEASON.daySeconds * 0.35;
      state.weather = weather;
      state.weatherByDay[day - 1] = weather;
    },
    plantDirect(index, crop, frac, moisture) {
      const plot = state.plots[index];
      plot.crop = crop;
      plot.growth = CROPS[crop].grow * frac;
      plot.moisture = moisture;
      plot.health = 1;
      plot.pest = false;
    },
    setCoins(coins) {
      state.coins = coins;
      recomputeScore();
    },
    give(crop, seeds, harvest) {
      state.seeds[crop] = seeds;
      state.harvest[crop] = harvest;
      recomputeScore();
    },
    addOrder(crop, qty, customer, secondsLeft) {
      let reward = Math.round(CROPS[crop].sell * qty * ORDER.rewardFactor);
      if (isFestival(state.day)) reward = Math.round(reward * 1.5);
      if (state.upgrades.stall) reward = Math.round(reward * 1.2);
      state.orders.push({
        id: state.nextOrderId, crop, qty, customer,
        secondsLeft, secondsTotal: 130, reward,
      });
      state.nextOrderId += 1;
    },
    setPest(index) {
      state.plots[index].pest = true;
    },
    moveGardener(x, y, tool) {
      const g = state.gardener;
      g.x = x;
      g.y = y;
      g.tx = x;
      g.ty = y;
      g.pendingPlot = -1;
      g.moving = false;
      g.actionTimer = 0.55;
      state.tool = tool;
    },
    actNow(index, tool) {
      state.tool = tool;
      const r = plotRect(index);
      stage.moveGardener(r.x + r.w / 2, r.y + r.h - 4, tool);
      return actOnPlot(index);
    },
    waterNow(index) {
      const plot = state.plots[index];
      plot.moisture = Math.min(1, plot.moisture + 0.5);
      state.spraying = { plot: index, until: state.time + 0.9 };
      const r = plotRect(index);
      droplets(r.x + r.w / 2, r.y + r.h / 2, 30);
    },
    setCombo(count) {
      state.combo.count = count;
      state.combo.until = state.time + COMBO.windowSeconds;
      state.stats.comboBest = Math.max(state.stats.comboBest, count);
    },
    ownUpgrade(upgradeId) {
      state.upgrades[upgradeId] = true;
      if (upgradeId === 'bigcan') {
        state.waterCap = 24;
        state.water = 19;
      }
      if (upgradeId === 'greenhouse') {
        state.plots.forEach((p, i) => {
          if (Math.floor(i / BEDS.cols) >= GREENHOUSE_ROW - 1) p.greenhouse = true;
        });
      }
    },
    setEnergy(energy) {
      state.energy = energy;
    },
    finishSeason(coins, harvested, ordersDone) {
      state.coins = coins;
      state.stats.harvested = harvested;
      state.stats.ordersDone = ordersDone;
      state.stats.coinsEarned = coins + 120;
      state.stats.comboBest = 5;
      state.stats.comboBonus = 26;
      state.day = SEASON.days;
      finishSeason();
    },
  };

  recomputeScore();
  return {
    state, step, workPlot, buySeed, sellOne, sellAll, deliverOrder,
    buyUpgrade, sleepNow, sellPrice, harvestValue, stage,
  };
}
