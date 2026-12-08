# Decodify: Signal Lost

**Decodify** is a 2D Phaser 3 + TypeScript platformer built for the **Decode December: Online Preliminary Hackathon**. This entry, **Signal Lost**, adds a new world to the starter: you are a courier inside a corrupted network, and **every jump flips the world's bits**.

## What we added (change summary)

### World 3: Doomsday (endless loop)

Level 3-1 "Endless Doomsday" is a red, ash-filled endless run. A burning wall (`enemy.doomwall`, `src/entities/doomsday/DoomWall.ts`) chases you from the left and kills on contact. Reaching the LOOP gate (`portal.loop`, `src/entities/doomsday/LoopGate.ts`) sends you back to the start for +500 points, and every loop makes the wall faster. A new survivor NPC, Ash (`npc.prophet`), explains the rules. The theme (`doomsday`) adds a red sun and falling ash.

Difficulty rises over time. An invisible director (`doom.director`, `DoomDirector.ts`) raises the THREAT LEVEL by one for every loop and for every 20 seconds you survive, announces it on screen and spawns new doomsday enemies, each in its own file:

- **Meteor** (`Meteor.ts`, from threat 1): a red shadow warns you, then a fireball falls from the sky and bursts. It cannot be stomped.
- **Ash Wraith** (`AshWraith.ts`, from threat 2, also placed as `enemy.wraith`): drifts toward you and phases between a harmless ghost and a solid, deadly form. Stomp it while it is solid.
- **Ember Imp** (`EmberImp.ts`, from threat 3, also placed as `enemy.imp`): paces the ground and lobs arcing embers at you. It can be stomped.

Higher threat levels spawn enemies more often, with shorter meteor warnings, faster wraiths and quicker imps.

### New levels (World 2: Signal Lost)

| Level | Name             | What it teaches                                                                                                                                                                          |
| :---- | :--------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2-1   | **Bit Flip**     | The core mechanic. Walk across a 0-bridge, jump to dissolve a 0-wall, walk a 1-bridge, then a 0/1/0 stepping-stone rhythm over spikes.                                                   |
| 2-2   | **Packet Storm** | Packet drones, a spring that does _not_ flip bits, a drone-guarded bridge you must cross without jumping, a 0/1 staircase, a moving platform, and 3 fragments that open the Cipher Gate. |
| 2-3   | **Cipher Core**  | Everything at once: split bridges (flip at the seam), an elevator over a tall wall, a drone gauntlet, 4 fragments, 4 relays, and a final stepping-stone run.                             |

All three use a new `circuit` theme (neon grid background, circuit-board tiles). World 1 was rebuilt as a tutorial for these ideas: **1-1 Boot Sequence** teaches fragments and the Cipher Gate, and **1-2 First Flip** introduces bit-flipping, springs, a moving platform and a split bridge in safe spots. Play continues from 1-2 into 2-1. NPC dialogue advances when you jump next to the speaker.

### Original mechanics and entities

| Mechanic                                                     | Where                                                      | How it works                                                                                                                                                                                                                                                                                                             |
| :----------------------------------------------------------- | :--------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Bit-Flip blocks** (`bit0`, `bit1` tile kinds)              | `src/systems/LevelManager.ts`, `src/scenes/GameScene.ts`   | Two tile sets, cyan `0` and magenta `1`. Exactly one set is solid. **Every jump flips which one.** Springs and stomp bounces do not flip, so they become puzzle tools. A tile that would materialise inside the player stays a ghost until they step out, so a flip can never trap you. The HUD shows the current `BIT`. |
| **Data Fragments + Cipher Gate** (`fragment`, `gate.cipher`) | `src/entities/signal/`                                     | Collect fragments to decode a sealed gate in front of the exit. The gate shows `got/needed` and dissolves with a chord when decoded. Optional `"required"` per gate.                                                                                                                                                     |
| **Relay checkpoints** (`relay`)                              | `src/entities/signal/Relay.ts`, `src/systems/GameState.ts` | Touch a relay to respawn there. It banks the current bit state and every fragment collected so far, and restores one life (max 3).                                                                                                                                                                                       |
| **Packet Drone** (`enemy.drone`)                             | `src/entities/enemies/PacketDrone.ts`                      | A flying enemy that patrols a corridor on a sine wave (`range`, `amp`, `speed`). Stompable for 200 pts. It guards bridges where jumping at it would flip the bridge away.                                                                                                                                                |
| **ORACLE** (`npc.oracle`)                                    | `src/ai/oracle.ts`, `src/content/index.ts`                 | A floating terminal NPC. Its dialogue is AI-written when a gateway is configured, with authored lines otherwise (see below).                                                                                                                                                                                             |

