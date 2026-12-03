# Word Cascade

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Luecria/word-game-people-want-to-play/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Luecria/word-game-people-want-to-play/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A little word. A big cascade. **Word Cascade** is an original, offline letter-tile game for make.fun’s **Build a Word Game People Want to Play** competition. Trace a word through a warm, playful 6×6 board, build a combo, and watch fresh letters tumble into the spaces you clear. Original Canvas 2D artwork, particles, and tiny synthesized sounds; no downloaded assets, libraries, fonts, or network requests.

## Run it

```sh
node serve.ts
```

Open http://localhost:8080. Node 22.18+ (native TypeScript stripping) or newer is sufficient; there is nothing to install or build. The game itself uses vanilla JavaScript ES modules and one canvas.

## How to play

Connect **3–8 adjacent letters**, horizontally, vertically, or diagonally. A tile can appear only once in a word. Drag through tiles and release to submit, or click individual tiles and click **Submit**. Drag back to the previous tile to undo. A single click keeps your selection for the next click.

Only the built-in list of more than 4,800 everyday English words scores. It is intentionally finite: inflections are accepted only when listed. Every opening board is checked for at least one word of four or more letters. If a cascade ever leaves no words, the game gives you a free, checked fresh board.

Letter values follow familiar word-game weights: A/E/I/L/N/O/R/S/T/U = 1; D/G = 2; B/C/M/P = 3; F/H/V/W/Y = 4; K = 5; J/X = 8; Q/Z = 10. Add the values and multiply by the length bonus: **3 letters ×1, 4 ×1.5, 5 ×2, 6–8 ×3**, then round. Multiply by the current combo. Clear **5+ letters** and collect a **25-point cascade bonus per combo multiplier** as well.

Your first valid word scores at ×1. Consecutive valid words raise the combo to ×2, ×3, ×4, then ×5. An invalid attempt resets the combo and shakes the board. Clearing or undoing a selection is free. Scored tiles flash and disappear, tiles above fall, and new letters arrive from the top.

Every 500 points advances a level and gradually adds more rare letters to the mix. Hints cost 25 points and there are three per game; the first valid word unlocks the Hint button with a celebration. Hints highlight a real word and number its tiles in order. You need at least 25 points to buy one.

* **Blitz:** start with 120 seconds and earn 10 extra seconds for every level crossed. Chase your personal record.
* **Endless:** no timer and no invalid-word limit. Play until you press **Quit**; your final score is saved.
* **Daily:** the date in UTC (`YYYY-MM-DD`) seeds the initial board and refill stream. Everyone gets the same starting board, in either mode, on the same day. The stream diverges with play choices.
* **Random board:** generates a new seed locally. `?seed=123` also lets you replay a specific starting board.

Best score, best combo, and your mute preference stay in localStorage. Private or restricted browsers still allow play with session records. Daily boards use Mulberry32 and never `Math.random`.

## Controls

| Action | Control |
| --- | --- |
| Choose Blitz / Endless on title | Click the mode; Left / Right arrow |
| Start / play again | Click the green button; Enter or Space |
| Build a word | Mouse or touch drag; click tiles individually |
| Move keyboard cursor | Arrow keys |
| Select cursor tile | Enter |
| Submit keyboard selection | Space; Enter again on the last selected tile |
| Undo last letter | Backspace; drag back one tile |
| Clear selection | Clear button |
| Hint | Hint button; H |
| Pause / resume | Pause button; P or Escape; Enter resumes |
| Mute / unmute | Sound button; M |
| Finish a game | Quit button, or Quit & save score while paused |

The game automatically pauses when the window loses focus or its tab becomes hidden. Status announcements use a live region. The controls are also printed on the canvas. The board scales for desktop, touch, landscape, and tall portrait screens, including 1280×720 and 1280×2400.

## Structure and screenshots

`main.ts` follows the arcade entry’s packaging pattern: copy `game/` and `screenshots/` to `MAKEFUN_OUTPUT_DIR` (default `/output`), then call the unchanged `vendor/makefun-game.ts` dossier builder. All prescribed caps and the complete `dossierRefusals` / `refusalReport` diagnostics are retained. `serve.ts`, `vendor/makefun-game.ts`, and `LICENSE` retain the supplied versions.

The game modules separate configuration and scoring (`config.js`), seeded randomness (`random.js`), the built-in list (`words.js`), rules and cascade simulation (`world.js`), gestures and keyboard handling (`input.js`), drawing and responsive layout (`render.js`), screenshot staging (`shots.js`), and browser boot/audio/storage (`main.js`).

`shots.json` defines these deterministic screenshot scenes:

* `?shot=start&seed=1` — title screen and a fresh board.
* `?shot=play&seed=1` — an authored mid-game tableau, score 1,240, level 2, combo ×3, a partially selected CASCADE, and falling refill tiles.
* `?shot=end&seed=1` — final-score screen.

Each scene sets `window.__shotReady = true` after two complete paints. These are authored tableaux rather than saved run records; the play tableau’s requested level is deliberately staged. Their data and effects stay frozen for repeatable captures at either screenshot size.

## Verification and packaging

```sh
node --test tests/
mkdir -p .local-out
MAKEFUN_OUTPUT_DIR=.local-out node main.ts
```

The tests use only Node’s standard library. They cover dictionary validity, scoring and combos, cascade gravity and refill, seed determinism, path validation, hints, level bonuses, pause and Endless behavior, screenshot staging, and the real browser entrypoint in a canvas/DOM harness. The harness validates behavior and drawing calls. `node tests/index.js` also prints each individual assertion group on Node releases that summarize the directory entry as one suite.

The bundled JPEGs are previews replayed from the real renderer’s canvas commands. In this build environment, socket permissions prevent Chromium and the development server from starting, so browser-native visual review remains unverified. Optional QA tools `node tests/record-shots.mjs` and `python3 tests/rasterize-shots.py` reproduce the previews; only that optional raster QA step uses the environment’s installed Pillow. The game, server, packager, and automated tests have zero dependencies. Capture the exact `shots.json` queries in a permitted browser for native screenshots.

The dossier caps are 163,840 bytes of text; four screenshots of at most 262,144 bytes each; 993 game entries, 50,331,648 game bytes, and 1,000 bytes per game path. The three bundled JPEG screenshots are renders of this game.

MIT licensed. Game code, word-list curation, canvas art, and sounds authored for this entry. Referral code: **t2m0zqpw**.

<sub>Entered on [make.fun](https://make.fun/?ref=t2m0zqpw&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
