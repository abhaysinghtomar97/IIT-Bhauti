# IIT BHAUTI — Campus After Dark

A realistic 3D, GTA-style campus stealth & multiplayer browser game built from your IIT Bhauti / PSIT reference photos, satellite layout, textures, and sky panoramas.

> **Goal:** Beat the 7:00 PM whistle, then clear five curfew missions: collect a snack, flank G-to-J, find your partner, and escape campus. Free Roam and multiplayer remain available.

---

## Tech Stack

| Layer | Tech |
| --- | --- |
| Frontend | Vite + Vanilla JS (ES Modules) + Three.js (`ACESFilmicToneMapping`, `PCFSoftShadowMap`, PBR maps) |
| Audio | Web Audio API — synthesized pea-whistle (not a bell), ambient wind/crickets, footsteps, door creak |
| Multiplayer | Node.js + Express + Socket.io (20 Hz state broadcast, chat bubbles, Pair Up) |
| Deploy target | Vercel (frontend) + Render (backend) |
| Assets | `textures/` (PBR), `sky/` (`golden.webp`, `day.webp`), `Game images/` reference photos |

---

## Run It

```bash
cd "IIT Bhauti"
npm install

# Terminal 1 — multiplayer backend (optional; game falls back to solo)
node server.js            # http://localhost:3001

# Terminal 2 — frontend
npm run dev               # http://localhost:5173

# or both at once
npm run dev:all
```

Open `http://localhost:5173`, enter your Student ID / wing / hoodie color, and press **ENTER CAMPUS**. Mission 1 begins at Rang Manch at 6:55 PM.

### Controls

| Key | Action |
| --- | --- |
| `W A S D` | Move (camera-relative) |
| Mouse (pointer lock) | GTA over-the-shoulder free look |
| `Shift` | Sprint |
| `C` | Toggle crouch / hide (works in bushes) |
| `E` | Open/close a hostel or room door; use a nearby stair landing |
| `Enter` | Chat (floating overhead bubbles) |
| `T` | Jump to 7:00 PM curfew (testing) |
| `Esc` | Pause / resume |
| Mobile (landscape) | Rotate the phone to landscape; use the left joystick, drag on the right to look, and tap the on-screen action buttons. Use `/pair StudentID` in chat to pair. |

Click the game view to capture the mouse; click again if focus is lost.

---

  ## Campus Layout (from satellite + photo analysis)

  - **Coordinate orientation:** the rendered map places the center of the Central Ground at `(0, 0)`. South / Main Gate is positive Z; Hostel Rd, hostels, and food outlets are north at negative Z. The camera, buildings, player, guards, collisions, and multiplayer avatars share the same translated campus frame.
  - **Academic road loop:** Hostel Rd forms the north edge behind G Block, Admin/Tower, and J Block. West/east perimeter roads and a south perimeter road close the loop around the quadrangle, with sidewalks kept outside the building footprints.
  - **Main academic quadrangle:** the Central Ground is enclosed by red-brick blocks. The west outer row runs **S → A → C → E → G** south-to-north, with angled **B / D / F** blocks inside. The east outer row runs **R → P → M → K → J**, with angled **Q / N / L** blocks inside. G/H face inward; their reverse elevations are signed **AA / R**.
  - **Center axis:** Rang Manch sits on the south edge of the Central Ground; Admin/Town Hall and the taller IIT Bhauti Tower sit north of it. Admin is the largest building and has a columned portico, upper glass band, and cream jaali crown. Academic blocks use pointed window details, folded roof panels, and roof solar arrays.
  - **Rang Manch entrance:** three pitched concrete canopy peaks, flanking pergola slats, brick colonnade, recessed double-height glass lobby, pointed-arch wing windows, six terracotta steps, and two access ramps. A brick-paved forecourt meets the driveway; the right lawn has curbs, flowering pots, ornamental trees, and a road-facing LED board. A black/yellow speed breaker sits on the approach.
  - **Front entrance / grounds:** the divided boulevard runs from the south Main Gate to Rang Manch with a planted median. The left arch lane is marked **IN**, the right **OUT**. Two open grounds flank the approach; the southeast lawn has a white helipad marking.
  - **Hostels/outlet strip:** across Hostel Rd, west-to-east are Boys' Hostels D/C, the badminton court between them, Urban, Amul/Brio/Samocha, Nescafe and the basketball court, Cafe 2004, then Girls' Hostels A–E. Boys' Hostel AC is behind the Nescafe/court strip. CHE Canteen is across Hostel Rd on its south side, facing Girls' Hostel E. All five Girls' hostels, plus Boys' Hostel B for player room assignment, have five floors with eight labeled rooms per floor and stair landings; there is no detached Room 204 annex.
  - **Curfew barriers:** named Boys' and Girls' barriers sit by G and J respectively. Their arms lower and their collision bounds activate at the 7:00 PM whistle.
  - **Construction flank:** the sand, cover walls, rebar, bags, and site hut are northeast of the girls' hostel row, clear of the academic road loop.
  - **MAIN GATE:** red-brick arch, left-side glass guard cabin, green sliding gates, zebra crossing, and yellow/red `IIT BHAUTI` barricades.
