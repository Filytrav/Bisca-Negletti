# The ladder: every technique, in order

Read only the rungs you picked.

Apply the chosen techniques in this order. Later rungs depend on earlier ones: reflections need something worth reflecting, and bloom needs correct light values.

## 1. Shape
- **Real 3D models / more polygons.** Replace primitive boxes. Use a licensed model (record its credit) or build one with procedural modeling. Spend triangles on the hero object and the silhouette.
- **Real scans.** For realistic scenes, use scanned walls, rocks, trees and debris in place of hand-made shapes. Simplify them to the triangle budget and match their color and scale to the scene.
- **Real terrain.** Build mountains from a real height map of a real place, then add small detail with noise.
- **Procedural modeling.** Code that builds the hero part by part: curved body profile, beveled wings, canopy, intakes, nozzles, panel lines. Merge the parts by material. Check that the nose points the way it moves.
- **Noise displacement and erosion noise.** Push the vertices of a dense mesh with layered (fractal) noise with ridges, domain warping and simulated water erosion, so mountains get gullies and ridgelines.
- **Procedural instancing.** Draw thousands of copies in few draw calls. Vary scale, rotation, tint and spacing so repeats do not show.

- **Real places.** Build a city from OpenStreetMap streets and building outlines, raised to their real heights where listed. Vary roofs, windows and street props, and show the credit "© OpenStreetMap contributors".
- **Level composition.** Give each area one landmark that can be seen from far away, a clear path toward it, and layers in front, middle and back. Use light and contrast to point where to go. Leave quiet space between busy spots.
- **Game-ready assets.** Before a model goes into the engine:
  - Real-world scale, transforms applied, pivot at the base or hinge, facing the engine's forward direction.
  - Clean normals, UVs without stretching, few materials, and detail baked from the high-poly version into a normal map.
  - Lower-detail versions for distance, and a simple separate collision shape.
  - Check it inside the game next to a character, under the game's own light.

- **Scale cues.** Big things need small familiar things beside them: doors, railings, people, birds, windows. Give large objects finer detail, more haze and slower movement than small ones.
- **Plants.** Mix sizes, ages and a few dead ones, and grow them in clusters with gaps, denser near water and shade. Leaves let light through, so add a warm glow when backlit. Build big trees with real branches near the camera and flat cards far away.

## 2. Surface
- **PBR materials and textures.** Base color, roughness, metalness and normal maps. Add wear that tells a story: moss, rust, scratches, wet stone, worn metal edges. Varying roughness matters more than extra color detail.
- **Bump / normal maps.** Fake small relief without adding geometry.
- **Creature skin.** Low roughness wet highlights, color variation, fine normal detail, slight subsurface tint.
- **Something to reflect.** Shiny things show the room, so build the room: a sky or environment map, plus one or two bright panels and a dark one behind the camera. In a dark scene use your own panels and turn the environment down. Long soft highlights suit metal, and small round ones look like dots.
- **Subsurface scattering.** Light enters and glows back out, so thin and backlit parts are brighter and more saturated: ice, snow, leaves, wax, ears. In real time, fake it with a tinted back-light term scaled by thinness.

- **Believable values.** Things are metal or not, so keep metalness at 0 or 1 except at dirt and rust edges. Avoid pure black and pure white base colors: about 30 to 240 out of 255 for non-metals. Water bends light by 1.33 and glass by about 1.5. Never paint shadows or highlights into the base color.
- **Hide the repeat.** Mix two tilings of different size, blend in large soft color patches, and break up seams with decals such as cracks, stains and leaves.
- **Wear where it happens.** Dirt gathers in corners and low down, edges get polished or chipped, rain leaves streaks under ledges.

