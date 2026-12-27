import * as THREE from 'three';
import { LAYOUT } from './layout.js';
import { M, boxGeo, flatMat } from './materials.js';
import { addCollider, mulberry32 } from './helpers.js';
import { createStudentAvatar } from '../entities/player.js';

const ROOM_ROWS = [-8, -3.9, 0.2, 4.3];
const ROOM_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const ROOM_WIDTH = 6.4;
const ROOM_DEPTH = 4.1;
const ROOM_HALF_WIDTH = ROOM_WIDTH / 2;
const ROOM_HALF_DEPTH = ROOM_DEPTH / 2;
const CORRIDOR_HALF_WIDTH = 1.9;
const ROOM_CENTER_OFFSET = CORRIDOR_HALF_WIDTH + ROOM_HALF_WIDTH;
const ROOM_DOOR_Z = -0.55;
const ROOM_WINDOW_Z = 0.85;
const DOOR_WIDTH = 1.04;
const WINDOW_WIDTH = 0.9;
const INTERIOR_HEIGHT = 2.82;
const ROOM_NEAR_DISTANCE = 8.5;
const ROOM_NPC_NEAR_DISTANCE = 25;

const STUDENT_APPEARANCE = {
  skinTones: [0x8c5a3c, 0xa86d4d, 0xc98e6a, 0xe0aa80],
  hairColors: [0x17120f, 0x302018, 0x4a3022],
  boyTops: [0x2563eb, 0x2d6a4f, 0xc2413b, 0xe2a63b, 0x475569, 0x7c3aed],
  girlTops: [0x9d4edd, 0xd64b77, 0x2563eb, 0x2d6a4f, 0xe2a63b, 0x0f766e],
  bottoms: [0x20242a, 0x343b46, 0x29354a, 0x44413c],
};

const STUDENT_IDLE = {
  phone: flatMat(0x171a20, 0.28, 0.18),
};

const STUDENT_GEO = {
  phone: boxGeo(0.055, 0.105, 0.012, 1),
};