| **Overclock air jump** (the Courier hero) | `src/content/player.ts` | One extra jump in mid-air, refilled on landing. It flips the bits too, so jump-then-air-jump flips the world twice: that is how you land on top of a 0-wall in 2-1. |
| **GLITCH** rival (`enemy.glitch`) | `src/entities/enemies/Glitch.ts` | The one recurring rival: a flickering walker that blinks two tiles ahead every 2.2 s, but only onto open floor. It guards the final gate. 300 pts. |
| **Data chips** (`chip`) | `src/entities/signal/DataChip.ts` | A rare coin worth 100 (uses the new `Coin.bonusScore`). One per level, hidden: on top of the 0-wall (2-1), above the staircase (2-2), over the split bridge (2-3). |
| **The cast** | `src/content/index.ts` | ORACLE (cryptic AI), **Patch** (tired engineer, `npc.patch`) and **Byte** (over-excited scout, `npc.byte`), each with its own tint and voice. Patch and Byte change their lines once a Cipher Gate opens. |

Springs now always give their full launch (no jump-cut), so walking onto one is enough. That makes them the one way to gain height without flipping bits.

### Polish and feedback

- **Audio files with a synth fallback:** `public/audio` holds a WAV for every sound and the music loop. If one is missing, `src/systems/Sfx.ts` builds it with Web Audio instead (jump, flip, coin, fragment, stomp, hurt, death, spring, relay, gate, win, menu). There is also a looping chiptune that is ducked while paused. Audio starts on the first key press or tap, and **M** mutes everything (saved between visits). The game plays fine with no audio device.
- **HUD:** fragment counter, a `BIT 0/1` indicator that pulses on flip, a level timer, a death counter, an ORACLE status line, and a mute indicator.
- **Juice:** a colour flash on every flip, camera shake on hits and gate opening, particle bursts on fragments, relays and gates.
- **Flow:** Level Select now fits two worlds, with best time per level. The Result screen shows time, deaths and best time. Pause "Restart from start" clears relays, while in-game **R** restarts from the last relay.
- **Hero:** the Courier is a red round robot with a chip on its chest and a glowing antenna, from a sprite sheet our team made (`public/images/hero.png`, 8 frames of 32×32). If that file is missing, the game falls back to a teal Courier drawn in code (`drawHero`).
- **Backgrounds:** dark-sky themes (circuit, cave) now get a star field.
- **Feel:** coyote time is 120 ms (was 110) and the jump buffer is 150 ms (was 130). Values were tuned live with `~` and committed in `src/config/physics.ts`.
- **Title:** circuit theme, a "Signal Lost" tagline and a controls line. The name **DECODIFY** is unchanged.

## Controls

| Action                                   | Keys                                                       |
| :--------------------------------------- | :--------------------------------------------------------- |
| Move                                     | `A` / `D` or Left / Right                                  |
| Jump (**flips the bits**)                | `Space`, `W`, `Z`, or Up                                   |
| Ask the ORACLE for a tip                 | `H` (new)                                                  |
| Mute / unmute sound and music            | `M` (new, saved)                                           |
| Pause                                    | `Esc` or `P` (then `Q` quits, `R` restarts from the start) |
| Restart from last relay                  | `R`                                                        |
| Unlock all levels (Level Select, judges) | `U`                                                        |
| Tuning panel                             | `~` (backtick)                                             |
| Erase saved progress                     | `R` twice on the title screen                              |
| Menus (Level Select, Pause, Results)     | Arrow keys or `W`/`S` to choose, `Enter`/`Space` to select |
| Quick-play a level                       | `1`-`5` on Level Select                                    |

### Mobile and touch

The game scales to fit any screen. On a phone held upright, a banner suggests turning it sideways.

| Where          | Touch control                                                                                                                                                                                               |
| :------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Title          | Tap anywhere to play                                                                                                                                                                                        |
| Level Select   | Swipe left / right to browse levels, swipe up / down to switch world, tap a level to play, **Unlock all** and **‹ Back** buttons at the top                                                                 |
| In a level     | ◀ ▶ buttons bottom-left (slide your thumb between them), big ⤒ jump bottom-right (hold for a higher jump; it flips the bits and advances NPC dialogue), and ❚❚ pause, ? ask ORACLE, ♪ mute at the top right |
| Pause, Results | Tap a button                                                                                                                                                                                                |

