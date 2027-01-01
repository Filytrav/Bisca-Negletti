# Blueprint: models that match the real thing

Use this for any object with a right answer: a vehicle, a building, a prop, a machine. Works in any 3D program. "Make a truck" gives a guess. A list of sizes gives a truck, and then you can measure where it is wrong.

## 1. Pick the route

| The thing is | Do |
|---|---|
| Hard-surfaced: vehicles, furniture, tools, buildings | this page, start to finish |
| Organic: animals, plants, rocks, food | `living.md`, or a scan (`assets.md`) |
| A character | "Characters" below |

Numbers do not sculpt faces. Say so early instead of spending hours on it.

## 2. Get flat pictures

- Side, front and top, plain background, no perspective. Side pictures face **left**.
- Find one real size, such as the total length. The rest is measured from it.
- Photos and AI-made views often disagree with each other. Compare their proportions first. Trust the side view, then the front.

Measure in the picture instead of guessing: find the object's outline in pixels, divide by the known length, and write every size in centimetres.

## 3. Write the plan before the model

List every part in centimetres: where it starts, where it ends, its shape, and what it sits on. Keep the list in a file, so the model and the checks read the same numbers.

Check the list before modelling. Does every part touch what it sits on? Do the sizes add up to the total? Draw the parts as plain boxes over the side picture and show the user. A mistake costs a line here and a remodel later.

## 4. Build one part at a time

Every part starts as a plain shape from the list. Replace them one by one, each in its own function. The biggest and most visible part comes first.

Look at real photos for how each part is made: where panels meet, what is bolted, which edges are worn.

## 5. Let numbers judge, then a fresh pair of eyes

Render flat side and front views and lay them over the pictures.

1. Write down gaps, wrong sizes and where the outline is off, in centimetres. Fix those exact numbers. "Make it better" is not a fix, "roof 6 cm lower" is.
2. **Three rounds at most.** If a round no longer helps, the plan is wrong, not the model: measure again.
3. Show the pictures to someone who did not build it, or a fresh agent if the user agreed to one. Ask for at most five problems, each with a number and a place. Praise and "could be more detailed" do not count.
4. A matching outline says nothing about the surface. Look at it up close in the game's light too.

## 6. Keep what you learned

When the user corrects something, write it in the project's own rules file as one line, such as "wheels are 74 cm, tires sit 2 cm inside the arch". It should never need saying twice.

## Working in the user's open Blender

If a Blender connector is available, it can change the file they have open. That is good for looking and small fixes. Scripts are better for building, because they can be run again.

- Save a copy first. Work in a new collection and leave their objects alone.
- Look before and after: list the objects, take a picture.
- If a big import times out, **check the scene before trying again**. It usually finished, and a second try gives two copies.
- Never call something done from the code. Render it and look.

## Characters

1. Settle front, side and back pictures with arms slightly out (an A-pose) and the same height in each.
2. Get the body from a scan, a character maker or a generator the user has. Check what its licence allows. Ask before uploading a picture to any service.
3. Clean it up: one mesh per material, no holes, feet on the floor, real height.
4. Rig it with standard bone names (Mixamo, VRoid, Unreal or Rigify), so ready movements fit.
5. Test the worst poses first: arms up, deep knee bend, twist. Fix the shoulders and hips before adding hair or cloth.
6. Then `action.md` for moves, or `living.md` for skin, eyes and face.