function hashSeed(value) {
  let hash = 2166136261;
  for (const char of String(value)) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function takeRandom(values, random) {
  return values[Math.floor(random() * values.length)];
}

function poseSeated(rig, facingBed = false) {
  const { parts } = rig;
  parts.hipL.rotation.x = parts.hipR.rotation.x = -1.2;
  parts.kneeL.rotation.x = parts.kneeR.rotation.x = 1.45;
  parts.shoulderL.rotation.x = facingBed ? -0.15 : -0.32;
  parts.shoulderR.rotation.x = facingBed ? -0.72 : -0.32;
  parts.elbowL.rotation.x = facingBed ? -0.35 : -0.82;
  parts.elbowR.rotation.x = facingBed ? -0.55 : -0.82;
}

function animateRoomStudent(student, dt) {
  student.elapsed += dt;
  const t = student.elapsed + student.phase;
  const { parts } = student.rig;
  if (student.activity === 'study') {
    parts.body.position.y = student.baseY + Math.sin(t * 1.7) * 0.006;
    parts.head.rotation.x = -0.1 + Math.sin(t * 1.2) * 0.035;
    parts.shoulderL.rotation.x = -0.32 + Math.sin(t * 7) * 0.035;
    parts.shoulderR.rotation.x = -0.32 - Math.sin(t * 7 + 0.4) * 0.035;
  } else if (student.activity === 'bed') {
    parts.body.position.y = student.baseY + Math.sin(t * 1.4) * 0.008;
    parts.head.rotation.y = Math.sin(t * 0.65) * 0.12;
    parts.shoulderR.rotation.x = -0.72 + Math.sin(t * 2.2) * 0.04;
  } else {
    parts.body.position.y = student.baseY + Math.sin(t * 1.8) * 0.01;
    parts.body.rotation.x = Math.sin(t * 1.25) * 0.018;
    parts.head.rotation.y = Math.sin(t * 0.7) * 0.2;
  }
}

export function populateHostelRoom(roomGroup, roomIndex, wing) {
  const isGirl = wing === 'girls';
  const seed = hashSeed(`${wing}|${roomIndex}|${roomGroup.userData.seedKey || roomGroup.name}`);
  const random = mulberry32(seed);
  const gender = isGirl ? 'girl' : 'boy';
  const hairStyles = isGirl ? ['bun', 'ponytail', 'shoulderLength'] : ['crop', 'messy', 'sidePart'];
  const outfitStyles = isGirl ? ['hoodie', 'tee', 'kurti'] : ['hoodie', 'tee'];
  const count = 2 + ((roomIndex + (seed & 1)) % 2);
  const slots = [
    { activity: 'study', position: [-2.22, -0.14, -0.72], yaw: Math.PI },
    { activity: 'bed', position: [0.85, -0.08, 0.48], yaw: Math.PI / 2 },
    { activity: 'stand', position: [0.08, 0, 0.15], yaw: Math.PI },
    { activity: 'study', position: [2.18, -0.14, -0.72], yaw: Math.PI },
    { activity: 'bed', position: [0.85, -0.08, 1.5], yaw: Math.PI / 2 },
  ];
  const students = [];

  for (let index = 0; index < count; index++) {
    const slot = slots[index];
    const tops = isGirl ? STUDENT_APPEARANCE.girlTops : STUDENT_APPEARANCE.boyTops;
    const rig = createStudentAvatar({
      gender,
      skinTone: takeRandom(STUDENT_APPEARANCE.skinTones, random),
      hairColor: takeRandom(STUDENT_APPEARANCE.hairColors, random),
      topColor: takeRandom(tops, random),
      bottomColor: takeRandom(STUDENT_APPEARANCE.bottoms, random),
      accentColor: isGirl ? 0xff7fb2 : 0x53a7ff,
      hairStyle: takeRandom(hairStyles, random),
      outfitStyle: takeRandom(outfitStyles, random),
      backpack: false,
      scale: 0.9,
      castShadow: false,
    });
    rig.group.position.set(...slot.position);
    rig.group.rotation.y = slot.yaw;
    roomGroup.add(rig.group);

    if (slot.activity === 'study') {
      poseSeated(rig);
    } else if (slot.activity === 'bed') {
      poseSeated(rig, true);
      const phone = new THREE.Mesh(STUDENT_GEO.phone, STUDENT_IDLE.phone);
      phone.position.set(0, 0.015, 0.055);
      rig.parts.handR.add(phone);
    }

    students.push({
      rig,
      activity: slot.activity,
      baseY: rig.parts.body.position.y,
      elapsed: random() * Math.PI * 2,
      phase: random() * Math.PI * 2,
    });
  }
  roomGroup.userData.students = students;
  return students;
}

function hostelFloorY(floor) {
  const slabTopOffset = floor > 0 ? 0.16 : 0;
  return 0.3 + floor * LAYOUT.hostel.floorH + slabTopOffset;
}

const RM = {
  corridorFloor: flatMat(0x3a3c3e, 0.35),
  roomFloor: flatMat(0x3a3c3e, 0.35),
  roomWall: flatMat(0xeae8e1, 0.92),
  ceiling: flatMat(0xf0eee8, 0.94),
  corridorCeiling: flatMat(0x777a7b, 0.88),
  beam: flatMat(0x686b6d, 0.84),
  green: flatMat(0x1e5631, 0.55),
  glass: flatMat(0x9cb8b5, 0.24, 0.08, {
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  }),
  glassDark: flatMat(0x26373a, 0.2, 0.25, {
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  }),
  beige: flatMat(0xd8cfc0, 0.82),
  blue: flatMat(0x2563eb, 0.56),
  wood: flatMat(0x2c221e, 0.6),
  woodLight: flatMat(0x725239, 0.72),
  white: flatMat(0xf2f1ec, 0.88),
  metal: flatMat(0x9da5aa, 0.38, 0.68),
  metalDark: flatMat(0x30363c, 0.5, 0.48),
  mirror: flatMat(0xb7c9cb, 0.12, 0.72),
  red: flatMat(0xc63a32, 0.68),
  yellow: flatMat(0xe6c64f, 0.68),
  greenNote: flatMat(0x90ba72, 0.86),
  pinkNote: flatMat(0xe79a98, 0.86),
  blueNote: flatMat(0x8db6d2, 0.86),
  cream: flatMat(0xe5d5b9, 0.88),
  black: flatMat(0x17191b, 0.62),
  shoe: flatMat(0x44484d, 0.72),
  bottle: flatMat(0x69a9bd, 0.2, 0.08, { transparent: true, opacity: 0.82 }),
};

const SHARED = {
  fanHub: new THREE.CylinderGeometry(0.1, 0.12, 0.1, 12),
  bottle: new THREE.CylinderGeometry(0.07, 0.08, 0.28, 10),
  penCup: new THREE.CylinderGeometry(0.09, 0.1, 0.16, 10),
  clockFace: new THREE.CircleGeometry(0.27, 24),
  plaqueMaterial: null,
  plaqueGeometries: new Map(),
};

function sharedBox(parent, w, h, d, material, x, y, z, opts = {}) {
  const { rotX = 0, rotY = 0, rotZ = 0, cast = true, receive = true, name = '' } = opts;
  const mesh = new THREE.Mesh(boxGeo(w, h, d, 1), material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rotX, rotY, rotZ);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  if (name) mesh.name = name;
  parent.add(mesh);
  return mesh;
}

function createRoomPlaques() {
  if (SHARED.plaqueMaterial) return;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#153d26';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 38px Arial';
  for (let floor = 0; floor < 5; floor++) {
    for (let letter = 0; letter < 8; letter++) {
      const x = letter * 64;
      const y = floor * 64;
      ctx.fillStyle = '#173f29';
      ctx.fillRect(x + 2, y + 2, 60, 60);
      ctx.strokeStyle = '#c9c4b8';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 4, y + 4, 56, 56);
      ctx.fillStyle = '#f5f0e2';
      ctx.fillText(`${floor + 1}${ROOM_LETTERS[letter]}`, x + 32, y + 33);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  SHARED.plaqueMaterial = new THREE.MeshBasicMaterial({ map: texture });

  for (let floor = 1; floor <= 5; floor++) {
    for (let letter = 0; letter < ROOM_LETTERS.length; letter++) {
      const geo = new THREE.PlaneGeometry(0.48, 0.25);
      const uv = geo.attributes.uv;
      const col = letter;
      const row = floor - 1;
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i);
        const v = uv.getY(i);
        uv.setXY(i, (col + u) / 8, 1 - (row + 1 - v) / 5);
      }
      uv.needsUpdate = true;
      SHARED.plaqueGeometries.set(`${floor}${ROOM_LETTERS[letter]}`, geo);
    }
  }
}

function addRoomPlaque(parent, floor, letter, side, x, y, z) {
  sharedBox(parent, 0.08, 0.34, 0.66, RM.green, x, y, z);
  const geo = SHARED.plaqueGeometries.get(`${floor}${letter}`);
  const plaque = new THREE.Mesh(geo, SHARED.plaqueMaterial);
  plaque.position.set(x - side * 0.05, y, z);
  plaque.rotation.y = side * Math.PI / 2;
  plaque.castShadow = false;
  parent.add(plaque);
}

