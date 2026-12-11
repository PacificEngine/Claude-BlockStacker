# Twist Modes: Bomb, Sand, Color

## Overview

Three modes that change how blocks clear. Each one is a set of rule variations on the shared engine described in the domain spec. Leveling, gravity, controls and game over work as in Marathon unless stated otherwise here.

## Parent Domain

[`./stackfall.md`](./stackfall.md)

## Dependencies

The core engine: board, pieces, line detection, gravity, scoring and the seeded random generator.

## Core Requirements

### Bomb mode

- Each new piece has a 1 in 8 chance of carrying a bomb on one of its 4 squares, chosen at random. The bomb stays with that square through rotation.
- When a locked piece completes rows:
  - **No completed row has a bomb:** nothing clears. Those rows stay on the board as stuck full rows.
  - **At least one completed row has a bomb:** every row this piece completed is removed. Stuck rows from earlier pieces are not removed as rows (per the player). Each bomb in the removed rows detonates.
- Blast size: let *n* = the number of rows this piece completed + the number of stuck full rows on the board at that moment (per the player). The blast is a square of side `min(n + 2, 8)`, so 1 → 3×3, 2 → 4×4, 3 → 5×5, 4 → 6×6, with a cap of 8×8.
- Blast placement: for an odd side *s*, the blast extends `(s−1)/2` cells in each direction from the bomb. For an even *s*, it extends `s/2 − 1` cells left and down and `s/2` cells right and up. Squares outside the board are ignored.
- Chain reactions: a blast that covers a bomb that has not detonated yet sets it off, with the same side *s*. Each bomb detonates at most once per resolution (per the player).
- The order of resolution: remove the completed rows and collapse the rows above them, then work out all blasts and chain reactions against the remaining board using the bombs' positions after the collapse, clear every square covered by a blast, and finally apply column gravity. Column gravity means each column's remaining squares fall straight down with no gaps.
- After column gravity, rows that became full do not clear by themselves. They are stuck rows, unless they contain a bomb, in which case they resolve as if a piece had completed them. *(builder's call)*
- Lines for leveling: each row removed by a row clear counts 1. Squares cleared by blasts count 1 line for every 10 squares, rounded down per resolution.
- Each detonation reports its center (after the collapse) and side, so the screen can draw its burst over the blast area.
- Bonus: each detonation scores 25 × squares destroyed by that blast × level. *(builder's call, tunable)*

### Sand mode

- Pieces in Sand mode are one solid color per piece, from a palette of 4 colors.
- A piece falls and is controlled as a normal solid piece. It collides with the sand surface at grain resolution.
- On lock, each of the piece's squares becomes a 6×6 block of grains of the piece's color, so the sand grid is 60 × 120 grains (plus the hidden spawn area).
- The active piece is solid to sand. Grains never move into the cells the falling piece occupies.
- Grain physics, each simulation step: a grain moves down if the cell below is empty. Otherwise it moves diagonally down-left or down-right if empty, picking randomly when both are. Otherwise it stays.
- Clear rule: after the sand settles each step, any connected same-color region (8-way connectivity) that touches both the left wall and the right wall is removed entirely. Mixed-color bands never clear.
- Top out: the game ends if a newly spawned piece overlaps sand.
- Lines for leveling: grains removed ÷ 360 (one row's worth: 10 squares × 36 grains), with the remainder carried over.
- Combo: consecutive pieces that each cause a sand clear build a combo, as in the domain spec. The back-to-back bonus does not apply.
- Bonus: 1 point per grain removed × level. *(builder's call, tunable)*

### Color mode

- Each square of each piece gets its own random color from a palette of 4.
- After a piece locks:
  1. Full rows clear and score as in the domain spec.
  2. Any group of 4 or more same-colored squares connected edge to edge (4-way) is removed.
  3. Every remaining square falls straight down individually until it lands, so there are no floating squares.
  4. Steps 1–3 repeat until nothing clears. Each repeat after the first is a chain step.
- Lines for leveling: full rows count 1 each. Color-matched squares count 1 line for every 10 squares, with the remainder carried over.
- Bonus: each removed color group scores 10 × squares × chain step × level, where the first step is chain step 1. *(builder's call, tunable)*

### Must Not Do

- Bomb mode must not clear a completed row that has no bomb, outside a blast.
- Sand mode must not clear a band that is wall-to-wall but made of mixed colors.

## Performance & Scalability

- Sand physics and region detection for a 60 × 120 grain grid fit inside one frame at 60 fps.

## Open Questions

- Bonus values are tuning, not blocking.
