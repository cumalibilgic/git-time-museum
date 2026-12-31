# Architecture

Git Time Museum has three packages and one rule: data flows in one direction,
from Git to the picture.

```text
Git repository ─┐
GitHub API ─────┼─> RepositoryHistory ─> Timeline ─> plan + state ─> scene
Bundled demo ───┘     (JSON)             snapshots   floor plan      Three.js
     backend             shared                     frontend
```

| Package | Content | Must not know |
| --- | --- | --- |
| `shared` | Data model, timeline, file kinds, evolution, limits | Node.js, browser |
| `backend` | Git and GitHub readers, access rules, HTTP API | 3D |
| `frontend/src/museum/layout` | Floor plan, exhibit slots, routes, walls | Three.js |
| `frontend/src/museum` | Materials, light, exhibits, camera, tour, export | React |
| `frontend/src/{app,components,hooks}` | Interface, selection, time | Drawing |

## From commits to snapshots

`RepositoryHistory` is a list of commits from oldest to newest with the changed
files of each one. It holds names and numbers, never file contents.

- **Order.** The history follows the first parents of a branch. A merge is
  compared with its first parent, so it shows what it brought into the branch.
  Dates are displayed but never used for sorting, because clocks can be wrong.
- **Identity.** A file has a *life* from its creation to its removal. Renames
  detected by Git or GitHub continue the same life, so the exhibit keeps its history.
- **Incomplete histories.** When only the latest commits are loaded, or a clone
  is shallow, a baseline lists the files that existed before. They are not
  reported as added. Everything that is missing is written to `limitations`
  and shown in the Source panel.

`Timeline` answers what existed after commit *n* without replaying the whole
history for every step.

## From snapshots to rooms

The floor plan is computed once for the whole history, including folders that
exist only for a while. That is why rooms do not move while time passes.

- Every folder with files is a hall; its subfolders lie along a corridor behind it.
- Each exhibit has a slot. It keeps the slot while the file stays in that
  folder; free slots are used again.
- A hall opens as many bays as the selected commit needs.
- At most 40 files per hall get their own exhibit. The others are counted by an
  archive cabinet and stay listed in the list view. At most 160 halls are built;
  deeper folders are combined with their parent.

The result depends only on the history. The same repository always produces the
same museum.

## Drawing

`MuseumRenderer` receives a finished description and moves the camera. It knows
nothing about selection, playback or React.

- Frames are drawn only while something moves. `data-settled` on the canvas
  tells tests and scripts when the picture is final.
- Walls, ceilings and signs of one hall are merged; exhibits are instanced. The
  number of draw calls depends on the kinds of files, not on their number.
- Only halls near the visitor exist. Others are built one per frame.
- All textures are generated from seeded noise or painted on a canvas. The
  application downloads no pictures, models or fonts from other hosts.
- Daylight comes from one directional light, whose shadow map is redrawn only
  when something changes, and from an environment map. Corners are darkened by
  vertex colours, spotlights are light decals.
- Stone is one continuous texture that a small shader patch cuts into slabs, so
  joints line up with the building and no slab repeats its neighbour.
- `high` adds a planar floor reflection and contact shadows, `medium` has shadows
  and bloom, `low` has neither. With automatic quality the renderer first draws
  fewer pixels and then steps down when most frames take longer than 1/34 s.
- One step forward in time moves only what the commit changed: added exhibits
  rise, removed ones sink, moved ones lift off and settle. Steps back never play
  a removal, and reduced motion shows the result at once.

## Search

`searchFiles` in `shared` looks through all lives of the timeline, not only
through the current snapshot. Each match knows whether the file exists at the
selected commit, was removed before or appears later, and the interface opens a
commit at which it exists. While names are hidden it searches the neutral names.

## Tour and export

The tour is a list of shots chosen from recorded commits: the first commit, the
largest changes, important merges and the present state. The same script drives
the live tour and the recording. Pictures are drawn larger than needed, scaled
down and encoded by the browser. A comparison draws two commits with the same
camera; videos use `MediaRecorder`.

## HTTP API

| Request | Answer |
| --- | --- |
| `GET /api/status` | Allowed folders, preselected repository, whether a token is set |
| `GET /api/local/repositories` | Repositories found in the allowed folders |
| `POST /api/local/open` | History for `{ path, branch?, maxCommits? }` |
| `POST /api/github/open` | History for `{ url, branch?, maxCommits? }` |

Errors have a stable `code`, a `message` and often a `hint`. See
[SECURITY.md](../SECURITY.md) for the access rules.

## Decisions

- **Three.js without a React wrapper.** The scene changes in few, well-defined
  steps. A plain class keeps full control over the frame loop and over disposal.
- **`git` instead of a Git library.** The command line tool handles every
  repository format, and its rename detection is what users know. The price is
  careful hardening, which lives in `backend/src/git/runGit.ts`.
- **A local server instead of the File System Access API.** It works in every
  browser and reads packed repositories quickly.
- **The demo is a recorded Git history.** `scripts/build-demo.ts` commits the
  scenario into a real temporary repository and reads it with the normal code.
  A test rebuilds it and compares the result with the bundled file.