function addRoomCollider(world, room, localX, localZ, width, depth) {
  const x = room.hostelX + room.centerX + room.mirrorX * localX;
  const z = room.hostelZ + room.rowZ + localZ;
  addCollider(world, x - width / 2, x + width / 2, z - depth / 2, z + depth / 2, {
    tag: 'hostel-room-wall',
    wing: room.wing,
    floorY: room.floorY,
  });
}

function addWallSegment(parent, x, y, zStart, zEnd, material) {
  const length = zEnd - zStart;
  if (length < 0.08) return;
  sharedBox(parent, 0.16, INTERIOR_HEIGHT, length, material, x, y, (zStart + zEnd) / 2);
}

function addRoomEntryWall(parent, room, material) {
  const x = -ROOM_HALF_WIDTH + 0.18;
  const doorStart = ROOM_DOOR_Z - DOOR_WIDTH / 2;
  const doorEnd = ROOM_DOOR_Z + DOOR_WIDTH / 2;
  const windowStart = ROOM_WINDOW_Z - WINDOW_WIDTH / 2;
  const windowEnd = ROOM_WINDOW_Z + WINDOW_WIDTH / 2;
  const minZ = -ROOM_HALF_DEPTH;
  const maxZ = ROOM_HALF_DEPTH;
  const centerY = INTERIOR_HEIGHT / 2;

  addWallSegment(parent, x, centerY, minZ, doorStart, material);
  addWallSegment(parent, x, centerY, doorEnd, windowStart, material);
  addWallSegment(parent, x, centerY, windowEnd, maxZ, material);

  const doorColliderX = room.hostelX + room.centerX + room.mirrorX * x;
  const windowWorldZ = room.hostelZ + room.rowZ + ROOM_WINDOW_Z;
  const worldSideX = room.hostelX + room.centerX + room.mirrorX * x;
  for (const [start, end] of [[minZ, doorStart], [doorEnd, windowStart], [windowEnd, maxZ]]) {
    addCollider(
      room.world,
      doorColliderX - 0.08,
      doorColliderX + 0.08,
      room.hostelZ + room.rowZ + start,
      room.hostelZ + room.rowZ + end,
      { tag: 'hostel-room-wall', wing: room.wing, floorY: room.floorY }
    );
  }

  const glassY = 1.38;
  const glassH = 1.34;
  sharedBox(parent, 0.16, 0.64, WINDOW_WIDTH, material, x, 0.32, ROOM_WINDOW_Z);
  sharedBox(parent, 0.1, glassH, WINDOW_WIDTH - 0.12, RM.glass, x, glassY, ROOM_WINDOW_Z);
  for (const z of [ROOM_WINDOW_Z - WINDOW_WIDTH / 2, ROOM_WINDOW_Z + WINDOW_WIDTH / 2]) {
    sharedBox(parent, 0.19, 2.08, 0.07, RM.green, x, 1.7, z);
  }
  sharedBox(parent, 0.19, 0.08, WINDOW_WIDTH, RM.green, x, 0.68, ROOM_WINDOW_Z);
  sharedBox(parent, 0.19, 0.08, WINDOW_WIDTH, RM.green, x, 2.08, ROOM_WINDOW_Z);
  sharedBox(parent, 0.19, 0.08, WINDOW_WIDTH, RM.green, x, 2.72, ROOM_WINDOW_Z);
  for (const zOffset of [-0.2, 0, 0.2]) {
    sharedBox(parent, 0.12, glassH, 0.025, RM.green, x, glassY, ROOM_WINDOW_Z + zOffset);
    sharedBox(parent, 0.12, 0.52, 0.025, RM.green, x, 2.42, ROOM_WINDOW_Z + zOffset);
  }
  sharedBox(parent, 0.1, 0.52, WINDOW_WIDTH - 0.16, RM.glass, x, 2.42, ROOM_WINDOW_Z);

  sharedBox(parent, 0.1, 0.52, DOOR_WIDTH - 0.1, RM.glass, x, 2.42, ROOM_DOOR_Z);
  sharedBox(parent, 0.19, 0.09, DOOR_WIDTH, RM.green, x, 2.24, ROOM_DOOR_Z);
  sharedBox(parent, 0.19, 0.08, DOOR_WIDTH, RM.green, x, 2.72, ROOM_DOOR_Z);
  for (const z of [doorStart, doorEnd]) {
    sharedBox(parent, 0.19, 2.28, 0.08, RM.green, x, 1.14, z);
    sharedBox(parent, 0.19, 0.52, 0.08, RM.green, x, 2.46, z);
  }
  addCollider(
    room.world,
    worldSideX - 0.1,
    worldSideX + 0.1,
    windowWorldZ - WINDOW_WIDTH / 2,
    windowWorldZ + WINDOW_WIDTH / 2,
    { tag: 'hostel-window', wing: room.wing, floorY: room.floorY }
  );
}

