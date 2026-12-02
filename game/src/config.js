// MEKAR Greenhouse Season — tuning for a 14-day village garden.
// Plant eight crops across 24 beds, keep the soil wet with a big watering
// can, harvest in combos, fill timed customer orders at the market stall,
// grow a glass greenhouse row, buy upgrades, and finish the season with
// 500 coins. The season calendar drives spring, summer and autumn weather;
// market festivals on days 7 and 14 double the bustle. All numbers live
// here so the rules in world.js stay readable.

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;

export const SEASON = { days: 14, daySeconds: 80, targetCoins: 500 };
export const STAR_THRESHOLDS = [500, 950, 1450];
export const FESTIVAL_DAYS = [7, 14];

/** Season phases shown on the big calendar panel. */
export const PHASES = [
  { name: 'Spring', from: 1, to: 5, sky: '#a5dcf7', grass: '#82cf54' },
  { name: 'Summer', from: 6, to: 10, sky: '#7ecbf2', grass: '#74c244' },
  { name: 'Autumn Harvest', from: 11, to: 14, sky: '#f7c98a', grass: '#a9b84e' },
];

/** Beds: 6 columns by 4 rows. The bottom row starts as the glass greenhouse. */
export const BEDS = { cols: 6, rows: 4, x: 14, y: 134, w: 124, h: 96, gap: 7 };
export const GREENHOUSE_ROW = 3;

export const START = { coins: 70, energy: 22, water: 12, waterCap: 12 };
export const ENERGY_MAX = 22;
export const WATER_REFILL_PER_SEC = 0.16;

export const TOOL_PLANT = 0;
export const TOOL_WATER = 1;
export const TOOL_HARVEST = 2;
export const TOOL_SHOVEL = 3;
export const TOOL_NAMES = ['Plant', 'Water', 'Harvest', 'Shovel'];
export const TOOL_KEYS = ['Q', 'W', 'E', 'R'];

/**
 * Eight crops. `grow` = seconds of well-watered growth from seed to ready.
 * `thirst` scales soil drying. `yield` = pieces per harvest.
 * Stage names are printed on every bed so growth is never a guess.
 */
export const CROPS = [
  { id: 'carrot', name: 'Carrot', seed: 5, sell: 7, grow: 57, thirst: 0.9, yield: 2, leaf: '#3f9e4d', fruit: '#f07f2e', fruitDark: '#c85f18' },
  { id: 'tomato', name: 'Tomato', seed: 9, sell: 11, grow: 87, thirst: 1.1, yield: 2, leaf: '#2e8b57', fruit: '#e23b3b', fruitDark: '#b02626' },
  { id: 'chili', name: 'Chili', seed: 11, sell: 15, grow: 105, thirst: 1.0, yield: 3, leaf: '#2f7d32', fruit: '#d32f2f', fruitDark: '#8e1414' },
  { id: 'sunflower', name: 'Sunflower', seed: 13, sell: 22, grow: 129, thirst: 1.0, yield: 1, leaf: '#4caf50', fruit: '#f6c945', fruitDark: '#8a5a1e' },
  { id: 'berry', name: 'Berry', seed: 18, sell: 14, grow: 162, thirst: 1.2, yield: 3, leaf: '#388e3c', fruit: '#7e57c2', fruitDark: '#512da8' },
  { id: 'corn', name: 'Corn', seed: 20, sell: 26, grow: 183, thirst: 1.15, yield: 2, leaf: '#43a047', fruit: '#ffd54f', fruitDark: '#c49002' },
  { id: 'pumpkin', name: 'Pumpkin', seed: 22, sell: 34, grow: 210, thirst: 1.3, yield: 1, leaf: '#43a047', fruit: '#fb8c00', fruitDark: '#c25e00' },
  { id: 'melon', name: 'Melon', seed: 28, sell: 44, grow: 252, thirst: 1.4, yield: 1, leaf: '#2f9e63', fruit: '#66bb6a', fruitDark: '#2e7d32' },
];

export const STAGE_NAMES = ['SEED', 'SPROUT', 'GROWING', 'BUDDING', 'READY!'];
export const STAGE_COLOURS = ['#b08968', '#7cb342', '#43a047', '#ab47bc', '#f2c94c'];

export const WEATHER_SUNNY = 0;
export const WEATHER_CLOUDY = 1;
export const WEATHER_RAIN = 2;
export const WEATHER_DROUGHT = 3;
export const WEATHER_NAMES = ['Sunny', 'Cloudy', 'Rain', 'Drought'];
export const MOISTURE_RATE = [-0.018, -0.011, 0.06, -0.034];

export const ORDER = { maxOpen: 3, spawnEvery: 21, festivalSpawnEvery: 13, minQty: 2, maxQty: 5, rewardFactor: 1.7, minSeconds: 100, maxSeconds: 155 };
export const PEST = { fromDay: 2, every: 24, chance: 0.5, drainPerSec: 0.016 };
export const COMBO = { windowSeconds: 4, bonusPerLevel: 2, maxLevel: 8 };

/** Buyable upgrades, drawn as big buttons under the orders. */
export const UPGRADES = [
  { id: 'bigcan', name: 'Big Can', cost: 60, blurb: 'Water tank 24, wetter soil' },
  { id: 'greenhouse', name: 'Glasshouse+', cost: 90, blurb: '2 glass rows, +35% growth' },
  { id: 'sprinkler', name: 'Sprinkler', cost: 120, blurb: 'Auto-waters driest bed' },
  { id: 'stall', name: 'Stall+', cost: 80, blurb: 'Sell +25%, orders +20%' },
];

export const CUSTOMERS = [
  { name: 'Nadia', skin: '#f2c29b', hair: '#4a2c14', shirt: '#e91e63' },
  { name: 'Bima', skin: '#c68642', hair: '#1a1a1a', shirt: '#1976d2' },
  { name: 'Rara', skin: '#ffdbac', hair: '#6d3b00', shirt: '#7b1fa2' },
  { name: 'Dimas', skin: '#8d5524', hair: '#1a1a1a', shirt: '#388e3c' },
  { name: 'Putri', skin: '#f2c29b', hair: '#2c1810', shirt: '#f57c00' },
  { name: 'Agus', skin: '#c68642', hair: '#333333', shirt: '#00838f' },
  { name: 'Sinta', skin: '#ffdbac', hair: '#4a2c14', shirt: '#c2185b' },
  { name: 'Rudi', skin: '#8d5524', hair: '#1a1a1a', shirt: '#5d4037' },
];

export const PALETTE = {
  ink: '#2f3d22',
  muted: '#66755a',
  panel: '#fff8e7',
  panelEdge: '#d9b96a',
  header: '#2e5b27',
  headerDark: '#23471d',
  soil: '#7a5230',
  soilWet: '#4f3319',
  soilDry: '#a87c4f',
  wood: '#a4713b',
  woodDark: '#7d5527',
  coin: '#f2c94c',
  water: '#3fa7d6',
  waterLight: '#7fd0f2',
  danger: '#d64545',
  good: '#3f9e4d',
  glass: 'rgba(170,225,250,0.35)',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const BEST_KEY = 'mekar-greenhouse.bestScore';
