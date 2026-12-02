# Design

Rules for Gridlet's look and feel. Settled through scored rounds; each rule lists the version that lost and why. Tokens live in `src/styles.css`.

## Theme

- Dark only for now. Neutrals are warm, not blue: ink `#121316`, surface `#1a1b1f`, raised `#25272c`, line `#2f3137`, text `#f3f0ea`. Settled 2026-12-02. Lost: the blue-tinted neon palette (round 1, rejected as the generic AI look).
- Muted text is the text colour at 72% opacity, the `muted` token, and at 85% on the tinted top of the result. Never a grey of its own: on a tint it turned muddy and lost contrast. Settled 2026-12-02. Lost: muted `#a29e96`.
- Gradients stay. The accent button, the game card art area, the rules header and the result time use the game's two-colour gradient. Settled 2026-12-02. Lost: solid accent fills (round 1: "liked the gradient", "old button looks better").
- Focus rings are 1px on the control's edge.
- Icons are Heroicons: 24 outline for icon buttons, 20 solid inside text buttons, 16 solid at 16px and below. Stand-ins where Heroicons has no match: a shield for the streak freeze, signal waves for vibration, a brush for ink, Gridlet's own bird for Perch. Settled 2026-12-02. Lost: Lucide.

## Motion

Settled 2026-12-02.

- Every effect has a cause on the board: speed, an impact, a drop spent. Nothing sparkles by itself while the player thinks. Perch's birds are alive, so they may breathe, blink and look around, but they stay on their cell.
- Sparks, dust and confetti come from `burst` in `src/core/particles.ts`, on one canvas that exists only while something flies. A board picks shape, colours and force, it never draws particles itself.
- What things are made of decides how they move. Plots are jelly, Fuse tiles are heavy, Pack pieces are wooden, ink is a string of drops.
- Force grows with what happened: the number in Fuse, the distance in Glide, the speed in Trail.
- A solved board has `WAVE_MS` for its own finish, then the chord and the confetti land together. Boards emit `finale` with the element the confetti comes from, and how long the result should wait if they have more to show.
- With reduced motion there are no particles, springs or delays, and every game plays the same.

## Home

- Header: the Gridlet mark (a 3×3 dot grid with a line half drawn through it) beside the wordmark. No app-icon tile. Scored 8.
- Top: date, then a greeting by time of day (night owl before 5, early, morning, lunch 11 to 14, afternoon, evening, "still up?" from 22), then one progress segment per daily the player aims for with "1 of 3 done today". Solved dailies fill them from the left in their game's gradient, whichever games they are. No marketing headline. Lost: the tagline headline.
- Streak panel: glowing flame with the big number, "day streak", countdown chip, and the square week tiles that fill from the bottom by the share of dailies done. Scored 8. Lost: a plain sentence ("3 days in a row") with round day markers (round 1: "old flame is better, old week is better").
- Game card, top to bottom: puzzle drawing on a gradient tint, name (largest text on the card) with one chip holding fire and ice counts, tagline reserving two lines so cards align, three stat tiles with the value above a one-line label, then one row of equal height: the gradient "Play today's" button or a green-tinted "Solved in" block, plus a filled "Practice" button. Scored 9. Lost: gradient icon tiles and stat tiles that competed with the name (round 2: "drastically improve information hierarchy"), and a stats sentence instead of tiles (round 1: "keep the stats cards").
- Daily games: the picked games are cards under "Your daily games", with a "Choose" button beside the heading. The others are compact rows under "More games". Three or six cards make rows of three on wide screens. The week tiles fill by the goal of their own day, so a new choice never changes the past.
- Footer: imprint and privacy as plain muted text links to coderscantina.com, below the streak rules.

## Play