- **Sky:** `sky/golden.webp` during the 6:55 PM warm-up → fades to a starry night panorama at 7:00 PM.

---

## Gameplay Loop

1. Login with Student ID, hostel wing, and hoodie color. Mission 1 starts at Rang Manch at **6:55 PM**.
2. Cross your wing's barrier before the **7:00 PM** whistle; then collect an outlet snack and sneak past Cafe 2004.
3. Follow the covered G-to-J academic route, search the opposite hostel rooms for your partner, and interact with them.
4. Escape through the construction flank, cross both outer grounds, and reach the Main Gate to unlock **Free Roam**.
5. Use the bottom-left **Quick Controls** guide for **WASD**, mouse look, **Shift** (sprint), **C** (crouch), **E** (interact), **Enter** (chat), and **Esc** (pause); click its toggle or press **I** to hide/show it.
6. Detection triggers **BUSTED!**; **RETRY MISSION** restarts the current stage without returning to login.
7. Type `/pair StudentID` in chat to pair with an online player and follow the live heart waypoint.

---

## Project Structure

```
IIT Bhauti/
├── index.html               # login, HUD, overlays, chat, radar
├── style.css                # full UI styling
├── server.js                # ✔ Express + Socket.io backend
├── vite.config.js
├── public/
│   ├── textures/            # copied PBR textures (asphalt, brick, grass, ...)
│   ├── sky/                 # golden.webp, day.webp
│   └── images/              # aerial.jpg, gate.webp, room.webp
├── src/
│   ├── main.js              # ✔ boot, game loop, clock, lighting
│   ├── audio.js             # ✔ Web Audio synthesized sounds
│   ├── signage.js           # ✔ canvas signs, wall text, sprites, chat bubbles, courts
│   ├── net.js               # ✔ Socket.io client, remote avatars, pairing
│   ├── hud.js               # ✔ login, clock, objective, radar, chat, busted
│   ├── entities/
│   │   ├── player.js        # ✔ articulated rig, GTA camera, collisions, footsteps
│   │   └── guards.js        # ✔ patrol AI, whistle, flashlights, detection
│   └── world/
│       ├── layout.js        # ✔ campus coordinates & room info
│       ├── helpers.js       # ✔ AABB colliders, circle resolve, RNG
│       ├── materials.js     # ✔ PBR material library + world-UV geometry
│       ├── campus.js        # ✔ ground, roads, courts, construction, trees, bushes, sky
│       ├── buildings.js     # ✔ hostels, admin, academic, auditorium, main gate
│       ├── outlets.js       # ✔ Cafe 2004, Nescafe, CHE Canteen, Urban Vada Pav, Amul, Samocha, Brio
│       └── hostelRoom.js    # ✔ hostel interiors, room doors, furniture, stairs
├── textures/                # original PBR textures (source)
├── sky/                     # original sky panoramas (source)
├── people/                  # Rocketbox-derived custom binary pack
├── things/                  # custom binary prop pack
└── Game images/             # reference photos
```

---

## Progress Tracker