## 3. Light
- **Color base, before any light is tuned.** Linear color space, HDR rendering, and a filmic tone mapper. AgX keeps color in very bright areas, ACES has more contrast but washes bright colors toward white. Fix the exposure first, then balance sun, sky and lamps against each other. An indoor lamp should not outshine the sun.
- **Ambient occlusion.** Soft dark contact where surfaces meet, so objects sit on the ground. Look at the occlusion-only view while tuning, and match its radius to the scene's scale.
- **Restraint.** One clear main light and real darkness look more real than many lights. Never set a light's red, green or blue to zero, because that color can't be graded back. Judge lighting on the real models, not on grey test shapes.
- **Light direction.** About 30 to 45 degrees to the side shows shape. Very low across a surface brings out grain, brick and cloth. Behind gives an outline. Straight from the camera hides shape.
- **Shadows.** One main light with soft shadows, fitted tightly to the visible area.
- **Bounced light (global illumination).** Add this right after shadows, or the shaded side goes black. In real time, approximate it with an environment map, sky and ground fill light, light probes, or baked lightmaps.
- **Dynamic lighting.** Lights that move across the subject, such as streetlights sweeping over a car.

## 4. Water and reflection
- **Wave shader.** Sum several waves (Gerstner) of different direction, length and speed. Add fine normals and Fresnel, so water reflects more at shallow angles.
- **Foam.** On crests, along shorelines and behind moving hulls.
- **Water refraction.** See down to the bottom. Sample the scene behind the surface with an offset from the wave normals, and tint it by depth from clear at the shore to deep color. Use Fresnel to blend it with the reflection: refraction looking down, reflection at shallow angles.
- **Planar reflections.** Mirror the scene for flat water or wet ground. Break the mirror up with puddle masks and ripples.

## 5. Life and weight
- **Buoyancy.** Sample the same wave function at several hull points, and set height, pitch and roll from it.
- **Suspension.** Spring and damper per wheel, with body roll and pitch, so bumps are visible.
- **Physics.** Things bend, squeeze, snap and leave debris.
- **Knock-on movement.** A hit travels: the crate lands, the lamp above swings, the puddle ripples, dust jumps. Keep one list of knocks with place, time and strength, and let nearby things, the camera and the sound all read from it. Each one dies away at its own rate, tall things slowly and short ones quickly.
- **Taken apart.** For inspect screens and weapon or ship menus. Use true parts, and move each the way it would really come off: bolts out, rings along the axle, shells back. They leave in order with more space than looks right, and return last one first, speeding up.
- **Procedural limbs.** Tentacles, tails and ropes: use a joint chain with follow-through and a clear target.
- **Particles.** Spray, sparks, smoke, splinters. Tie the rate to speed or impact force, and pool them.

- **Game feel.** Build a hit in layers and scale every layer to how hard it lands:
  - Before: a short wind-up the player can read.
  - Contact: hit-stop of 3 to 5 frames (60 to 120 ms at most), a flash on the target, and sparks or dust at the exact contact point that suit the surface.
  - After: knockback, squash and stretch, follow-through, loose parts that lag and settle.
  - Camera: a short kick in the hit's direction, 0.1 to 0.3 seconds. Square the shake strength, so light hits barely move it and big ones slam. Offer a setting to reduce shake and flashing.
- **Character animation.** Blend between idle, walk, run and attack over about 0.1 to 0.2 seconds. Match step speed to ground speed so feet do not slide. Add breathing while idle, a lean into turns, and a head that looks at what matters. On uneven ground, place the feet with IK.
- **Layered effects.** Build an explosion, spell or muzzle flash from parts with different timing: a flash for a few frames, a fast shape or shockwave, sparks, slower smoke, and a mark left behind. Start sharp, fade slowly, add a brief light, and keep one color family per effect type.
- **Fair controls.** Allow a jump for 5 to 10 frames after leaving a ledge, and remember a jump pressed up to 0.1 seconds before landing.
- Hit-stop and fair controls change gameplay timing. Ask first, and in online games freeze only the visuals so the players stay in sync.

