# Dino Runner 3D (Roblox)

A 3D Roblox take on the current web build (cache id `4995211`). It is not an avatar obby: there is no default character, the dino is the original gray voxel T-rex made of Parts, and the camera chases behind a 90° grid heading. The stage is a black track with white neon edges. This folder is a private draft. Nothing here publishes the game. See `PORT_NOTES.md` for what matches the web game and what is still open.

## Play it

**Fastest:** open `DinoRunner3D.rbxlx` in Roblox Studio. The edit viewport already shows the black start track, the gray voxel T-rex, and the asteroid in the sky. Press **Play** (F5). The player spawns as that T-rex on the track. StarterPlayer movement is `Scriptable` on purpose: the run drives `Humanoid:Move` itself. Jump once to start.

You should see a gray voxel T-rex inside a handheld console frame, on a black track, with a title card. Press **Space** or the blue **JUMP** button (no keyboard required). The run starts. **A / Left** or a left swipe turns 90° left. **D / Right** turns right. **Down** or **DUCK** slides. **Shift** or **BOOST** speeds up. A full jump bar hops higher. Jump again in the air to flip. Four cactus hits end the run. **JUMP** on the game-over card restarts.

High score and the screen settings are saved with a DataStore when the place is published and API access is on. In a plain Studio session the DataStore call fails safely (one warning in Output) and the score still works until you stop the playtest.

## Rojo

The place is also a Rojo 7 project (`default.project.json`). Rojo 7.7.1 is pinned in `aftman.toml`.

