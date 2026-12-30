# Contributing

Thank you for helping. Small, focused pull requests are the easiest to review.
For larger changes please open an issue first.

## Setup

You need Node.js 22.12 or newer and Git.

```sh
npm ci
npm run dev
```

The museum opens at <http://127.0.0.1:5173>. To work with your own repositories
pass a folder: `npm run dev -- --allow <folder>`. Changes in `backend/` need a
restart; the frontend reloads by itself.

## Before you open a pull request

```sh
npm run check
npx playwright install chromium
npm run test:e2e
```

`npm run check` runs the type check, the linter, all unit and integration tests
and the production build. Set `PLAYWRIGHT_CHANNEL=chrome` to use an installed
Chrome instead of downloading Chromium. `E2E_BROWSER=firefox` or `webkit` runs
the same tests in another engine; CI does this for every pull request.

## Rules that keep the museum honest

- Everything visible comes from Git or GitHub data. Decoration must not look
  like a fact about the repository.
- When data is missing or shortened, the Source panel says so.
- Parents decide the order of commits, never dates.
- An exhibit keeps its place for as long as its file exists.
- Everything in 3D is also reachable in the list view and with the keyboard.
- No telemetry and no requests to other hosts.

## Code

- TypeScript is strict. Avoid `any` and type assertions that hide a problem.
- `shared` has no dependencies and knows neither Node.js nor the browser.
- Layout code in `frontend/src/museum/layout` stays free of Three.js, so it can
  be tested without a browser.
- Tests create repositories in temporary folders and never use the network.
- End-to-end tests wait for `data-ready`, `data-settled` and other real states,
  not for a fixed time.
- After visible changes run `npm run screenshots`. The animation in the README is
  a video from the Share dialog, converted with
  `ffmpeg -i tour.webm -vf fps=12,scale=720:-1 -c:v libwebp_anim -quality 55 -loop 0 docs/images/tour.webp`.
- After changing `demo/scenario.ts` run `npm run demo:build` and commit the result.

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/),
for example `fix: keep renamed files in their slot`.
