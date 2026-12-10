# Dino Runner 3D

A browser game: the Chrome offline dinosaur, rebuilt as a gray voxel T-rex running through a black neon world. The camera sits at an angle so the run still reads left to right, but the grid, pylons, and track have real depth.

Play it here once GitHub Pages is on: **[https://gio300.github.io/dino-runner-3d/](https://gio300.github.io/dino-runner-3d/)**

## Roblox

A playable Roblox port lives in [`roblox/`](roblox/README.md). Open `roblox/DinoRunner3D.rbxlx` in Roblox Studio and press Play, or serve the Rojo project. It is a private draft and is not published.

## Play

This is a static site (no build step). ES modules need a local server — opening the file directly will not load the game.

```bash
python3 -m http.server 8080
```

Then open http://localhost:8080/

Three.js is loaded from a CDN. The high score and any track you save live in `localStorage` on that origin.

### Endless run

The dino runs in a straight line on one of four directions, like Temple Run on a grid. Left and right snap it through a quick 90 degree turn, then it keeps running straight. Speed climbs. Score is distance. Your best is kept on this device.

- **Turn** — A, D, Left arrow, Right arrow, a horizontal swipe, or D-pad left/right. Each press is one crisp 90 degree turn. Hold to keep turning. The ground is an endless neon grid that recenters on the dino. Obstacles spawn along the line you are running.
- **Camera** — drag on the game screen (mouse or touch) to orbit yaw and pitch. A quick sideways swipe turns the dino instead. The view swings in behind each new heading. A manual offset eases back once you have been idle for about a second and a half.
- **Jump** — Space, W, Up arrow, tap the screen, the big JUMP button, or D-pad up. Let go early for a short hop. A drag does not jump.
- **Duck / slide** — S, Down arrow, hold DUCK, or D-pad down. Duck under low pterodactyls. Run under the high ones. Ducking in the air drops you faster.
- **Run / boost** — hold Shift or RUN to sprint.
- **Pause** — P, Esc, or PAUSE.

On a phone the game sits in a handheld frame: title on the top and bottom, OFF/ON and SOUND on the top bar, and a control deck under the screen (D-pad plus JUMP, DUCK/SLIDE, and RUN/BOOST). Build mode swaps those for PLACE and ERASE; the D-pad pans the track and changes height.

**Settings** (SET) saves to this browser:

- **Screen size** — SMALL, MEDIUM, or LARGE. LARGE is the default and gives the play view as much room as the controls allow. Smaller sizes leave more room for the buttons.
- **Fullscreen** — the game fills the display and the same buttons float over it, slightly transparent.

A wide window with a mouse uses the keyboard and hides the deck. Fullscreen still brings the buttons back as an overlay.
- Cacti, wide cacti, tall cacti, and rocks are on the ground. Jump them.

### Build mode

Place blocks on a grid, then press **Play** to run that track. It loops, and the score still climbs.

| Block | What it does |
| --- | --- |
| Cactus, Wide, Rock, Tree | Solid. Hitting one ends the run. Trees off the center lane are scenery. |
| Ramp | Slopes up and launches you. |
| Platform | Land on it. You can run underneath. |
| Ptero | A bird. Ground height is a low duck-under. Higher levels fly above a standing dino. |

The center row is the lane. Rows to either side are set dressing the angled camera can see.

- Click to place, or press PLACE. Click a block to stack on top of it.
- Right click, the ERASE tool, or ERASE removes a block.
- Drag to pan. Scroll to zoom. Q and E (or the height buttons) change the level.
- Number keys `1`–`7` pick a block, `0` is erase.
- **Save** / **Load** use `localStorage`. The first visit opens a demo track until you save your own.
- Leaving Build Mode saves if you changed anything.

## GitHub Pages

`.github/workflows/pages.yml` deploys the static site on every push to `main`. Paths are relative, so the game works under `/dino-runner-3d/`.

In the repo on GitHub, turn on Pages once:

**Settings → Pages → Build and deployment → Source: GitHub Actions**

After that, a push to `main` publishes https://gio300.github.io/dino-runner-3d/

## Project layout

| Path | Role |
| --- | --- |
| `js/game.js` | Mode loop: menu, play, pause, build |
| `js/runner.js` | Jump, duck, speed, score, collisions |
| `js/build.js` | Grid editor and save format |
| `js/props.js` | Block and obstacle meshes |
| `js/dino.js` | Voxel T-rex and its poses |
| `js/world.js` | Neon floor, pylons, dust |
| `js/config.js` | Tunables and the prop list |
| `js/sprites.js` | Pixel masks for the dino and classic obstacles |

To add a block, append it in `js/config.js` and build a mesh in `js/props.js`. The save file is `{ v: 1, cells: [{ x, y, z, t }] }`.