- **Wind.** One shared wind direction and gust pattern moves grass, trees, flags, smoke, rain and hair together. Trunks sway slowly, leaves flutter quickly.
- **Cloth.** Simulate only capes, flags and hems, pinned at the seams, with simple collision shapes on the body. Heavy cloth folds wide and settles fast. For distant or cheap cloth, move the vertices with noise.
- **Fire and smoke.** Bright yellow-white core, orange edges, dark smoke above. Flames rise, stretch and tear off. Add a flickering light, sparks and heat shimmer. Smoke is lit by the scene and grows as it slows.
- **Destruction.** Swap to a pre-broken version at the moment of impact, with small pieces near the hit and large ones farther out. Add dust that hides the swap, let pieces settle, then fade the smallest. Leave a scar behind.

## 6. Glow and atmosphere
- **Emissive bloom.** Only truly bright things glow. Pair each important glowing object with a real light so it lights its surroundings.
- **Haze / atmospheric scattering.** Distant things fade toward the sky color near the horizon and warm up near a low sun.
- **Volumetric light or fog.** Visible headlight beams, moonbeams and god rays. For mist you fly through, vary its density with noise and height, and let the view clear on the way out.
- **Fake god rays.** Use soft additive cones or planes with scrolling noise. Fade them near the camera, where they touch other objects, and when seen edge-on.
- **Selective bloom.** If the wrong things glow, raise the bloom threshold first and push only the glowing materials above it. Use a separate bloom pass only if that fails.
- **Volumetric clouds.** Something to fly through. Use billboards or low-step raymarching when budget is tight.

- **Weather.** Change the whole scene, not only the sky.
  - Rain: darker and shinier ground, puddles in low spots, splashes, drips from edges, softer shadows, closer fog.
  - Snow: build-up on top faces only, footprints, blue shade, quiet sound.
  - Dust or sand: warm haze, low streams along the ground, dull surfaces.
- **Time of day.** Move sun height, sun color, sky, fog and exposure together from one setting. Low warm sun flatters most scenes, and noon is the hardest.

## 7. Game layer (games only)
- Clear objective, control hints, styled health and ammo bars, hit numbers, cooldown states, enemy states such as enraged, win and lose screens.
- **Menu and interface feel.** Every button reacts to hover, press and release within about 0.1 seconds, with a small scale or tilt and a sound. Numbers count up, cards and panels ease in with a slight overshoot, and big scores get a bigger reaction than small ones. Never make the player wait for an animation.
- Style the pause, settings and loading screens too, and check that everything works with a controller or touch if those are supported.
- **Readability.** The player must find themselves, enemies and danger at a glance. Keep scenery darker, duller and less detailed than characters, give each side its own color and shape, and add a rim light if needed. Check with the picture shrunk to a thumbnail and in grayscale. If an effect hides something important, cut the effect.
- **Icons.** One family: same grid, line weight, corner rounding and angle of light. Judge them at the size they are used, on light and dark, beside their neighbors. If one looks small or off center, fix it by eye, not by its box.
- Never leave default unstyled buttons or plain `SCORE: 0` boxes.

## 8. Camera and film look, always at the end
- **Camera work.** Move the camera as if it had weight: ease in and out, slight lag behind the subject, no sudden stops. Use one clear subject per shot, off center, with something in the foreground. Long lenses for faces and huge distant things, wide ones for speed and tight rooms. Move slower than feels right.
- **Depth of field.** For cutscenes and menus. Focus on the subject's near eye and blur gently. Keep it off or very weak during play.
- **Motion blur.** Makes the same speed feel faster. Keep the hero object sharp and blur the surroundings. Provide an off switch.
- **Lens and film wear.** For a realistic or found-footage look only: slight lens distortion, fine noise, softer edges. Keep it subtle in a playable game, and keep the HUD out of it.
- **Color grading.** Tone mapping, contrast, one consistent palette (for example warm highlights with cool shadows), and a light vignette. One look over everything.

## 9. Sound
Not a graphics step, so it can run beside the ladder. Do it only if the project should have sound.
- Use real recordings. Place each one on the exact frame of its event: the foot touching down, the hit landing, the door closing.
- Layer three things: a quiet background for the place, sounds for actions, and one or two standout moments.
- Use several versions of repeated sounds, with small random pitch and volume changes.
- Lower the background under important sounds. Include mute and volume controls, and start audio only after the first click in a browser.
