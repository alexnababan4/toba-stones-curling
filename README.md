# Toba Stones — Highland Curling

[![make.fun bounty](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/alexnababan4/toba-stones-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/alexnababan4/toba-stones-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

A complete curling game played on a highland lake rink at dusk — ulos-cloth
borders, lapo wood, hanging lanterns, and two teams, **MERAH** (red, you)
and **KUNING** (yellow, the AI skip). Built for the make.fun
[best curling game bounty](https://make.fun/bounty/best-curling-game-20261228-2125).

![Cover: a swept draw curling behind the guard, end 3](screenshots/1-cover.jpg)

## The game

- **Full match**: 4 ends, 8 stones per team per end, alternating delivery,
  hammer (last stone) passing to the team that did not score; blank ends
  keep the hammer.
- **Real curling shots**: draw to the button, front guards, and takeouts,
  with a dashed trajectory preview that includes the curl.
- **Believable ice physics**: friction, rotation curl that bites harder as
  the stone slows, elastic stone-on-stone collisions, hog-line violations,
  out-of-play removal, and a simplified free-guard zone.
- **Sweeping that matters**: scrub the mouse (or hold Space) while your
  stone slides to cut friction, straighten the curl, and bend the line
  toward the side you brush — leaving a bright brush trail on the ice.
- **An AI skip that reads the house**: it draws, guards its shot stone, or
  calls the takeout based on who is lying shot, the score, and the hammer,
  with human-scale delivery error.
- **Synthesized sound**: granite rumble, collision clicks, brush swishes
  and scoring chimes via WebAudio. No audio files, no network, no library.

## Controls

| Input | Action |
|---|---|
| Mouse move | Aim |
| Click / Space / Enter | Deliver the stone |
| Mouse wheel / ↑ ↓ | Weight (guard → draw → takeout) |
| ← → | Fine aim |
| C | Flip curl direction |
| Scrub mouse / hold Space | Sweep while the stone slides |
| P | Pause |
| R | Restart match |
| M | Mute |

## Run it

The game is static files with no build step. Serve the `game/` folder with
any static server and open it in a desktop browser:

```sh
npx serve game
# or
python3 -m http.server --directory game 8080
```

To produce the make.fun entry output (game + screenshots + dossier):

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real renders of the game's own draw code, produced
headlessly from deterministic scenes:

```sh
node tools/make-screenshots.mjs   # needs @napi-rs/canvas available
```

## Source layout

- `game/index.html`, `game/style.css` — page shell
- `game/src/config.js` — sheet geometry, teams, physics constants, seeded RNG
- `game/src/physics.js` — friction, curl, collisions, trajectory simulation
- `game/src/game-state.js` — match rules, scoring, hammer, screenshot scenes
- `game/src/ai-skip.js` — shot selection: draw / guard / takeout
- `game/src/sweeping.js` — sweep intensity, steering, brush trail
- `game/src/input.js` — mouse, keyboard and touch controls
- `game/src/audio.js` — WebAudio synthesis
- `game/src/render-sheet.js` — rink, ice markings, house, ulos borders, lanterns
- `game/src/render-stones.js` — stones, brooms, brush trail, trajectory
- `game/src/hud.js` — scoreboard, hammer, weight meter, banners
- `game/src/render.js` — one `draw(ctx, state, w, h)` for browser and headless
- `game/src/main.js` — browser loop and `window.__toba` scene handle
- `main.ts` — copies `game/` + `screenshots/` out and writes `dossier.json`
- `vendor/makefun-game.ts` — make.fun's dossier library, unchanged

## License

MIT — see [LICENSE](LICENSE).
