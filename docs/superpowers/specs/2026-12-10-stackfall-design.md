# Stackfall — Design

Date: 2026-12-10

## Intent

Stackfall is an original falling-block puzzle game that runs in the browser. Pieces made of four squares fall into a well, the player moves and rotates them, and filled rows clear. It plays like the classic genre but has its own name, look, and music. It is not a recreation of any existing game's branding, art, or soundtrack.

The player wants pressure and pace. The game keeps getting faster, rewards fast reactions, offers several ways to play, and has music that builds energy as the player levels up.

## Goals

- Six modes, picked from a start menu: Marathon, Sprint, Ultra, Bomb, Sand, Color.
- Speed rises as the player levels up, and the music speeds up and builds with it.
- Controls feel instant and tight at the highest speeds.
- Original, upbeat electronic chiptune music generated in the browser, which builds in layers with level.
- A theme system. Soft Modern ships as the default, with Neon Night and Pixel Arcade also selectable. New themes can be added later without touching game logic.
- Per-mode high scores, a game over screen, and Play Again.

## Non-goals

- Multiplayer, online leaderboards, accounts, or any server. *(builder's call)*
- Touch controls in the first pass. They are a future requirement (per the player). The first pass targets a desktop browser with a keyboard or a gamepad, but the design must leave room for touch. Input goes through one action layer that a touch source can plug into later. The layout must also be able to resize for a phone screen.
- Advanced spin-move scoring (bonuses for twisting a piece into a tight slot). *(builder's call)*

## Anti-goals

These would make the game a failure even if it technically works:

- **Laggy or unresponsive controls** (per the player). Any visible delay between a key press and the piece moving, or stutter at high speed, is a defect.
- Using the name, logo, art style, or music of any existing falling-block game.
- Music the player can't turn off or turn down.

## Constraints

- Runs in a modern desktop browser (Chrome, Safari, Firefox). It needs no install beyond the dev toolchain. Phone browsers with touch controls come later (per the player), so nothing in the first pass may rule them out.
- All music and sound effects are synthesized in code at runtime (Web Audio). No audio files from outside the project.
- Persistence (settings, high scores) is local to the browser.
- Toolchain: `yarn` only, per the team conventions. TDD for game logic.

## Decisions made with the player

### Look

- **Soft Modern** (the default): a calm slate background, flat rounded blocks in soft colors, and clean sans-serif type.
- **Neon Night:** a dark purple background with glowing outlined blocks.
- **Pixel Arcade:** chunky 8-bit blocks with hard bevel edges, scanlines, and a retro palette.
- The player picks a theme in settings, and the choice is remembered. Themes change only the look. Gameplay, music, and sound effects are the same in every theme.
- Layout: the board sits in the center. A side panel shows score, level, lines, the next queue, and the held piece.

### Controls

- Moves: left/right, soft drop, hard drop, rotate clockwise, rotate counter-clockwise, and hold.
- A key press is reflected on the very next rendered frame.
- Auto-repeat: when left or right is held, the piece waits a short delay, then slides at a fast repeat rate. Both values can be changed in settings, and the repeat rate can go down to 0 (instant slide to the wall).
- Forgiving rotation: if a rotation is blocked, the piece tries a few small nudges (wall kicks) before giving up.
- Lock delay: a landed piece can still be moved and rotated for a short grace period before it locks.
- The ghost piece (a faint outline where the piece will land) can be switched on or off in settings. It starts on.
- The next queue shows 5 pieces.
- Every key can be rebound. Gamepads work through the browser Gamepad API.

### Modes

**Marathon.** Endless. The level goes up every 10 lines and the game gets faster. The game ends when the stack tops out.

**Sprint.** Clear 40 lines as fast as possible. The result is the time. Only finished runs are recorded.

**Ultra.** Score as many points as possible in 3 minutes.

**Bomb.**
- Some pieces carry one bomb square.
- A completed row clears only if it contains a bomb. Completed rows without a bomb stay on the board as "stuck" full rows. Only a bomb blast can remove them.
- When a piece completes one or more rows and at least one of them has a bomb, every row that piece completed clears, and each bomb in those rows explodes. Stuck rows from earlier pieces do not clear as rows (per the player).
- Blast size counts the rows that piece completed plus every stuck full row on the board at that moment (per the player): 1 → 3×3, 2 → 4×4, 3 → 5×5, 4 → 6×6, and so on, growing by one per row up to a cap of 8×8 *(builder's call on the cap)*. Each blast is centered on its bomb. For even sizes, the extra row and column go toward the top and right of the bomb.
- If a blast reaches a bomb in a row that is not clearing, that bomb explodes too, with the same blast size, and it can set off further bombs (per the player).
- After the blasts, blocks above drop straight down to fill the holes, column by column.
- Levels and speed work like Marathon. The game ends when the stack tops out.

**Sand.**
- Pieces fall and are controlled as normal solid pieces.
- When a piece locks, it crumbles into grains of sand. The grains fall and slide diagonally, settling into slopes.
- Sand clears when one color forms a connected path from the left wall to the right wall. That whole connected region disappears.
- Levels and speed work like Marathon. The game ends when sand or a piece reaches the top.

**Color.**
- Squares come in several colors.
- When enough squares of the same color touch, they disappear. Blocks above fall into the gaps, which can set off chain reactions.
- Full rows still clear as normal.
- Levels and speed work like Marathon. The game ends when the stack tops out.

### Speed and levels

- Every mode speeds up with level. Gravity increases each level until pieces appear on the floor almost instantly.
- In Sprint and Ultra, level still rises with lines cleared so the pace builds within the short run.

### Music

- An upbeat electronic chiptune that is original, composed in code, and synthesized in the browser.
- Tempo rises with game speed.
- It builds with level. Level 1 is sparse (bass and a simple beat), and layers join every few levels (fuller drums, melody, fast arpeggios, harmony). At high levels it is a full, intense track.
- At certain levels it shifts up a key so the music feels like it's climbing.
- Marathon builds slowly. Sprint and Ultra start at mid intensity and build faster.
- The twist modes (Bomb, Sand, Color) each get their own tune.
- A mute button, plus separate music and sound effect volumes.
- Sound effects for moves, rotations, locks, line clears, bombs, sand clears, and color pops.

### End of game

- The game over screen shows the final score and stats: lines, level reached, and time played. In Sprint the main result is the time.
- High scores: a top 10 per mode, saved in the browser. A run that makes the list prompts for a short name (up to 8 characters), and the new entry is highlighted.
- Buttons: **Play Again**, which restarts the same mode immediately, and **Menu**.

### Scoring

- Clearing more rows at once is worth much more than clearing the same rows one at a time.
- Points scale with level.
- Bonuses for clearing rows on consecutive pieces (combos) and for back-to-back 4-row clears.
- Twist-mode bonuses: bigger bomb blasts, larger sand clears, and longer color chains score extra.

## Builder's calls

These were not discussed with the player. They are sensible defaults and can be changed.

- **Tech:** TypeScript, Vite, and Vitest. Rendering on an HTML canvas. No UI framework. The menus are plain DOM.
- **Architecture:** the game rules are a pure, deterministic core with injected time and randomness. They are separate from rendering, input, audio, and storage, so the rules can be unit tested and the shell stays thin. Modes plug rule variations into one shared engine. A theme is a data bundle the renderer reads.
- **Board:** 10 columns × 20 visible rows, with hidden rows above for spawning.
- **Piece order:** a shuffled "bag" of all 7 shapes, dealt in a random order before the bag refills, so droughts can't happen.
- **Timing defaults:** auto-repeat delay ≈ 130 ms, repeat rate ≈ 10 ms, lock delay 500 ms that resets on a move or rotation up to 15 times.
- **Ready countdown:** a short 3-2-1 before each game. Pause with Esc or P.
- **Bomb frequency:** roughly 1 piece in 8 carries a bomb on one random square.
- **Sand resolution:** each block square crumbles into a grid of grains, about 6×6 per square. Sand mode uses 4 colors so that left-to-right paths are achievable.
- **Color mode rules:** each square of a piece gets its own random color from 4 colors. 4 or more same-colored squares touching edge-to-edge clear. After a clear, each remaining square falls individually until it lands, then matches are checked again, so chains can form.
- **What counts as a line for leveling:** In Bomb mode, a row counts when it is removed, not when it is filled. In Sand mode, each row's worth of grains removed (10 squares' worth) counts as one line. In Color mode, full rows count, and so does every 10 squares popped by color matches. The "lines" stat uses the same count.
- **Music intensity is separate from level.** The music has its own intensity input. In Marathon and the twist modes, intensity follows the level. In Sprint and Ultra it starts at mid intensity and rises with progress: the share of the 40 lines cleared, or the share of the 3 minutes used. Gravity in Sprint and Ultra follows level exactly as in Marathon, so high scores stay comparable.
- **Sand clears and pieces:** only a single-color path from wall to wall clears. A mixed-color band does not. Each piece in Sand mode is one color, so a locked piece is a solid clump of one color. Combos apply to consecutive pieces that each cause a sand clear. The back-to-back bonus does not apply in Sand mode.
- **Tunes:** one tune shared by the classic modes, plus one each for Bomb, Sand, and Color.
- **Scoring numbers:** 100, 300, 500, and 800 points (× level) for 1–4 rows. Back-to-back 4-row clears pay 1.5×. Combos pay 50 × combo count × level. Soft drop pays 1 per cell and hard drop 2 per cell.

## Left to the builder

- The gravity curve, the exact number of levels at which music layers join and the key changes, and the size of the twist-mode bonuses.
- The exact palettes, fonts, and effects for each theme within the looks described above.
- The exact composition of each tune.
- Default key bindings.
