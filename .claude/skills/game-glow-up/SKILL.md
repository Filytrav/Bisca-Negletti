---
name: game-glow-up
description: Use when building or upgrading a game, 3D scene, animation or other visual project, in 2D or 3D, including realistic people and animals, or when asked to make it better, more realistic, or less like a toy, or to fix flat, plastic, dark or laggy graphics. Applies named graphics techniques in order for Three.js, canvas, PyGame, Unity, Unreal, Godot and Blender, including combat effects and fight scenes.
---

# Game Glow Up

"Make it look better" gives nothing to build from. Turn the vague wish into specific named techniques, pick the ones this project needs, and add them one at a time, without changing how the game plays.

## Where to go

| The user has | Read |
|---|---|
| A Three.js game that looks plain | the Three.js part of `references/engines.md` |
| A 2D game (canvas or PyGame) | the 2D table in `references/engines.md` |
| A game in Unity, Unreal or Godot, or a Blender scene | `references/engines.md` |
| A new game, or no clear look yet | `references/styles.md`: one round of questions, eight looks, pixel art from 3D, recipes |
| People or animals | `references/living.md` |
| Movement that feels stiff, floaty or weightless | `references/motion.md` |
| An object that must match the real thing | `references/blueprint.md` |
| Attacks, spells, hits | `references/combat.md` |
| A fight clip, a combo or a weapon that changes shape | `references/action.md` |
| A game that lags | `references/numbers.md` first, looks afterwards |
| A technique to build | its rung in `references/ladder.md` |
| A need for models, textures or sounds | `references/assets.md` |

Read only what the task needs. Write the code for this project, in its own style and structure.

## Workflow

1. **Look first.** Run the project and take pictures: start, a typical moment, the busiest moment. Keep them as the "before". Note the engine, the target device and the frame rate. Keep an untouched copy or a git commit.
   - For a new project, settle the look first (`references/styles.md`), then make a blockout: plain boxes with the final camera and movement. Get that feeling right while changes are quick.
2. **Diagnose.** Name what looks fake with the table below. Judge the picture, not the code. Tell the user the top three in plain words.
3. **Pick 4 to 8 techniques** that fix those faults and suit the subject. Whatever fills the most screen gets the most work. Show the picks in one short list, then start. Wait for approval only if a pick changes the art style or gameplay.
4. **Add them one at a time, in ladder order:** shape, surface, light, water, life and weight, glow and air, game layer, camera look. Sound can run beside it. After each: run it, take the same picture, compare, check the frame rate. If there is a reference picture, name the biggest difference from it and fix that next.
5. **If a step breaks something, undo only that step.** Each technique has its own function and an on/off switch.
6. **Look and fix, at least two rounds.** Take pictures from the player's eye, toward the light, close up, and in motion. Shrink one to thumbnail size: what gives it away first? Fix that, using the fault table in `references/numbers.md`.
7. **Finish with color grading.** It always goes last.
8. **Check it is still the same game.** Same rules, controls, speeds, collision, saves and network messages. Run the tests. With seeded randomness, compare the game state before and after.
9. **Report** in a few plain lines: what changed, before and after pictures, the frame rate before and after, and what still looks weakest. Never call something working that was not run, and say which device or browser it was seen in.

Habits that save time:
- **Photo before object.** Do not build "a window". Find a photo of a real one, then build that one.
- **Clay check.** Turn every material plain grey and look again. Shape, scale and movement mistakes stand out.
- **One object at a time.** In a scene with three or more important things, build each alone and look at it from four sides in the game's own light. Keep a plain box of the same size in the scene until it is ready.
- **Seeds.** Generate scattered things from a seed number and write down the good ones.
- **Play it, then look.** Record a short run of normal play. Problems in motion do not show in a posed picture.
- **Long runs.** When the user leaves the work running: play, capture, name the worst thing, fix it, check, commit. Agree on a time or token limit first. Stop there, or after two rounds with no visible gain.

Keep gameplay unchanged unless the user asked for it. Freezing on hits and forgiving jumps change timing, so ask first, and in online games freeze only the picture. Respect a deliberate style: for low-poly, pixel art or cartoon looks, improve light, motion, air and grading, and leave shapes and textures in style.

## Symptom to technique

