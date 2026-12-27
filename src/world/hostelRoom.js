import * as THREE from 'three';
import { LAYOUT } from './layout.js';
import { M, addBox, flatMat } from './materials.js';
import { addCollider } from './helpers.js';
import { makeSignMesh } from '../signage.js';

const ROOM_ROWS = [-8, -3.9, 0.2, 4.3];
const ROOM_DEPTH = 4.1;
const ROOM_WIDTH = 6.4;
const ROOM_DOOR_WIDTH = 1.05;
const roomWood = flatMat(0x563a27, 0.72);
const roomMattress = flatMat(0x69414a, 0.9);
const roomBlanket = flatMat(0x8c4d58, 0.9);
const roomPillow = flatMat(0xe6dcc8, 0.88);

function hostelFloorY(floor) {
  const { floorH } = LAYOUT.hostel;
  return floor === 0 ? 0.08 : 0.3 + floor * floorH + 0.13;
}

function addRoomFurniture(world, hostel, room) {
  const g = room.group;
  const { side, rowZ, floorY, x, z } = room;
  const bedX = side * 6.75;
  const bedZ = rowZ - 0.4;
  addBox(g, 1.35, 0.38, 2.0, roomWood, bedX, floorY + 0.2, bedZ, { tile: 1 });
  addBox(g, 1.3, 0.12, 1.7, roomMattress, bedX, floorY + 0.45, bedZ + 0.12, { cast: false });
  addBox(g, 1.08, 0.08, 0.55, roomBlanket, bedX, floorY + 0.55, bedZ + 0.42, { cast: false });
  addBox(g, 0.7, 0.1, 0.3, roomPillow, bedX, floorY + 0.56, bedZ - 0.68, { cast: false });

  const deskX = side * 4.15;
  const deskZ = rowZ + 1.15;
  const wardrobeX = side * 8.15;
  addBox(g, 1.25, 0.78, 0.62, roomWood, deskX, floorY + 0.39, deskZ, { tile: 1 });
  addBox(g, 0.46, 0.56, 0.46, M.metalDark, deskX - side * 0.88, floorY + 0.28, deskZ);
  addBox(g, 0.62, 1.9, 0.92, M.concreteDark, wardrobeX, floorY + 0.95, rowZ + 1.0, { tile: 1 });
  addBox(g, 0.04, 1.4, 0.78, M.glassBlue, wardrobeX - side * 0.33, floorY + 1.1, rowZ + 1.0, {
    cast: false,
    receive: false,
  });

  const lamp = addBox(g, 0.75, 0.08, 0.22, M.lampGlow, side * 5.2, floorY + 2.72, rowZ, {
    cast: false,
    receive: false,
  });
  room.lamp = lamp;
  const fan = addBox(g, 0.95, 0.035, 0.15, M.metalLight, side * 5.2, floorY + 2.58, rowZ - 0.35, {
    cast: false,
    receive: false,
  });
  room.fan = fan;

  const inside = {
    minX: x - ROOM_WIDTH / 2 + 0.35,
    maxX: x + ROOM_WIDTH / 2 - 0.35,
    minZ: z - ROOM_DEPTH / 2 + 0.3,
    maxZ: z + ROOM_DEPTH / 2 - 0.3,
    floorY,
  };
  room.inside = inside;
  room.spawn = {
    x: x - side * 0.45,
    y: floorY,
    z: z + side * 0.85,
    yaw: -side * Math.PI / 2,
  };
  addCollider(
    world,
    hostel.data.x + bedX - 0.68,
    hostel.data.x + bedX + 0.68,
    hostel.data.z + bedZ - 1.0,
    hostel.data.z + bedZ + 1.0,
    {
      tag: 'hostel-bed',
      floorY,
    }
  );
  addCollider(
    world,
    hostel.data.x + deskX - 0.66,
    hostel.data.x + deskX + 0.66,
    hostel.data.z + deskZ - 0.32,
    hostel.data.z + deskZ + 0.32,
    {
      tag: 'hostel-desk',
      floorY,
    }
  );
  addCollider(
    world,
    hostel.data.x + wardrobeX - 0.32,
    hostel.data.x + wardrobeX + 0.32,
    hostel.data.z + rowZ + 0.47,
    hostel.data.z + rowZ + 1.53,
    {
      tag: 'hostel-wardrobe',
      floorY,
    }
  );
}

