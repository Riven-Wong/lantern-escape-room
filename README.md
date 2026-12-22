# The Lantern Room

[![make.fun · best-escape-room-game-20261221-1600](https://make.fun/badge/best-escape-room-game-20261221-1600.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![rank](https://make.fun/badge/best-escape-room-game-20261221-1600/Riven-Wong/lantern-escape-room/rank.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![reward](https://make.fun/badge/best-escape-room-game-20261221-1600/Riven-Wong/lantern-escape-room/reward.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)

**Three locks, one lamplit room, thirteen minutes to midnight.**

A point-and-click escape room in one static page. The tide has locked you
into the lighthouse keeper's room: a keypad safe, a brass-locked desk
drawer, three symbol dials with an empty crank socket, and an iron-bolted
door. Every clue is in plain sight — the note on the desk, the year on the
lighthouse painting, the pattern woven into the rug. Chain the locks open,
fill the inventory bar (brass key, crank handle, iron key), and walk out
into the night. Timed, with hints if you want them and an S–C grade at the
door. A cat sleeps through all of it.

![The Lantern Room](screenshots/1-room.jpg)

*The whole room in one frame: safe and keypad, locked drawer, symbol
dials, iron door, clues in plain sight, inventory bar below. The other
stills show the keypad, the dials, and the escape.*

## Play

Open `game/index.html` in a desktop browser — no build step, no network.
Click the room to search; number keys work the keypad, `H` for a hint,
`R` to restart. Or serve it locally: `node serve.ts`.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
vendored make.fun library in `vendor/makefun-game.ts`, unchanged.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed — see `LICENSE`. Built for the make.fun escape room bounty.
