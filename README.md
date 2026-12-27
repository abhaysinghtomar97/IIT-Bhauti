# IIT BHAUTI — Campus After Dark

A realistic 3D, GTA-style campus stealth & multiplayer browser game built from your IIT Bhauti / PSIT reference photos, satellite layout, textures, and sky panoramas.

> **Goal:** Wait for the 7:00 PM curfew whistle, slip past the guards patrolling Hostel Rd, cross into the opposite hostel wing, and reach **Room 204** for the GF/BF meetup — or pair up with a real player online and follow the heart waypoint.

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

Open `http://localhost:5173`, enter your Student ID / wing / hoodie color, press **ENTER CAMPUS**.

### Controls

| Key | Action |
| --- | --- |
| `W A S D` | Move (camera-relative) |
| Mouse (pointer lock) | GTA over-the-shoulder free look |
| `Shift` | Sprint |
| `C` | Toggle crouch / hide (works in bushes) |
| `E` | Open/close nearby Room 204 door |
| `Enter` | Chat (floating overhead bubbles) |
| `T` | Jump to 7:00 PM curfew (testing) |
| `Esc` | Release mouse |

Click the game view to capture the mouse; click again if focus is lost.

---

## Campus Layout (from satellite + photo analysis)

- **Spine:** `Hostel Rd` runs SW → NE between sidewalk rows, streetlights, and trees.
- **NW side (Hostel/Outlet zone):**
  - Boys' wing (SW): `BOYS HOSTEL D → C → B → A`, with **Badminton Court** (between C & D, x≈-134), **Basketball Court** (between A & B, x≈-70), **Urban Vada Pav** (front of C), **Amul / Samocha / Brio** outlets row (front of A/B), **Open gym / lawns** around.
  - **7:00 PM chokepoint (center):** **Cafe 2004** (long low red-brick building, black "cafe 2004" boards, potted plants) + **Nescafé** (red-branded counter kiosk); guards lock this stretch.
  - Girls' wing (NE): `GIRLS HOSTEL A → B → C → D → E` + **CHE CANTEEN**.
  - **Enterable Room 204** annex on the front of **Boys' Hostel B** and **Girls' Hostel B** (door opens with `E`, interior matches photo: two maroon-mattress beds, study table, black chair, blue steel almirah with mirror, ceiling fan, tube light, green door, bottle, window with bars).
- **SE side (across Hostel Rd):**
  - `ACADEMIC / G BLOCK`, `ADMIN & LIBRARY` (portico columns + steps), `AUDITORIUM`,
  - **UNDER CONSTRUCTION ZONE** flank (dust, sand mounds, half-built brick walls, rebar, site shed) — stealth cover route,
  - **MAIN GATE** at south boundary: red-brick "IN" arch, glass guard cabin, green sliding gate, yellow/red `IIT BHAUTI` barricades, boundary wall.
- **Sky:** `sky/golden.webp` at 6:52 PM → fades to a starry night panorama at 7:00 PM.

---

## Gameplay Loop

1. Login as Student ID (e.g. `Ayush-CSE-24`), pick **Boys'** or **Girls' Hostel** and hoodie color. ID floats above your avatar.
2. Clock starts **6:52 PM** and advances; `T` jumps to 7:00 PM.
3. At **7:00 PM**, guards blow the **pea-whistle**, broadcast **"7 baj gaye! Apne-apne hostel jao!"**, windows/streetlights warm up, and guards switch on volumetric flashlight cones.
4. Your own wing side of the NW lawn is **SAFE**. Crossing Hostel Rd, the SE side, or the opposite wing is **EXPOSED**.
5. Sneak using **crouch + bushes** (HIDDEN), building cover, and the under-construction flank to reach the opposite wing's **Room 204**.
6. Detection builds when you stand in a guard's cone in line of sight → **BUSTED!** overlay → respawn at your hostel gate.
7. Reaching the target room after curfew completes the **GF/BF Hostel Meetup** mission.
8. **Multiplayer:** other players see your avatar/ID live; chat with overhead bubbles; Pair Up by Student ID to get a live heart beacon + distance to your partner.

---

## Project Structure

