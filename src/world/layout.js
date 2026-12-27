export const LAYOUT = {
  bounds: { minX: -176, maxX: 180, minZ: -80, maxZ: 154 },
  road: { z: 0, halfWidth: 7, xMin: -176, xMax: 180 },
  sidewalkOuter: 10.5,
  hostel: { width: 18, depth: 22, height: 15.5, stories: 5, floorH: 3.1 },
  annex: { width: 6.6, depth: 5.6, height: 3.05, doorWidth: 1.5, roomDx: { boys: -5, girls: 5 } },
  boysHostels: [
    { key: 'D', name: "BOYS' HOSTEL D", x: -150, z: -42 },
    { key: 'C', name: "BOYS' HOSTEL C", x: -118, z: -42 },
    { key: 'B', name: "BOYS' HOSTEL B", x: -86, z: -42, room: true },
    { key: 'A', name: "BOYS' HOSTEL A", x: -54, z: -42 },
  ],
  girlsHostels: [
    { key: 'A', name: "GIRLS' HOSTEL A", x: 26, z: -42 },
    { key: 'B', name: "GIRLS' HOSTEL B", x: 58, z: -42, room: true },
    { key: 'C', name: "GIRLS' HOSTEL C", x: 90, z: -42 },
    { key: 'D', name: "GIRLS' HOSTEL D", x: 122, z: -42 },
    { key: 'E', name: "GIRLS' HOSTEL E", x: 154, z: -42 },
  ],
  outlets: {
    cafe2004: { x: -32, z: -20.5, w: 22, d: 8, h: 4.7 },
    nescafe: { x: -6, z: -17.6, w: 10, d: 6, h: 4.3 },
    cheCanteen: { x: 154, z: -14.8, w: 11, d: 7, h: 4.6 },
    urbanVadaPav: { x: -126, z: -14.8, w: 5.2, d: 5, h: 3.7 },
    amul: { x: -69, z: -14.6, w: 5, d: 4.4, h: 3.4 },
    samocha: { x: -57.5, z: -14.6, w: 5, d: 4.4, h: 3.4 },
    brio: { x: -46.5, z: -14.6, w: 4.6, d: 4.2, h: 3.15 },
  },
  courts: {
    badminton: { x: -134, z: -23.5, w: 13.4, d: 6.1 },
    basketball: { x: -70, z: -25, w: 15, d: 11 },
  },
  se: {
    academicBlocks: [
      { name: 'G BLOCK', rearName: 'AA BLOCK', x: -145, z: 20, w: 26, d: 18, h: 13, stories: 4 },
      { name: 'H BLOCK', rearName: 'R BLOCK', x: 36, z: 20, w: 22, d: 16, h: 14, stories: 4 },
      { name: 'J BLOCK', x: 75, z: 20, w: 26, d: 18, h: 13, stories: 4 },
      { name: 'E BLOCK', x: -156, z: 44, w: 16, d: 14, h: 12, stories: 4 },
      { name: 'F BLOCK', x: -106, z: 44, w: 18, d: 11, h: 12, stories: 4, rotY: -Math.PI / 4 },
      { name: 'K BLOCK', x: 60, z: 44, w: 16, d: 14, h: 12, stories: 4 },
      { name: 'L BLOCK', x: 10, z: 44, w: 18, d: 11, h: 12, stories: 4, rotY: Math.PI / 4 },
      { name: 'C BLOCK', x: -156, z: 64, w: 16, d: 14, h: 12, stories: 4 },
      { name: 'D BLOCK', x: -106, z: 69, w: 18, d: 11, h: 12, stories: 4, rotY: -Math.PI / 4 },
      { name: 'M BLOCK', x: 60, z: 64, w: 16, d: 14, h: 12, stories: 4 },
      { name: 'N BLOCK', x: 10, z: 69, w: 18, d: 11, h: 12, stories: 4, rotY: Math.PI / 4 },
      { name: 'A BLOCK', x: -156, z: 84, w: 16, d: 14, h: 12, stories: 4 },
      { name: 'B BLOCK', x: -106, z: 94, w: 18, d: 11, h: 12, stories: 4, rotY: -Math.PI / 4 },
      { name: 'P BLOCK', x: 60, z: 84, w: 16, d: 14, h: 12, stories: 4 },
      { name: 'Q BLOCK', x: 10, z: 94, w: 18, d: 11, h: 12, stories: 4, rotY: Math.PI / 4 },
      { name: 'S BLOCK', x: -145, z: 107, w: 26, d: 18, h: 13, stories: 4 },
      { name: 'R BLOCK', x: 60, z: 107, w: 26, d: 18, h: 13, stories: 4 },
    ],
    psitTower: { x: -43, z: 17, w: 22, d: 12, h: 18, stories: 5 },
    admin: { x: -43, z: 35, w: 30, d: 15, h: 16, stories: 5 },
    townHall: { x: -43, z: 54.5, w: 24, d: 7, h: 6, stories: 2 },
    rangManch: { x: -43, z: 98, w: 24, d: 6 },
    centralLawn: { x: -43, z: 77.5, w: 28, d: 34 },
    grounds: [
      { x: -102, z: 130, w: 64, d: 26 },
      { x: 46, z: 130, w: 64, d: 26 },
    ],
    underConstruction: { xMin: -134, xMax: -110, zMin: -30, zMax: -18 },
  },
  mainGate: { x: -20, z: 148, opening: 12 },
  approachRoad: { x: -20, zMin: 10.5, zMax: 154, width: 10 },
  boundaryZ: 145,
  curfewChokepoint: { x: -19, z: -10.5 },
  spawn: {
    boys: { x: -54, z: -13, yaw: Math.PI },
    girls: { x: 26, z: -13, yaw: Math.PI },
  },
  roomNpc: null,
};

export function roomInfo(wing) {
  const list = wing === 'boys' ? LAYOUT.boysHostels : LAYOUT.girlsHostels;
  const hostel = list.find((h) => h.room);
  const frontZ = hostel.z + LAYOUT.hostel.depth / 2;
  const ax = hostel.x + LAYOUT.annex.roomDx[wing];
  const az = frontZ + LAYOUT.annex.depth / 2 - 0.5;
  return {
    hostel,
    wing,
    x: ax,
    z: az,
    frontZ: az + LAYOUT.annex.depth / 2,
    doorX: ax,
    targetLabel: `${wing === 'boys' ? "BOYS'" : "GIRLS'"} HOSTEL B · ROOM 204`,
  };
}

export function oppositeWing(wing) {
  return wing === 'boys' ? 'girls' : 'boys';
}

export function targetRoomFor(wing) {
  return roomInfo(oppositeWing(wing));
}

export function ownRoomFor(wing) {
  return roomInfo(wing);
}
