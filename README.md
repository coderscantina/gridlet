# Gridlet

Nine small logic puzzles. A fresh set every morning, endless practice in between.

**Play: [gridlet.coderscantina.com](https://gridlet.coderscantina.com)**

![Gridlet on a phone: home, Perch and Pack](docs/screenshots.png)

Built for the phone first. Install it (the Install button on Android, Share → Add to Home Screen on iPhone) and it opens full screen, works offline and buzzes along with every move. Practice needs no account. Dailies do, because they have a leaderboard: pick a nickname and confirm with a passkey. No email, no password, no ads.

## The games

| | |
| --- | --- |
| **Trail** | Draw one line through every cell, passing the numbered dots in order. Walls on medium and hard. Every puzzle has exactly one solution. |
| **Plots** | Split the grid into rectangles. Each holds one number, and that number is its area. Some clues fix the shape. Exactly one solution. |
| **Weave** | Words snake through a letter board of changing shape, and every letter belongs to exactly one of them. The clue only hints at what links them, a key word says it. 100 themes, and a daily theme returns only after all the others. |
| **Fuse** | A full board of numbers and ×2/×4 multipliers. Push a tile one step onto an equal neighbour to add them, or onto a multiplier to scale it, until one tile is left. One careless move can strand a number, and the board tells you the moment that happens. |
| **Glide** | Swipe, and the puck slides until something stops it. Collect every star before you run out of moves. Holding a swipe shows where it would end. |
| **Perch** | One bird per row, column and coloured area, and none may touch. Exactly one solution, and you never have to guess. |
| **Pack** | Drag the pieces from the tray until they fill the board. They don't turn, and they fit in exactly one way. |
| **Dusk** | Suns and moons, three of each in every row and column, and never three in a row. An = joins two of a kind, a × keeps them apart. Exactly one solution, and you never have to guess. |
| **Float** | Blow up balloons from 1 to 6, each number once in every row, column and box. Notes for what could go where. Exactly one solution, and you never have to guess. |

Stuck? Hints show the next correct step. In Fuse and Glide a hint first steps back over moves that led nowhere.

## How it works

- **Daily puzzles** are seeded from `game:YYYY-MM-DD`, so everyone gets the same board on the same day. Difficulty ramps through the week: easy Monday, medium Tuesday to Thursday, hard Friday to Sunday.
- **Practice** uses a random seed that lives in the URL, so sharing the link challenges a friend to the same puzzle.
- **The daily run**: choose which games you want to solve every day, and play them one after the other. They set the day's goal, the others stay playable. The last one completes the day and its picture. One daily, from any game, keeps the day streak.
- **Streaks** grow with every solved daily. There is one for the day, kept alive by any daily, and one per game. Each starts with a freeze that covers a missed day and earns another every seven days, up to two.
- **Past dailies** can be played from the calendar, back to the first one. They fill their day and count for mastery and emblems, but not for streaks and leaderboards. So a generator must keep making the same puzzles for days that have passed.
- **Mastery and emblems** are worked out from the solved dailies, like the streaks. See `src/core/journey.ts`.
- **Sound** is synthesized, there are no audio files. `src/core/audio.ts` has an instrument for every game, a new game needs one too.
- **Leaderboards** rank each daily by the least ink spent on hints and corrections, then time. The server rebuilds the day's puzzle and checks the finished board, so an unsolved board can't get in. It can't check the clock, which runs on the player's device.
- **Friends**: an invite link works for everyone who gets it, for a week. Friends see each other's nickname, times and solved games per day, and the best in each game gets its crown. Up to 30 friends.
- **Sharing** gives a text with a link to the same puzzle and a picture, both without spoilers. The preview for links is `public/og.png`.
- **Offline results** wait on the device and are sent later. A daily's leaderboard stays open for two days after the day has ended everywhere. Later results still count for your streak.
- **What is stored**: the server keeps the nickname, the public half of the passkey, the daily results, best times, your choice of games and your friends. Sign in on another device and your streaks are there, since they are worked out from the results. Deleting the account deletes all of it. Unfinished boards stay on the device.
- **Generators** are deterministic and checked by tests: Trail and Plots by a solver that proves a unique solution, Fuse by building each board backwards from a single tile so a solution always exists. Glide finds the shortest solution and adds a few spare moves, Perch solves every board by deduction alone, Pack tries all ways to fit the pieces, Dusk takes givens away for as long as single lines still give the next cell away, and Float for as long as deduction alone still fills the board.
- **Difficulty** is measured. `rating.ts` in each game estimates how much reasoning a board takes, for example how many steps of deduction, or how far a wrong turn leads before it shows. `src/core/quality.ts` builds several boards per puzzle and takes the first one that suits the difficulty. Dailies from before `RATED_FROM` keep the boards they had.

## Development

Vue 3, TypeScript, Tailwind 4, reka-ui and vue-i18n (English and German). [Bun](https://bun.sh) runs everything.

```sh
bun install
bun run dev         # http://localhost:5173
bun run test        # generator and rules tests
bun run typecheck
bun run lint
bun run build       # static site in dist/
bun run build:api   # Lambda bundle in dist-api/
bun run quality     # how hard the puzzles are, per game and difficulty
```

`bun run dev` also runs the API under `/api`, with a store that forgets everything on restart. The API tests run against that store, and against DynamoDB too when you give them one:

```sh
docker run --rm -p 8000:8000 amazon/dynamodb-local
DYNAMODB_ENDPOINT=http://localhost:8000 bun run test
```

`TABLE=<table> bun run quality --real` also compares the ratings to how long players took for past dailies. It only reads from the table.

### Adding a game

1. Create `src/games/<id>/` with a generator, a `rating.ts`, a board component and an `index.ts` that calls `defineGame` (see `src/core/types.ts`).
2. Add it to `games` in `src/core/registry.ts`, and write a `verify.ts` that checks a finished board for the leaderboard. Register it in `src/core/verify.ts`.
3. Add `games.<id>` strings to `src/i18n/en.ts` and `de.ts`, and a drawing to `src/components/GameArt.vue`.
4. Give it an instrument in `src/core/audio.ts` and an emoji for shared results in `src/core/share.ts`.

The shell (`src/pages/PlayPage.vue`) owns the timer, undo, hints, saving, streaks and the win screen. A board only renders `puzzle` and `state`, and emits `update:state`, plus `checkpoint` before each gesture so undo has a point to return to.

Look and feel rules live in [docs/design.md](docs/design.md).

## Deployment

Every push to `main` runs lint, tests and the build, then updates the API's Lambda and syncs `dist/` to a private S3 bucket behind CloudFront ([.github/workflows/deploy.yml](.github/workflows/deploy.yml)). Hashed bundles are cached for a year; everything else revalidates on each visit. The bucket, distribution, Lambda, DynamoDB table and the GitHub OIDC deploy role are defined in [infra/template.yaml](infra/template.yaml), as the stack `gridlet` in `eu-west-1`. The workflow doesn't touch that stack, so update it by hand before pushing code that needs the change.

Passkeys are tied to the domain. Moving Gridlet to another one locks every player out.

## License

[MIT](LICENSE)