Touch controls appear automatically on phones and tablets. Add `?touch=1` to the URL to try them on a desktop.

## AI feature (optional bonus track) and offline behaviour

**What the model decides:** the ORACLE's wording, meaning three in-character lines per level and one-line tips. **What the game guarantees:** every level, the dialogue fallback, and every tip are authored and always available. Gameplay never waits on the model.

- **ORACLE dialogue:** on level start, `oracleLines()` asks for three short lines (via `askLines`) using the level name and hint. The NPC shows its authored JSON lines immediately and swaps in AI lines only if they arrive while the NPC still exists. Results are cached per level, so restarts never re-ask.
- **Adaptive hints:** after the 3rd death in a level (then every 2nd death), or whenever the player presses **H**, `oracleHint()` asks for one concrete tip using the death count and the level's authored `tips`. Offline, it cycles through those authored `tips`, then a generic pool.
- **Offline fallback (no `.env.local`):** with no `VITE_AI_BASE_URL` configured, **no network request is ever made**. The HUD shows `ORACLE ○ offline · authored lines`, and every line comes from level JSON. The browser console stays clean.
- **Gateway configured but down, slow, or returning junk:** `ask` resolves `null` on any error or after 25 s. Output is trimmed and length-checked by `cleanLines`. After a failure the ORACLE backs off for 60 s, so repeated deaths never queue requests. Nothing is awaited in the game loop, and pause, restart and completion are never blocked.
- **Turn it on:** `cp .env.example .env.local`, run FreeLLMAPI or any OpenAI-compatible `/v1` server, then `npm run dev`. The HUD switches to `ORACLE ● live AI`. Keys stay in `.env.local` (git-ignored) and nothing is hardcoded in `src/`.

## Asset credits

- **Art (`public/images/`, 23 PNGs):** original pixel art made for this game. The hero sheet (`hero.png`, the red robot Courier) was drawn by our team and sliced into 8 frames of 32×32 with a transparent background. Every other PNG was rendered from the game's own drawing code (`src/core/textures.ts` and `src/core/signalTextures.ts`): walker, NPC, coin, goal, tiles, circuit tiles, bit blocks, fragment, gate, relay, drone, ORACLE and chip. `BootScene` loads them with Phaser's loader (list in `src/core/imageFiles.ts`). If a file is missing, that texture is drawn in code instead.
- **Audio (`public/audio/`, 15 WAVs):** original sound effects and a seamless music loop, rendered by `scripts/make-audio.ts` from the note tables in `src/systems/Sfx.ts` (run `npx tsx scripts/make-audio.ts` to rebuild them). `Sfx` fetches and decodes them when audio unlocks. Any missing file falls back to the same sound synthesised live with Web Audio.
- **Fonts:** system fonts only.
- No third-party assets are used, so there is nothing else to attribute. The title screen says so too.
- Starter kit: Decodify starter by the Decode December organisers.

## docs/CHALLENGES.md checklist

|  #  | Challenge                                                                             | Status in this build                                                                                                                                                                                           |
| :-: | :------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|  1  | NPC in a level, plus a second NPC type                                                | Done. Nova (`npc.keeper`) is in 1-2, and ORACLE, Patch and Byte appear in both World 1 and World 2. `npc.patch` and `npc.byte` are registered types.                                                           |
|  2  | A new enemy                                                                           | Done. Packet Drone (`enemy.drone`) is an original flying sine-wave patroller.                                                                                                                                  |
|  3  | Build a level (5+ coins, 2+ enemies, NPC, spring/platform, goal), plus a second world | Done. Three levels in a new World 2. 2-2 has every required element.                                                                                                                                           |
|  4  | Replace the hero art                                                                  | Done (Path B). The red robot Courier is a team-made PNG strip (`public/images/hero.png`) in the same 8-frame order, with `drawHero` as the fallback.                                                           |
|  5  | Tune and commit physics                                                               | Done. Coyote time and jump buffer are tuned and committed in `physics.ts`. The 4-6 tile stone gaps are clearable with a held jump.                                                                             |
|  6  | Collectible worth more (`bonusScore`), plus a heart-style pickup in its own group     | Done. Data chips (100 pts) use `Coin.bonusScore`. Relays (own group and collision) restore a life. Fragments are a third pickup type.                                                                          |
|  7  | A new theme, plus stars on dark skies                                                 | Done. `circuit` theme with a neon grid. Stars on dark skies.                                                                                                                                                   |
|  8  | Double jump via `tryAirJump`                                                          | Done. The Courier's Overclock air jump, which also flips bits.                                                                                                                                                 |
|  9  | Make it yours                                                                         | Done. New tiles and sprites, a second NPC, a level that teaches by layout (the 0-wall in 2-1), and a README change summary.                                                                                    |
| 10  | Cast of three, a rival, hero identity, NPC reacts to progress                         | Done. ORACLE, Patch, Byte, one GLITCH rival, the Courier art and air jump, and lines that change when a gate opens.                                                                                            |
| 11  | Sound, music, mute                                                                    | Done. WAV files in `public/audio` for jump, coin, stomp and more, a looping music track, and **M** mute that persists. Each sound falls back to a live synth, so it still boots and plays with no audio files. |
| 12  | AI dynamic content                                                                    | Done. ORACLE dialogue and **H** hints, with authored fallback and no requests when offline.                                                                                                                    |

