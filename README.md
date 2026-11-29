[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/sibetzy07/best-two-player-fighting-game-20261129-1200-rektc/rank.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/sibetzy07/best-two-player-fighting-game-20261129-1200-rektc/reward.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)

# Ember Clash — Kira vs Bram

An original two-player fighting game. Kira the Ember Fox (swift, light) faces
Bram the Stone Bear (heavy, hard-hitting) in a dusk mountain arena lit by
paper lanterns. Best of 3 rounds, 60 seconds each — first to 2 round wins
takes the arena.

## How to play

Open `game/index.html` in a desktop browser. No network, no build step,
no install — every fighter, the arena and every sound is drawn or synthesised
in code.

- Press **Enter** or click **START FIGHT**.
- Land jabs, kicks and specials; each move has its own reach, damage and
  recovery, so spacing matters. Block to stop all but 1 chip damage.
- A round ends by K.O. or when the timer runs out (higher health wins the
  round). Win 2 rounds to win the match, then press **R** or click
  **REMATCH**.

## Controls

| Player 1 — KIRA (fox) | Player 2 — BRAM (bear) |
| --- | --- |
| A / D — move | ← / → — move |
| W — jump | ↑ — jump |
| S — block | ↓ — block |
| F — punch (jab) | K — punch (jab) |
| G — kick | L — kick |
| H — special (long reach, cooldown) | ; — special (long reach, cooldown) |

Mouse: click Start / Rematch. `M` mutes.

## Moves

- **Jab** — fast, short reach, 4 damage, quick recovery.
- **Kick** — medium reach, 7 damage, more knockback.
- **Special** — longest reach, 12 damage, big knockback, ~2.5 s cooldown;
  whiff it and you are open.
- **Block** — hold to guard; blocked hits deal only 1 chip damage.
- **Jump / crouch** — jump to close distance or dodge; hits land with
  hit-stop freeze frames, sparks and a K.O. slow-mo finish.

## Tech

Pure HTML5 canvas 2D + WebAudio (punch thumps, kick impacts, special
whoosh, block clink, round bell, K.O. boom). Screenshots under
`screenshots/` are real renders of this game's own code, staged with
`?shot=title|fight|clash|ko`.

## Files

- `game/index.html` — the page; loads the scripts below, nothing else.
- `game/main.js` — game loop, states (title / intro / fight / K.O. /
  winner), combat resolution, hit-stop, banners, screenshot staging.
- `game/fighter.js` — the two fighters, their move table and code-drawn art.
- `game/arena.js` — the dusk arena backdrop and the HUD (health bars,
  timer, round pips, special meters).
- `game/input.js` — keyboard (both players on one keyboard) + mouse.
- `game/audio.js` — synthesised sound effects, no audio files.