function addCorridorFacade(world, hostel, floor, interior, floorY) {
  const halfD = LAYOUT.hostel.depth / 2;
  for (const side of [-1, 1]) {
    const wallX = side * CORRIDOR_HALF_WIDTH;
    for (const rowZ of ROOM_ROWS) {
      const doorZ = rowZ + ROOM_DOOR_Z;
      const windowZ = rowZ + ROOM_WINDOW_Z;
      const doorStart = doorZ - DOOR_WIDTH / 2;
      const doorEnd = doorZ + DOOR_WIDTH / 2;
      const windowStart = windowZ - WINDOW_WIDTH / 2;
      const windowEnd = windowZ + WINDOW_WIDTH / 2;
      const cellStart = rowZ - ROOM_HALF_DEPTH;
      const cellEnd = rowZ + ROOM_HALF_DEPTH;
      const segments = [
        [cellStart, doorStart],
        [doorEnd, windowStart],
        [windowEnd, cellEnd],
      ];
      for (const [start, end] of segments) {
        addWallSegment(interior, wallX, floorY + INTERIOR_HEIGHT / 2, start, end, M.brick);
        if (end - start > 0.08) {
          const worldX = hostel.data.x + wallX;
          addCollider(
            world,
            worldX - 0.08,
            worldX + 0.08,
            hostel.data.z + start,
            hostel.data.z + end,
            { tag: 'hostel-corridor-wall', wing: hostel.wing, floorY }
          );
        }
      }

      const jambY = floorY + 1.13;
      for (const z of [doorStart, doorEnd]) {
        sharedBox(interior, 0.22, 2.26, 0.08, RM.green, wallX, jambY, z);
        sharedBox(interior, 0.22, 0.52, 0.08, RM.green, wallX, floorY + 2.46, z);
      }
      sharedBox(interior, 0.22, 0.1, DOOR_WIDTH, RM.green, wallX, floorY + 2.25, doorZ);
      sharedBox(interior, 0.22, 0.08, DOOR_WIDTH, RM.green, wallX, floorY + 2.72, doorZ);
      sharedBox(interior, 0.12, 0.52, DOOR_WIDTH - 0.1, RM.glass, wallX, floorY + 2.42, doorZ);

      const glassY = floorY + 1.38;
      const glassH = 1.34;
      sharedBox(interior, 0.16, 0.64, WINDOW_WIDTH, M.brick, wallX, floorY + 0.32, windowZ);
      sharedBox(interior, 0.12, glassH, WINDOW_WIDTH - 0.12, RM.glass, wallX, glassY, windowZ);
      for (const z of [windowStart, windowEnd]) {
        sharedBox(interior, 0.22, 2.08, 0.07, RM.green, wallX, floorY + 1.7, z);
      }
      sharedBox(interior, 0.22, 0.08, WINDOW_WIDTH, RM.green, wallX, floorY + 0.68, windowZ);
      sharedBox(interior, 0.22, 0.08, WINDOW_WIDTH, RM.green, wallX, floorY + 2.08, windowZ);
      sharedBox(interior, 0.22, 0.08, WINDOW_WIDTH, RM.green, wallX, floorY + 2.72, windowZ);
      for (const zOffset of [-0.2, 0, 0.2]) {
        sharedBox(interior, 0.12, glassH, 0.025, RM.green, wallX, glassY, windowZ + zOffset);
        sharedBox(interior, 0.12, 0.52, 0.025, RM.green, wallX, floorY + 2.42, windowZ + zOffset);
      }
      sharedBox(interior, 0.12, 0.52, WINDOW_WIDTH - 0.16, RM.glass, wallX, floorY + 2.42, windowZ);
      const roomLetter = ROOM_LETTERS[ROOM_ROWS.indexOf(rowZ) * 2 + (side < 0 ? 0 : 1)];
      addRoomPlaque(interior, floor + 1, roomLetter, side, wallX - side * 0.06, floorY + 2.22, doorZ);
      addCollider(
        world,
        hostel.data.x + wallX - 0.1,
        hostel.data.x + wallX + 0.1,
        hostel.data.z + windowZ - WINDOW_WIDTH / 2,
        hostel.data.z + windowZ + WINDOW_WIDTH / 2,
        { tag: 'hostel-window', wing: hostel.wing, floorY }
      );
    }

    const start = ROOM_ROWS[0] - ROOM_HALF_DEPTH;
    const end = ROOM_ROWS[ROOM_ROWS.length - 1] + ROOM_HALF_DEPTH;
    for (const [z0, z1] of [
      [-halfD, start],
      [end, halfD],
    ]) {
      addWallSegment(interior, wallX, floorY + INTERIOR_HEIGHT / 2, z0, z1, M.brick);
      const worldX = hostel.data.x + wallX;
      addCollider(
        world,
        worldX - 0.08,
        worldX + 0.08,
        hostel.data.z + z0,
        hostel.data.z + z1,
        { tag: 'hostel-corridor-wall', wing: hostel.wing, floorY }
      );
    }
  }
}

function addDeskAndStudyZone(group, room, x) {
  const z = -1.35;
  const topY = 0.82;
  sharedBox(group, 1.05, 0.08, 0.66, RM.wood, x, topY, z);
  for (const dx of [-0.43, 0.43]) {
    for (const dz of [-0.24, 0.24]) {
      sharedBox(group, 0.045, 0.78, 0.045, RM.metalDark, x + dx, 0.4, z + dz);
    }
  }
  sharedBox(group, 0.44, 0.035, 0.3, RM.black, x, topY + 0.07, z - 0.04);
  sharedBox(group, 0.43, 0.28, 0.035, RM.metalDark, x, topY + 0.22, z + 0.08);
  sharedBox(group, 0.4, 0.22, 0.025, RM.glassDark, x, topY + 0.22, z + 0.1);
  sharedBox(group, 0.2, 0.025, 0.2, RM.metalDark, x + 0.33, topY + 0.1, z - 0.15);
  sharedBox(group, 0.045, 0.25, 0.045, RM.metal, x + 0.33, topY + 0.23, z - 0.15);
  sharedBox(group, 0.18, 0.07, 0.14, M.lampGlow, x + 0.33, topY + 0.39, z - 0.15);
  sharedBox(group, 0.88, 0.68, 0.08, RM.woodLight, x, 1.88, -1.94);
  for (const [offset, noteMat] of [
    [-0.27, RM.yellow],
    [-0.08, RM.greenNote],
    [0.12, RM.pinkNote],
    [0.3, RM.blueNote],
  ]) {
    sharedBox(group, 0.14, 0.16, 0.025, noteMat, x + offset, 1.92, -1.88);
  }
  sharedBox(group, 0.52, 0.58, 0.48, RM.metalDark, x, 0.34, -0.72);
  sharedBox(group, 0.55, 0.08, 0.5, RM.black, x, 0.66, -0.72);
  sharedBox(group, 0.5, 0.06, 0.06, RM.metal, x, 1.02, -1.96);
  sharedBox(group, 0.32, 0.18, 0.035, RM.white, x, 1.02, -1.91);
  addRoomCollider(room.world, room, x, z, 1.05, 0.66);
}