## Tests

- `npm run check` passes: identity, secret scan, validate (5 levels), typecheck, unit tests and build.
- New unit tests in `tests/unit/signalLost.test.ts` cover: World 2 level validity, Bit-Flip validation (spawn inside `bit0` rejected, inside `bit1` allowed), relay checkpoint and fragment banking across deaths, life restore cap, ORACLE offline fallback and line cleaning, timer formatting, and best-time saving.
- New e2e test in `tests/e2e/smoke.spec.ts`: `U` unlocks the Signal Lost levels, each boots, and collecting every fragment opens every gate with zero console errors.

## What we would add next

A Bit-Flip "metronome" enemy that flips the bits on its own timer, and an AI-generated bonus room validated with `validateLevel()` before `registerLevel()`.

---

## Prerequisites and quickstart

Install **Node 22.12+ LTS** before the hackathon starts (`node -v` to verify).

```bash
npm install
npm run dev
```

On Windows PowerShell, if `npm` fails with a script execution policy error, run `npm.cmd` (or use Command Prompt or Git Bash). Open the printed URL, press Enter twice, and play.

## Keep the name

The game must remain named **Decodify** across the title screen, browser tab (`index.html`), this README heading, and `package.json`. Change the levels, hero, story, mechanics, art, and audio, but keep the name so judging compares every team against the same baseline.

Touch devices get on-screen controls automatically.

## Hackathon rules and judging

- **Time and cutoff:** 5 hours. The top 50 teams qualify for the Onsite Final.
- **AI coding assistants:** Cursor, Copilot, Claude, Codex, and similar tools are allowed. Test and understand every change you submit.
- **Originality rule:** Copying tutorial examples from [docs/CHALLENGES.md](docs/CHALLENGES.md) (`Bouncer`, `Gem`, `npc.keeper`) unchanged only meets the minimum `R3`/`R4` baseline. High Creativity scores require original mechanics, enemies, level design, or visual identity.
- **Deliverables:** Your GitHub repository (or project folder), a **2 to 5 minute demo or explanatory video** showing your changes and gameplay, and a short change summary in your README (plus offline AI proof if you implement the AI track; a live URL is optional).

### Scoring rubric (100% Base + Up to 15% Bonus)

| Criterion                       |   Weight   | What judges look for                                                       |
| :------------------------------ | :--------: | :------------------------------------------------------------------------- |
| Gameplay and Fun                |    30%     | Playable, readable, fair progression, enjoyable for a first-time player    |
| Technical Execution             |    25%     | Clean data-driven code, zero console errors, passes `npm run check`        |
| Creativity and Identity         |    25%     | Original mechanics, enemies, level ideas, art, or theme                    |
| Craft and Polish                |    20%     | Controls, visual readability, juice, feedback, audio                       |
| AI Integration (Optional Bonus) | Up to +15% | Runtime AI feature (dialogue, levels, cast) with graceful offline fallback |

A strong non-AI game competes at full 100% weight. If you add AI, the game must still boot and finish with the AI gateway switched off.

## What is in the box

- **1-1 "First Steps"** and **1-2 "The Toolkit"** (starter), **2-1 to 2-3** (Signal Lost), plus `_template.json` for new levels.
- **Procedural canvas art** in `src/core/textures.ts`, plus ready-to-load PNG examples in `public/assets/`.
- **Live tuning panel** (`~`) to adjust gravity, jump height, and acceleration during play.
- **Level validator** (`npm run validate`) checking ragged maps, unknown legend characters, spawns inside walls, and missing goals.
- **Unit and E2E tests** via Vitest and Playwright (`tests/`).
- **Optional AI seam** in `src/ai/client.ts` (`ask`, `askJson`, `askLines`, `25 s` timeout) wired through Vite's `/llm` dev proxy for FreeLLMAPI or any OpenAI-compatible `/v1` endpoint. Read [docs/AI.md](docs/AI.md) before using it.

