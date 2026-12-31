# Git Time Museum

**Explore your repository's history as a living 3D museum.**

[![CI](https://github.com/cumalibilgic/git-time-museum/actions/workflows/ci.yml/badge.svg)](https://github.com/cumalibilgic/git-time-museum/actions/workflows/ci.yml)

[Türkçe](README.tr.md)

**[Open the live demo](https://cumalibilgic.github.io/git-time-museum/)**. It shows the bundled example; run
the museum on your computer to explore your own repositories.

![A tour from the first commit of the demo to the finished building](docs/images/tour.webp)

![The atrium with daylight, exhibits, the museum map and the timeline](docs/images/atrium.jpg)

Folders become halls, files become exhibits, and the timeline takes the whole
building back to any commit.

- **Real history.** Every hall, exhibit and marker comes from Git or GitHub data.
- **Time machine.** Play the history or jump to a commit. New exhibits rise from
  the floor, removed ones sink, moved ones leave and arrive through the air.
- **Find any file.** Search names and paths of the whole history, including files
  that were moved or removed long ago, and walk straight to them.
- **Your repositories.** Open local folders you allow, or a public GitHub address.
- **Cinematic Tour.** A camera journey through the largest changes, also as a
  15 second WebM or MP4 video. Pictures, also before and after a commit, are PNG.
- **Works for everyone.** Keyboard, touch, reduced motion, and a complete list
  view for screen readers and browsers without WebGL.
- **Private.** Runs on your computer. No telemetry, no uploads.

| | |
| --- | --- |
| ![A hall with framed pictures for image files](docs/images/hall.jpg) | ![A Python file as a double helix in a glass cylinder](docs/images/exhibit.jpg) |
| ![The search finds a file that was removed](docs/images/search.jpg) | ![The building before and after a refactoring](docs/images/before-after.jpg) |
| ![A large refactoring: outlines show where files were moved or removed](docs/images/time-machine.jpg) | ![The whole building from above](docs/images/building.jpg) |

## Quick Start

You need [Node.js](https://nodejs.org) 22.12 or newer and [Git](https://git-scm.com).

```sh
git clone https://github.com/cumalibilgic/git-time-museum.git
cd git-time-museum
npm ci
npm start -- --open
```

The first start builds the museum, then your browser opens
<http://127.0.0.1:4310>. Choose **Explore Demo Museum**. Stop the server with
`Ctrl+C`. After an update run `npm ci` and `npm run build`.

## Installation

The steps above are the whole installation. Nothing is installed globally. See
[docs/windows.md](docs/windows.md) for Windows, PowerShell and WSL.

| Option of `npm start -- …` | Effect |
| --- | --- |
| `--repo <path>` | Allow one repository and preselect it |
| `--allow <path>` | Allow every repository below a folder, repeatable |
| `--port <number>` | Use another port than 4310 |
| `--open` | Open the museum in your browser |

| Variable | Effect |
| --- | --- |
| `GTM_ALLOWED_ROOTS` | JSON array of folders, same as `--allow` |
| `GTM_PORT` | Same as `--port` |
| `GITHUB_TOKEN` | Raises the GitHub request limit. Stays in the server. |

## Usage

**Local repository.** No folder is readable until you allow it:

```sh
npm start -- --allow "/home/me/code"
```

Choose **Open Local Repository** and pick one from the list.

**GitHub repository.** Choose **Explore GitHub Repository** and enter an address
such as `https://github.com/owner/repository`, or only `owner/repository`. The
museum can be linked as <http://127.0.0.1:4310/?github=owner/repository>.

On the first visit a 30-second introduction shows the timeline, a hall and an
exhibit. Start it again from **Help**.

**Finding files.** The search covers every file of the loaded history. A file
that was removed opens at the last commit that has it. The **Exhibit** tab lists
every commit that touched a file.

**Moving around.** Click a door, an exhibit, the floor or a hall on the map. Or
walk by yourself:

| Key | Action | Key | Action |
| --- | --- | --- | --- |
| `W A S D`, arrows | Walk | `Space` | Play or pause the history |
| `Q` `E`, drag | Look around | `,` `.` | Previous or next commit |
| `Shift` | Walk faster | `Home` `End` | First or latest commit |
| `R` | Reset camera | `T` | Cinematic Tour |
| `F` | Focus exhibit | `L` | List view |
| `O` | Whole building | `H` | Hide the interface |
| `/`, `Ctrl K` | Find a file or commit | `Page Up` `Page Down` | Previous or next large change |

**Sharing.** The Share dialog saves a PNG of the current view, the atrium,
the selected exhibit or the building, compares two commits side by side, or
records a tour. **Hide all names**
replaces repository, folder, file and commit names first.

Screens, pictures and books are symbols for a file type. The museum never reads
or shows file contents.

## Demo

The bundled *Ocean Research Platform* is a fictional project with 22 commits,
recorded in a real Git repository. It works offline. Open it directly with
<http://127.0.0.1:4310/?demo>. Add `&quality=low`, `medium` or `high` to choose
the graphics, or `&view=list` for the list view.

`npm run build:pages` creates a static version in `frontend/dist-pages` for GitHub
Pages. It contains the demo, the time machine and the tour; local and GitHub
repositories need the server and say so. The **Pages** workflow publishes it
after CI has passed on `main`.

## Architecture

| Folder | Content |
| --- | --- |
| `shared/` | Data model and timeline, without dependencies |
| `backend/` | Fastify server on `127.0.0.1` that reads Git and GitHub |
| `frontend/` | React interface and Three.js museum |
| `demo/` | Scenario and recorded history of the demo |

[docs/architecture.md](docs/architecture.md) explains how commits become rooms.

## Performance limits

| Limit | Value |
| --- | --- |
| Local commits | 1,000 at first, up to 10,000 with **Source > Load Older Commits** |
| GitHub commits | 30 without a token, 200 with one, at most 1,000 |
| Exhibits in one hall | 40, further files are in the hall's archive and in the list view |
| Halls | 160, deeper folders are combined with their parent |

The Source panel names everything that was shortened. GitHub needs at least one
request per commit; without a token it allows 60 requests per hour. Clone a
repository to see its complete history.

Measured with `npm run measure` on an Intel Core i7-14700HX with an NVIDIA RTX
4070 Laptop GPU, Windows 11, Chrome 159, 1920 × 1080, walking through the museum:

| Museum | Quality | Frames per second | 95 % of frames within |
| --- | --- | --- | --- |
| Demo | High | 88 | 21.6 ms |
| Demo | Medium | 113 | 14.1 ms |
| Demo | Low | 139 | 7.1 ms |
| Generated, 5,000 files, 1,000 commits | High | 129 | 13.9 ms |

The server read the generated repository in 1.9 s, and one step in time took
32 ms. These are results of one fast computer. Without a graphics card the 3D
view is slow; use the list view there.

## Privacy

- The server accepts connections from your computer only.
- It reads only folders you allow and never changes a repository.
- It contacts `api.github.com` only, and only when you open a GitHub repository.
- Pictures and videos are created in your browser and saved locally.

[SECURITY.md](SECURITY.md) describes the protection and its limits.

## Development

```sh
npm run dev
```

starts the server and Vite at <http://127.0.0.1:5173>. Further commands:

| Command | Purpose |
| --- | --- |
| `npm run check` | Type check, lint, tests and production build |
| `npm run demo:build` | Record the demo history again |
| `npm run screenshots` | Take the pictures of this page, with `-- --tour` also the animation |
| `npm run measure` | Measure loading and drawing |

## Tests

```sh
npm test
npx playwright install chromium
npm run test:e2e
```

Unit tests cover the timeline, layout, routes, tour and camera. Integration tests
read real Git repositories in temporary folders and a simulated GitHub API. The
end-to-end tests use the production build on desktop and phone sizes, without
WebGL, with reduced motion, and below a project path like on GitHub Pages. CI runs
them in Chromium, Firefox and WebKit, the engine of Safari.

## Contributing

Ideas and fixes are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). The bundled fonts Jost and Hanken Grotesk use the SIL Open Font License.