function addWardrobe(group, x) {
  const z = -1.52;
  sharedBox(group, 0.82, 2.02, 0.52, RM.beige, x, 1.02, z);
  sharedBox(group, 0.76, 1.78, 0.045, RM.blue, x, 1.02, z + 0.28);
  sharedBox(group, 0.018, 1.78, 0.025, RM.beige, x, 1.02, z + 0.31);
  sharedBox(group, 0.25, 1.18, 0.025, RM.mirror, x - 0.2, 1.17, z + 0.31);
  sharedBox(group, 0.045, 0.28, 0.045, RM.metal, x + 0.12, 1.03, z + 0.32);
  sharedBox(group, 0.09, 0.07, 0.025, RM.red, x + 0.23, 1.76, z + 0.31);
}

function addBed(group, room, z) {
  const x = 1.5;
  sharedBox(group, 2.18, 0.13, 0.88, RM.metal, x, 0.3, z);
  sharedBox(group, 2.04, 0.22, 0.8, RM.white, x, 0.48, z);
  sharedBox(group, 0.6, 0.16, 0.62, RM.cream, x - 0.4, 0.67, z);
  sharedBox(group, 0.72, 0.12, 0.78, RM.beige, x + 0.48, 0.64, z);
  sharedBox(group, 0.06, 0.68, 0.06, RM.metal, x - 1.0, 0.35, z - 0.36);
  sharedBox(group, 0.06, 0.68, 0.06, RM.metal, x + 1.0, 0.35, z - 0.36);
  sharedBox(group, 0.06, 0.68, 0.06, RM.metal, x - 1.0, 0.35, z + 0.36);
  sharedBox(group, 0.06, 0.68, 0.06, RM.metal, x + 1.0, 0.35, z + 0.36);
  sharedBox(group, 0.08, 0.44, 0.92, RM.metal, x + 1.05, 0.73, z);
  addRoomCollider(room.world, room, x, z, 2.2, 0.9);
}

function addFan(group, room) {
  const fan = new THREE.Group();
  fan.position.set(0, 2.68, 0);
  sharedBox(fan, 0.1, 0.28, 0.1, RM.white, 0, -0.12, 0);
  const hub = new THREE.Mesh(SHARED.fanHub, RM.white);
  hub.position.y = -0.25;
  fan.add(hub);
  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3;
    const blade = new THREE.Mesh(boxGeo(0.9, 0.045, 0.16, 1), RM.white);
    blade.position.set(Math.cos(angle) * 0.48, -0.25, Math.sin(angle) * 0.48);
    blade.rotation.y = -angle;
    fan.add(blade);
  }
  group.add(fan);
  room.fan = fan;
}

function addRoomFurniture(group, room) {
  addWardrobe(group, -0.45);
  addWardrobe(group, 0.55);
  addDeskAndStudyZone(group, room, -2.22);
  addDeskAndStudyZone(group, room, 2.18);
  addBed(group, room, 0.48);
  addBed(group, room, 1.5);

  sharedBox(group, 0.48, 0.55, 0.48, RM.woodLight, 2.55, 0.39, 0.98);
  sharedBox(group, 0.54, 0.06, 0.54, RM.wood, 2.55, 0.69, 0.98);
  const bottle = new THREE.Mesh(SHARED.bottle, RM.bottle);
  bottle.position.set(2.44, 0.88, 0.92);
  group.add(bottle);
  const penCup = new THREE.Mesh(SHARED.penCup, RM.metalDark);
  penCup.position.set(2.65, 0.81, 1.08);
  group.add(penCup);
  for (const x of [-0.15, 0.15]) {
    sharedBox(group, 0.24, 0.06, 0.12, RM.shoe, x, 0.08, 1.92);
  }
  sharedBox(group, 0.45, 0.4, 0.22, RM.blue, 0.18, 0.24, 1.84);
  sharedBox(group, 0.54, 0.42, 0.08, RM.woodLight, 0.7, 1.82, 2.0);
  sharedBox(group, 0.42, 0.34, 0.04, RM.white, 0.7, 1.82, 1.94);
  sharedBox(group, 0.18, 0.08, 0.06, RM.blue, 0.56, 1.94, 1.9);
  sharedBox(group, 0.18, 0.08, 0.06, RM.red, 0.75, 1.94, 1.9);
  sharedBox(group, 0.45, 0.68, 0.12, RM.woodLight, -0.5, 1.9, 2.0);
  for (let i = 0; i < 3; i++) {
    sharedBox(group, 0.05, 0.28, 0.08, i % 2 ? RM.blue : RM.red, -0.58 + i * 0.12, 1.9, 1.92);
  }

  sharedBox(group, 0.75, 0.08, 0.3, RM.metalDark, -2.72, 0.45, -1.45);
  sharedBox(group, 0.75, 0.08, 0.3, RM.metalDark, -2.72, 0.72, -1.45);
  sharedBox(group, 0.75, 0.08, 0.3, RM.metalDark, -2.72, 0.99, -1.45);
  for (let tier = 0; tier < 3; tier++) {
    sharedBox(group, 0.22, 0.13, 0.16, RM.shoe, -2.9, 0.55 + tier * 0.27, -1.45);
    sharedBox(group, 0.22, 0.13, 0.16, RM.black, -2.56, 0.55 + tier * 0.27, -1.45);
  }
  const clock = new THREE.Mesh(SHARED.clockFace, RM.white);
  clock.position.set(-2.2, 2.3, -1.95);
  group.add(clock);
  sharedBox(group, 0.025, 0.18, 0.03, RM.black, -2.2, 2.33, -1.91);
  sharedBox(group, 0.13, 0.025, 0.03, RM.black, -2.15, 2.25, -1.91);
}