function addDoor(world, hostel, options) {
  const { type, x, z, floorY, label, side = 1, room = null, floor = 0 } = options;
  const pivot = new THREE.Group();
  pivot.position.set(x - hostel.data.x, floorY, z - hostel.data.z);
  const parent = hostel.interiorGroups[floor];
  parent.add(pivot);

  const isEntry = type === 'entry';
  const panel = isEntry
    ? addBox(pivot, 1.48, 2.45, 0.12, M.glassBlue, 0.74, 1.23, 0, { cast: false, receive: false })
    : addBox(pivot, 0.12, 2.18, ROOM_DOOR_WIDTH, roomWood, 0, 1.09, ROOM_DOOR_WIDTH / 2, { tile: 1 });
  const collider = isEntry
    ? addCollider(world, x - 1.5, x + 1.5, z - 0.18, z + 0.18, { tag: 'hostel-entry-door', floorY })
    : addCollider(world, x - 0.16, x + 0.16, z - ROOM_DOOR_WIDTH / 2, z + ROOM_DOOR_WIDTH / 2, {
        tag: 'hostel-room-door',
        floorY,
      });

  const door = {
    type,
    wing: hostel.wing,
    hostel,
    room,
    pivot,
    collider,
    open: false,
    angle: 0,
    openAngle: isEntry ? 1.35 : side * 1.35,
    x,
    z,
    floorY,
    floor,
    label,
  };
  world.doors.push(door);
  return door;
}

function addRoom(world, hostel, floor, rowIndex, side, sideIndex) {
  const { data } = hostel;
  const floorY = hostelFloorY(floor);
  const rowZ = ROOM_ROWS[rowIndex];
  const roomX = side * 5.2;
  const roomZ = data.z + rowZ;
  const roomIndex = rowIndex * 2 + sideIndex;
  const letter = String.fromCharCode(65 + roomIndex);
  const hostelLabel = data.name;
  const targetLabel = `${hostelLabel} · FLOOR ${floor + 1} · ROOM ${letter}`;
  const room = {
    group: hostel.interiorGroups[floor],
    wing: hostel.wing,
    hostel,
    floor,
    floorY,
    side,
    rowZ,
    x: data.x + roomX,
    z: roomZ,
    label: `Room ${letter}`,
    targetLabel,
    roomId: `${data.key}-${floor + 1}-${letter}`,
  };

  const partitionX = data.x + side * 1.9;
  const wallHeight = 2.75;
  const wallY = floorY + wallHeight / 2;
  const wallDepth = (ROOM_DEPTH - ROOM_DOOR_WIDTH) / 2;
  for (const direction of [-1, 1]) {
    const segmentZ = rowZ + direction * (ROOM_DOOR_WIDTH / 2 + wallDepth / 2);
    addBox(room.group, 0.16, wallHeight, wallDepth, M.plaster, side * 1.9, wallY, segmentZ, { tile: 1 });
    addCollider(
      world,
      partitionX - 0.08,
      partitionX + 0.08,
      data.z + segmentZ - wallDepth / 2,
      data.z + segmentZ + wallDepth / 2,
      { tag: 'hostel-partition', floorY }
    );
  }
  addBox(room.group, 0.16, 0.55, ROOM_DOOR_WIDTH, M.plaster, side * 1.9, floorY + 2.48, rowZ, { tile: 1 });

  const doorX = data.x + side * 1.9;
  const doorZ = data.z + rowZ;
  const door = addDoor(world, hostel, {
    type: 'room',
    x: doorX,
    z: doorZ,
    floorY,
    label: targetLabel,
    side,
    room,
    floor,
  });
  room.door = door;

  const sign = makeSignMesh({
    text: `${floor + 1}${letter}`,
    sub: `ROOM ${letter}`,
    bg: '#292018',
    color: '#f5ead7',
    border: '#c99557',
    width: 1.05,
    height: 0.55,
    radius: 5,
  });
  sign.position.set(side * 1.79, floorY + 2.36, rowZ);
  sign.rotation.y = side * Math.PI / 2;
  room.group.add(sign);

  addRoomFurniture(world, hostel, room);
  room.door.room = room;
  world.rooms.push(room);
  world.roomsByWing[hostel.wing].push(room);
  return room;
}

