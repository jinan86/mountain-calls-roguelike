[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/jinan86/mountain-calls-roguelike/rank.svg)](https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/jinan86/mountain-calls-roguelike/reward.svg)](https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

# When the Mountain Calls — an original ASCII roguelike

One adventurer (`@`) crosses a seeded mountain pass of **nine connected regions**, one
keyboard turn at a time. Each seed sets exactly one quest — recover the Sun Relic, break
the mountain curse, or drive out the beast — and the clue on screen always tells the
truth about where it waits.

## How it plays

- **Move:** Arrows / WASD / hjkl. **Wait:** `.` or Space. **Eat a ration:** `E`.
- **Gear gates danger.** The Thorncutter cuts thorn walls, the Lantern passes cursed fog,
  the Rope crosses chasms, the Torch drives foes off, the Wolfhorn sounds the beast away.
  Gear is found in Regions 2–6; without the right gear, the danger turns you back.
- **Ordinary encounters are tactical.** A wolf or wight next to you opens a menu with real
  choices: `[1]` Attack (trade blows), `[2]` Lure with a ration (no damage),
  `[3]` Fall back (give ground, the foe advances), `[4]` Torch (drive it off untouched).
  Foes telegraph — a raised arm means the next strike hits twice as hard — so dodging it
  matters.
- **The pass changes behind you.** Settle the quest in Region 9 and the way back is not
  the way up: rockfall blocks the old road, a side passage opens, the remaining foes grow
  stronger, the fog thickens.
- **Death ends the run** (`THE MOUNTAIN CLAIMS YOU`, with the run's outcome). Settle the
  quest and come home to Region 1 to win.
- **Seeded:** `?seed=N` fixes the mountain; the HUD always shows the seed.

## Run it

Serve `game/` with any static server and open `index.html` — no network, no build step,
no libraries, pure ASCII:

```sh
node serve.ts   # http://localhost:8080
```

Screenshots are real renders of the game's own code (`?shot=cover|encounter|return|end&seed=7`).

When the Mountain Calls — an original ASCII roguelike by Jinan (@jinan86). ASCII only; no external art.

Built for the bounty: [When the Mountain Calls](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890).