function addBalconyWall(group) {
  const x = ROOM_HALF_WIDTH;
  sharedBox(group, 0.16, INTERIOR_HEIGHT, ROOM_DEPTH, RM.roomWall, x, INTERIOR_HEIGHT / 2, 0);
  const doorZ = -0.55;
  const windowZ = 0.82;
  sharedBox(group, 0.11, 2.16, 1.02, RM.green, x - 0.09, 1.08, doorZ);
  sharedBox(group, 0.1, 1.42, 0.92, RM.glass, x - 0.16, 1.45, windowZ);
  sharedBox(group, 0.13, 0.1, 1.05, RM.green, x - 0.16, 2.22, doorZ);
  sharedBox(group, 0.13, 0.1, 0.95, RM.green, x - 0.16, 2.22, windowZ);
  sharedBox(group, 0.13, 0.08, 1.0, RM.green, x - 0.16, 0.72, windowZ);
  for (const z of [doorZ - 0.52, doorZ + 0.52, windowZ - 0.48, windowZ + 0.48]) {
    sharedBox(group, 0.13, 2.12, 0.07, RM.green, x - 0.16, 1.08, z);
    sharedBox(group, 0.13, 0.52, 0.07, RM.green, x - 0.16, 2.46, z);
  }
  sharedBox(group, 0.13, 0.08, 1.05, RM.green, x - 0.16, 2.18, doorZ);
  sharedBox(group, 0.13, 0.08, 0.95, RM.green, x - 0.16, 2.18, windowZ);
  sharedBox(group, 0.13, 0.08, 1.05, RM.green, x - 0.16, 2.74, doorZ);
  sharedBox(group, 0.13, 0.08, 0.95, RM.green, x - 0.16, 2.74, windowZ);
  sharedBox(group, 0.08, 0.52, 1.02, RM.glass, x - 0.16, 2.46, doorZ);
  sharedBox(group, 0.08, 0.52, 0.92, RM.glass, x - 0.16, 2.46, windowZ);
  for (const z of [doorZ - 0.64, doorZ + 0.64, windowZ - 0.58, windowZ + 0.58]) {
    sharedBox(group, 0.18, 2.2, 0.16, RM.cream, x - 0.24, 1.15, z);
  }

  sharedBox(group, 0.24, 0.18, 3.7, RM.white, x - 0.24, 2.59, 0);
  sharedBox(group, 0.1, 0.1, 3.4, RM.metalDark, x - 0.38, 2.46, 0);
  for (let i = 0; i < 17; i++) {
    sharedBox(group, 0.12, 0.035, 0.035, RM.metal, x - 0.45, 2.46, -1.6 + i * 0.2);
  }
}

export function createHostelRoom(roomNumber, isMirrored, context) {
  const { world, hostel, floor, rowZ, side, letter, parent, roomIndex } = context;
  const floorY = hostelFloorY(floor);
  const mirrorX = isMirrored ? -1 : 1;
  const centerX = side * ROOM_CENTER_OFFSET;
  const group = new THREE.Group();
  group.name = `hostel-room-${roomNumber}`;
  group.position.set(centerX, floorY, rowZ);
  group.scale.x = mirrorX;
  parent.add(group);

  const room = {
    world,
    group,
    floor,
    floorY,
    hostel,
    hostelX: hostel.data.x,
    hostelZ: hostel.data.z,
    wing: hostel.wing,
    centerX,
    rowZ,
    side,
    mirrorX,
    letter,
    roomNumber,
    targetLabel: `${hostel.data.name} ${roomNumber}`,
    x: hostel.data.x + centerX,
    z: hostel.data.z + rowZ,
    inside: {
      minX: hostel.data.x + centerX - ROOM_HALF_WIDTH + 0.12,
      maxX: hostel.data.x + centerX + ROOM_HALF_WIDTH - 0.12,
      minZ: hostel.data.z + rowZ - ROOM_HALF_DEPTH + 0.12,
      maxZ: hostel.data.z + rowZ + ROOM_HALF_DEPTH - 0.12,
      floorY,
    },
    fan: null,
    light: null,
    npcGroup: null,
    students: [],
    active: false,
  };

  sharedBox(group, ROOM_WIDTH, 0.05, ROOM_DEPTH, RM.roomFloor, 0, -0.025, 0);
  sharedBox(group, ROOM_WIDTH, 0.1, ROOM_DEPTH, RM.ceiling, 0, INTERIOR_HEIGHT, 0);
  for (const sideZ of [-1, 1]) {
    sharedBox(group, ROOM_WIDTH, INTERIOR_HEIGHT, 0.16, RM.roomWall, 0, INTERIOR_HEIGHT / 2, sideZ * ROOM_HALF_DEPTH);
    addRoomCollider(world, room, 0, sideZ * ROOM_HALF_DEPTH, ROOM_WIDTH, 0.16);
  }
  addRoomCollider(world, room, ROOM_HALF_WIDTH, 0, 0.16, ROOM_DEPTH);
  addBalconyWall(group);
  addRoomEntryWall(group, room, RM.roomWall);
  addRoomFurniture(group, room);
  addFan(group, room);

  room.npcGroup = new THREE.Group();
  room.npcGroup.name = `${group.name}-students`;
  room.npcGroup.userData.seedKey = `${hostel.data.key}|${roomNumber}`;
  room.npcGroup.position.set(centerX, floorY, rowZ);
  room.npcGroup.scale.x = mirrorX;
  room.npcGroup.visible = false;
  hostel.group.add(room.npcGroup);
  room.students = populateHostelRoom(room.npcGroup, roomIndex, hostel.wing);

  const ceilingTube = sharedBox(group, 1.7, 0.045, 0.11, M.lampGlow, -0.3, 2.73, 0.25, { cast: false });
  ceilingTube.name = 'room-led-tube';
  room.light = new THREE.PointLight(0xffe6c6, 1.15, 6.5, 2);
  room.light.position.set(0.2, 2.45, 0.1);
  room.light.visible = false;
  group.add(room.light);
  world.roomLights.push({ light: room.light, intensity: 4.0 });

  const doorX = -ROOM_HALF_WIDTH;
  const doorWorldX = hostel.data.x + centerX + mirrorX * doorX;
  const doorWorldZ = hostel.data.z + rowZ + ROOM_DOOR_Z;
  const hinge = new THREE.Group();
  hinge.position.set(doorX, 0, ROOM_DOOR_Z - DOOR_WIDTH / 2);
  group.add(hinge);
  sharedBox(hinge, 0.11, 2.16, DOOR_WIDTH, RM.green, 0, 1.08, DOOR_WIDTH / 2, { name: 'hostel-room-door' });
  sharedBox(hinge, 0.07, 0.16, 0.06, RM.metal, 0.08, 1.05, DOOR_WIDTH - 0.17);
  const door = {
    type: 'room',
    label: room.targetLabel,
    roomLabel: roomNumber,
    pivot: hinge,
    open: false,
    angle: 0,
    openAngle: 1.38,
    x: doorWorldX,
    z: doorWorldZ,
    floorY,
    collider: addCollider(
      world,
      doorWorldX - 0.16,
      doorWorldX + 0.16,
      doorWorldZ - DOOR_WIDTH / 2,
      doorWorldZ + DOOR_WIDTH / 2,
      { tag: 'hostel-room-door', wing: hostel.wing, floorY }
    ),
  };
  door.room = room;
  room.door = door;
  world.doors.push(door);

  room.spawn = {
    x: room.x - side * 2,
    y: floorY,
    z: room.z + ROOM_DOOR_Z,
    yaw: -side * Math.PI / 2,
  };
  room.doorPivot = hinge;
  room.group.visible = false;
  world.rooms.push(room);
  world.roomsByWing[hostel.wing].push(room);
  return room;
}

