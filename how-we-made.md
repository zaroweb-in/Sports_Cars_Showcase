# How we made Bayline

**The idea:** a car showroom you walk into on a web page, where every car can be turned, repainted, raced and driven.

<img src="screenshots/01-hero.jpg" alt="The Bayline showroom at night with seven cars in front of it" width="100%">

## Contents

1. [The stack](#1-the-stack)
2. [Six decisions that shaped everything](#2-six-decisions-that-shaped-everything)
3. [The design](#3-the-design)
4. [Section by section](#4-section-by-section)
5. [Preparing the cars, photos, films and air](#5-preparing-the-cars-photos-films-and-air)
6. [Keeping it smooth](#6-keeping-it-smooth)
7. [Phones and tablets](#7-phones-and-tablets)
8. [How it was tested](#8-how-it-was-tested)
9. [What we would tell someone starting today](#9-what-we-would-tell-someone-starting-today)
10. [Credits](#10-credits)

---

## 1. The stack

| Layer | Tool |
|---|---|
| Framework | Next.js 16 with the app router, React 19 |
| 3D | three.js, used directly, with our own shaders |
| Motion | GSAP with ScrollTrigger |
| Scroll | Lenis for the mouse wheel, the phone's own scrolling on touch |
| Physics | cannon-es, only for the falling letters in the footer |
| Styling | Plain CSS, one file next to each component |
| Type | Archivo, one family, with its width axis |
| State | A store of our own, about 35 lines |
| Sound | The browser's Web Audio, no sound files |
| Hosting | Static files, no server code |

Left out on purpose: a 3D wrapper library, a UI kit, a state library and audio files. Each of them would have been one more thing to load and one more thing between us and the frame.

---

## 2. Six decisions that shaped everything

### One canvas for the whole page

There is one WebGL canvas, fixed behind the page. Each 3D section only holds an empty pane, and every frame the page measures all panes first and then draws each room into its own box. One renderer, one frame, one measuring pass, and the reflections are made once for everyone.

### Rooms are built while you look at the showroom

The showroom is built first, with nothing else going on. While you walk through it, the other seven rooms are put together one after the other, in page order, in turns of a few milliseconds between two frames. Every part is then drawn once into a two-pixel corner, so nothing stutters the first time you see it. A section that comes close jumps the queue.

### Every car can wear any colour

The paint picture on each car holds no colour, only how the light falls: white where the paint is plain, darker in the gaps between panels. Its see-through level says what is there: solid is paint, 0.63 is a stripe, 0 is a badge. The colour is multiplied over it. So seven very different models share one paint system, and a colour picked in the showroom follows the car through every later section.

### Real numbers drive the motion

The race runs in real seconds, by each maker's own 0 to 100 time. The smoke in the wind tunnel follows a flow simulation run on each car's own model. The footer car pulls away as fast as its real acceleration allows. The visitor may not know it, but the motion feels right because it is.

### The logo is points, not a picture

The logo is a car drawn as one line, with the name BAYLINE as its body. It is stored as points. The header shows them as one shape, and the preloader draws the same points on a canvas. So the car in the opening film can drive up and park on the header's logo without a visible jump.

### Sound is made, not loaded

Every sound is made in the browser from a short noise buffer and a few tones: a car rushing past, the front wall's steel blades, tyres, and an engine that revs with the films' rev counter. The engine is a straight six, so its base tone is the revs divided by 20.

---

## 3. The design

**Colours.** Night #05070a behind everything. Two grounds: ink #0a0c0f and paper #eceef1, and every section says which one it uses, so the floating header turns dark or white to match what is under it. Text #f3f5f7. One accent, blue #1c69d4, for main buttons and focus. Red only where it means something: the red end of the rev counter and the demo stamp on the pass. Every other colour comes from the cars: each of the 34 paints has a second, brighter "light" colour for the wall of light behind its car.

**Type.** One family, Archivo, with its width axis carrying the whole look. Headlines are stretched to 125% and set at weight 750, tight and balanced. The biggest words, like the name in the footer, are weight 800. All figures use digits of equal width, so counters do not wobble.

**Shapes.** The showroom is a steel shed, and its shapes come back everywhere: the front wall's turning blades return as the slats of every button, the gable of the roof stands up round the current link in the header, and the phone menu comes down like the front wall.

**Motion.** One ease for the whole site: a fast start and a long soft landing. Things that hang, like the header's little house, the rev counter's needle and the car bodies, are springs, so they overshoot and settle.

---

## 4. Section by section

### Preloader

A plain dark sheet with one small logo. A line shoots out and spins, rises into a car made of lines, and stops dead as the flat logo while the name fills up with the real loading progress. Then the car drives up and parks in the header, and the sheet folds up behind it. The film runs in a worker on its own canvas, so it stays smooth while the page builds the 3D behind it.

### Header

A narrow dark bar, centred, as wide as its content and leaning like the logo's letters. A line of light runs along its bottom and stands up as the outline of a small showroom round the current link, and the blue floor of that little house fills as you scroll through the section. It hides when you scroll down and comes back when you scroll up.

### Showroom: outside

<img src="screenshots/01-hero.jpg" alt="The showroom building at night with the seven cars on a wet forecourt" width="100%">

A long steel building at night with glass rooms on both sides and seven cars on a wet forecourt that mirrors it all. The glass rooms have no insides: the shader works out what your line of sight would hit behind the glass. Click, and the cars pull away past the camera, the front wall turns blade by blade in a wave from where you clicked and folds aside, and you walk in. About 7.2 seconds, on one timeline.

### Showroom: inside

<img src="screenshots/02-hall.jpg" alt="Inside the hall, with light walls glowing in seven colours" width="100%">

The cars race back in and swing into their bays with the handbrake. Scrolling walks you from car to car: nine stops, the door, seven cars and the far end. Behind the car you stand at, the side wall folds away and a wall of light in the colour of its paint glows behind it. Each car's horsepower rolls up on a mileage counter that starts from the car next door, so its drums always turn the way you walk.

The reflections on the paint are worked out, not rendered: every lamp in the hall is a simple shape, so the paint follows its reflected ray and finds where it lands. Only the floor is a real second picture.

### One car up close

<img src="screenshots/04-studio.jpg" alt="The Porsche 911 up close in Shark Blue with the paint, light wall and headlight controls" width="100%">

"Walk around it" rolls the car out of its bay and the camera walks round it. Drag to turn it, scroll to zoom, or pick a view: Three quarter, Front, Side, Rear, Top. A panel holds the paints, three looks for the wall behind (To match, White, Stripes), a headlights switch, six figures and the model's credit. Previous and Next take you round all seven. The camera never takes the straight line, which could pass through the car: it goes round at a distance.

### 0 to 100

<img src="screenshots/07-race.jpg" alt="Seven cars racing down a light strip with times on the board below" width="100%">

Five red lamps, then seven cars leave together down a 3D strip. Every car follows the same speed curve, stretched to its maker's time, so the race runs in real seconds, from the Chiron at 2.3 s to the M2 at 4.5 s. The cars stay put and the road moves under them, and the camera works out how far back it must stand to keep all seven in view on any screen.

### Wind tunnel

<img src="screenshots/08-wind-tunnel.jpg" alt="Smoke flowing round a red Ferrari SF90 in a dark blue tunnel" width="100%">

Hundreds of lines of smoke flow round a car you cannot see yet, until a front of light runs down the tunnel and paints it in. Scroll for the next of four cars. Move the cursor and a plume of your own follows the air. The smoke follows a flow simulation run beforehand on each car's own model and packed into a file of 150 to 190 KB. It is an illustration, not test data; the figures beside the cars are the makers' own.

### Stunts

<img src="screenshots/10-stunts.jpg" alt="Photo cards of drifting cars on a winding road under the word Sideways" width="100%">

Fourteen photos of cars sliding, on cards that stand on a winding road without an end. Throw them and they slide like the cars in them: tails swing out, tyres smoke and leave marks, and the room takes the colour of the photo in the middle. Every card has its own small spring for its tail, a little quicker or slower than its neighbours, so they swing out like a line of cars and not like one block.

### Films

<img src="screenshots/12-films.jpg" alt="A rev counter whose scale is seven short films, with the tunnel film open" width="100%">

A rev counter as wide as the screen, with seven ten-second films where its scale would be. Scrolling lifts the needle, and the film under it opens like a fan. All seven closed slices play from one small sheet film, so however many you see, at most two videos run at once.

### All seven

<img src="screenshots/14-all-seven-night.jpg" alt="The seven cars from above at night, each lighting its own name" width="100%">

A car park seen from straight above, where scrolling is the time of day. The sun sets, then each car switches on its headlights and lights up its own name on the ground. The picture is a window lying on the ground: its edges never move, only the eye above it, so the painted words stay flat like print while the cars lean with the mouse.

### Book a drive

<img src="screenshots/16-pass.jpg" alt="A booking pass for the Porsche 911 with a red demo stamp" width="100%">

Pick a car, its paint, your name and a day, and press "Make my pass". The stub tears off, a red stamp says "Demo pass, not a booking", and the car flashes its lights and drives off, leaving your name on the wall. The photo on the pass is a real picture of the stage, taken by a second camera in the same frame. Nothing is sent or saved.

### The end

<img src="screenshots/17-the-end.jpg" alt="The green GT2 knocking over the letters of BAYLINE" width="100%">

The name as seven loose 3D letters in a dark hall. Press anywhere and the car drives there; whatever it hits falls over, and the page counts: "3 of 7 down". The letters are solid bodies in a physics engine, and the car steers like a car, not like a cursor: it brakes to stop on the spot, backs up when the spot is behind it, and its tail steps out in fast turns.

---

## 5. Preparing the cars, photos, films and air

**Cars.** The five generated models came as single pieces of about 142 MB each. In Blender the wheels were cut off so they can turn and steer, paint, glass and lamps were taken apart, and lettering that had come out as nonsense was painted over. Every part name ends in what it is made of, so the site picks the material from the name. Each car then becomes five files: a full model of 2.3 to 2.7 MB, a lighter one of about 1 MB used almost everywhere, a "far" file of about 55 KB with the same points and fewer triangles for small and mirrored cars, a soft floor shadow, and a side picture rendered once on white and once on black, so the difference gives a clean see-through edge.

**Photos.** The fourteen stunt photos were cut by a script into four sizes each: the card, a smaller card for phones, a wide picture for opening on a laptop and a tall one for an upright phone. A second script made one small extra picture per photo: how near every point is (from a depth model), where the smoke hangs (a few shapes placed by hand) and where the car is. With it a still photo gets depth when the card turns, and its smoke keeps drifting.

**Films.** One script cuts every film to exactly ten seconds at 24 frames a second, without sound, and saves it twice: 1600 x 900 for laptops and 960 x 540 for phones and tablets, with a key frame every half second so it can start at any moment. All seven also go into one sheet film, two across and four down.

**Air.** Four scripts, in order: write each tunnel car as triangles, turn them into the cells of a tunnel 12.4 m long, run a lattice-Boltzmann flow simulation on the graphics card in Chrome, and bake the result into 8 cm cells holding the direction of the air, how much it shakes, the pressure and the distance to the car. The smoke's starting points are picked where the air passes close to the bodywork.

---

## 6. Keeping it smooth

Measured on a laptop with the finished build:

| What we measured | Before | After |
|---|---|---|
| One generated car model | 142 MB | 2.3 to 2.7 MB |
| First visit to the booking section, longest pause | 340 ms | about 200 ms |

| Problem | Fix |
|---|---|
| Building a 3D room froze the page | Rooms are built in turns of a few milliseconds between frames, while you are still in the showroom |
| The first sight of a car or room stuttered | Every part is drawn once into a two-pixel corner before it is needed |
| A computer that cannot hold 120 frames a second alternates quick and slow frames | Fast screens start at a steady half rate and earn the full rate after 120 calm frames |
| Some computers are simply slower | The 3D drops to 82% of its sharpness when frames come late, and takes it back if that did not help |
| Small and mirrored cars cost as much as close ones | A far file with 34% of the body's triangles |
| Seven films would mean seven videos playing | One sheet film plays all closed slices, so at most two run |
| The booking pass card was heavy to draw on its first visit | Its punched holes and its shadow became simpler, cheaper effects |
| A changed car stayed old in visitors' browsers | Every car has a version number on its file address |

---

## 7. Phones and tablets

The layout follows the shape of the screen, not only its width. Upright means at most 859 px wide and no wider than 5:4. A phone on its side is wide, with at most 520 px of height.

- **Showroom:** the camera stands further across the aisle and higher, the car moves up so its card fits below, and up close the panel takes the lower half of the screen. Sideways swipes walk the hall; up and down still scroll.
- **0 to 100:** the board becomes seven rows, and the lamps and the clock sit at the bottom.
- **Wind tunnel:** 240 smoke threads instead of 420, and a sliding finger steers the plume.
- **Stunts:** the words go on top and the arrows at the bottom, by the thumb.
- **Films:** only the top of a bigger dial shows, and phones get the smaller films.
- **All seven:** the car park turns a quarter, so the cars stack like a list.
- **Book a drive:** the stage comes first and the pass sits below it.
- **The end:** BAY over LINE in two rows. Tap to send the car.

Everything on the bottom edge is lifted above the browser bar, touch targets are at least 44 px, and touch screens never draw the 3D at a pixel ratio above 1.5. With reduced motion there is no opening film, no smooth scroll, the race shows its result at once and nothing swings or drifts. Without WebGL the 3D sections give way to side pictures of the cars, and the page still works.

---

## 8. How it was tested

We drove the finished build with a script in Chrome, with the real graphics card: opening the showroom, walking every car, opening each one, every view, every paint, every wall, the headlights, the race, every tunnel car, throwing the cards, the films, the car park, the pass and the footer. The sections were checked at 1920 x 1080, 1536 x 864 and 1440 x 900 on laptops, and at 390 x 844 and 844 x 390 for a phone upright and on its side. The open-car panel was also checked at 1366 x 768 and 1280 x 720. The runs looked for errors in the console, failed downloads and buttons cut off at the screen's edge, and a second script counted the frames in every section. Before it went online, the static build was opened and scrolled from end to end, with no errors and no failed downloads.

---

## 9. What we would tell someone starting today

- **Prepare the models first.** Everything depends on them. Name every part by what it is made of, and you can change the look of seven cars in one place.
- **Use one canvas.** Many 3D sections on one page are easier to keep smooth when they share one renderer and one frame.
- **Build in the background.** Use the time a visitor spends on the first section to build the rest, in small turns.
- **Let real numbers drive the motion.** Real times, real speeds and a real simulation make motion believable without any tuning by eye.
- **Check the far end of every screen.** Our "Next car" button was cut off on smaller laptops until we looked at each size.
- **Keep the originals out of the site.** Prepared models are about 2 MB; the originals were 142 MB each.

---

## 10. Credits

Bayline is an unofficial portfolio concept with no link to any car maker. The car names and badges belong to the companies that make the cars.

- **Car models:** the BMW i8 and the BMW M2 are free models from Sketchfab under CC BY 4.0, changed for the site, with their makers named on the site. The other five were generated with Tripo.
- **Photos:** fourteen free photos from Unsplash and Pexels, each credited on its card.
- **Films:** four from Mixkit and three from Wikimedia Commons, each credited beside it.
- **Depth for the photos:** the Depth Anything V2 Small model.
- **Type:** Archivo, from Google Fonts.
