# Stackfall

## Overview

Stackfall is an original falling-block puzzle game that runs in the browser. Pieces of four squares fall into a 10×20 well, the player moves and rotates them, and filled rows clear. It has six modes, speed that rises with level, original chiptune music synthesized at runtime, and switchable visual themes. It must not reuse the name, branding, art or music of any existing falling-block game.

Design rationale and the decisions made with the player: [`../../superpowers/specs/2026-12-10-stackfall-design.md`](../../superpowers/specs/2026-12-10-stackfall-design.md).

## Personas

- **Player:** a fast, reaction-driven player who wants pressure, rising speed and music that builds. Plays on a desktop browser with a keyboard or a gamepad, or on a phone with on-screen touch buttons.

## Core Requirements

### Must Have

**Board and pieces**
- The well is 10 columns × 20 visible rows, plus 2 hidden rows above where pieces spawn.
- There are 7 piece shapes made of 4 squares each. The order is dealt from a shuffled bag of all 7 that refills when empty, so each run of 7 consecutive pieces from a bag boundary contains every shape exactly once.
- A piece spawns with its lowest row already in the first visible row, so the player sees it at once. A piece spawned entirely inside the hidden rows stays invisible until gravity pulls it down, which is a second or more at level 1.
- A spawned piece that overlaps existing blocks ends the game (top out).
- A rotation that would collide tries a fixed list of kick offsets in order and uses the first one that fits. If none fits, the rotation does not happen.
- A piece resting on the stack locks after 500 ms. A successful move or rotation restarts that timer, up to 15 resets per piece. After that, moves and rotations no longer restart the timer, so the piece locks when the current 500 ms runs out. Reaching a new lowest row restarts the timer without using up a reset.
- Soft drop moves the piece down at 20× the current gravity, but never faster than 60 rows per second and never slower than gravity. It stays a controllable fast fall, not a second hard drop.
- Rotating the O piece never moves it. Its four squares turn around the corners, so a bomb travels with its square.
- Hard drop moves the piece straight down to its resting position and locks it immediately.
- Hold swaps the current piece with the held piece, or with the next piece if nothing is held. Hold can be used once per piece until that piece locks.
- The next queue shows 5 pieces.
- The ghost piece shows the active piece's hard-drop landing position. It can be switched on or off in settings and defaults to on.

**Controls and input**
- Actions: move left, move right, soft drop, hard drop, rotate clockwise, rotate counter-clockwise, hold, pause.
- Input is read every frame. A press is applied before the frame it occurs in is rendered.
- Holding left or right moves once immediately. After the auto-repeat delay (default 130 ms) it repeats every repeat interval (default 10 ms). A repeat interval of 0 slides the piece to the wall in that frame. Both values can be changed in settings.
- Every action can be rebound. A standard-mapping gamepad drives the same actions.
- Every input source (keyboard, gamepad and touch) produces the same action events. Game logic never reads a device directly.

**Touch controls**
- On a touch screen, two pads of buttons appear during play (per the player): left thumb has move left, move right and soft drop; right thumb has rotate counter-clockwise, rotate clockwise, hold and hard drop. A Pause button sits top left, across from Mute, once play has started.
- A button acts the moment a finger touches it and releases when the finger lifts, anywhere on the screen. Holding a direction auto-repeats exactly like a held key, and holding soft drop keeps falling fast. Several fingers can press at once.
- Upright, the pads sit below the board. Sideways, they sit on either side of it. The board shrinks to stay clear of them and of the Pause and Mute buttons.
- The pads show only on touch screens (a coarse pointer, or after the first touch), and only while a game is counting down or being played. Desktop is unchanged. Each theme styles the pads, and a pressed button takes the theme's accent color.
- On touch screens the page does not zoom, scroll or select text when tapped. The high score name field still accepts text.
- Trap: the space the board leaves for the pads (`TOUCH_RESERVE`) must match the pad sizes in `styles.css`.

**Speed and levels**
- Level starts at 1 and rises by 1 for every 10 lines (see each mode for what counts as a line).
- Gravity (time per row) gets shorter with each level and has a floor. From about level 20 on, pieces drop to the floor almost instantly.

**Modes**
- Marathon: endless. Ends on top out.
- Sprint: ends in a win when 40 lines are cleared. The result is the elapsed time. A top out ends the run with no recorded result.
- Ultra: ends when 3:00 of play time has elapsed. The result is the score.
- Bomb, Sand, Color: twist rules, specified in [`./twist-modes.md`](./twist-modes.md). Leveling works as in Marathon. They end on top out.

**Scoring**
- Line clears score 100 / 300 / 500 / 800 × level for 1 / 2 / 3 / 4 rows.
- A 4-row clear directly after another 4-row clear (with no 1–3-row clear between) scores 1.5×.
- Combo: each consecutive piece that clears anything adds 50 × combo count × level, where the second clearing piece in a row has combo count 1.
- Soft drop scores 1 point per row moved, and hard drop 2 points per row.
- Twist-mode bonuses are defined in the twist modes spec.

**Game flow**
- Start menu → choose mode → the board waits with "Press any key to start" ("Tap to start" on touch screens) → the first key, button or tap starts play. That press only starts the game and does not move the piece; Sprint and Ultra clocks start with it.
- Pause and resume with Esc or P. While paused, timers, gravity and lock delay are frozen and the board is hidden.
- Game over screen: final score, lines, level reached, and time played. Sprint shows the time as the main result. Buttons: Play Again (same mode, immediate restart) and Menu.

