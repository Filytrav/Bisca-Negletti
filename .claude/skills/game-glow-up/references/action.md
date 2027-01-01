# Action scenes: a character, a weapon and a combo

For a fight clip, a trailer shot or a finisher. One list of moves drives everything, so timing is set once.

## 1. Write the fight as a list

Name, start, length and place for each move: guard, slash right, slash left, dash, plunge, weapon grows, heavy slash. Keep it in one file that the body, weapon, camera, effects and sound all read.

Shape it like a story: two or three quick hits, one that travels, a pause, a weapon change, the biggest hit, then stillness. Make neighbors different in length. A fight with even timing looks like a dance lesson.

## 2. Pose it in numbers first

- Each move has three poses: wind-up, strike, recover. Write them as numbers that fit any body: hands in arm lengths from the shoulder, feet in leg lengths from the hips.
- Let the hands and feet reach for their places and bend the elbows and knees to fit. Then the same fight suits tall and short characters.
- Body parts arrive together at the strike, but start and settle a few frames apart.
- Work everything out from the time alone, so any moment can be shown, paused or replayed.
- Try it with a plain jointed figure first, then with the user's character.

## 3. What to get right, in this order

1. **Silhouette.** Fill the character with black at each strike. If the pose is unclear, turn it or move the camera.
2. **Anticipation.** The body winds up first and the blade comes last. The blade is fastest exactly at contact.
3. **Impact frames.** Freeze two or three frames, flash softly, then a burst and a push of the camera. Only on the real hits. If every hit has one, none of them counts.
4. **Weapon changes.** Swell, hold a beat at the largest shape, then snap into the new one. Change it during a pause or hide it in a burst.
5. **Trails** follow the blade's true path and fade from the tail. They show only while the blade is fast.
6. **Camera.** Lock on to the space between the fighter and the target. It lags a little, drops low for big hits and never cuts in the middle of a swing.
7. **Toon look.** Two or three tones, shade tinted instead of grey, ink line thin on the face and thicker outside. One light direction for everything.

## 4. Render it in Blender

- Attach the weapon to the hand bone. Make its shapes as shape keys, so one weapon can change form.
- Set a key on every frame from the move list, so Blender does not smooth the hits away.
- EEVEE with two- or three-tone materials suits this look. Since Blender 4.2 glow is added in the compositor.
- Look at three stills first: a wind-up, a strike, a landing.
- Time one frame, multiply, and tell the user before a full render. Render numbered pictures, so a crash loses one frame, and join them with the sound afterwards.

## Check

- At each strike, hand, blade and target meet on the same frame.
- Feet do not slide while standing and never sink into the floor.
- Fingers close around the handle, in the way in and the way out too.
- Play it once at a quarter speed and once at full speed. Each shows different faults.
- No more than three full flashes in a second.

Cloth, hair and face need their own pass afterwards. Use a character the user made or may use.