- Top bar: back, name with mode and difficulty below, the timer as plain tabular text, help. Progress is a 4px line in the game's colour. Scored 8.
- Undo, Clear and Hint form one toolbar with hairline dividers; the hint count sits inline. Scored 9.
- Plots are drawn as jelly: the edge in front bulges, the sides thin out behind it, the preview leans towards the finger. A plot that is pushed against dents, hints ooze out of their clue, and removed plots are sucked back into it. Not an SVG blur filter, that is slow on phones at board size.
- Trail heats up with the player's speed: sparks first, then the tip catches fire. The flame is one drawn shape in four flat colours that lies on the line, trails further behind the faster it goes, and stands up when the finger rests. Going back or a wrong number puts it out. In chalk there is only dust. A solved line burns through once, from 1 to the last number. Settled 2026-12-02. Lost: a cloud of soft glowing blobs, with a pale tint on the hot part of the line.
- Fuse: a fired tile hits after 120 ms, and the new number shows on impact. The neighbours are pushed away. After the last merge a lit fuse runs around the tile, then it swells and throws out every piece the board started with, numbers and multipliers. They bounce off the board and each other and stay as a pile. Settled 2026-12-02. Lost: plain shards.
- Weave: letters of a found word fly to their slots. A miss turns red and fades.
- Plots: a drag stops at placed rectangles. Keep pushing for 450 ms and they fade, then give way. Faded means "this drag replaces it". Settled 2026-12-02. Lost: replacing whatever the drag touched.
- Trail: in a drag, the line takes exactly the cells the finger crosses and never draws a detour on its own. Outside the board, the finger counts as being on the nearest edge cell. Dragging back along the line from its head takes it back cell by cell. A press on one of its cells cuts it back to there, and the same press can draw on. A finger that crosses the line anywhere else gets the bump, and the line waits until it can go straight to the finger again. Lifting the finger finishes the line when the last number is the only cell left and next to it. Settled 2026-12-02. Lost: cutting the line wherever a drag touched it, never shortening it in a drag, and a cursor that ran ahead of the finger after leaving the board.
- Weave: the trace takes the cells the finger crosses and goes back one letter at a time, as in Trail. On release, a word also counts when the finger only grazed its last letter, ran one letter past it, or cut a turn through the opposite corner. Letters the finger never reached are not filled in. The right word on letters another word needs is a miss and costs ink like any wrong word. Settled 2026-12-02. Lost: cutting the trace back wherever the finger touched it, reading only the exact cells, and moving such a word to its intended letters.
- Weave board: blanks that reach the edge aren't drawn, so the letters show the board's shape. Enclosed blanks are hatched. The key word comes first among the slots with a key icon and an accent ring, and its line and slots use the game's gradient. The title is a clue, never the theme's name. On screens under 700px high the word list is compact, so the board keeps finger-sized cells. Settled 2026-12-02.
- Flawless means no hints and no corrections, in every game. It's the only verdict a player sees. The leaderboard weighs hints and corrections into one number, but never shows it: sparkles mark flawless runs, a lamp and a brush show what cost the others. Settled 2026-12-02. Lost: "flawless" for no hints alone, grades next to it, and visible points.
- Glide: a swipe counts anywhere on the board and slides on release. While the finger is down, a dotted line and a ring show where the puck would stop. Sound, trail and stars follow the puck's speed. The board dims only when the moves run out or the last stars can't be reached, not after every detour.
- Perch: areas are muted and have a gap between them, so they don't depend on hue alone. Birds take their area's full colour. Small dots mark cells the birds rule out, crosses are the player's own. A bird flies in from the nearer side, and its colour runs over the cells it rules out. Birds look at the finger, or at the newest bird. On a ruled-out cell another bird tries to land and is told off: the birds in the way puff up, with a line from each to the cell, and the area lights up if that is the reason. The solved flock sings, flies once around the board and lands again. The still `BirdMark` stays the icon.
- Pack: every piece is one element that flies between tray and board. A piece from the tray floats above the finger, a dashed outline shows where it lands. Tray slots never move up, so nothing shifts under the finger.
- Colours mixed into a neutral use `shade`, not `mix`. Safari turns orange into pink otherwise. A board is a padded box around an `aspect-square w-full` grid. Padding and `aspect-square` on the same element come out too tall there.
- Ink: doing something again uses up a reserve of 8, 12 or 16 drops by difficulty, shown under the progress line. In Trail that's a cell drawn again, in Plots ground covered again, in Weave released letters used again or a word that isn't one, in Fuse and Glide a move made again, in Pack ground covered again, in Perch a second bird in the same area, so guessing doesn't pay. Going back starts a new correction, and each costs the square root of the strokes made again, so one big rethink is cheap and constant fiddling isn't. A hint costs 5 drops, the weight it has on the leaderboard, so two hints empty the gauge on easy, three on medium and four on hard. Undoing a hint gives nothing back. Undo and clearing cost nothing by themselves, nor does going back one Trail cell in the same drag. Settled 2026-12-02. Lost: a drop per redrawn cell, and hints that left the gauge full.
- The gauge shows ink as a string of drops. Spent ones sag, pinch off and fall, with the price beside them for a moment. Dots mark where they were.
- Out of ink, the game goes on in chalk: Trail's line turns to hatched grey, the other boards lose most of their colour. Not all of it, Fuse tiles and Plots clues are told apart by hue.
- Whatever stops the finger gives the same soft bump, sound and vibration, in every game. The harsher error is for wrong moves.
- Fuse tiles are tinted by value: each doubling turns the hue one step, so equal numbers match at a glance. Multipliers are dashed diamonds, not filled tiles. A proven dead end dims the board and centres one line of text over it.

## Dialogs

- Account: one dialog for joining, signing in and managing the account, opened from the header or by a daily. One gradient button per view, deleting asks again inside the dialog.
- Leaderboard: sits in the result dialog under the streak panel. Top ten in plain rows, the first three ranks and your own row in the game's colour. Outside the top ten, your row follows after a small gap.

- How to play: puzzle drawing on a gradient tint, then the rules with coloured step numbers, then the gradient button. Scored 9. Lost: muted plain numbers and a solid button (round 1).
- Flawless result: a seal in the game's gradient with a few twinkling sparkles, "Flawless!" as the title instead of a random one, and "No hints, no corrections" below. The glow behind it is taller and stronger. The check is ink on the gradient, not a hole in it, and no text on the tint uses the accent. Other results show what they cost as badges in the text colour. Settled 2026-12-02. Lost: a small green badge among the others.
- Result: centred title ("Nailed it!"), gradient time, flat badges, streak panel with the week tiles, share, up next. The panels are darker than the dialog, not lighter. A personal best and an earned freeze are solid badges with ink text. Scored 8. Lost: a left-aligned sentence layout with plain time (round 1: "keep the old one, but with the new neutrals").