## Project map

```text
src/
  main.ts                 Phaser config + scene list
  types.ts                shared, Phaser-free data types
  ai/client.ts            OpenAI-compatible client (only used when VITE_AI_BASE_URL is set)
  ai/oracle.ts            ORACLE dialogue + adaptive hints with authored fallback
  config/                 game size, depth, physics tuning, themes
  core/                   event bus, entity registry, procedural art, animations
  content/                hero spec + custom entity registrations
  data/legend.ts          map character -> tile kind rules
  entities/               Player, Enemy, Walker, PacketDrone, Coin, Npc, Goal, MovingPlatform
  entities/signal/        Fragment, CipherGate, Relay
  levels/                 worlds.ts + world1/*.json + world2/*.json (Signal Lost)
  scenes/                 Boot, Title, LevelSelect, Game, HUD, Pause, Result
  systems/                input, save, run state, level builder (+ Bit-Flip), Sfx synth
  ui/                     Button, TuningPanel, TouchControls
  utils/                  math, level validation
public/
  assets/                 custom character PNGs
  audio/                  optional sound files (Challenge 11)
scripts/
  validate-levels.ts      level JSON validator
  verify-submission.ts    one-command pre-submission check (npm run check)
docs/                     CHALLENGES.md, CHARACTERS.md, AI.md, EXTENDING.md, LEVEL_FORMAT.md, TUNING.md, ASSETS.md, Decodify_Problem_Statement.pdf
```

## Common tasks

| I want to...              | Do this                                                                                |
| :------------------------ | :------------------------------------------------------------------------------------- |
| Draw a character          | Put art in `public/assets/`, load in `PreloadScene`, point a texture key at it         |
| Change the hero's look    | Draw a 256x32 sheet and point `PLAYER_SPEC.texture` at it                              |
| Change how the hero moves | Subclass `Player` and return it from `createPlayer`                                    |
| Add an NPC                | Add `"type": "npc.keeper"` in level JSON, or register a type in `src/content/index.ts` |
| Add an enemy              | Copy `Walker`, change `tick()`, register in `src/content/index.ts`                     |
| Add a level               | Copy `_template.json`, import and add it in `src/levels/worlds.ts`                     |
| Change physics feel       | Press `~` and tune live, then copy values into `src/config/physics.ts`                 |
| Add sound                 | Follow [CHALLENGES.md](docs/CHALLENGES.md#challenge-11--give-it-a-voice)               |
| Add runtime AI (Bonus)    | Follow [docs/AI.md](docs/AI.md)                                                        |

## Scripts and submission check

Run `npm run check` before submitting. It verifies that the `Decodify` name is intact, checks `src/` for hardcoded API keys, and runs `validate`, `typecheck`, `test`, and `build`.

| Command             | What it does                                                                           |
| :------------------ | :------------------------------------------------------------------------------------- |
| `npm run dev`       | Start Vite dev server with hot reload                                                  |
| `npm run check`     | Run Decodify identity check, secret scan, `validate`, `typecheck`, `test`, and `build` |
| `npm run build`     | Type-check and build static files into `dist/`                                         |
| `npm run preview`   | Serve the production build locally                                                     |
| `npm run typecheck` | Run `tsc --noEmit`                                                                     |
| `npm test`          | Run Vitest unit tests                                                                  |
| `npm run test:e2e`  | Run Playwright smoke test (`npx playwright install chromium` once)                     |
| `npm run validate`  | Validate every level JSON                                                              |
| `npm run format`    | Run Prettier across the project                                                        |

## Deploying  (optional)

`vite.config.ts` sets `base: './'`, so `dist/` works on Vercel, Netlify, or GitHub Pages. Never commit `.env.local` or put real provider keys in `VITE_` variables.

## Note for organizers and judges

Read [docs/Decodify_Problem_Statement.pdf](docs/Decodify_Problem_Statement.pdf) and [docs/CHALLENGES.md](docs/CHALLENGES.md) before kickoff. On Level Select, press **`U`** to unlock every level in a team's build immediately so you can reach custom levels in seconds.