**High scores**
- Each mode keeps a top 10. Sprint ranks by lowest time; every other mode ranks by highest score.
- A result that makes the top 10 asks for a name of 1–8 characters. The new entry is highlighted on the list.

**Themes**
- Three themes ship: Soft Modern (the default), Neon Night and Pixel Arcade.
- A theme only changes how things look: colors, block drawing style, background, fonts and effects. Gameplay, music and sound effects are the same in every theme.
- Adding a theme means adding one theme definition. No game logic changes.

**Clear animations**
- Blocks removed by a clear blink: they flash white twice over 300 ms. Cleared rows, popped Color squares and cleared Sand grains all blink.
- Nothing falls until the blink ends (per the player). For those 300 ms the board holds still: the blocks above stay put, Sand stops flowing, the falling piece (Sand) freezes, and the next piece waits. Then the board collapses and the next piece spawns.
- A clear that resolves in steps (a Color chain, or Bomb rows that fill after a blast) blinks once per step, 300 ms each, showing the board as it was before that step.
- A bomb shows an orange burst over its exact blast area once its row has blinked. It grows from the bomb's square, fills the area, then fades, over 400 ms, while play carries on. Each bomb in a chain gets its own burst. Each theme draws the burst in its own style, but it is always orange.
- Score, lines and level are credited when the piece locks. A clear that reaches the Sprint goal ends the game at once, with no blink.
- Held left or right during the blink still counts, so the next piece moves as soon as it appears.
- When the device asks for reduced motion, the blink and the burst become a single fade with no flashing.
- Trap: the board reports each clear step as a `vanish` event with the removed cells and a snapshot of the board without them, in the board's own units (Sand reports grain positions and no snapshot). The game holds on each step for `CLEAR_MS`, and it sends `bomb` and `colorPop` events when their step starts or ends, not at lock.

**Music and sound**
- Specified in [`./music.md`](./music.md).

**Persistence**
- Settings (theme, ghost, timing, key bindings, volumes, mute) and high scores persist in the browser's `localStorage`. They survive a reload.

### Must Not Do

- No network requests at runtime. No accounts, multiplayer or online leaderboards.
- No audio or image assets taken from other games. All audio is synthesized at runtime.
- No visible input latency or frame stutter during play, at any level.
- Music cannot be impossible to turn off: mute and volume controls are always reachable.

### Nice to Have

- Swipe gestures and vibration on touch screens.

## Technical Constraints

- TypeScript, built with Vite and tested with Vitest. Rendering on a 2D canvas. Menus are plain DOM, with no UI framework.
- `yarn` only. [from: team conventions]
- TDD for game logic. [from: team conventions]
- The game rules form a pure, deterministic core. Time (milliseconds per tick) and randomness (a seeded generator) are passed in, so identical inputs replay identically. The rules have no access to the DOM, audio, storage or the clock. The rendering, input, audio and storage shell reads the game state and sends actions in.
- Simulation runs on a fixed timestep driven by `requestAnimationFrame`. Input collected during a frame is applied before that frame's simulation steps.
- Targets current desktop Chrome, Safari and Firefox, and phone Safari and Chrome with touch controls.
- Hosted on GitHub Pages from `git@github.com:PacificEngine/Claude-BlockStacker.git` at `https://pacificengine.github.io/Claude-BlockStacker/` (per the developer). A GitHub Actions workflow builds with yarn and deploys `dist/` on every push to `main`, and it can also be run manually. Pages must be set to "GitHub Actions" as its source in the repository settings. This is a manual, one-time step outside the code.
- Trap: the site is served from the `/Claude-BlockStacker/` sub-path, not the domain root. Vite's `base` must be `/Claude-BlockStacker/` for production builds, and every asset URL must be relative to it. A root-relative path such as `/src/...` or `/favicon.svg` works under `yarn dev` but 404s on Pages. Renaming the repository changes this path.

## Resilience

No external dependencies. No resilience strategy required.

- If `localStorage` is unavailable or has corrupt data, the game starts with default settings and empty high scores and keeps playing. Writes that fail are ignored.
- Browsers start audio muted until the player first interacts with the page. The audio context is started on the first key press or click.

## Observability

A local, client-only game with no telemetry. Unexpected errors are logged to the browser console. Nothing is sent anywhere.

## Security

- The only attack surface is local: the high-score name field and `localStorage` contents.
- Names are rendered as text (`textContent`), never as HTML.
- Data read from `localStorage` is validated against the expected shape before use. Anything else is discarded.
- No PII beyond a player-chosen name of up to 8 characters, stored only locally.

## Performance & Scalability

- 60 fps on a typical laptop at every level, in every mode and theme, including Sand mode at a full board.
- At most 1 frame (≈16.7 ms) from a key press to the rendered change.
- Sand simulation must update a full board of grains within the per-frame budget.
- Single-player and local, so there is nothing to scale.

## Open Questions

- Gravity curve values, music layer thresholds and twist bonus sizes are tuning, decided during build and adjusted by feel. Not blocking.

## Feature Breakdown

- Core engine, controls, classic modes, scoring, game flow, high scores, themes and persistence are covered in this spec.
- Bomb, Sand and Color modes → [`./twist-modes.md`](./twist-modes.md)
- Music and sound effects → [`./music.md`](./music.md)
- Touch controls are covered in this spec.
