# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and
the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Search for files by name or path in the whole history, including moved,
  removed and later files, next to the commit search (`/` or `Ctrl K`)
- History of every file with all commits that touched it
- List of large changes, `Page Up` and `Page Down` to jump between them, and a
  preview above the timeline
- Optional 30-second introduction that can be skipped and started again
- Pictures of the atrium, the selected exhibit and the building, and pictures
  that compare two commits
- Movements that show what a commit did: exhibits rise, sink, leave and arrive

### Changed

- New stone, metal, wood and glass surfaces, daylight, soft contact shadows,
  door frames, display cases and labels
- The start page explains the idea and shows the demo growing
- The camera starts, turns and stops more softly; tour shots face the changes
- Automatic quality lowers the resolution before it removes an effect and
  recognises graphics without a separate card
- Videos use 1920 × 1080 with high quality

### Fixed

- The commit search showed real commit messages while names were hidden
- The tour showed the ground beside halls that did not exist yet
- Letter keys did nothing after the timeline had been used
- Graphics memory was not released completely when halls were rebuilt

## [0.1.0] - 2026-12-30

First version.

### Added

- 3D museum with halls for folders and exhibits for files, generated from the
  history of a repository
- Time machine with playback, commit search and markers for added, changed,
  moved and removed files
- Local repositories in explicitly allowed folders and public GitHub repositories
- Guided and free exploration, museum map, view of the whole building
- Cinematic tour, PNG pictures and 15 second video recordings
- Project evolution, exhibit history and a panel about sources and limits
- Reload, back button and `?github=owner/repository` links keep the open museum
- List view for keyboards, screen readers and browsers without WebGL
- Three quality levels with automatic selection
- Bundled demo "Ocean Research Platform" and a static build for GitHub Pages

[0.1.0]: https://github.com/cumalibilgic/git-time-museum/releases/tag/v0.1.0