function addCorridor(world, hostel, floor, parent) {
  const H = LAYOUT.hostel;
  const floorY = hostelFloorY(floor);
  const depth = H.depth - 0.25;
  sharedBox(parent, CORRIDOR_HALF_WIDTH * 2, 0.05, depth, RM.corridorFloor, 0, floorY - 0.025, 0);
  sharedBox(parent, CORRIDOR_HALF_WIDTH * 2, 0.12, depth, RM.corridorCeiling, 0, floorY + 2.83, 0);

  addCorridorFacade(world, hostel, floor, parent, floorY);
  const backWallZ = -H.depth / 2 + 0.08;
  sharedBox(parent, CORRIDOR_HALF_WIDTH * 2, INTERIOR_HEIGHT, 0.16, M.brick, 0, floorY + INTERIOR_HEIGHT / 2, backWallZ);
  addCollider(
    world,
    hostel.data.x - CORRIDOR_HALF_WIDTH,
    hostel.data.x + CORRIDOR_HALF_WIDTH,
    hostel.data.z + backWallZ - 0.08,
    hostel.data.z + backWallZ + 0.08,
    { tag: 'hostel-corridor-wall', wing: hostel.wing, floorY }
  );
  const beamZs = ROOM_ROWS.map((z) => z - ROOM_HALF_DEPTH);
  beamZs.push(H.depth / 2 - 0.5);
  for (const z of beamZs) {
    sharedBox(parent, CORRIDOR_HALF_WIDTH * 2 + 0.3, 0.2, 0.3, RM.beam, 0, floorY + 2.68, z);
  }
  for (const z of ROOM_ROWS) {
    sharedBox(parent, 2.25, 0.05, 0.14, M.lampGlow, 0, floorY + 2.72, z, { cast: false });
    const light = new THREE.PointLight(0xffedcf, 0.85, 8, 2);
    light.position.set(0, floorY + 2.35, z);
    parent.add(light);
    world.roomLights.push({ light, intensity: 2.0 });
  }

  // The stair flights are architectural props; E at each landing performs the floor transition.
  for (let step = 0; step < 8; step++) {
    sharedBox(
      parent,
      1.18,
      0.16,
      0.34,
      M.concrete,
      -1.05,
      floorY + 0.12 + step * 0.22,
      -8.7 + step * 0.34,
      { tile: 1 }
    );
  }
}

function addEntryDoor(world, hostel) {
  const H = LAYOUT.hostel;
  const entryZ = H.depth / 2 - 0.18;
  const pivot = new THREE.Group();
  pivot.position.set(-0.55, 0.3, entryZ - 0.02);
  hostel.group.add(pivot);
  sharedBox(pivot, 1.05, 2.18, 0.09, RM.glassDark, 0.52, 1.09, 0);
  sharedBox(pivot, 0.06, 2.18, 0.08, RM.green, 0.02, 1.09, 0);
  sharedBox(pivot, 0.06, 2.18, 0.08, RM.green, 1.02, 1.09, 0);
  const worldX = hostel.data.x;
  const worldZ = hostel.data.z + entryZ - 0.02;
  const door = {
    type: 'hostel',
    label: `${hostel.data.name} entrance`,
    pivot,
    open: false,
    angle: 0,
    openAngle: 1.1,
    x: worldX,
    z: worldZ,
    floorY: 0.3,
    collider: addCollider(world, worldX - 0.52, worldX + 0.52, worldZ - 0.14, worldZ + 0.14, {
      tag: 'hostel-door',
      wing: hostel.wing,
      floorY: 0.3,
    }),
  };
  world.doors.push(door);
}

