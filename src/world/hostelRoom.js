import * as THREE from 'three';
import { LAYOUT, roomInfo } from './layout.js';
import { M, addBox, flatMat } from './materials.js';
import { addCollider, boxCollider, markOccluder } from './helpers.js';
import { makeSignMesh } from '../signage.js';

function buildRoom(world, wing) {
  const info = roomInfo(wing);
  const A = LAYOUT.annex;
  const w = A.width;
  const d = A.depth;
  const h = A.height;
  const t = 0.3;
  const ax = info.x;
  const az = info.z;
  const frontZ = az + d / 2;
  const doorZ = frontZ - t / 2;

  const room = new THREE.Group();
  room.position.set(ax, 0, az);
  world.scene.add(room);

  const floorMat = flatMat(0x55635c, 0.72);
  const doorMat = flatMat(0x17483a, 0.55, 0.15);
  const mortarGreen = flatMat(0x123a2f, 0.6);

  // floor
  addBox(room, w, 0.1, d, floorMat, 0, 0.05, 0, { cast: false });

  // ---------------- shell walls (plaster inside) ----------------
  const wallH = h;
  const wallY = wallH / 2;
  // back wall (against hostel facade)
  addBox(room, w, wallH, t, M.plaster, 0, wallY, -d / 2 + t / 2, { cast: false });
  // side walls
  for (const s of [-1, 1]) {
    const m = addBox(room, t, wallH, d, M.plaster, s * (w / 2 - t / 2), wallY, 0, { cast: false });
    markOccluder(world, m);
    boxCollider(world, ax + s * (w / 2 - t / 2), az, t, d, { tag: 'room-wall' });
  }
  // front wall segments beside door
  const doorHalf = A.doorWidth / 2;
  const segW = w / 2 - doorHalf;
  const segCx = doorHalf + segW / 2;
  for (const s of [-1, 1]) {
    const m = addBox(room, segW, wallH, t, M.plaster, s * segCx, wallY, d / 2 - t / 2, { cast: false });
    markOccluder(world, m);
    boxCollider(world, ax + s * segCx, az + d / 2 - t / 2, segW, t, { tag: 'room-wall' });
  }
  // lintel above door
  addBox(room, A.doorWidth, wallH - 2.25, t, M.plaster, 0, 2.25 + (wallH - 2.25) / 2, d / 2 - t / 2, { cast: false });
  // exterior brick veneer
  for (const s of [-1, 1]) {
    addBox(room, 0.14, wallH, d, M.brick, s * (w / 2 + 0.07), wallY, 0, { tile: 2.2 });
    addBox(room, segW + 0.1, wallH, 0.14, M.brick, s * (segCx + 0.03), wallY, d / 2 + 0.07, { tile: 2.2 });
  }
  addBox(room, A.doorWidth + 0.9, wallH - 2.25 + 0.2, 0.14, M.brick, 0, 2.25 + (wallH - 2.25) / 2 + 0.1, d / 2 + 0.07, {
    tile: 2.2,
  });
  // roof slab + parapet
  addBox(room, w + 1.1, 0.3, d + 1.0, M.concrete, 0, wallH + 0.12, 0.15, { tile: 2.8 });
  addBox(room, w + 1.3, 0.42, 0.3, M.brick, 0, wallH + 0.44, d / 2 + 0.35, { tile: 2.0 });
  for (const s of [-1, 1]) {
    addBox(room, 0.3, 0.42, d + 0.7, M.brick, s * (w / 2 + 0.4), wallH + 0.44, 0.1, { tile: 2.0 });
  }
  // door frame
  for (const s of [-1, 1]) {
    addBox(room, 0.16, 2.3, 0.36, mortarGreen, s * (doorHalf + 0.02), 1.15, d / 2 - t / 2 + 0.02, { cast: false });
  }
  addBox(room, A.doorWidth + 0.32, 0.16, 0.36, mortarGreen, 0, 2.3, d / 2 - t / 2 + 0.02, { cast: false });

  // ROOM 204 sign above door (exterior)
  const plate = makeSignMesh({
    text: 'ROOM 204',
    bg: '#221510',
    color: '#f6e7c8',
    border: '#d9a441',
    width: 2.5,
    height: 0.62,
    radius: 6,
  });
  plate.position.set(0, 2.66, d / 2 + 0.16);
  room.add(plate);
  const subPlate = makeSignMesh({
    text: `${wing === 'boys' ? "BOYS'" : "GIRLS'"} HOSTEL B · MEETUP ROOM`,
    bg: '#e9dfc8',
    color: '#4a1d12',
    width: 2.9,
    height: 0.4,
    radius: 4,
  });
  subPlate.position.set(0, 3.3, d / 2 + 0.15);
  room.add(subPlate);
  // small lamp above the door
  addBox(room, 0.5, 0.1, 0.2, M.lampGlow, 0, 2.98, d / 2 + 0.2, { cast: false, receive: false });

  // ---------------- hinged door ----------------
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-doorHalf, 0, doorZ);
  room.add(doorPivot);
  const panel = addBox(doorPivot, A.doorWidth - 0.06, 2.22, 0.08, doorMat, (A.doorWidth - 0.06) / 2, 1.11, 0, { cast: true });
  // inset panels
  addBox(doorPivot, 0.95, 0.72, 0.03, mortarGreen, (A.doorWidth - 0.06) / 2, 1.65, 0.055, { cast: false });
  addBox(doorPivot, 0.95, 0.72, 0.03, mortarGreen, (A.doorWidth - 0.06) / 2, 0.72, 0.055, { cast: false });
  addBox(doorPivot, 0.95, 0.72, 0.03, mortarGreen, (A.doorWidth - 0.06) / 2, 1.65, -0.055, { cast: false });
  addBox(doorPivot, 0.95, 0.72, 0.03, mortarGreen, (A.doorWidth - 0.06) / 2, 0.72, -0.055, { cast: false });
  // handle both sides
  const handleMat = flatMat(0xd9b25a, 0.35, 0.8);
  for (const s of [1, -1]) {
    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), handleMat);
    handle.position.set(A.doorWidth - 0.2, 1.08, s * 0.1);
    doorPivot.add(handle);
  }
  // door collider (blocks doorway while closed)
  const doorCollider = addCollider(
    world,
    ax - doorHalf + 0.05,
    ax + doorHalf - 0.05,
    doorZ - 0.16,
    doorZ + 0.16,
    { tag: 'room-door', occlude: false }
  );
  const door = {
    wing,
    room,
    pivot: doorPivot,
    collider: doorCollider,
    open: false,
    angle: 0,
    x: ax,
    z: doorZ,
    outsideZ: frontZ,
    label: 'Room 204',
    roomInfo: info,
    fan: null,
    light: null,
  };
  world.doors.push(door);

  // ---------------- interior (matched to reference room photos) ----------------
  const mattress = flatMat(0x6b2533, 0.94);
  const blanket = flatMat(0x8a3a48, 0.94);
  const pillow = flatMat(0xe9dbc4, 0.9);
  const darkWood = flatMat(0x2b1c14, 0.6);
  const lightWood = flatMat(0x6e4b30, 0.68);

  // two beds (heads toward back wall) with maroon mattresses + red runners
  for (const s of [-1, 1]) {
    const bx = s * 2.3;
    const bz = -1.35;
    addBox(room, 1.1, 0.26, 2.15, darkWood, bx, 0.2, bz, { cast: true });
    addBox(room, 1.12, 0.22, 2.15, mattress, bx, 0.45, bz, { cast: true });
    addBox(room, 1.16, 0.06, 0.3, flatMat(0xb33a45, 0.85), bx, 0.57, bz + 0.15, { cast: false });
    addBox(room, 1.16, 0.061, 0.18, flatMat(0xc95a5f, 0.85), bx, 0.57, bz + 0.55, { cast: false });
    addBox(room, 0.82, 0.13, 0.4, pillow, bx, 0.62, bz - 0.8, { cast: true, rotY: s * 0.04 });
    addBox(room, 0.8, 0.07, 0.8, blanket, bx, 0.59, bz + 0.55, { cast: false, rotY: 0.02 });
    // headboard footboard
    addBox(room, 1.12, 0.62, 0.08, darkWood, bx, 0.42, bz - 1.08, { cast: true });
    addBox(room, 1.12, 0.35, 0.08, darkWood, bx, 0.3, bz + 1.08, { cast: true });
    boxCollider(world, ax + bx, az + bz, 1.16, 2.2, { tag: 'bed' });
    // under-bed suitcase hint
    addBox(room, 0.7, 0.22, 0.45, flatMat(0x8a2c2c, 0.7), bx, 0.17, bz + 0.4, { cast: false });
  }

  // study table (front-right) with bottle, notebook, laptop-ish book
  const tx = 2.1;
  const tz = 1.42;
  addBox(room, 1.3, 0.07, 0.68, lightWood, tx, 0.77, tz, { cast: true });
  for (const lx of [-0.56, 0.56]) {
    for (const lz of [-0.26, 0.26]) {
      addBox(room, 0.07, 0.74, 0.07, darkWood, tx + lx, 0.37, tz + lz, { cast: true });
    }
  }
  addBox(room, 0.74, 0.06, 0.5, flatMat(0x74231f, 0.75), tx - 0.1, 0.84, tz + 0.02, { cast: false, rotY: -0.12 });
  // green bottle
  const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.34, 10), flatMat(0x3fa36b, 0.35));
  bottle.position.set(tx + 0.42, 0.98, tz - 0.1);
  bottle.castShadow = true;
  room.add(bottle);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 8), flatMat(0x1f7a49, 0.5));
  cap.position.set(tx + 0.42, 1.175, tz - 0.1);
  room.add(cap);
  // phone + charger coil
  addBox(room, 0.075, 0.018, 0.16, flatMat(0x101114, 0.4), tx - 0.35, 0.815, tz + 0.15, { cast: false, rotY: 0.4 });
  addBox(room, 0.46, 0.025, 0.1, flatMat(0x2b2d33, 0.7), tx + 0.1, 0.815, tz - 0.2, { cast: false, rotY: 0.3 });
  boxCollider(world, ax + tx, az + tz, 1.32, 0.72, { tag: 'table' });

  // black study chair
  const cx = 0.95;
  const cz = 1.35;
  addBox(room, 0.46, 0.06, 0.46, darkWood, cx, 0.47, cz, { cast: true, rotY: 0.15 });
  addBox(room, 0.46, 0.55, 0.07, darkWood, cx - 0.16, 0.76, cz + 0.12, { cast: true, rotY: 0.45 });
  for (const lx of [-0.18, 0.18]) {
    for (const lz of [-0.18, 0.18]) {
      addBox(room, 0.05, 0.47, 0.05, darkWood, cx + lx, 0.235, cz + lz, { cast: false });
    }
  }
  boxCollider(world, ax + cx, az + cz, 0.56, 0.56, { tag: 'chair' });

  // blue steel almirah with mirror (against left wall, front-left)
  const alx = -2.55;
  const alz = 1.35;
  const alm = flatMat(0x2c66c4, 0.45, 0.35);
  addBox(room, 0.62, 2.1, 1.05, flatMat(0xcdbfa4, 0.7), alx, 1.05, alz, { cast: true });
  addBox(room, 0.05, 0.98, 0.46, alm, alx + 0.32, 1.15, alz - 0.25, { cast: true });
  addBox(room, 0.05, 0.98, 0.46, alm, alx + 0.32, 1.15, alz + 0.25, { cast: true });
  // mirror on right leaf (facing +x)
  const mirror = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.8), flatMat(0xb9d6de, 0.1, 0.9));
  mirror.position.set(alx + 0.35, 1.35, alz + 0.25);
  mirror.rotation.y = Math.PI / 2;
  room.add(mirror);
  addBox(room, 0.05, 0.2, 0.02, flatMat(0xd9d9d9, 0.3, 0.8), alx + 0.35, 1.15, alz + 0.02, { cast: false });
  addBox(room, 0.05, 0.2, 0.02, flatMat(0xd9d9d9, 0.3, 0.8), alx + 0.35, 1.15, alz - 0.04, { cast: false });
  boxCollider(world, ax + alx, az + alz, 0.66, 1.08, { tag: 'almirah' });

  // window on back wall with green frame + bars (view to hostel) + fresh-air feel
  const winX = 1.35;
  addBox(room, 1.75, 1.35, 0.08, M.glassBlue, winX, 1.95, -d / 2 + t + 0.03, { cast: false, receive: false });
  addBox(room, 1.95, 0.1, 0.16, mortarGreen, winX, 2.68, -d / 2 + t + 0.06, { cast: false });
  addBox(room, 1.95, 0.1, 0.16, mortarGreen, winX, 1.22, -d / 2 + t + 0.06, { cast: false });
  addBox(room, 0.1, 1.5, 0.16, mortarGreen, winX - 0.93, 1.95, -d / 2 + t + 0.06, { cast: false });
  addBox(room, 0.1, 1.5, 0.16, mortarGreen, winX + 0.93, 1.95, -d / 2 + t + 0.06, { cast: false });
  addBox(room, 0.07, 1.5, 0.14, mortarGreen, winX, 1.95, -d / 2 + t + 0.06, { cast: false });
  for (const bx of [-0.45, 0, 0.45]) {
    addBox(room, 0.035, 1.35, 0.08, M.metalDark, winX + bx, 1.95, -d / 2 + t + 0.1, { cast: false, receive: false });
  }
  // curtains
  for (const s of [-1, 1]) {
    addBox(room, 0.42, 1.7, 0.06, flatMat(0xded3bd, 0.95), winX + s * 1.15, 1.96, -d / 2 + t + 0.1, { cast: false });
  }

  // poster + light switch + wall clock
  const poster = makeSignMesh({
    text: 'IIT BHAUTI',
    sub: 'CAMPUS AFTER DARK',
    bg: '#7e2230',
    color: '#f6e7c8',
    border: '#f2c230',
    width: 1.5,
    height: 0.95,
    radius: 4,
  });
  poster.position.set(-1.25, 2.1, -d / 2 + t + 0.02);
  room.add(poster);
  addBox(room, 0.12, 0.18, 0.03, M.white, -0.92, 1.35, d / 2 - t - 0.02, { cast: false, receive: false });

  // ceiling fan
  const fan = new THREE.Group();
  fan.position.set(0, wallH - 0.35, -0.2);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.35, 8), M.metalDark);
  rod.position.y = 0.17;
  fan.add(rod);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.14, 12), M.metalLight);
  fan.add(hub);
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.03, 0.18), flatMat(0xdfe6e8, 0.5));
    blade.position.set(0.62, 0, 0);
    const arm = new THREE.Group();
    arm.rotation.y = (i * Math.PI * 2) / 3;
    arm.add(blade);
    fan.add(arm);
  }
  const fanBlades = new THREE.Group();
  fan.add(fanBlades);
  room.add(fan);
  door.fan = fan;

  // ceiling tube light + warm point light
  addBox(room, 1.1, 0.07, 0.16, M.lampGlow, 0, wallH - 0.08, 0.6, { cast: false, receive: false });
  const light = new THREE.PointLight(0xffe2b0, 0, 11, 1.8);
  light.position.set(0, wallH - 0.5, 0.2);
  room.add(light);
  door.light = light;
  world.roomLights.push({ light, intensity: 16 });

  // rug beneath centre walkway
  addBox(room, 1.4, 0.02, 2.0, flatMat(0x3c4d63, 0.95), 0.15, 0.11, -0.4, { cast: false, receive: true });

  // Inside-zone used by mission logic (world coords)
  door.inside = {
    minX: ax - w / 2 + 0.35,
    maxX: ax + w / 2 - 0.35,
    minZ: az - d / 2 + 0.35,
    maxZ: az + d / 2 - 0.35,
  };

  world.rooms[wing] = door;
  return door;
}

export function buildHostelRooms(world) {
  buildRoom(world, 'boys');
  buildRoom(world, 'girls');
}

export function updateDoors(dt, world) {
  for (const door of world.doors) {
    const target = door.open ? -1.95 : 0;
    // doorPivot is hinged on the left (-x) edge; negative rotation opens inward (-z)
    if (Math.abs(door.angle - target) > 0.002) {
      door.angle += (target - door.angle) * Math.min(1, dt * 7);
      door.pivot.rotation.y = door.angle;
    }
    door.collider.enabled = Math.abs(door.angle) < 0.32;
    if (door.fan) door.fan.rotation.y += dt * 2.2;
  }
}

export function toggleDoor(door) {
  door.open = !door.open;
  return door.open;
}