function buildHostelInterior(world, hostel) {
  const H = LAYOUT.hostel;
  const { data } = hostel;
  const { x, z } = data;
  const halfW = H.width / 2;
  const halfD = H.depth / 2;
  const floorY = hostelFloorY(0);
  hostel.interiorGroups = Array.from({ length: H.stories }, () => {
    const group = new THREE.Group();
    group.visible = false;
    hostel.group.add(group);
    return group;
  });
  const groundFloor = hostel.interiorGroups[0];

  addBox(groundFloor, H.width - 1, 0.12, H.depth - 1, M.concreteDark, 0, floorY - 0.06, 0, { tile: 2.4 });
  addBox(groundFloor, 3.2, 0.09, H.depth - 1.2, M.concrete, 0, floorY + 0.03, 0, { tile: 1.8 });

  for (let floor = 0; floor < H.stories; floor++) {
    const interior = hostel.interiorGroups[floor];
    const currentY = hostelFloorY(floor);
    const nextY = floor < H.stories - 1 ? hostelFloorY(floor + 1) : null;
    const wallHeight = 2.75;
    const wallY = currentY + wallHeight / 2;
    for (const side of [-1, 1]) {
      addBox(interior, 0.18, wallHeight, H.depth - 0.5, M.plaster, side * (halfW - 0.15), wallY, 0, { tile: 2 });
    }
    addBox(interior, H.width - 0.3, wallHeight, 0.18, M.plaster, 0, wallY, -halfD + 0.15, { tile: 2 });
    if (floor === 0) {
      const frontSegment = (H.width - 3.2) / 2;
      for (const side of [-1, 1]) {
        addBox(
          interior,
          frontSegment,
          wallHeight,
          0.18,
          M.plaster,
          side * (1.6 + frontSegment / 2),
          wallY,
          halfD - 0.15,
          { tile: 2 }
        );
      }
      addBox(interior, 3.2, 0.3, 0.18, M.plaster, 0, currentY + 2.6, halfD - 0.15, { tile: 2 });
    } else {
      addBox(interior, H.width - 0.3, wallHeight, 0.18, M.plaster, 0, wallY, halfD - 0.15, { tile: 2 });
    }
    for (let row = 0; row < ROOM_ROWS.length; row++) {
      for (const [side, sideIndex] of [[-1, 0], [1, 1]]) {
        for (const otherSide of [-1]) {
          const wallZ = ROOM_ROWS[row] + otherSide * (ROOM_DEPTH / 2);
          const wallCenterX = side * (1.9 + (ROOM_WIDTH - 0.3) / 2);
          addBox(interior, ROOM_WIDTH - 0.3, 2.75, 0.14, M.plaster, wallCenterX, currentY + 1.38, wallZ, { tile: 1 });
          addCollider(
            world,
            x + wallCenterX - (ROOM_WIDTH - 0.3) / 2,
            x + wallCenterX + (ROOM_WIDTH - 0.3) / 2,
            z + wallZ - 0.07,
            z + wallZ + 0.07,
            { tag: 'hostel-partition', floorY: currentY }
          );
        }
        addRoom(world, hostel, floor, row, side, sideIndex);
      }
    }

    if (floor < H.stories - 1) {
      const stepCount = 10;
      const runStart = halfD - 1.2;
      const runLength = 3.1;
      const rise = (nextY - currentY) / stepCount;
      const tread = runLength / stepCount;
      for (let step = 0; step < stepCount; step++) {
        addBox(
          interior,
          2.2,
          0.16,
          tread + 0.05,
          M.concrete,
          0,
          currentY + (step + 0.5) * rise,
          runStart - (step + 0.5) * tread,
          { tile: 1 }
        );
      }
    }

    const stairsZ = z + halfD - 1.1;
    if (floor < H.stories - 1) {
      world.stairs.push({
        type: 'stairs',
        action: 'up',
        hostel,
        floor,
        floorY: currentY,
        x: x - 0.75,
        z: stairsZ,
        label: `Stairs to Floor ${floor + 2}`,
      });
    }
    if (floor > 0) {
      world.stairs.push({
        type: 'stairs',
        action: 'down',
        hostel,
        floor,
        floorY: currentY,
        x: x + 0.75,
        z: stairsZ,
        label: `Stairs to Floor ${floor}`,
      });
    }
  }

  const entryZ = z + halfD - 0.18;
  addDoor(world, hostel, {
    type: 'entry',
    x,
    z: entryZ,
    floorY,
    label: `${data.name} entrance`,
    floor: 0,
  });

  const cameraOnly = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });
  const sideBounds = new THREE.Mesh(new THREE.PlaneGeometry(H.depth, H.height), cameraOnly);
  sideBounds.position.set(halfW, H.height / 2 + 0.3, 0);
  sideBounds.rotation.y = Math.PI / 2;
  hostel.group.add(sideBounds);
  const otherSideBounds = sideBounds.clone();
  otherSideBounds.position.x = -halfW;
  otherSideBounds.rotation.y = -Math.PI / 2;
  hostel.group.add(otherSideBounds);
  const frontBounds = new THREE.Mesh(new THREE.PlaneGeometry(H.width, H.height), cameraOnly);
  frontBounds.position.set(0, H.height / 2 + 0.3, halfD);
  hostel.group.add(frontBounds);
  const backBounds = frontBounds.clone();
  backBounds.position.z = -halfD;
  backBounds.rotation.y = Math.PI;
  hostel.group.add(backBounds);
  world.camBlockers.push(sideBounds, otherSideBounds, frontBounds, backBounds);

}