function addStairLandings(world, hostel, floor) {
  const H = LAYOUT.hostel;
  const floorY = hostelFloorY(floor);
  for (const direction of [-1, 1]) {
    const targetFloor = floor + direction;
    if (targetFloor < 0 || targetFloor >= H.stories) continue;
    const x = hostel.data.x + direction * 0.8;
    const z = hostel.data.z - 8.65;
    world.stairs.push({
      type: 'stairs',
      label: `Stairs to Floor ${targetFloor + 1}`,
      x,
      z,
      floorY,
      targetFloorY: hostelFloorY(targetFloor),
      targetFloor,
      hostel,
    });
  }
}

function buildHostelInterior(world, hostel) {
  const H = LAYOUT.hostel;
  hostel.interiorGroups = [];
  addEntryDoor(world, hostel);
  createRoomPlaques();

  for (let floor = 0; floor < H.stories; floor++) {
    const floorGroup = new THREE.Group();
    floorGroup.name = `${hostel.data.key}-floor-${floor + 1}`;
    floorGroup.visible = false;
    hostel.group.add(floorGroup);
    hostel.interiorGroups.push(floorGroup);
    addCorridor(world, hostel, floor, floorGroup);
    addStairLandings(world, hostel, floor);

    for (let row = 0; row < ROOM_ROWS.length; row++) {
      for (const side of [-1, 1]) {
        const letter = ROOM_LETTERS[row * 2 + (side < 0 ? 0 : 1)];
        const roomNumber = `${floor + 1}${letter}`;
        createHostelRoom(roomNumber, side < 0, {
          world,
          hostel,
          floor,
          rowZ: ROOM_ROWS[row],
          side,
          letter,
          roomIndex: floor * ROOM_ROWS.length * 2 + row * 2 + (side < 0 ? 0 : 1),
          parent: floorGroup,
        });
      }
    }
  }
}

export function buildHostelRooms(world) {
  createRoomPlaques();
  for (const hostel of world.hostelBuildings) {
    buildHostelInterior(world, hostel);
  }
}

export function updateDoors(dt, world) {
  for (const door of world.doors) {
    if (!door.pivot) continue;
    const target = door.open ? door.openAngle : 0;
    door.angle += (target - door.angle) * Math.min(1, dt * 9);
    door.pivot.rotation.y = door.angle;
    if (door.collider) door.collider.enabled = Math.abs(door.angle) < 0.35;
  }

  const player = world.player;
  let activeHostel = null;
  let activeFloor = -1;
  if (player) {
    activeHostel = world.hostelBuildings.find((hostel) => {
      const dx = Math.abs(player.pos.x - hostel.data.x);
      const dz = Math.abs(player.pos.z - hostel.data.z);
      return dx < LAYOUT.hostel.width / 2 && dz < LAYOUT.hostel.depth / 2;
    });
    if (activeHostel) {
      activeFloor = Math.max(
        0,
        Math.min(
          LAYOUT.hostel.stories - 1,
          Math.round((player.pos.y - 0.3) / LAYOUT.hostel.floorH)
        )
      );
    }
  }

  for (const hostel of world.hostelBuildings) {
    for (let floor = 0; floor < hostel.interiorGroups.length; floor++) {
      const floorActive = hostel === activeHostel && floor === activeFloor;
      hostel.interiorGroups[floor].visible = floorActive;
    }
  }
  const nearSq = ROOM_NEAR_DISTANCE * ROOM_NEAR_DISTANCE;
  const npcNearSq = ROOM_NPC_NEAR_DISTANCE * ROOM_NPC_NEAR_DISTANCE;
  for (const room of world.rooms) {
    const floorActive = room.hostel === activeHostel && room.floor === activeFloor;
    const dx = player ? player.pos.x - room.x : Infinity;
    const dz = player ? player.pos.z - room.z : Infinity;
    const dy = player ? player.pos.y - room.floorY : Infinity;
    const nearby = dx * dx + dz * dz < nearSq || room.door.open;
    room.active = floorActive && nearby;
    room.group.visible = room.active;
    if (room.light) room.light.visible = room.active;
    if (room.active && room.fan) room.fan.rotation.y += dt * 1.5;

    const npcNearby = !!player && dx * dx + dy * dy + dz * dz < npcNearSq;
    room.npcGroup.visible = npcNearby;
    if (npcNearby) {
      for (const student of room.students) animateRoomStudent(student, dt);
    }
  }
}

export function toggleDoor(door) {
  if (!door) return false;
  door.open = !door.open;
  return door.open;
}

export function useStairs(player, stair) {
  if (!player || !stair) return;
  player.pos.y = stair.targetFloorY;
  player.vel.y = 0;
  if (player.group) player.group.position.y = player.pos.y;
  return stair.targetFloor;
}

export function roomContains(room, pos) {
  if (!room || !pos) return false;
  const bounds = room.inside;
  return (
    Math.abs(pos.y - bounds.floorY) < 1 &&
    pos.x > bounds.minX &&
    pos.x < bounds.maxX &&
    pos.z > bounds.minZ &&
    pos.z < bounds.maxZ
  );
}

export function roomForStudent(world, studentId, wing) {
  const rooms = world.roomsByWing[wing] || [];
  if (!rooms.length) return null;
  let hash = 0;
  const key = String(studentId || 'student').toLowerCase();
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) | 0;
  }
  return rooms[Math.abs(hash) % rooms.length];
}
