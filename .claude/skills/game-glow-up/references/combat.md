# Combat effects

For hits, spells, slashes and ground breaks. Works in any engine. The table at the end gives the names.

## Build a move from layers

Write each move as a list before any code: layer, start, length, place, size, color. Draw every layer from the time alone, so it can be paused, slowed and looped.

| Kind of move | Layers, in order |
|---|---|
| Two cuts | a curved slash, a step, the second slash across it, a small burst |
| Falling blades | marks on the floor, blades one after another, shards, dust |
| Beam from above | aiming mark, thin line, full beam, ring on the floor, burnt ground |
| Whirl | dust rising, spinning funnel, ripples, collapse inward |
| Lightning | charge at the hand, two small strikes, one big strike, sparks along the ground |
| Portal | a line of light opens, depth inside, things pulled in, snaps shut |
| Ground break | slam, cracks running forward, fire from the cracks, cooling rock |
| Falling star | floor mark, streak, flash, ring, cracks, plume, smoke |

- Work out the whole palette from one color: a light edge, a near-white core and a dark version for smoke.
- Keep the pieces separate, so they can be recolored, played alone or joined into new moves.
- **Damage belongs to the game.** Keep hit times in the game's own data and let the effect follow them. Online, send the move, place, direction and start time, nothing else.
- Build a small test page with pause, one frame forward, quarter speed and a color picker. Effects cannot be judged at full speed only.
- Make materials and lamps while loading. Otherwise the first cast freezes the game.

## What makes a hit read

1. **Tell, strike, impact, fade.** The tell shows where it will land. The strike is the shortest part. The impact is the brightest. The fade is the longest and the dimmest.
2. **Layers with jobs:** one big shape that reads from far away, one bright core, small sparks for speed, smoke or cracks for what is left.
3. **White only in the core, and only for a few frames.** The color lives at the edges. If everything is white, lower it until the color returns.
4. **Something in the world answers:** dust, a crack, a lamp that swings, a small camera kick.
5. **One loudest moment per move.**
6. Enemy and player effects differ in shape, not only in color.
7. The player and the enemy's wind-up stay visible through it all. Check at real play distance, and on the brightest map.

Add a "less flashing" setting that dims flashes and turns off their lamps. Never let the whole screen flash more than three times in a second.

## Keep it fast

Big see-through shapes close to the camera cost the most. Fewer large layers, more small ones. Two lamps are shared by all effects and made while loading. Measure with five casts at once on the user's device.

## Names in each engine

| Part | Unity | Unreal | Godot | Roblox |
|---|---|---|---|---|
| Layer on a mesh | mesh particle, Shader Graph | Niagara mesh renderer | MeshInstance3D, shader | MeshPart with moving texture |
| Sparks, smoke | VFX Graph or Particle System | Niagara sprites | GPUParticles3D | ParticleEmitter |
| Weapon trail | Trail Renderer | Niagara ribbon | ribbon mesh | Trail |
| Sprite sheet | Texture Sheet Animation, 4 x 4 | SubUV 4 x 4 | particle flipbook, 4 x 4 | Flipbook 4x4 |
| Glow | URP or HDRP Bloom | Bloom | Glow in Environment | Bloom, LightEmission 1 |
| Timeline | Timeline | Sequencer or Niagara age | AnimationPlayer | wait times in a script |

Keep the same times and sizes, then tune brightness by eye, since every engine's glow differs.
