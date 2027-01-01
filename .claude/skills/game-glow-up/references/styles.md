# Style, questions and recipes

## One round of questions

For a new game or a change of look, ask once, with ready answers, first one recommended. Skip what the request or project already answers, and skip all of it for a small repair or when the user says to decide.

1. **Look:** realistic, cinematic, storybook, cartoon, grim, neon, retro, low poly, or a mix
2. **Time and weather:** golden afternoon, noon, overcast, sunset, night, rain, snow
3. **What should people notice first?** the hero, the place, the speed, the fights
4. **Runs on:** this computer, any laptop, phones too

If the answers stay vague, show three quick pictures in different looks. People choose from pictures faster than from questions.

Then show a short card and start without waiting:

```
Look      cinematic, a little neon        Time   sunset, clear
Place     harbour town in autumn          First  the ship
Runs on   laptops, 60 fps                 Left out   snow, crowds
```

## The eight looks

Turn the chosen row into one set of numbers that every light, surface and effect reads from.

| Look | Light | Surfaces | Camera |
|---|---|---|---|
| realistic | one strong sun, soft sky fill | full bumps and wear | almost no effects |
| cinematic | low sun, less fill, more haze | full | more contrast, cool shadows, warm lights, vignette, grain |
| storybook | soft, plenty of fill | gentle bumps, little wear | gentle glow, stronger color |
| cartoon | even | plain colors, no bumps | 4 tone steps, outlines |
| grim | weak sun, thick air | heavy wear | low color, dark corners, grain |
| neon | almost no sun, many colored lamps | shiny, wet | strong glow, violet shadows |
| retro | simple | flat, no bumps | 240 lines, few tones |
| lowpoly | soft | plain flat faces | clean, slight glow |

Keep one style for everything: same amount of texture, wear, edge rounding and color strength on every object. Mixed sources are the usual reason a game looks assembled.

## Pixel art from real 3D

Real models that turn and light correctly, drawn as clean pixel art. Good for weapons, ships and small worlds.

- **Draw small, show big.** Render to a low-resolution picture, then enlarge by a whole number (2, 3, 4) with no smoothing. Keep the art pixel the same size on screen at every zoom.
- **Few colors.** Turn brightness into 5 to 7 hand-picked tones per material. Do not let the computer mix in-between colors.
- **Outlines** where one part meets another or depth jumps, one art pixel wide. Darker shades of the part look better than black.
- **Keep it smooth.** Slow things hop, because they can only move by whole art pixels. This looks like a low frame rate but is not one. Snap the camera to the art-pixel grid, then shift the finished picture by the small part left over.
- **Keep details big.** Anything under two art pixels shimmers. Leave it out or make it thicker.
- No motion blur, and no blending with the last frame. Put the HUD on top at full resolution, or in the same pixel grid, never a mix.

**Cartoon ink, the full-resolution cousin:** two or three light steps, shade tinted cool instead of black, and an outline made from a slightly larger copy of the model seen from behind. Keep the line about the same width on screen as the camera moves.

**More looks to offer:** clay, paper cut-out, watercolor, woodblock print, blueprint, stained glass, tiny tilt-shift model, paper pop-up, glowing scan dots. Each needs one thing that carries it: clay needs fingerprints and slightly jumpy movement (12 poses a second), paper needs thickness and a shadow at every layer, print needs few colors slightly out of line. A texture laid over a normal scene does not make a style.

## Recipes

Starting points, to be trimmed or extended after looking at the project.

- **Flying game:** erosion noise, PBR materials, wave shader, atmospheric scattering, volumetric clouds, motion blur, color grading.
- **Flying over lakes and ice:** procedural modeling, PBR materials, noise displacement, instancing, planar reflections, subsurface scattering, water refraction, volumetric fog, emissive bloom, volumetric light, color grading.
- **Racing game:** more polygons, textures, shadows, bounced light, bump maps, reflections, spray particles, haze, motion blur, color grading.
- **Night drive:** high-poly model, dynamic lighting, volumetric fog, planar reflections, suspension, motion blur.
- **Runner in ruins or jungle:** procedural instancing, PBR textures, planar reflections, emissive bloom, volumetric light, color grading.
- **Sea battle:** real models, ocean, foam, buoyancy, game controls and HUD, creature limbs, wet skin, particles, physics, color grading.
- **Space game:** detailed ship model, PBR worn metal, one hard sun plus faint fill, emissive bloom on engines, engine and debris particles, nebula volumetrics, motion blur, color grading.
- **Bodycam or found-footage game:** real scans, one weak light, volumetric fog, character animation, wide lens distortion, noise, exposure that adapts slowly, camera sway with an off switch, sound pass.
- **RPG or open world:** real terrain, level composition, instancing, character animation, layered effects, haze, ambient occlusion, menu feel, color grading.
- **City at night or cyberpunk:** real places, instancing, wet planar reflections, emissive bloom, fake god rays, haze, two-color palette, color grading.
- **Close-up of a person:** good base model, layered skin, subsurface scattering, two-layer eyes, hair cards or strands, face movement, large soft key light, color grading.
- **Wildlife scene:** real anatomy, two-coat fur with a flow map, correct gait, late tail and ears, feet planted on uneven ground, real terrain, haze, sound pass, color grading.
- **Storm or survival scene:** weather, shared wind, plants, cloth, wet surfaces, fire and smoke as the warm light, fog, sound pass, color grading.
- **Battle or action scene:** readability, game feel, destruction, layered effects, fire and smoke, scale cues, sound pass, color grading.
- **Card or menu game:** menu and interface feel, layered effects, squash and stretch, sound pass, color grading.
- **Fighting game:** more animation frames, dynamic lighting from attacks, emissive bloom, particles, hit-stop and screen shake, styled HUD, color grading.
