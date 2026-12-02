# Design

Rules for Gridlet's look and feel. Settled through scored rounds; each rule lists the version that lost and why. Tokens live in `src/styles.css`.

## Theme

- Dark only for now. Neutrals are warm, not blue: ink `#121316`, surface `#1a1b1f`, raised `#25272c`, line `#2f3137`, text `#f3f0ea`, muted `#a29e96`. Settled 2026-12-02. Lost: the blue-tinted neon palette (round 1, rejected as the generic AI look).
- Gradients stay. The accent button, the game card art area, the rules header and the result time use the game's two-colour gradient. Settled 2026-12-02. Lost: solid accent fills (round 1: "liked the gradient", "old button looks better").
- Focus rings are 1px on the control's edge.

## Home

- Header: the Gridlet mark (a 3×3 dot grid with a line half drawn through it) beside the wordmark. No app-icon tile. Scored 8.
- Top: date, then a greeting by time of day (night owl before 5, early, morning, lunch 11 to 14, afternoon, evening, "still up?" from 22), then one gradient progress segment per game with "1 of 3 done today". No marketing headline. Lost: the tagline headline.
- Streak panel: glowing flame with the big number, "day streak", countdown chip, and the square week tiles that fill from the bottom by the share of dailies done. Scored 8. Lost: a plain sentence ("3 days in a row") with round day markers (round 1: "old flame is better, old week is better").
- Game card, top to bottom: puzzle drawing on a gradient tint, name (largest text on the card) with one chip holding fire and ice counts, tagline reserving two lines so cards align, three stat tiles with the value above a one-line label, then one row of equal height: the gradient "Play today's" button or a green-tinted "Solved in" block, plus a filled "Practice" button. Scored 9. Lost: gradient icon tiles and stat tiles that competed with the name (round 2: "drastically improve information hierarchy"), and a stats sentence instead of tiles (round 1: "keep the stats cards").

## Play

- Top bar: back, name with mode and difficulty below, the timer as plain tabular text, help. Progress is a 4px line in the game's colour. Scored 8.
- Undo, Clear and Hint form one toolbar with hairline dividers; the hint count sits inline. Scored 9.
- Plots: a drag stops at placed rectangles. Keep pushing for 450 ms and they fade, then give way. Faded means "this drag replaces it". Settled 2026-12-02. Lost: replacing whatever the drag touched.
- Trail: in a drag, the line takes exactly the cells the finger crosses and never draws a detour on its own. Outside the board, the finger counts as being on the nearest edge cell. Dragging back along the line from its head takes it back cell by cell. A press on one of its cells cuts it back to there, and the same press can draw on. A finger that crosses the line anywhere else gets the bump, and the line waits until it can go straight to the finger again. Settled 2026-12-02. Lost: cutting the line wherever a drag touched it, never shortening it in a drag, and a cursor that ran ahead of the finger after leaving the board.
- Flawless means no hints and no redraws. It's the only verdict a player sees. The leaderboard weighs hints and redraws into one number, but never shows it: a sparkle marks flawless runs, a lamp and a drop show what cost the others. Settled 2026-12-02. Lost: "flawless" for no hints alone, grades next to it, and visible points.
- Trail: ink. Redraws use up a reserve worth a third of the board, shown as drops under the progress line. Each time the line goes back counts as one correction and costs the square root of the cells redrawn, so one big rethink is cheap and constant fiddling isn't. Going back one cell in the same drag is free, so are undo and clearing by themselves. Out of ink, the whole line turns to hatched grey chalk and the game goes on. Lost: a drop per redrawn cell.
- Whatever stops the finger gives the same soft bump, sound and vibration, in every game. The harsher error is for wrong moves.
- Fuse tiles are tinted by value: each doubling turns the hue one step, so equal numbers match at a glance. Multipliers are dashed diamonds, not filled tiles. A proven dead end dims the board and centres one line of text over it.

## Dialogs

- Account: one dialog for joining, signing in and managing the account, opened from the header or by a daily. One gradient button per view, deleting asks again inside the dialog.
- Leaderboard: sits in the result dialog under the streak panel. Top ten in plain rows, the first three ranks and your own row in the game's colour. Outside the top ten, your row follows after a small gap.

- How to play: puzzle drawing on a gradient tint, then the rules with coloured step numbers, then the gradient button. Scored 9. Lost: muted plain numbers and a solid button (round 1).
- Result: centred title ("Nailed it!"), gradient time, flat badges, streak panel with the week tiles, share, up next. Scored 8. Lost: a left-aligned sentence layout with plain time (round 1: "keep the old one, but with the new neutrals").
