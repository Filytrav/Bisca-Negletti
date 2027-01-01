# People and animals

Viewers judge faces and animals harder than anything else, so use this section whenever one is close to the camera. Work in this order: base model, skin or coat, eyes, then movement.

## Before starting
- **Decide how close the camera gets.** Face fills the screen: everything below. Whole body in view: proportions, skin, eyes and movement. Far away or a crowd: silhouette and movement only.
- **Match realism everywhere.** Eyes, skin, hair and movement must look equally real. Real skin with cartoon eyes, or a scanned face with stiff movement, is creepier than a simpler character. If one part cannot reach the level, bring the others down to it.
- **Keep real proportions.** The more real the skin, the less you can stretch eye size, eye spacing or face height.
- **Start from a good base.** Do not build a realistic person or animal from primitives. Use a scan, a licensed model or a character tool, and say so plainly if none is available.
- **Collect references first.** For people: front, side and three-quarter photos in one light. For animals: side and front views, a skeleton and muscle diagram, and video of the real species moving.
- Invent the face. Copy a real person's face only if that person agreed.

## Skin
- **Color in layers.** Redder on ears, nose, cheeks, knuckles and knees, darker or bluer under the eyes, plus freckles, veins and small marks. One flat skin color is the main cause of the mannequin look. Deeper skin tones need the same variation, with clearer highlights and less visible red glow.
- **Light through the skin.** Subsurface scattering, strongest at ears, nose and lips, weaker on cheeks. Too much looks like wax.
- **Two kinds of shine.** One broad soft highlight and one tighter one. Oilier on forehead, nose and lips, drier on cheeks. Less shine inside pores and wrinkles.
- **Two sizes of bump.** A normal map for wrinkles and folds, plus a small tiling one for pores. Fade the pores at the nose tip and inner eyelids.
- **Peach fuzz.** A faint soft glow at grazing angles, or tiny hairs for close-ups.
- **Break the symmetry.** Slightly uneven brows, mouth, hair and ears.

## Eyes
- **Two layers.** A clear, bulging, wet cornea over a sunken iris, so the iris shifts slightly as the view changes.
- **Off-white.** The white of the eye is grayish pink with faint veins, darker toward the lids. Pure white looks fake.
- **Dark ring** around the iris, soft rather than a hard line.
- **Seat the eye.** Shadow under the upper lid and lashes, a thin wet line along the lower lid, and a pink inner corner.
- **Catchlight.** Always give the eyes something bright to reflect. An eye with no reflection looks dead.
- **Animals.** Check pupil shape for the species: upright slits in small cats and foxes, wide bars in horses, goats and sheep, round in dogs and big cats. Most show little or no white. Many night-active animals reflect light back from a headlight or torch.

## Hair
- **Cards or strands.** Cards (flat strips with hair textures) for games and phones. Strands for renders and high-end hero characters.
- Layer it: a dark base near the scalp, main clumps, thinner breakup pieces, then a few flyaways. Vary clump size and direction.
- Use a hair shader whose highlight stretches along the strands, with one pale highlight and a second one tinted by hair color. Darker roots, lighter tips.
- Soften the hairline with short thin hairs. Do the same for brows and lashes.

## Fur, feathers and scales
- **Shape first.** Get the shaved animal right: skeleton, muscles, skin folds. Fur hides detail but not wrong anatomy.
- **Two coats.** A dense, soft, dull undercoat and longer, shinier guard hairs.
- **Flow map.** Paint the direction: back from the nose, around the eyes, down the legs, with swirls at the chest and hips. Wrong flow ruins good fur.
- **Vary length and clumping.** Short on face and legs, long on neck, belly and tail. Wet or dirty fur clumps into points and turns darker.
- **In real time:** shells (stacked transparent layers) for short fur, plus fins or cards at the outline, where shells break up. Use fewer shells with distance. Use strands for renders.
- **Feathers:** large flight feathers as separate pieces in overlapping rows, small body feathers as a texture with cards at the edges. Wings fold in sections.
- **Scales, hide and bare parts:** scale size follows the body, with wrinkles at the joints. Noses are wet, paw pads and claws are rough.

## Movement: people
- **Start from motion capture** where possible, then clean up the feet and hands.
- **Weight.** Hips shift over the standing foot, shoulders turn against hips, and nothing starts or stops all at once.
- **Never frozen.** Breathing in chest and shoulders, small shifts of weight, relaxed uneven fingers.
- **Eyes lead.** Eyes jump to the target first, then the head follows, then the body. Between jumps they hold nearly still with tiny shifts.
- **Blinks.** About 15 to 20 a minute at uneven intervals, around a quarter of a second each. Lids close fully, and close faster than they open. Blink on big gaze changes.
- **Whole face.** Brows, forehead and lids must move with the mouth, above all for fear, sadness and surprise. A talking mouth under a still upper face is a classic cause of creepiness. Keep lips in time with the sound.

## Movement: animals
- **Name the gait first,** then check the order the feet land in:
  - Walk: left hind, left front, right hind, right front, evenly spaced. At least two feet are always down.
  - Trot: diagonal pairs together, with a small bounce.
  - Pace: both legs on one side together, as camels do.
  - Gallop: hind pair then front pair, each foot slightly apart, with a moment when all feet are in the air.
- **Plant the feet.** When a foot lands, store its world position and hold it there until it lifts, then bend the leg to reach it. Step length is speed times the share of the stride on the ground, divided by strides per second. Feet that only play a loop will slide.
- **When to change gait.** Use speed squared divided by (9.81 times leg length). Walk below about 0.5, trot up to about 2.5, gallop above. The same rule fits small and large animals.
- Elephants and some others differ, so check video of the species.
- **Spine.** It bends and stretches in a cat or dog gallop, and stays fairly stiff in a horse, cow or rhino.
- **Hips, chest and head** rise and fall at different times, not as one block. Shoulder blades slide under the skin, most visibly in big cats.
- **Size sets speed.** Heavy animals step slower with straighter legs. Small ones are quick and jumpy.
- **Late parts.** Tail, ears, loose skin and belly follow a few frames behind.
- **Alive when still.** Ear turns, sniffing, tail flicks, breathing. Birds move the head in quick steps, then hold it.
- Muscle and skin simulation is for renders. In a game use a few extra bones or corrective shapes at shoulders and hips.

## Light and check
- Light a face with one large soft key from the side, a weaker fill and a rim light behind the hair. Flat front light hides all of this work.
- Look from close, medium and far, in at least two lights, and from the side.
- Watch a silent loop at normal speed, then watch only the feet, then only the eyes.
- Put the picture next to the reference photo and name the largest difference.

## Engine notes for living things
- **Three.js:** there is no built-in full skin shader. Use `MeshPhysicalMaterial` with `sheen` for peach fuzz, and add wrapped light and a tinted back-light. Eyes: a clear outer shell with `clearcoat` over a separate iris mesh. Hair cards: `alphaHash` or `alphaToCoverage` avoids sorting errors. Clone rigged models with `SkeletonUtils.clone`.
- **Unreal:** Subsurface Profile for skin, the Hair and Eye shading models, Groom for strands, MetaHuman for people.
- **Blender:** Principled BSDF subsurface, Principled Hair BSDF, hair curves for fur and hair.
- **Phones and crowds:** baked skin glow in the color map, cards only, simple eyes with a painted highlight, shared animations started at different times.
