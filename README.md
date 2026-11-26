# CLUTCH9

CLUTCH9 is an offline, single-player esports arcade for the Cloud9 × JetBrains hackathon. Each game begins with a three-second countdown and runs for 60 seconds. Set a cabinet nickname, play ranked to save a score, or select Practice to learn the controls.

## Run locally

Use Node.js 22.12 or newer. Run these commands from the project folder.

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Keep that same URL and browser profile on the cabinet so the nickname, settings, and leaderboards stay available. The production build stays local too.

```sh
npm run build
npm run preview
npm test
```

Install npm dependencies before taking the cabinet offline. The app serves its code, artwork, and fonts locally and synthesizes all music and effects in the browser. Audio starts after the first interaction. Use the header controls to open settings or fullscreen. `M` toggles mute and `Esc` pauses an active round. Kiosk mode returns an idle screen to the arcade after 90 seconds and can be disabled in Settings.

## Games

| Game | Controls | How to score |
| --- | --- | --- |
| **OVERDRIVE** | `WASD` or arrows move, `Space` dashes, `Enter` starts or replays | Collect gold crystals to build unbanked energy and a multiplier. Return to the center to bank your haul. Hits wipe unbanked energy. Rare crystals, near misses, and large banks give bonuses. |
| **PARRY** | `WASD` or arrows parry in that direction, `Space` dodges | Match a square attack’s direction when the timing rings meet. Dodge triangular heavies. Let hollow diamond feints reveal the real attack before responding. Precision and longer chains increase the score. |
| **CLUTCH** | `WASD` moves, mouse aims, left click fires, `Q` dashes, `E` shields, `R` blasts | Defeat drones and chain eliminations. Flank shielded opponents or break through them with a blast. Blocks, dodges, accurate shots, multi-kills, and low-health eliminations award bonuses. Respawns cost points. |

## Leaderboards and tuning

- Each game shows the top ten nicknames and keeps the highest completed ranked score per nickname. Nicknames are matched case-insensitively and an earlier equal score ranks first. Results show the player’s standing based on their best run.
- The overall board adds `1,000 × personal best ÷ reference score` for each game. The three reference scores in `src/config.ts` are starting values for playtesting. A player can rank overall after completing any game.
- Practice and rounds exited early do not save. Losing window focus pauses the round. Scores and preferences are stored in that browser profile’s `localStorage`.
- Ranked and practice rounds share each game’s fixed seed. Timing and random choices have repeatable starting conditions, while movement and combat affect the resulting playthrough. Each scene runs a 120 Hz fixed simulation step with rendering decoupled from the step.
- `src/config.ts` holds the round durations, seeds, primary difficulty and score parameters, cooldowns, overall normalization, and kiosk timeout. The next tuning pass can adjust these values using cabinet playtests.

## Architecture

| Path | Responsibility |
| --- | --- |
| `src/App.tsx`, `src/ui/` | Arcade, controls, round HUD, results, leaderboards, and settings |
| `src/game/ArcadeScene.ts`, `src/game/mount.ts` | Fixed-step round lifecycle, Phaser setup and cleanup, shared visual effects |
| `src/game/Overdrive.ts`, `src/game/Parry.ts`, `src/game/Clutch.ts` | Independent game mechanics, simulation, and rendering |
| `src/game/input.ts`, `src/game/rules.ts` | Keyboard and mouse input, deterministic randomness, timing, combo and collision rules |
| `src/arcade/audio.ts` | Web Audio tracks, sound effects, volume, mute, and music transitions |
| `src/arcade/storage.ts` | Browser-local settings, personal bests, rankings, and score normalization |

The homepage uses lightweight animated SVG previews. The game engine loads with the arcade, and each Phaser instance is torn down when you exit or reach Results. Vitest covers ranking, persistence, normalization, seeded randomness, timing windows, combo scaling, and projectile collision.
