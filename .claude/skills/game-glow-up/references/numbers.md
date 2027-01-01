# Numbers to aim for

Starting points. Trust the picture over the number.

## Real sizes (1 unit = 1 metre)

Door 2.0 x 0.9. Person 1.6 to 1.85. Room height 2.4 to 2.8. Table 0.75. Chair seat 0.45. Step 0.17. Car 4.4 x 1.8 x 1.45. Road lane 3 to 3.5. Street lamp 6 to 9. House floor 3. Tree 6 to 20. Grass 0.1 to 0.5. Wolf shoulder 0.8, horse 1.5, cow 1.4.

Fix scale before beauty, and never by moving walls or hit areas that the game uses.

## Materials

| Surface | Roughness | Metal | Extra |
|---|---|---|---|
| Still water, glass | 0.02 to 0.1 | 0 | bends light: water 1.33, glass 1.5 |
| Car paint | 0.3 to 0.5 | 0 to 0.3 | clear coat 1 |
| Polished metal | 0.1 to 0.3 | 1 | needs something to reflect |
| Worn metal | 0.35 to 0.6 | 1 | rust is not metal: 0 there |
| Finished wood | 0.45 to 0.7 | 0 | |
| Skin | 0.4 to 0.65 | 0 | shinier on nose and forehead |
| Asphalt, brick, concrete | 0.8 to 0.95 | 0 | wet: about 0.1 to 0.3 and darker |
| Cloth, soil, bark | 0.85 to 1 | 0 | |

Non-metal base colors stay between about 30 and 240 of 255. Natural colors are duller than you expect: most grass, soil and stone sits under half saturation.

## Brightness of the finished picture (0 to 1)

Read these from a screenshot of the finished picture.

| Time | Average | |
|---|---|---|
| Day | 0.30 to 0.56 | under 2% flat white |
| Evening | 0.20 to 0.45 | one warm bright area |
| Night | 0.04 to 0.20 | the player still readable |

Darkest and brightest parts should differ by at least 0.4, and by 0.25 on the hero.

## Budgets

| Target | Time per frame | Draw calls | Triangles | Lights that move |
|---|---|---|---|---|
| Gaming PC | 16 ms | under 500 | under 5 million | sun and 6 |
| Laptop | 16 ms | under 200 | under 1.5 million | sun and 3 |
| Phone | 16 to 33 ms | under 100 | under 500,000 | sun and 1 |

Showcase clips are often rendered offline, sometimes taking many seconds per frame. A playable game has about 16 ms per frame at 60 fps, so never copy offline settings into a game.

- Set a budget first: 60 fps on the user's machine by default, and at least 30 on phones.
- Find the bottleneck before changing anything. Drop the resolution to half: if it gets much faster, the pixels are the cost (post effects, transparency, pixel ratio). If not, it is draw calls, triangles or game code.
- Draw calls usually matter more than polygons. Aim for under about 100 on phones. Instance repeats, merge static things that share a material in clusters, and lower detail with distance.
- Textures: 2048 at most unless it is the hero, compressed for the graphics card (KTX2) when there are many.
- Shadows: 1024 to 2048 maps on desktop, half that on phones. Freeze shadows for things that never move. A point light with shadows costs up to six times a spotlight, so give shadows to one or two lights only.
- Keep to about three moving lights and bake or fake the rest.
- Create lights and effects once during loading and reuse them. Turn a light off with intensity 0, since adding or removing one recompiles every material and causes a hitch.
- Free what is no longer used, and check that memory counts stay flat after several matches.
- Measure after every step. If a step misses the budget, lower its quality, then try its cheap version, then drop it and say so.
- Usually expensive: planar reflections, refraction (it needs an extra scene copy), volumetrics, shadows from many lights, full-resolution post effects.
- Cheap versions: half-resolution effects, reflection probes in place of planar reflections, fog in place of volumetrics, additive cone meshes for light beams, baked light in place of live bounce.
- Offer low, medium and high presets when there are three or more heavy effects. Cap device pixel ratio at 2.
- For a video or pre-rendered animation, the frame budget does not apply. Use full quality.

Cut in this order: pixel ratio, shadow size, ambient occlusion, bloom levels, number of small things, fur layers. A headless or software browser shows the right picture but a wrong frame rate, so ask the user for the real frame rate.

## Look and fix: what you see, what to change

| You see | Change |
|---|---|
| Stripes on lit surfaces | More normal bias on the shadow |
| Shadow detached from the feet | Less bias |
| Shadow edges crawl when moving | Snap the shadow box to whole shadow pixels |
| Metal is black | No environment map |
| Metal is flat grey | The environment is empty: add bright and dark panels |
| Two close surfaces flicker | Move them apart a little, or raise the camera's near distance |
| A glowing thing is pure white | Lower its strength until its color returns, and let bloom do the rest |
| Fast wheels shrink or wobble | They are being moved in straight lines between frames: turn them |
| Fine lines crawl far away | Keep any pattern wider than two pixels, or fade it out |
| Bumps look like dents | Flip green in the normal map |
| White paint glows | Raise where bloom starts |
| Dark lines or stains in flat areas | Ambient occlusion radius or bias |
| The world ends in a line | Fog in the horizon's exact color, hills behind |
| Pattern repeats | Second tiling, large soft patches |
| Copies stand in rows | Cluster, turn, scale and tint each one |
| Feet slide | Step length does not match speed: plant the feet in the world |
| Some things look from another game | One set of style numbers for everything |
