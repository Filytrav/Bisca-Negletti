# Where things are in each engine

These are starting points from documentation and general knowledge: tell the user they are untested, and check the installed version's docs.

| | Unity (URP) | Unreal | Godot 4 |
|---|---|---|---|
| Color base | Project Settings, Player: Linear. HDR on in the URP asset | Already linear and HDR | Forward+ renderer |
| Tone mapping | Volume: Tonemapping, ACES or Neutral | Built in, set exposure in a Post Process Volume | Environment, Tonemap: AgX |
| Sun and shadows | Directional Light, 4 cascades, Shadow Distance as short as the level allows | Directional Light with Virtual Shadow Maps | DirectionalLight3D, set Max Distance to the level |
| Sky and bounce | Skybox plus light probes or baked lightmaps | Sky Atmosphere, Sky Light, Lumen | PhysicalSkyMaterial, LightmapGI, or SDFGI on strong PCs |
| Reflections | Reflection Probe, box projection for rooms | Lumen or Reflection Captures | ReflectionProbe, SSR |
| Contact shade | Renderer Feature: Screen Space Ambient Occlusion | Lumen, or SSAO | Environment: SSAO |
| Haze | Lighting window: Fog. Volumetrics need HDRP or an add-on | Exponential Height Fog, tick Volumetric | Environment: Fog, Volumetric Fog |
| Glow and grade | Volume: Bloom, Color Adjustments, Vignette | Post Process Volume | Environment: Glow, Adjustments |
| Many copies | GPU instancing, SRP Batcher | Nanite, PCG, Foliage tool | MultiMeshInstance3D |
| Effects | VFX Graph, or Particle System on phones | Niagara | GPUParticles3D |
| Speed check | Profiler, Frame Debugger | `stat unit`, `stat gpu`, Unreal Insights | Debugger: Monitors, Visual Profiler |

Check the installed version's docs before using an API, since names move between versions.

**Three.js**
- Instancing: `InstancedMesh`. Materials: `MeshStandardMaterial` or `MeshPhysicalMaterial`, with color textures set to sRGB and data maps left linear.
- Bounced light: `scene.environment` from an HDR or `RoomEnvironment` through `PMREMGenerator`, plus `HemisphereLight`.
- Water, sky and mirrors: the `Water`, `Sky` and `Reflector` addons, or a custom shader.
- Haze: `FogExp2` as the baseline.
- Measuring: `renderer.info.render.calls` and `.triangles`, read right after rendering. Load-time compiling: `renderer.compileAsync(scene, camera)`.
- Shadows: a `DirectionalLight` covers only 5 units each way by default, so widen its shadow camera or shadows vanish. For striped shadows, start with `normalBias` 0.02.
- Edges: `EffectComposer` ignores the renderer's `antialias` setting. Pass it a `WebGLRenderTarget` with `HalfFloatType` and `samples: 4`.
- Skipping `OutputPass` leaves colors dark and too saturated, because tone mapping and sRGB conversion never run.
- Very small, very bright dots such as stars turn into square halos under bloom. Keep them below the bloom threshold.
- `lookAt` points +Z at the target for ordinary objects, and -Z only for cameras and lights. A model with its nose on -Z will fly backwards.
- Ambient occlusion passes differ by version, and recent versions have none for `EffectComposer`. Use the `n8ao` package or a baked `aoMap`, or `ao()` with the WebGPU renderer.
- Post chain with `EffectComposer`: render, ambient occlusion, bloom, motion blur, `OutputPass`, then the color grade. `AfterimagePass` gives trails, not true motion blur; use a velocity-based blur when the hero must stay sharp.

**Blender**
- Principled BSDF, Ocean modifier with foam, geometry nodes for instancing, volume scatter for fog, render motion blur, grading in the compositor.

**Unreal**
- Lumen gives live bounced light and reflections. The High quality level is meant for 60 fps on consoles and Epic for 30, so do not ship a 60 fps game on Epic. Cinematic is for rendered video.
- Use Nanite for detailed solid meshes and TSR to upscale from a lower resolution.
- MegaLights allows many shadowed lights, but quality drops where many overlap. Keep each light's range small, and keep lights out of walls.
- Use Niagara for effects and PCG for scattering. Render videos with Movie Render Queue.
- Measure with `stat unit` and `stat gpu`, on a packaged build and not only in the editor.
- Phones: plan baked light, since Lumen has almost no mobile support.

**Godot**
- WorldEnvironment with a physical sky. Change the tone mapper from Linear to AgX, then raise contrast and saturation slightly.
- The default sun is dim: try energy 3 for clear noon. Set shadow distance to the size of the level.
- Turn on SSAO and check it in the debug view. Bake lightmaps for static levels, since SDFGI is heavy.
- Fog with aerial perspective at 1 blends distance into the sky.

**2D (canvas, PyGame, sprites)**

| 3D term | 2D version |
|---|---|
| High-poly model | More detailed sprites, more animation frames |
| Instancing | Sprite batching, cached surfaces |
| Shadows | Soft blob or offset shadows |
| Dynamic lighting | Light mask multiplied over the scene |
| Emissive bloom | Additive blurred glow sprites |
| Haze | Parallax layers that lighten with distance |
| Reflections | Flipped, faded, rippled copy |
| Motion blur | Afterimages, smear frames, speed lines |
| Weight | Squash and stretch, screen shake, hit-stop |
| Color grading | Limited palette and a final overlay |

**Not a game or scene (website, app, document)**
- Skip the graphics ladder. Keep the method: replace the vague request with specific named fixes (type scale, spacing, contrast, hierarchy, hover and loading states), apply them one at a time, and look after each.
