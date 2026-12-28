<p align="center">
  <img src="docs/logo.png" alt="MapZ" width="128" height="128">
</p>

<h1 align="center">MapZ</h1>
<p align="center"><strong>by Primal Nomad</strong></p>
<p align="center"><a href="https://nomadliam.github.io/MapZ/">nomadliam.github.io/MapZ</a></p>

<p align="center">
  A borderless, always-on-top overlay for survival and extraction shooters.
  Drop waypoints, draw routes, and keep field notes over any game map — without stealing the mouse from the match.
</p>

<p align="center">
  <a href="https://nomadliam.github.io/MapZ/"><img alt="Website" src="https://img.shields.io/badge/Website-nomadliam.github.io%2FMapZ-b45309"></a>
  <a href="https://github.com/nomadliam/MapZ/releases/latest"><img alt="Download installer v1.0.0" src="https://img.shields.io/badge/Download%20installer-v1.0.0-b45309"></a>
  <a href="https://github.com/nomadliam/MapZ/blob/main/LICENSE"><img alt="License" src="https://img.shields.io/badge/license-MIT-slategray"></a>
</p>

---

## What it is

MapZ sits above a borderless game window. You plan on a real map, then lock the overlay so clicks pass through to the game. Profiles, pins, routes, notes, and layout persist locally.

**Included maps**

- Chernarus topographic (default) — 15,360 m, one pixel per meter
- Chernarus satellite — same scale

Any PNG, JPG, or WebP can be imported for Tarkov, Rust, or another server.

## Controls

| Key / control | Action |
| --- | --- |
| **F8** | Hide or show the overlay |
| **F9** | Lock (click-through HUD) or unlock (edit / move) |
| **S / M / L** | Window size presets |
| Corner grip | Drag to resize |
| Map / notes divider | Drag to change pane width |
| Opacity slider | 30%–100% |

While locked, only the **Edit / Move Overlay** pill accepts mouse input. Everything else goes to the game.

## Install

Windows installer (no build tools required):

**[Download MapZ for Windows](https://github.com/nomadliam/MapZ/releases/latest)**

Run the NSIS setup. A desktop shortcut is created. Updates can use GitHub Releases, or a custom mirror URL in overlay settings if GitHub is blocked.

## Build from source

Requires [Node.js](https://nodejs.org/) 20+ and Git. The bundled Chernarus maps are stored with Git LFS.

```bash
git lfs install
git clone https://github.com/nomadliam/MapZ.git
cd MapZ
npm install
npm run dev
```

Windows installer:

```bash
npm run build:win
```

The setup file is written to `dist/MapZ-1.0.0-setup.exe`. Do not ship `dist/win-unpacked` — that folder is a local unpack only.

| Script | Result |
| --- | --- |
| `npm run dev` | Overlay with live reload |
| `npm run build:win` | NSIS installer |
| `npm run typecheck` | TypeScript check |

## Using it in a match

1. Start MapZ, then start the game in **borderless windowed** mode.
2. **Load Map** if you are not on Chernarus — set the real-world width in meters.
3. Drop pins (Base, Stash, Loot, Danger, Objective, Custom) and draw a route for distance.
4. Keep session notes in the journal. Changes save automatically.
5. Press **F9** before you play so the overlay cannot steal clicks.
6. Press **F8** to hide it when you need a clean screen.

Data lives in your user folder as `profiles.json` (pins, routes, notes, layout, optional update mirror).

## Repository layout

```
src/main       Electron window, shortcuts, persistence, updater
src/preload    Context-bridge API
src/renderer   Overlay UI (React, Leaflet, Tailwind)
maps/          Bundled Chernarus topo and satellite sheets
build/         Application icons
docs/          Project site
```

## License

MIT © Primal Nomad
