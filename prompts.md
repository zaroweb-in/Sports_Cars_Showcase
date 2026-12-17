# Prompts: build your own Bayline

Short prompts for an AI coding agent, one for each part of the page, in the order to paste them.
They say what to build and how it should feel. The details are yours to decide, so your site
will not be a copy.

**Tips**

- Paste the master brief first, then one prompt at a time, and check the result before the next.
- Give the agent the matching screenshot from the table below.
- Look at every step on a laptop and on a phone.
- For the hard parts, give the agent the matching part of [pseudocode.md](pseudocode.md).

## What you need to bring

| What | Details |
|---|---|
| Car models | Seven 3D cars. Free models or generated ones, prepared in Blender (prompt 5). |
| Stunt photos | A set of free photos of cars sliding, credited to their makers. |
| Films | A few short car films, all cut to the same length. |
| Typeface | One family with a width axis. Bayline uses Archivo. |

## Contents

| # | Prompt | Screenshot |
|---|---|---|
| 0 | [Master brief](#0-master-brief-paste-this-first) | [01-hero.jpg](screenshots/01-hero.jpg) |
| 1 | [Cars, paints and design](#1-cars-paints-and-design) | · |
| 2 | [Smooth scroll and one 3D canvas](#2-smooth-scroll-and-one-3d-canvas) | · |
| 3 | [Preloader: the logo that parks in the bar](#3-preloader-the-logo-that-parks-in-the-bar) | · |
| 4 | [Header: the narrow bar](#4-header-the-narrow-bar) | · |
| 5 | [Car models you can repaint](#5-car-models-you-can-repaint) | · |
| 6 | [Showroom: outside and the opening](#6-showroom-outside-and-the-opening) | [01-hero.jpg](screenshots/01-hero.jpg) |
| 7 | [Showroom: walking the hall](#7-showroom-walking-the-hall) | [02-hall.jpg](screenshots/02-hall.jpg) |
| 8 | [One car up close](#8-one-car-up-close) | [04-studio.jpg](screenshots/04-studio.jpg) |
| 9 | [0 to 100](#9-0-to-100) | [07-race.jpg](screenshots/07-race.jpg) |
| 10 | [Wind tunnel](#10-wind-tunnel) | [08-wind-tunnel.jpg](screenshots/08-wind-tunnel.jpg) |
| 11 | [Stunts](#11-stunts) | [10-stunts.jpg](screenshots/10-stunts.jpg) |
| 12 | [Films](#12-films) | [12-films.jpg](screenshots/12-films.jpg) |
| 13 | [All seven](#13-all-seven) | [13-all-seven.jpg](screenshots/13-all-seven.jpg) |
| 14 | [Book a drive](#14-book-a-drive) | [15-book.jpg](screenshots/15-book.jpg) |
| 15 | [The end](#15-the-end) | [17-the-end.jpg](screenshots/17-the-end.jpg) |
| 16 | [Final check](#16-final-check) | · |

---

## 0. Master brief (paste this first)

```text
Build a one-page 3D showroom for seven cars: an unofficial portfolio concept, no link to any maker.
Order: logo preloader, narrow header, showroom (outside, one bay per car, any car up close),
0 to 100 race, wind tunnel, stunt photo slide, short films, all seven from above, booking, footer.
Stack: Next.js, React, three.js, GSAP with ScrollTrigger, Lenis, plain CSS. One canvas for all 3D.
Dark night look, one accent colour, one wide typeface. Phones, reduced motion and no WebGL must work.
Set up the project and an empty page with these sections, then wait for the next prompt.
```

---

## 1. Cars, paints and design

```text
One data file for the seven cars: maker, name, one line, real maker figures, 4 or 5 paints each.
Each paint has a colour, a brighter "light" colour for the wall behind the car, and a metal amount.
Keep the chosen paint per car in one small shared store, so every section shows the same paint.
Design: a night background, a dark and a light ground, one blue accent, one soft ease-out for all.
One wide typeface (Archivo with its width axis) for everything, figures with equal-width digits.
Mark every section as dark or light, so the header can match what is under it.
```

---

## 2. Smooth scroll and one 3D canvas

```text
Lenis smooths the mouse wheel only, driven from the GSAP ticker so scroll and 3D share each frame.
One WebGL canvas fixed behind the page. Each 3D section holds an empty pane and a tall scroll track.
Every frame: measure all panes first, then draw each visible scene inside its own pane's box.
Give each scene its progress through its track, 0 to 1, and skip scenes that are off screen.
Build the scenes one by one, in small pieces, while the visitor is in the showroom (pseudocode 1, 2).
If frames come late, lower the pixel ratio a step, and undo it if that did not help (pseudocode 3).
```

---

## 3. Preloader: the logo that parks in the bar

```text
A plain dark screen with one small logo: a car drawn as one line, with the site's name as its body.
Store the logo as points, so the header's logo and the preloader draw exactly the same shape.
Play the film on a canvas in a Web Worker, so it stays smooth while the 3D loads: a line spins up,
rises into a car of lines and stops as the flat logo, whose name fills with the loading progress.
When loaded, the car drives up on a spring, parks on the header's logo, and the sheet folds into the
bar (pseudocode 4). Esc or Skip speeds it up. With reduced motion it only fades.
```

---

## 4. Header: the narrow bar

```text
A narrow dark bar, centred, as wide as its content, leaning like the logo: logo, "Unofficial
concept", the section links, a sound button and a blue "Book a drive" button.
A thin line of light along its bottom stands up as a small showroom outline round the current link,
and its floor fills as you scroll through that section. Its feet are springs, so it stretches.
Hide it on scroll down and bring it back on scroll up (pseudocode 5). On phones and small laptops,
a full-screen menu that comes down in slats like the showroom's front wall.
```

---

## 5. Car models you can repaint

```text
In Blender, cut each car into parts: body, wheels (so they turn and steer), glass, lamps, cabin.
End every part name with its material, like body__paint or wheel_FL__tyre, and let the site give
one shared material to each ending (pseudocode 7). Bake the paint picture as shading only: white on
plain paint, darker in panel gaps, its see-through level marking paint, stripe or badge (pseudocode 6).
Export per car a full model, a light one, a far one with fewer triangles, a shadow and a side picture.
Keep the heavy originals out of the site.
```

---

## 6. Showroom: outside and the opening

```text
First screen: a long steel showroom at night with the name across a front wall of steel blades,
glass rooms on both sides, and seven cars on a wet forecourt that mirrors it all. Drag to look around.
Cars appear as they load, headlights flickering on, and the button counts them in, then says "Open
the showroom". On click the cars pull away past the camera, the blades turn in a wave from the click
point and fold aside like a curtain, light pours out and the camera walks in, all on one timeline
(pseudocode 8). With reduced motion, start inside.
```

---

## 7. Showroom: walking the hall

```text
Inside, the cars race back in and swing into their bays with a handbrake slide and smoke.
The section is one screen tall per stop: the door, seven cars, the far end. Scroll, swipe or arrow
keys move the camera between fixed poses and always land on a car (pseudocode 9).
Behind the car you stand at, the side wall folds open onto a wall of light in its paint's light
colour, with its name on it (pseudocode 10). A card shows a rolling horsepower counter, the name,
three figures and "Walk around it". A radio-style dial along the bottom jumps to any car.
```

---

## 8. One car up close

```text
"Walk around it" rolls the car out of its bay, and the camera circles to it, never through it.
Drag to turn it with a little glide, wheel to zoom, five views: Three quarter, Front, Side, Rear, Top.
Left alone, the car slowly turns by itself (pseudocode 11).
A side panel: paint swatches, light wall (To match, White, Stripes), a headlights switch, the
figures and the model's credit, with Previous and "Next car" always visible at the bottom.
A new paint glides in, and the light wall follows it (pseudocode 6).
```

---

## 9. 0 to 100

```text
A light paper section: "0 to 100", a big clock, and five red start lamps that light up and go out.
Seven cars leave together down a 3D strip in daylight, each by its maker's 0 to 100 time in real
seconds: one shared speed curve, stretched to each car's time (pseudocode 12).
The cars stay put and the road moves under them. The camera backs off until all seven fit.
A board counts each car up to 100 km/h, then shows its time and place. "Race again" restarts it.
It starts by itself when most of it is in view. With reduced motion it shows the result at once.
```

---

## 10. Wind tunnel

```text
A dark blue tunnel with a fan at the end. Hundreds of smoke lines flow round a car you cannot see,
until a front of light runs down the tunnel and paints it in. Scroll for the next of four cars.
The smoke follows real air: a flow simulation run beforehand on each car's model, baked into a
small file and traced into threads in a worker (pseudocode 13). The cursor or a finger steers a plume.
"Show the pressure" colours the body red and blue. Show each maker's own downforce or drag figure,
and say the smoke is an illustration, not test data.
```

---

## 11. Stunts

```text
"Sideways": photo cards of cars sliding, standing on a winding wet road that never ends.
Drag or throw them: they roll on by the throw's speed and stop on a card (pseudocode 14).
Each card's tail swings out on its own spring, a little quicker or slower than its neighbours,
with tyre smoke and dark marks that fade. The room glows in the colour of the middle photo.
Give each photo a small depth picture, so near things move against far ones and its smoke drifts.
Any card opens over the whole screen. Credit every photo on its card.
```

---

## 12. Films

```text
"Idle to redline": a rev counter as wide as the screen, with seven short films where its scale
would be, the quietest first. When you arrive, the needle sweeps up once and back.
Scrolling lifts the needle on a stiff spring, and the film under it opens like a fan (pseudocode 15).
All films last exactly as long. Closed slices play from one small sheet video that holds all seven,
and only the open film loads its own, so at most two videos run. "Watch it large" fills the screen.
On phones, show the top of the dial and swipe sideways to change films.
```

---

## 13. All seven

```text
All seven cars in a car park seen from straight above, their names painted on the ground.
Scrolling is the time of day: the sun sets, then each car in turn switches on its headlights and
lights up its own name. At the end every car's lights are on (pseudocode 16).
The view is a window lying on the ground: only the eye above it moves with the mouse, so the
painted words stay flat while the cars lean. Click a car to dive down and land in the showroom.
On phones, turn the car park a quarter, so the cars stack like a list of buttons.
```

---

## 14. Book a drive

```text
"Take one out": a dark stage with one car before a wall with a slash of light in its colour,
seven cards to pick a car, and a paper pass on the right that is the form itself.
Picking a car drives the old one off and the new one in, and the wall repaints just ahead of its nose.
Choose a paint, type a name, pick a day, press "Make my pass": the stub tears off, a red stamp says
"Demo pass, not a booking", and the car flashes its lights and drives off. The pass shows a real
picture of the stage (pseudocode 17). "Save the pass" downloads it. Nothing is sent or saved.
```

---

## 15. The end

```text
The site's name as seven loose 3D letters in a dark hall, each under its own lamp.
They drop in, then a car drives in. Press anywhere and the car drives there like a car, not like a
cursor: it steers, brakes on the spot and reverses when the spot is behind it (pseudocode 18).
The letters are physics bodies and fall over when hit. Count them ("3 of 7 down"), with a button
to stand them up. The credits underneath double as the list of cars to drive.
On phones, put the name on two rows and let a tap send the car.
```

---

## 16. Final check

```text
Go through the whole page on a laptop, a small laptop, a phone upright and on its side, a tablet.
Nothing may be cut off ("Next car" included), nothing may stutter, and the console stays clean.
Check every button with the keyboard and every gesture on touch.
Check it with reduced motion, and without WebGL, where side pictures of the cars replace the 3D.
Then build the site as static files, and let browsers keep car files, films and photos a week.
```