### Done ✅
- [x] Analyzed satellite/aerial + outlet/gate/hostel-room reference photos; verified layout and spacing.
- [x] Scaffolded Vite project (`package.json`, `vite.config.js`, `index.html`, `style.css`).
- [x] Copied `textures/`, `sky/`, and key reference images into `public/`.
- [x] Campus layout constants (`layout.js`) with coordinates for hostels, outlets, courts, SE blocks, and gate.
- [x] PBR material library using `asphalt/brick/concrete/grass/plaster/wood/stone/dust/cobble/bark` color + normal maps with world-scale UV tiling (`materials.js`).
- [x] Canvas signage system: brand boards, wall lettering, name tags, chat bubbles, heart sprite, court textures (`signage.js`).
- [x] Web Audio engine: synthesized pea-whistle double-blast, footsteps, door, success, busted, ambient day + night crickets (`audio.js`).
- [x] Sky pipeline: camera-centered equirectangular golden/day sphere + generated starry night sphere, with crossfade handles (`campus.js`).
- [x] Campus world: Hostel Rd, approach road, markings, sidewalks/curbs, walkways, plazas, badminton + basketball courts, under-construction flank (sand mounds, half-built cover walls, rebar, site shed, cement bags), trees, bushes/hide spots, streetlights, boundary wall (`campus.js`).
- [x] Buildings: 10 red-brick hostels (including Hostel AC; 5 stories, fins, slab bands, recessed glowing windows, jaali panels, balconies, entrance porch, mounted names), Main Building (Admin) with portico, IIT Bhauti Tower, Town Hall, Rang Manch, and map-arranged lettered academic blocks (`buildings.js`).
- [x] Main Gate ("IN" arch, glass cabin, green sliding gate, barricades) (`buildings.js`).
- [x] Branded outlets: Cafe 2004, Nescafé, CHE Canteen, Urban Vada Pav, Amul, Samocha, Brio (`outlets.js`).
- [x] Removed the detached Room 204 annexes and generated enterable interiors in all five Girls' hostels plus Boys' Hostel B: five floors, eight furnished and labeled rooms per floor, animated doors, and stair landings (`hostelRoom.js`).
- [x] Rebuilt hostel floors with red-brick corridors, dark polished-concrete floors, concrete ceilings/beams and tube lights; added mirrored two-seater rooms with hinged green doors, complete framed upper transom windows and solid wall sections below corridor/room windows, balcony glazing/curtains, wardrobes, study desks, beds, room props, three-blade rotating fans, and AC grilles. Rooms now have two or three varied, wing-matched student roommates at study desks, on beds, or chatting; nearby student rigs animate only within 25 units. Room materials/geometries are shared, and only nearby rooms/lights are shown (`hostelRoom.js`).
- [x] Student IDs receive stable hostel-room assignments; players can open room/hostel doors and use E at stair landings to move between floors.
- [x] Added the five-stage curfew mission ladder, snack pickup, partner-room search, escape checkpoints, mission retries, timed transitions, sprint stamina, context hints, pause-menu Free Roam, and `/pair StudentID` chat command (`missions.js`, `main.js`, `hud.js`).
- [x] Added a bottom-left Quick Controls guide with a clickable and keyboard hide/show toggle (`index.html`, `main.js`, `hud.js`, `style.css`).
- [x] Added landscape-only mobile play with a virtual joystick, touch camera look, sprint/crouch/interact/chat/pause buttons, safe-area HUD spacing, and reduced mobile rendering cost (`index.html`, `main.js`, `player.js`, `hud.js`, `style.css`).
- [x] Simplified the home screen to title, a blank Student ID field, hostel wing, hoodie color, and Enter Campus; added mission/distance objective HUD, curfew status, stamina bar, and contextual E prompts.
- [x] Replaced boxy characters with smooth, proportioned student avatars featuring distinct boy/girl silhouettes, varied hair and outfits, facial details, and shared cached geometry/materials. Player, guard, and remote multiplayer rigs use the same compatible articulated system, with walk/sprint/crouch/idle animation (`player.js`, `guards.js`, `net.js`).
- [x] Guard patrol AI, curfew lockdown, flashlight cones, bush-aware safe-zone/detection meter, and BUSTED respawn flow (`guards.js`, `main.js`).
- [x] Login/profile persistence, live clock/countdown, objective tracker, radar, stealth badges, prompts, toasts, chat, and mission overlays (`hud.js`, `main.js`).
- [x] Socket.io multiplayer client with remote interpolation, name tags, chat bubbles, Pair Up, and live heart beacon (`net.js`).
- [x] Express + Socket.io backend with 20 Hz snapshots, join/leave/chat relay, pair matching, health endpoint, and `dist/` serving (`server.js`).
- [x] Frontend boot, lighting rig, day/night transition, curfew event, game loop, pointer-lock input, mission logic, and radar feed (`main.js`).
- [x] Production frontend build verified with `npm run build`; frontend and multiplayer HTTP endpoints verified locally.
- [x] Mission 4 selects a seeded partner room in the opposite hostel wing without revealing it on the HUD; the heart marker appears after entering that room.
- [x] Added deployment manifests: `vercel.json` for the Vite frontend and `render.yaml` for the Socket.io backend.
- [x] Fixed the golden-hour sky: copied `golden.webp` into `public/sky/`, replaced the visible cylinder edges with a camera-centered panorama sphere, and enabled depth testing so campus geometry renders in front.
- [x] Rebuilt the academic courtyard from the attached map: IIT Bhauti Tower, Main Building (Admin), Town Hall, Central Ground, Rang Manch, and labeled A–S block arrangement including G/AA and H/R opposite-side labels.
- [x] Kept all academic building footprints and entrance canopies clear of the approach road and sidewalks; added two landscaped grounds beside the gate approach.
- [x] CHE Canteen placed across Hostel Rd from Girls' Hostel E, with its customer-facing front turned toward the hostel; the construction zone is on the northeast flank behind the girls' hostel row.
- [x] Rebased the rendered campus so Central Ground is `(0, 0)`, north is negative Z, and Main Gate is south; realigned the approach road and gate on the center axis.
- [x] Added the four-sided academic perimeter road, separated IN/OUT gate lanes, planted boulevard median, southeast helipad, Hostel AC, and curfew-controlled barriers beside G/J.
- [x] Added Admin's upper glass ribbon and jaali crown, pointed academic window caps, footprint-sized folded roof panels/solar arrays, and restored the 7:00 PM dusk-to-night transition.
- [x] Added an open-sided covered G–H–Admin–J route that can be walked from the G-side entrance to the J-side entrance.
- [x] Rebuilt Rang Manch as a three-gable colonnaded entrance with pergolas, glazed lobby, pointed windows, six steps, ramps, a paved forecourt, speed breaker, and landscaped LED-screen lawn on the driveway's right.

