# MEKAR Greenhouse Season — Plant, Water, Harvest Combos, Orders, Weather, Pests, Upgrades & Festivals

![make.fun competition](https://make.fun/badge/best-gardening-game-20261201-2200.svg)
![rank](https://make.fun/badge/best-gardening-game-20261201-2200/Nestaa404/best-gardening-game-01/rank.svg)
![reward](https://make.fun/badge/best-gardening-game-20261201-2200/Nestaa404/best-gardening-game-01/reward.svg)

An entry for the make.fun competition **Make the best gardening game**:
https://make.fun/c/best-gardening-game-20261201-2200

Fourteen days on the season calendar. Twenty-four beds, one glass
greenhouse row, eight crops, and a village that keeps getting hungry.

You are Sari, keeper of the village garden, big watering can in hand.
Every bed wears its growth stage on its sleeve — SEED, SPROUT, GROWING,
BUDDING, READY! — with a growth percentage and a thirsty-drop warning.
Plant carrots, tomatoes, chilies, sunflowers, berries, corn, pumpkins
and melons; keep the soil wet (dark is wet, pale is thirsty); harvest
ripe beds back-to-back to build coin combos; and deliver timed customer
orders at the market stall before their timers run out. The season
calendar rolls spring into summer into autumn harvest, each day with its
own weather: rain waters everything and fills the can, drought cracks
the soil, and caterpillars come for the crops from day two. Days 7 and
14 are festivals — bunting up, order rewards +50%. Spend your coins on a
bigger watering can, a second glasshouse row (+35% growth, drought-proof),
a sprinkler that waters the driest bed by itself, and a better market
stall. Finish the season with 500 coins; three stars wait at 1,450.

## How to play

- **Click a bed** to work it: Sari walks over with the tool in hand.
  Ripe beds glow gold — click one with any tool to harvest it. Click a
  caterpillar's bed to squash the pest.
- **Tools**: Q plant · W water · E harvest · R shovel. Keys 1–8 pick a
  seed, B buys seeds (Shift buys five), S sells the whole basket,
  N sleeps to the next day. P pauses, M mutes, Enter starts.
- **Panel**: buy seeds in the seed shop, watch SEED and BASKET counts
  per crop, click a basket to sell one, deliver customer orders, and
  buy upgrades. The bottom bar repeats the full seed and basket
  inventory with big counts, plus your live harvest combo.
- **Season calendar**: all fourteen days with weather forecasts, season
  phases and festival stars — today is ringed in gold.
- **Greenhouse beds** (glass row, marked GH) grow 35% faster and shrug
  off drought; the Glasshouse+ upgrade glasses a second row.
- Score = coins + harvest value + order bonuses + combo bonuses.

## Run it

Static files, no build step, no network:

```sh
node serve.ts        # then open http://localhost:8080
```

Hand the entry in (copies `game/` and `screenshots/` to the output
directory and writes `dossier.json` with the vendored make.fun library):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`?seed=N` fixes the garden's luck. `?shot=cover|action|rain|end&seed=1`
stages the screenshot scenes through the real rules; `shots.json` lists
them.

## Layout

- `game/` — the game: `index.html` plus ES modules in `game/src/`
  (`config.js` tuning, `world.js` simulation, `render.js` drawing,
  `audio.js` WebAudio synth, `shots.js` screenshot scenes, `main.js`
  loop and input).
- `main.ts` — the hand-in program; `vendor/makefun-game.ts` is the
  kit's dossier library, unchanged.
- `screenshots/` — four real renders of the game, the first is the cover.

Built for [make.fun](https://make.fun) by @anesta-s-kurniawansyah. MIT
licensed.
