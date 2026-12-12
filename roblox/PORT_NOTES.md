# Port notes

Web source: `main` at build id `4995211` (`js/config.js`, `js/heading.js`, `js/vitals.js`).

## Ported

- Cardinal 90° turns. Facing 0 is +X, then +Z, -X, -Z. Movement snaps to that grid. The chase camera eases with `visualYaw` over `web.turn.dur` (0.2 s) and sits behind the dino with the same side offset as the web rig, scaled into studs.
- Keyboard through `ContextActionService` (A/D, arrows, Space, Shift, gamepad). Touch: on-screen JUMP, DUCK, BOOST, D-pad turns, and a horizontal swipe. No keyboard is required to start, jump, turn, duck, boost, pause, or mute.
- Obstacles spawn ahead of the current heading. Cactus hit depth uses `web.cactusMargin`.
- Health (4), invulnerability blink, slow regen. Stamina refills on the ground. A full bar uses `powerMul`. One front flip per airtime.
- Neon world: Neon floor lines, `Highlight` on the dino, `SelectionBox` on the asteroid, `BloomEffect`, `Atmosphere`.
- HUD bars inside the console `ScreenGui`, with `UIScale` from the short side of the viewport.
- `Trail` on a host part at the tail, so the streak bends when the heading changes.
- Distant asteroid that stays in the sky along the heading.
- `ParticleEmitter` bursts on hurt and landing.
- High score `DataStore` (`DinoRunner3D_v1`), every call in `pcall`. Studio without API access keeps the score in memory.
- Start card and game-over card (score and high score, tap JUMP to run or restart).
- Original gray voxel T-rex built from Parts using `Sprites.luau`. OBJ meshes under `assets/` are optional.
- The stage, dino, cactus and bird previews, corner pieces, and sky asteroid are Rojo models (`models/*.model.json`). They show in Studio edit mode. `tools/build_models.py` regenerates them from `Sprites.luau`.

## Edit mode vs Play

Visible while `rojo serve` is connected, before Play:

- `Workspace.Stage.Runway`: a raised lane with ice-blue edge rails, center dashes, and lamp posts. Not a flat full-width grid.
- `Workspace.Stage.Gate`: an arch at the spawn, a part-built `DINO RUNNER` sign, a dark start pad, and `StartSpawn`. The old bright square was the neon SpawnLocation; it is a dark pad now.
- `Workspace.Stage.Preview`: dark voxel cacti and one bird, outlined in ice neon, sitting on the lane ahead of the dino.
- `Workspace.World`: black skyline towers with neon edges and window strips, mountain ridges, a horizon line, a neon sun disc, and floating debris.
- `Workspace.Dino`: the original gray voxel T-rex, unchanged, with a soft ice rim light.
- `Workspace.SkyAsteroid`: the giant asteroid, up and ahead of the start.
- Lighting: ambient `(0.3, 0.32, 0.38)`, brightness `2`, bloom that favors neon, a light blue atmosphere, and fog from 110 to 460 so the far skyline drops away. There is no Workspace Camera. To frame the start, paste this in the command bar: `workspace.CurrentCamera.CFrame = CFrame.lookAt(Vector3.new(-16, 13, -30), Vector3.new(14, 3, 2))`.

Only after Play:

- The scrolling lane (clones of `Segment`, same bed, rails, posts, and side towers) and a corner piece where you turn.
- Spawned cacti and birds from the dark neon templates. The preview models are removed so they are not doubled.
- The backdrop (`World`) stays with the runner and turns with the heading. Its edit-mode debris is removed because the segments carry their own.
- The start gate stays where it was built. The runway bed under it is hidden so it does not z-fight the moving lane.
- Run, duck, and blink frame swaps, the wind trail, particles, the chase camera, and the handheld HUD.

## Credits

- Chrome offline T-rex silhouettes: Chromium, BSD-3-Clause. The Roblox voxels are the existing half-resolution trace in `Sprites.luau`, not a new drawing and not `trex_voxel.glb`.
- Rojo 7 project layout (`default.project.json`, `aftman.toml`).
- Roblox services used directly: `ContextActionService`, `Trail`, `ParticleEmitter`, `Highlight`, `SelectionBox`, `BloomEffect`, `Atmosphere`, `DataStoreService`, `ScreenGui`.

No third-party runner or camera package was copied in. A drop-in open-source runner would have replaced the web game's own turn and stamina rules, so the place keeps that logic. Distances use `Config.scale`, `(22 * 0.46) / (47 * 0.07)`: the half-resolution voxel body over the web sprite height. Scaling by `0.46 / 0.07` made the hop float far above the cactus.

## Native character

Play spawns the player as the voxel T-rex (`StarterPlayer.StarterCharacter`). `Humanoid:Move` auto-runs, `Jump` / `JumpHeight` hops, and `HumanoidStateType` reports air and landing. The walkable floor is a server folder `Workspace.ServerLane` (invisible anchored parts, top at y = 0). The visible runway stays non-colliding art. Cacti are anchored `CanCollide` parts. If the root drops below y = -50 the server puts it back on the lane instead of counting a death. The chase camera is lifted clear of the start arch. Hits use `Touched` and `GetPartsInPart`. StarterPlayer movement stays `Scriptable` so the default thumbstick does not fight the auto-run. ContextActionService still maps jump, steer, duck and boost. Do not delete `Workspace.Assets`; Rojo is set to leave unknown Workspace children alone.

## Still needs work

- Background music is a looped `Sound` named `RunMusic` with an empty `SoundId` and `Placeholder = true`. Pick a royalty-free chiptune in the Creator Store and paste the id. Nothing copyrighted was attached.
- Intro is the title card only. The web cutscene (desk, CRT, virus, speech) is not in the place.
- Build mode is not ported.
- Drag-to-orbit the camera is not ported. The chase cam is fixed behind the heading.
- Cactus hitboxes are one tight box around the sprite, not the web silhouette SAT boxes.
- Low and high birds are still in the track so DUCK has something to clear. The current web build's running track is cacti only.
- The optional OBJ/FBX files are not parented into the place. The Part dino is what runs.
- `DinoSky` does not ship a custom six-face skybox image. It is an engine `Sky` with the sun and moon turned off, darkened by `Atmosphere` and a black fog. A custom skybox image would be a binary asset Rojo live-sync does not handle well.
- `rbxasset://` jump and score sounds are client engine sounds. Confirm they still play on a published phone build.

## Not verified in this environment

This machine does not run Roblox Studio. Johnny should check in the edit viewport, then on a phone:

- With `rojo serve` connected, the edit viewport (no Play) shows the start track, the bend, the gray dino, the spawn pad, and the asteroid. Templates are under `ReplicatedStorage.Templates`.
- Play solo in Studio (F5), then Device Simulator on a phone preset, portrait and landscape. The edit-mode stage hides and the cloned track follows the dino.
- Touch JUMP to start, swipe to turn, DUCK, BOOST, pause, mute, die, and restart. Confirm the high score survives a rejoin after **File > Publish to Roblox** with API access on.
- Confirm the trail bends, the health bar drops on a hit, a full stamina bar jumps higher, and the second jump flips.
- Confirm Bloom and Atmosphere look acceptable and the frame rate stays smooth.
- After setting `RunMusic.SoundId`, confirm it pauses when the run ends and when SOUND is off.
