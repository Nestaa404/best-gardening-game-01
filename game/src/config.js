// MEKAR — A Season in the Garden. Every tuning number, crop and colour lives here.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One season: 14 days, each 70 seconds of play. Reach TARGET_COINS by the last sunset. */
export const SEASON = { days: 14, daySeconds: 70, targetCoins: 400 };
export const STAR_THRESHOLDS = [400, 750, 1150];

/** The beds: 6 columns by 4 rows of plots on the left of the screen. */
export const BEDS = { cols: 6, rows: 4, x: 28, y: 128, w: 128, h: 116, gap: 10 };

export const START = { coins: 60, energy: 20, water: 12, waterCap: 12 };
export const ENERGY_MAX = 20;
export const WATER_REFILL_PER_SEC = 0.12; // the well trickles back in

/** Tools the gardener can hold. */
export const TOOL_PLANT = 0;
export const TOOL_WATER = 1;
export const TOOL_HARVEST = 2;
export const TOOL_SHOVEL = 3;

/**
 * The six crops. `grow` is the seconds of well-watered growth from seed to harvest.
 * `thirst` multiplies how fast its soil dries. `yield` is how many pieces one harvest gives.
 */
export const CROPS = [
  { id: 'carrot', name: 'Carrot', seed: 5, sell: 7, grow: 45, thirst: 0.9, yield: 2, leaf: '#3f9e4d', fruit: '#f07f2e', fruitDark: '#c85f18' },
  { id: 'tomato', name: 'Tomato', seed: 9, sell: 11, grow: 72, thirst: 1.1, yield: 2, leaf: '#2e8b57', fruit: '#e23b3b', fruitDark: '#b02626' },
  { id: 'sunflower', name: 'Sunflower', seed: 13, sell: 22, grow: 98, thirst: 1.0, yield: 1, leaf: '#4caf50', fruit: '#f6c945', fruitDark: '#8a5a1e' },
  { id: 'berry', name: 'Berry', seed: 18, sell: 14, grow: 125, thirst: 1.2, yield: 3, leaf: '#388e3c', fruit: '#7e57c2', fruitDark: '#512da8' },
  { id: 'pumpkin', name: 'Pumpkin', seed: 22, sell: 34, grow: 162, thirst: 1.3, yield: 1, leaf: '#43a047', fruit: '#fb8c00', fruitDark: '#c25e00' },
  { id: 'melon', name: 'Melon', seed: 28, sell: 44, grow: 205, thirst: 1.4, yield: 1, leaf: '#2f9e63', fruit: '#66bb6a', fruitDark: '#2e7d32' },
];

/** Weather kinds, rolled fresh each morning (day 1 is always sunny, to learn on). */
export const WEATHER_SUNNY = 0;
export const WEATHER_CLOUDY = 1;
export const WEATHER_RAIN = 2;
export const WEATHER_DROUGHT = 3;
export const WEATHER_NAMES = ['Sunny', 'Cloudy', 'Rain', 'Drought'];
/** Soil moisture change per second under each sky (before a crop's thirst). */
export const MOISTURE_RATE = [-0.02, -0.013, 0.055, -0.034];

export const ORDER = { maxOpen: 3, spawnEvery: 24, minQty: 2, maxQty: 5, rewardFactor: 1.6, minSeconds: 95, maxSeconds: 150 };
export const PEST = { fromDay: 2, every: 26, chance: 0.55, drainPerSec: 0.018 };

export const CUSTOMERS = ['Nadia', 'Bima', 'Rara', 'Dimas', 'Putri', 'Agus', 'Sinta', 'Rudi'];

export const PALETTE = {
  skyTop: '#8fd3f4',
  skyBottom: '#e8f9e3',
  grass: '#7ec850',
  grassDark: '#67b03c',
  path: '#e8d5a3',
  soil: '#7a5230',
  soilWet: '#54381f',
  soilDry: '#9c7348',
  wood: '#a4713b',
  woodDark: '#7d5527',
  panel: '#fff8e7',
  panelEdge: '#d9b96a',
  ink: '#33402a',
  muted: '#6d7c5f',
  coin: '#f2c94c',
  water: '#3fa7d6',
  danger: '#d64545',
  good: '#3f9e4d',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const BEST_KEY = 'mekar.bestScore';