### In Progress / Remaining ⏳
- [ ] Extend the covered route to every academic block and model traversable interiors/door openings; Mission 3 currently follows the existing covered G–H–Admin–J route outside the facades.
- [ ] Optional polish: `people/` + `things/` custom binary packs are not yet decoded (sky + textures + photos are integrated); swap procedural rigs/props for them if a loader is available.

### Not Yet Integrated (documented)
- `people/` (Rocketbox-derived custom binary: `people.json`, `mesh.bin`, `anim.bin`) — custom format; game uses a fully articulated procedural human rig instead so it runs with zero extra dependencies.
- `things/` (`things.bin`, property atlas `sheet_c.webp`) — custom binary prop pack; props are procedurally modeled in-game.
- `sky/day.webp` is loaded as an alternate sky layer; `golden.webp` drives the 6:55 PM warm-up and fades into the generated night sky at 7:00 PM.

---

## Deployment Notes

- **Frontend (Vercel):** framework preset Vite, build `npm run build`, output `dist`. Set `VITE_SERVER_URL=https://<render-app>.onrender.com`.
- **Backend (Render):** Web Service, `npm install`, start `node server.js` (binds `process.env.PORT || 3001`, CORS `*`).
- Solo play works with no backend; the HUD shows `SINGLE PLAYER` when Socket.io cannot connect.
