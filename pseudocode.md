# Pseudocode: how the moving parts of Bayline work

Language-agnostic steps that explain the logic. This is not the source code and is not copied from
it. Each part matches a prompt in [prompts.md](prompts.md).

**Conventions:** `dt` is the time since the last frame. `→` means "leads to". `#` starts a note on
why. A spring pulls a value towards a target and lets it overshoot a little before it settles.

## Contents

1. [One canvas, many rooms](#1-one-canvas-many-rooms)
2. [Building rooms in the background](#2-building-rooms-in-the-background)
3. [Sharpness that steps down](#3-sharpness-that-steps-down)
4. [The logo that parks in the header](#4-the-logo-that-parks-in-the-header)
5. [Header: hide and return](#5-header-hide-and-return)
6. [Repaint over a shading picture](#6-repaint-over-a-shading-picture)
7. [Materials from part names](#7-materials-from-part-names)
8. [The front wall opens](#8-the-front-wall-opens)
9. [Walking the hall](#9-walking-the-hall)
10. [The light wall behind each car](#10-the-light-wall-behind-each-car)
11. [Walking round one car](#11-walking-round-one-car)
12. [0 to 100 on one curve](#12-0-to-100-on-one-curve)
13. [Smoke from baked air](#13-smoke-from-baked-air)
14. [Throwing the cards](#14-throwing-the-cards)
15. [Films: the needle and one sheet](#15-films-the-needle-and-one-sheet)
16. [Day to night from the scroll](#16-day-to-night-from-the-scroll)
17. [Making the pass](#17-making-the-pass)
18. [The car and the letters](#18-the-car-and-the-letters)

---

## 1. One canvas, many rooms

```text
ONCE: one renderer on a canvas fixed behind the page ; each 3D section holds only an empty pane
EVERY FRAME: measure every pane first, then draw          # one layout read per frame, not per room
    FOR each pane on screen: progress = how far its section has scrolled, 0 to 1
        update its room with progress and dt, then draw it inside the pane's box only
    panes off screen are skipped and told so               # hidden rooms do no work
```

---

## 2. Building rooms in the background

```text
WHILE the visitor is in the showroom: build the next room, in page order
    cut the work into small pieces ; after each piece, IF the turn is used up → wait for the next frame
    a section that comes near jumps the queue
WHEN a room is built: draw each new part once, tiny, in a corner of a frame
    # the first real look at it then has nothing left to prepare, so it does not stutter
```

---

## 3. Sharpness that steps down

```text
EVERY FRAME: a late frame counts up by two, a frame on time counts down by one
IF the count gets high: lower the pixel ratio one step, best while nothing on the page moves
    time the next frames: IF they are not clearly faster → put the old sharpness back
    # then the pixels were not the problem, so keep the sharp picture
after a few failed tries, stop trying
```

---

## 4. The logo that parks in the header

```text
the logo is one list of points, drawn by the header and by the preloader alike
PRELOADER, in a worker: line → spinning line → car of lines → flat logo
    the name fills with loading progress ; without news it still creeps on    # never looks stuck
WHEN loaded: measure the header's real logo and drive the car there on a spring
    swap the drawing for the header's logo in the same frame, then fold the sheet into the bar
```

---

## 5. Header: hide and return

```text
EVERY SCROLL: dy = change since the last scroll
    near the top → show ; down past a small step → hide ; up past a smaller step → show
    ignore the bounce at the page ends, and hold still just after a link click or a turned phone
never hide while keyboard focus is inside the bar
the section under the bar decides its colour and which link is lit
```

---

## 6. Repaint over a shading picture

```text
the paint picture holds no colour, only how the light falls on the paint
its see-through level says what is there: solid = paint, about two thirds = stripe, clear = badge
PER PIXEL: IF paint → chosen colour × shading ; IF stripe or badge → keep the picture
    a plain paint may cover the stripes as well
WHEN a paint is chosen: glide the colour there ; the light wall follows ; every section reads it
```

---

## 7. Materials from part names

```text
FOR each part of a car model:
    read the end of its name: paint, glass, chrome, rubber, lamp, tyre ...
    give it the ONE shared material for that ending
    IF the part has a picture of its own → keep that picture
# one place sets the look of all seven cars, so very different models still match
```

---

## 8. The front wall opens

```text
WHEN clicked: t = seconds since the click ; one timeline drives cars, wall, light and camera
FOR each blade: delay = its distance from the click point × a small time per metre
    angle = springy ease of (t − delay) ; afterwards the blades slide aside like a curtain
work the angles out on the graphics card from t alone
    # no stored animation: the wall never gets out of step, and it can run backwards
```

---

## 9. Walking the hall

```text
the section is one screen tall per stop: the door, one per car, the far end
s = scroll in stops ; a = whole part ; k = the rest
camera = blend of the poses at stop a and stop a + 1, by an S-curve of k
swipe, key or click → glide the scroll to a whole stop     # you always land on a car
the dial's needle IS the scroll position, so it never lags behind
```

---

## 10. The light wall behind each car

```text
FOR each bay: near = how close the scroll is to its stop
    IF near passes the opening point → open ; IF it falls below a lower point → close
    # two points, so standing on the edge does not make the wall flicker
open: the side blades turn in a wave the way you walk, then fold away to both ends
the light behind glows in the paint's light colour, and the paint reflects that same colour
```

---

## 11. Walking round one car

```text
WHEN opened: roll the car out of its bay ; the camera circles to it at a safe distance
    # never the straight line, which could pass through the car
drag → turn, with a little glide after letting go ; wheel → zoom between a near and a far limit
view button → glide to that fixed angle
left alone for a while → the car slowly turns by itself
```

---

## 12. 0 to 100 on one curve

```text
ONE speed curve s(x), for x from 0 to 1, rising fast and flattening towards 100 km/h
FOR each car: speed at time t = 100 × s(t / its 0 to 100 time)
    distance += speed × dt ; the road moves under the cars, the cars stay put
the board counts each speed up, then shows the time and the place
the camera backs off until all seven fit the free part of the screen
```

---

## 13. Smoke from baked air

```text
BEFOREHAND: simulate the air round each car ; keep its direction and pressure per small cell
IN A WORKER: from fixed starting points, follow the air step by step → threads of smoke
    each point remembers when the air reaches it        # so the puffs speed up and slow down
EVERY FRAME: move puffs along the threads ; a front of light runs down and paints the car in
pressure view: colour the body by the baked pressure, red and blue
```

---

## 14. Throwing the cards

```text
drag → the road follows the pointer ; release → roll on by the throw's speed, stop on a card
FOR each card: a spring pulls its tail out by the speed of the slide
    each card's spring is a little quicker or slower       # they swing like a line of cars
fast slides leave tyre marks and puffs of smoke that fade
the room glows in the colour of the photo nearest the middle
```

---

## 15. Films: the needle and one sheet

```text
needle = scroll mapped onto the dial, on a stiff spring, so it overshoots and settles
the film under the needle opens wide and its neighbours narrow, like a fan
all closed films play from ONE small video that holds them all in a grid
only the open film loads its own sharp video, started at the same moment
    # every film lasts as long, so all stay in step and at most two videos run
```

---

## 16. Day to night from the scroll

```text
k = how far the section has scrolled, 0 to 1
sun height and sky colour follow k, from day to dusk to night
FOR each car in turn: IF k passes its moment → headlights on, its name on the ground lights up
at the end every car's lights are on
the view is a window on the ground: only the eye above it moves, so the painted words stay flat
```

---

## 17. Making the pass

```text
the pass is the form: car, paint, name and day are filled in where they will be printed
WHEN "Make my pass": check the name, then print the pass upwards like a ticket
WHEN the car stands still: a second camera draws the stage once → that picture goes on the pass
    the stage is drawn again in the same frame, so nobody sees it
tear off the stub and stamp it as a demo ; nothing is sent or saved
```

---

## 18. The car and the letters

```text
the letters are solid bodies in a physics engine, standing on the floor
WHEN pressed: target = that point on the floor
EVERY STEP: steer towards the target like a car ; brake to stop on it ; reverse IF it is behind
    pull and top speed come from the car's real 0 to 100 time
a letter that leans past a set angle counts as down ; show how many of seven are down
```