1. Install [Rojo](https://rojo.space/docs/v7/getting-started/installation/) (aftman: `aftman install` inside this folder, or download the release) and the [Rojo Studio plugin](https://www.roblox.com/library/13916111004/Rojo-7).
2. In this folder run `rojo serve`.
3. In Studio, connect the plugin to `localhost:34872`.
4. The 3D view shows the stage as soon as the sync finishes. You do not have to press Play to see the track, the dino, or the asteroid. Press **Play** for the run.

`rojo build default.project.json -o DinoRunner3D.rbxlx` rebuilds the place file. `python3 tools/build_models.py` regenerates the `.model.json` files from `Sprites.luau`.

## Test on your phone before going public

Studio’s local server **cannot** be joined from the Roblox phone app. **Test > Server & Clients** (older builds call this **Start Server** / **Start Player**) only opens more Studio windows on that computer. **Team Test** is other people inside Studio, not the phone. There is no supported way to point the mobile app at a Studio playtest.

### 1. Quick check in Studio (Device Simulator)

1. Open `DinoRunner3D.rbxlx` (or the live Rojo session).
2. If you do not see a device toolbar above the 3D view: **File > Beta Features**, enable **New Device Simulator**, restart Studio. On an older Studio without that beta: open the **Test** tab and turn on **Device** / **Device Emulator**.
3. On the toolbar above the viewport, click **Phone**, then the device chip, and pick a phone (Flagship, Mid-range, or a named preset such as an iPhone or Galaxy if those are listed).
4. Set **Display scaling** to **Fit to Window**.
5. In the playtest dropdown (left side of the mezzanine) choose **Test**, then press **Play** (F5).
6. Use **Rotate** on the device toolbar and try portrait and landscape. Clicks on the simulated screen are touches. Check **JUMP**, **DUCK**, **BOOST**, the D-pad, **PAUSE** (screen size and fullscreen), and a game over restart.
7. Press **Stop** (Shift+F5) when you are done.

### 2. Real phone (private cloud copy)

The phone plays the **published** place, not the unsaved Studio session. Publishing here only means saving a private copy to your account. It does **not** mean releasing the game to the public. Do not answer the content-ratings questionnaire that says the game will be released to players.

1. In Studio: **File > Publish to Roblox As…**
2. Choose **Create new experience** (do not pick an existing public game). Name it `Dino Runner 3D`. Creator: your account. Save / create.
3. Stop there. Do **not** continue into a public release. New experiences stay private: only you, people with Edit access, and people you invite can play. Confirm that before you open it on a phone:
   - In a browser, open [Creator Hub](https://create.roblox.com/) → **Creations** → this experience.
   - Open **Publish settings > Manage Audience**.
   - Leave it as creator / playtest only. Do **not** turn on public access. If a **Public** option is enabled (including a Friends or everyone setting that would let strangers in), turn that off and save.
   - If Studio still shows the older **Game Settings > Permissions** window, set playability to **Private**.
4. On the phone, install Roblox and sign in as the **same account**.
5. Join the private experience. It will not show up in public search. Use either path:
   - On the computer, open the experience in Creator Hub and copy its link (`roblox.com/games/…`). Send that link to the phone and open it. The app launches and joins.
   - Or in the phone app, open your profile / **Create** (or **Creations**) and play the experience from there. The menu name varies by app version; the link is the reliable path.
6. A collaborator can join only after you invite them: Studio **File > Invite early testers**, or Creator Hub playtest access. They must be signed into that invited account.
7. After you change the place, **File > Publish to Roblox** again (overwrite this same private experience). Leave the phone game and rejoin to see the update. Studio Play alone does not update the phone.

Keep it private until you deliberately release it. This project does not publish or release anything for you.

## Controls

| Action | Keyboard | Gamepad | On-screen |
| --- | --- | --- | --- |
| Jump / start / restart | Space, Up, W, or click the view | A | Blue **JUMP**, D-pad up, or tap the screen |
| Turn left / right | A, D, Left, Right | D-pad left / right | D-pad left / right, or swipe sideways |
| Duck / slide | Down or S. In the air this fast-falls | B | Yellow **DUCK**, D-pad down, or swipe down |
| Boost | Left Shift | R2 or X | Red **BOOST** |
| Pause / settings | — | — | **PAUSE** or **OFF · ON** |
| Sound | — | — | **SOUND** |

Low pterodactyls are ducked. High ones are run under; jumping into them hurts. Cacti are jumped. Speed and score climb the longer you last. Every 100 points the screen flashes.

## Handheld screen

The UI matches the Bird Box 3D phone shell: light gray rounded console, **OFF · ON**, the title, a **SOUND** pill, a dark bezel around the 3D view, a **PAUSE** pill, **TOUCH CONTROLS**, a D-pad, and three round buttons (red **BOOST**, yellow **DUCK / SLIDE**, large blue **JUMP**). **DINO RUNNER 3D** sits on the dark strip at the bottom.

Portrait stacks the screen over the controls, like the reference. Landscape puts the D-pad on the left and the action buttons on the right so the screen stays large.

**PAUSE** opens settings:

- **SCREEN** steps: SMALL, MEDIUM, LARGE (default), X-LARGE, MAX. This grows or shrinks the 3D hole inside the shell.
- **FULLSCREEN** hides the shell. The view fills the display and the same buttons sit on top of it, slightly see-through. **WINDOW** (top right) or **EXIT FULLSCREEN** in the pause card brings the shell back.
- **SOUND** mutes the jump, score, hit, and click effects.
- **RESUME** and **RESTART**.

The choice (screen step, fullscreen, sound) is saved per player through the same DataStore as the high score, with the same Studio fallback.

Roblox always draws the 3D world across the whole viewport. Windowed mode covers everything except the bezel hole with the console frames, and the camera aims so the dino sits in that hole. Fullscreen removes the frames and recenters the camera.

## Architecture

Pure rules live in `src/shared` and do not call Roblox services. A web port can copy these modules and replace the adapters. `require(script.Parent.…)` is only how Rojo wires siblings; `warn` in the signal bus is a Luau builtin.

| Module | Role |
| --- | --- |
| `src/shared/Config.luau` | Speeds, jump, spawn gaps, hitbox fractions, palette, camera offsets |
| `src/shared/Sprites.luau` | Dino, cactus, and bird voxel grids (`#` / `.`) plus eye cells |
| `src/shared/Sim.luau` | Speed curve, jump and duck, scoring, obstacle rules, collision. `sim:step(dt)` returns a plain snapshot |
| `src/shared/Signal.luau` | `connect` / `fire` list of listeners |
| `src/shared/Bus.luau` | The wiring table: prefs, held buttons, jump edge, view rectangle, and signals |

Snapshot fields (numbers and strings, no Instances): `phase` (`ready` / `running` / `dead`), `paused`, `x`, `y`, `speed`, `distance`, `score`, `highScore`, `ducking`, `grounded`, `boosting`, `slowing`, `frame`, `bob`, `tilt`, `shake`, `flash`, `obstacles` (`id`, `sprite`, `x`, `y`), `cue`.

Signals on the sim: `presented`, `cued` (`jump` / `score` / `die`), `gameOver`, `phaseChanged`.

Roblox-only adapters:

| Module | Role |
| --- | --- |
| `src/server/PlaceSetup.luau` | No avatar, black lighting, bloom, delete the baseplate |
| `src/server/DataStoreAdapter.luau` | High score and UI prefs, `pcall` around Get/Update, session fallback |
| `src/server/Main.server.luau` | Hooks the remotes |
| `src/client/Main.client.luau` | Steps the sim and forwards the snapshot |
| `src/client/RenderAdapter.luau` | Parts, neon shells, grid, scripted camera |
| `src/client/InputAdapter.luau` | Keyboard, mouse, gamepad, tap and swipe |
| `src/client/ConsoleGui.luau` | The handheld ScreenGui |
| `src/client/AudioAdapter.luau` | Engine sounds, respects mute |
| `src/client/SettingsAdapter.luau` | Loads and saves through the remotes |
| `src/startergui/ConsoleHost.client.luau` | Mounts the console into PlayerGui |

Each client runs its own race (the parts are created locally). The server only stores that player’s high score and settings. Two people in one server do not share a track.

`selene` (stdlib `roblox`) lints `src/`. `rojo build` is the parse check for the place file.
