# Music and Sound

## Overview

Original upbeat electronic chiptune, composed in code and synthesized at runtime with the Web Audio API. It speeds up with the game and builds in layers as intensity rises. Sound effects are synthesized the same way.

## Parent Domain

[`./stackfall.md`](./stackfall.md)

## Dependencies

- The browser Web Audio API.
- The game state supplies the mode, level, and progress (lines cleared, time elapsed).

## Core Requirements

### Must Have

- Four original tunes: one shared by Marathon, Sprint and Ultra, and one each for Bomb, Sand and Color.
- Voices: chip-style oscillators (square, pulse, triangle) and noise for percussion.
- **Intensity:** a number from 0 to 1 that drives the music. It is separate from level.
  - Marathon and the twist modes: intensity rises with level, reaching 1 at a high level.
  - Sprint: intensity starts at 0.4 and rises linearly to 1 with lines cleared ÷ 40.
  - Ultra: intensity starts at 0.4 and rises linearly to 1 with elapsed time ÷ 3:00.
- **Layers:** each tune has layers that join at rising intensity thresholds. In order: bass and a basic beat, then fuller drums, then lead melody, then arpeggios, then harmony.
- **Tempo:** rises with intensity from a base tempo to a maximum. Tempo changes only take effect at bar boundaries, so the beat never stutters.
- **Key changes:** the tune shifts up a key at set intensity steps. The shift only happens at a phrase boundary.
- Notes are scheduled ahead on the audio clock (lookahead scheduling), not with timers, so the music stays in time while the game is busy.
- Sound effects: move, rotate, lock, hard drop, hold, line clear (bigger for more rows), bomb detonation, sand clear, color pop (rising pitch for each chain step), level up, and game over.
- Controls: a mute toggle (key M and a button), plus separate music and sound effect volumes, saved with the settings.
- Pausing the game pauses the music. Game over stops it.

### Must Not Do

- No audio files: all sound is synthesized at runtime.
- No melodies from existing games.

## Resilience

- If Web Audio is unavailable, the game runs silently.
- Audio starts on the first user gesture, as browser autoplay rules require.

## Open Questions

- The exact composition, the intensity thresholds, and the tempo range are tuning, decided by ear during the build. Not blocking.
