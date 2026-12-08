# Audio

Original sound effects and music for Decodify: Signal Lost. All of them are
rendered by `scripts/make-audio.ts` from the note tables in
`src/systems/Sfx.ts`, so there is no third-party licence.

| File           | When                         |
| -------------- | ---------------------------- |
| `jump.wav`     | player jumps                 |
| `flip.wav`     | the bits flip                |
| `coin.wav`     | coin collected               |
| `fragment.wav` | fragment or data chip        |
| `stomp.wav`    | enemy stomped                |
| `hurt.wav`     | player hit                   |
| `die.wav`      | player dies                  |
| `spring.wav`   | spring launch                |
| `gate.wav`     | Cipher Gate opens            |
| `relay.wav`    | relay checkpoint             |
| `win.wav`      | level complete               |
| `select.wav`   | menu select                  |
| `denied.wav`   | locked level                 |
| `oracle.wav`   | ORACLE speaks                |
| `music.wav`    | looping level theme (2.56 s) |

Rebuild with `npx tsx scripts/make-audio.ts`. If any file is missing, the game
plays that sound with its built-in synth instead.