| What looks wrong | Ask for |
|---|---|
| Objects are boxes, or look folded from paper | Real or high-poly models, smooth normals, bevels |
| Mountains are cones | Noise displacement, erosion noise terrain |
| World is empty | Procedural instancing |
| World is full but dull, or the player gets lost | Level composition |
| Characters glide, snap between poses or stand frozen | Character animation |
| Explosions and magic look like dots | Layered effects (`references/combat.md`) |
| Attacks are white blobs, or hits cannot be seen coming | Combat effects: tell, strike, impact, fade |
| A model looks roughly right but "off" | Blueprint: measure it, then fix the numbers |
| Menus feel dead | Menu and interface feel |
| Model looks fine in Blender but wrong in the game | Game-ready assets |
| Everything looks like plastic | PBR materials, textures |
| Metal or glass looks like grey plastic | Something to reflect |
| Surfaces are too smooth up close | Bump or normal maps |
| Objects float | Shadows, ambient occlusion |
| Shadows are pure black | Bounced light (global illumination) |
| Bright areas are flat white, or colors look washed out | Color base: HDR, filmic tone mapping, exposure |
| Everything is bright and clean, so it reads as 3D | One main light, deeper shade, light fog, wear |
| Edges are jagged or shimmer | Antialiasing (MSAA or SMAA), mipmaps |
| Game freezes for a moment when an effect first appears | Compile shaders and create lights during loading |
| Lighting feels static | Dynamic lighting |
| Water is a flat blue floor | Wave shader, foam, reflections |
| Shallow water looks painted on | Water refraction |
| Ice, leaves, wax or skin look like solid plaster | Subsurface scattering |
| A person looks like a mannequin, or is creepy | Living things: match realism, skin, eyes, face movement |
| Eyes look dead or painted on | Living things: eyes |
| Hair looks like a helmet, fur looks like carpet | Living things: hair, fur |
| An animal moves like a toy | Living things: gaits |
| Ground looks dry and dead | Planar reflections, wet patches |
| Fire, lamps or crystals do not glow | Emissive materials plus bloom |
| Far away looks as sharp as near | Haze, atmospheric scattering |
| Light has no presence in the air | Volumetric light or fog |
| Sky is empty | Volumetric clouds |
| Weather is only falling lines | Weather |
| Trees and grass look like plastic or stand frozen | Plants, wind |
| Everything feels small, like a model kit | Scale cues |
| Fire is an orange blob | Fire and smoke |
| Clothes and flags are stiff | Cloth |
| Broken things just vanish | Destruction |
| Enemies or pickups get lost in the scenery | Readability |
| Shots look random or the camera feels like a drone | Camera work |
| A move is correct but stiff, floaty or dull | Movement (`references/motion.md`) |
| Hands float, or go through what they hold | Movement: hands |
| Everything bounces the same way | Movement: what falls |
| Things slide instead of having weight | Suspension, buoyancy, physics |
| Something lands and nothing around it notices | Knock-on movement |
| 3D pixel art shimmers, or slow things hop | Pixel art from 3D (`references/styles.md`) |
| Hits feel like nothing happened | Game feel: hit-stop, shake, flash, particles, sound |
| Fast things look parked | Motion blur |
| It looks like a demo, not a game | Readable HUD, objective, controls, game feedback |
| Colors do not belong together | Color grading |
| Looks good but feels empty with the sound on | Sound pass |

## What feedback usually means

| They say | Look at first |
|---|---|
| "It looks like a toy" | the large shape, then one even shine over everything, then the size |
| "It looks cheap" | materials, then light, then the typeface |
| "Make it premium" | slower light, fewer things, wider margins, one accent color |
| "It's boring" | the first five seconds, or a stretch with no reward |

Fix what they named and leave alone what they liked.

## Not a game or scene

For a website, app or document, skip the ladder and keep the method: replace the vague request with named fixes (type scale, spacing, contrast, hierarchy, hover and loading states), apply them one at a time, and look after each.

## Writing a step as a prompt

When the user wants prompts to paste elsewhere, write one per technique with these parts:

> Add **[technique]** to **[specific object]** so that **[visible result]**. Use **[method]**. Keep **[gameplay, camera, earlier steps]** unchanged. Stay above **[fps]**. Show me a screenshot from the same camera when done.

## Done when

- Every chosen technique is visible in the pictures, or was dropped with a reason.
- The frame rate meets the budget on the user's device, or the user was asked for it.
- The game plays as before, and there are no new console errors.
- A recorded run of normal play was checked, not only posed pictures.
- Any person or animal near the camera passed the check list in `references/living.md`.
- Every outside asset is listed in `CREDITS.md`.
- Color grading was the last thing applied.