export function buildHostelRooms(world) {
  world.hostelBuildings = world.hostelBuildings || [];
  world.rooms = [];
  world.roomsByWing = { boys: [], girls: [] };
  world.stairs = [];
  for (const hostel of world.hostelBuildings) buildHostelInterior(world, hostel);
}

export function roomForStudent(world, studentId, wing) {
  const rooms = world.roomsByWing[wing] || [];
  if (!rooms.length) return null;
  let hash = 0;
  for (let i = 0; i < studentId.length; i++) {
    hash = (Math.imul(hash, 31) + studentId.charCodeAt(i)) | 0;
  }
  return rooms[(hash >>> 0) % rooms.length];
}

export function roomContains(room, pos) {
  if (!room || !room.inside) return false;
  const inside = room.inside;
  return (
    Math.abs(pos.y - inside.floorY) < 1 &&
    pos.x > inside.minX &&
    pos.x < inside.maxX &&
    pos.z > inside.minZ &&
    pos.z < inside.maxZ
  );
}

export function updateDoors(dt, world) {
  for (const door of world.doors) {
    const target = door.open ? door.openAngle : 0;
    if (Math.abs(door.angle - target) > 0.002) {
      door.angle += (target - door.angle) * Math.min(1, dt * 7);
      door.pivot.rotation.y = door.angle;
    }
    door.collider.enabled = Math.abs(door.angle) < 0.32;
  }
  const player = world.player;
  for (const hostel of world.hostelBuildings) {
    const { data } = hostel;
    const indoors =
      player &&
      Math.abs(player.pos.x - data.x) < LAYOUT.hostel.width / 2 &&
      Math.abs(player.pos.z - data.z) < LAYOUT.hostel.depth / 2;
    let activeFloor = 0;
    if (indoors) {
      for (let floor = 1; floor < hostel.interiorGroups.length; floor++) {
        if (Math.abs(player.pos.y - hostelFloorY(floor)) < Math.abs(player.pos.y - hostelFloorY(activeFloor))) {
          activeFloor = floor;
        }
      }
    }
    hostel.interiorGroups.forEach((group, floor) => {
      group.visible = Boolean(indoors && floor === activeFloor);
    });
  }
}

export function toggleDoor(door) {
  door.open = !door.open;
  return door.open;
}

export function useStairs(player, stairs) {
  const nextFloor = stairs.floor + (stairs.action === 'up' ? 1 : -1);
  const room = stairs.hostel;
  const y = nextFloor === 0 ? hostelFloorY(0) : hostelFloorY(nextFloor);
  player.pos.set(room.data.x + (stairs.action === 'up' ? 0.75 : -0.75), y, stairs.z);
  player.vel.set(0, 0, 0);
  player.group.position.copy(player.pos);
  player.cameraInitialized = false;
}
