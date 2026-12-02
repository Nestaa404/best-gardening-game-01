# MEKAR — A Season in the Garden

![make.fun competition](https://make.fun/badge/best-gardening-game-20261201-2200.svg)
![rank](https://make.fun/badge/best-gardening-game-20261201-2200/Nestaa404/best-gardening-game-01/rank.svg)
![reward](https://make.fun/badge/best-gardening-game-20261201-2200/Nestaa404/best-gardening-game-01/reward.svg)

An entry for the make.fun competition **Make the best gardening game**:
https://make.fun/c/best-gardening-game-20261201-2200

Fourteen days. Twenty-four beds. One very thirsty garden.

You are Sari, keeper of a village garden. Plant six crops — carrots, tomatoes,
sunflowers, berries, pumpkins and melons — keep their soil wet, squash the
caterpillars before they eat, fill customer orders for bonus coins, and finish
the season with 400 coins in hand. Rain waters everything; drought dries the
beds fast. Every day the season calendar rolls the weather, your energy
refills, and the beds grow a little overnight.

## How to play

- **Click a bed** to work it: Sari walks over and does the job. Ripe crops
  glow — click one with any tool to harvest it. Click a caterpillar to squash it.
- **Tools**: Q plant · W water · E harvest · R shovel. Keys 1–6 pick a seed,
  B buys seeds (Shift buys five), S sells the whole harvest.
- **Panel**: buy seeds, watch your seed and harvest inventory, sell crops at
  the stall, and deliver customer orders before their timers run out.
- **Sleep** ends the day early. P pauses, M mutes, Enter starts.
- Dark soil is wet; pale soil is thirsty. A thirsty crop stops growing and
  slowly wilts — shovel a wilted bed before replanting.
- Score = coins + harvest value + order bonuses. Three stars wait at 1,150.

## Run it

Static files, no build step, no network:

```sh
node serve.ts        # then open http://localhost:8080
```

Hand the entry in (copies `game/` and `screenshots/` to the output directory
and writes `dossier.json` with the vendored make.fun library):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`?seed=N` fixes the garden's luck. `?shot=cover|action|rain|end&seed=1`
stages the screenshot scenes through the real rules; `shots.json` lists them.

## Layout

- `game/` — the game: `index.html` plus ES modules in `game/src/`
  (`config.js` tuning, `world.js` simulation, `render.js` drawing,
  `audio.js` WebAudio synth, `shots.js` screenshot scenes, `main.js` loop).
- `main.ts` — the hand-in program; `vendor/makefun-game.ts` is the kit's
  dossier library, unchanged.
- `screenshots/` — four real renders of the game, the first is the cover.

Built for [make.fun](https://make.fun) by @anesta-s-kurniawansyah. MIT licensed.