```
IIT Bhauti/
├── index.html               # login, HUD, overlays, chat, radar
├── style.css                # full UI styling
├── server.js                # Express + Socket.io backend (TODO - next)
├── vite.config.js
├── public/
│   ├── textures/            # copied PBR textures (asphalt, brick, grass, ...)
│   ├── sky/                 # golden.webp, day.webp
│   └── images/              # aerial.jpg, gate.webp, room.webp
├── src/
│   ├── main.js              # boot, game loop, clock, lighting (TODO)
│   ├── audio.js             # ✔ Web Audio synthesized sounds
│   ├── signage.js           # ✔ canvas signs, wall text, sprites, chat bubbles, courts
│   ├── net.js               # Socket.io client, remote avatars, pairing (TODO)
│   ├── hud.js               # login, clock, objective, radar, chat, busted (TODO)
│   ├── entities/
│   │   ├── player.js        # ✔ articulated rig, GTA camera, collisions, footsteps
│   │   └── guards.js        # patrol AI, whistle, flashlights, detection (TODO)
│   └── world/
│       ├── layout.js        # ✔ campus coordinates & room info
│       ├── helpers.js       # ✔ AABB colliders, circle resolve, RNG
│       ├── materials.js     # ✔ PBR material library + world-UV geometry
│       ├── campus.js        # ✔ ground, roads, courts, construction, trees, bushes, sky
│       ├── buildings.js     # ✔ hostels, admin, academic, auditorium, main gate
│       ├── outlets.js       # ✔ Cafe 2004, Nescafe, CHE Canteen, Urban Vada Pav, Amul, Samocha, Brio
│       └── hostelRoom.js    # ✔ enterable Room 204 annex + furniture + doors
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
- [x] Campus layout constants (`layout.js`) with exact coordinates for all hostels, outlets, courts, SE blocks, gate, Room 204 annexes.
- [x] PBR material library using `asphalt/brick/concrete/grass/plaster/wood/stone/dust/cobble/bark` color + normal maps with world-scale UV tiling (`materials.js`).
- [x] Canvas signage system: brand boards, wall lettering, name tags, chat bubbles, heart sprite, court textures (`signage.js`).
- [x] Web Audio engine: synthesized pea-whistle double-blast, footsteps, door, success, busted, ambient day + night crickets (`audio.js`).
- [x] Sky pipeline: `golden.webp` day/dusk sky cylinder + generated starry night dome, crossfade handles (`campus.js`).
- [x] Campus world: Hostel Rd, approach road, markings, sidewalks/curbs, walkways, plazas, badminton + basketball courts, under-construction flank (sand mounds, half-built cover walls, rebar, site shed, cement bags), trees, bushes/hide spots, streetlights, boundary wall (`campus.js`).
- [x] Buildings: 9 red-brick hostels (5 stories, fins, slab bands, recessed glowing windows, jaali panels, balconies, entrance porch, mounted names), Admin & Library with portico/columns, Academic/G Block with solar roof, Auditorium, Main Gate ("IN" arch, glass cabin, green sliding gate, barricades) (`buildings.js`).
- [x] Branded outlets: Cafe 2004, Nescafé, CHE Canteen, Urban Vada Pav, Amul, Samocha, Brio (`outlets.js`).
- [x] Enterable Room 204 annexes on Boys' & Girls' Hostel B with full interior, animated hinged doors, ROOM 204 signage, interior lights/fan (`hostelRoom.js`).
- [x] Articulated human rig + walk/sprint/crouch/idle animation + GTA pointer-lock camera with wall collision + movement collisions + footsteps (`player.js`).

### In Progress / Remaining ⏳
- [ ] `src/entities/guards.js` — patrol AI, 7:00 PM whistle + lockdown positions, flashlight cones (SpotLight + additive cone mesh), safe-zone/line-of-sight/bush-aware detection meter.
- [ ] `src/hud.js` — login wiring, live clock/countdown, mission tracker, radar canvas, stealth badges, prompt, toasts, chat log/input, busted + mission-complete overlays.
- [ ] `src/net.js` — Socket.io client with single-player fallback, remote avatar interpolation, name tags, chat bubbles, Pair Up + heart beacon.
- [ ] `server.js` — Express + Socket.io 20 Hz broadcast, join/leave, chat relay, pair matching, serve `dist/` for Render deploy.
- [ ] `src/main.js` — boot/load screens, renderer + lighting rig, day/night transition, curfew event, game loop wiring, key/pointer-lock input, mission + busted logic, radar feed.
- [ ] `npm install`, `npm run build`, run dev + server, verify out-of-the-box.
- [ ] Optional polish: `people/` + `things/` custom binary packs are not yet decoded (sky + textures + photos are integrated); swap procedural rigs/props for them if a loader is available. Deployment configs for Vercel/Render.

### Not Yet Integrated (documented)
- `people/` (Rocketbox-derived custom binary: `people.json`, `mesh.bin`, `anim.bin`) — custom format; game uses a fully articulated procedural human rig instead so it runs with zero extra dependencies.
- `things/` (`things.bin`, property atlas `sheet_c.webp`) — custom binary prop pack; props are procedurally modeled in-game.
- `sky/day.webp` is loaded as an alternate sky layer; `golden.webp` drives the 6:52 PM golden hour and fades into the generated night sky at 7:00 PM.

---

## Deployment Notes

- **Frontend (Vercel):** framework preset Vite, build `npm run build`, output `dist`. Set `VITE_SERVER_URL=https://<render-app>.onrender.com`.
- **Backend (Render):** Web Service, `npm install`, start `node server.js` (binds `process.env.PORT || 3001`, CORS `*`).
- Solo play works with no backend; the HUD shows `SINGLE PLAYER` when Socket.io cannot connect.
