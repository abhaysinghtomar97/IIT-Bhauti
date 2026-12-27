import * as THREE from 'three';
import { LAYOUT } from './layout.js';
import { M, addBox, flatMat } from './materials.js';
import { boxCollider, markOccluder } from './helpers.js';
import { makeSignMesh, makeWallText } from '../signage.js';

function pottedPlant(parent, x, z, scale = 1) {
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * scale, 0.24 * scale, 0.5 * scale, 10), flatMat(0xa14a2c, 0.9));
  pot.position.set(x, 0.25 * scale, z);
  pot.castShadow = true;
  parent.add(pot);
  const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.52 * scale, 1), M.leafLight);
  bush.position.set(x, 0.95 * scale, z);
  bush.scale.y = 1.15;
  bush.castShadow = true;
  parent.add(bush);
}

function stripedCanopy(parent, cx, y, cz, width, depth, colorA, colorB, stripes = 8, tilt = 0.2) {
  const g = new THREE.Group();
  g.position.set(cx, y, cz);
  const sw = width / stripes;
  for (let i = 0; i < stripes; i++) {
    const mat = i % 2 === 0 ? colorA : colorB;
    const s = addBox(g, sw + 0.01, 0.1, depth, mat, -width / 2 + sw * (i + 0.5), 0, 0, { cast: true });
    s.rotation.x = tilt;
  }
  parent.add(g);
  return g;
}

function buildCafe2004(world) {
  const o = LAYOUT.outlets.cafe2004;
  const g = new THREE.Group();
  g.position.set(o.x, 0, o.z);
  world.scene.add(g);
  const halfD = o.d / 2;
  const front = halfD;

  addBox(g, o.w + 0.6, 0.5, o.d + 0.6, M.concreteDark, 0, 0.25, 0, { tile: 2.4 });
  const body = addBox(g, o.w, o.h - 0.5, o.d, M.brick, 0, 0.5 + (o.h - 0.5) / 2, 0, { tile: 2.2 });
  markOccluder(world, body);
  boxCollider(world, o.x, o.z, o.w, o.d, { tag: 'cafe2004' });

  addBox(g, o.w + 1.4, 0.34, o.d + 1.3, M.concrete, 0, o.h + 0.1, halfD + 0.2, { tile: 3 });
  addBox(g, o.w + 1.8, 0.2, o.d + 1.7, M.roof, 0, o.h + 0.38, halfD + 0.2);

  // brick pilasters & jaali-like dark window panels
  const bays = [-8.4, -4.2, 0, 4.2, 8.4];
  bays.forEach((bx, i) => {
    const door = i % 2 === 1;
    if (door) {
      addBox(g, 2.1, 2.7, 0.16, M.windowGlow, bx, 1.85, front + 0.04, { cast: false, receive: false });
      addBox(g, 0.08, 2.7, 0.2, M.metalDark, bx, 1.85, front + 0.08, { cast: false });
    } else {
      addBox(g, 1.5, 2.4, 0.14, M.windowGlow, bx, 1.75, front + 0.04, { cast: false, receive: false });
    }
    // black cafe 2004 sign above each bay
    const sign = makeSignMesh({
      text: 'cafe 2004',
      bg: '#0d0d0f',
      color: '#f4efe4',
      width: 2.7,
      height: 0.62,
      uppercase: false,
      radius: 2,
      border: '#2a2a2e',
    });
    sign.position.set(bx, 3.62, front + 0.1);
    g.add(sign);
  });
  // pilasters
  for (const px of [-10.4, -6.3, -2.1, 2.1, 6.3, 10.4]) {
    addBox(g, 0.55, o.h - 0.5, 0.4, M.brickDark, px, 0.5 + (o.h - 0.5) / 2, front + 0.12, { tile: 2 });
  }
  // planter strip + potted plants
  addBox(g, o.w - 1.5, 0.22, 1.0, M.concrete, 0, 0.11, front + 0.85, { tile: 2.4, cast: false });
  for (const px of [-9.3, -6.3, -3.2, 0, 3.2, 6.3, 9.3]) {
    pottedPlant(g, px, front + 0.85, 0.95);
  }
  // side wall lettering
  const side = makeWallText('CAFE 2004', { width: 6.4, height: 0.9, color: '#f4efe4' });
  side.position.set(o.w / 2 + 0.05, 3.3, 0);
  side.rotation.y = Math.PI / 2;
  g.add(side);
  return g;
}

function buildNescafe(world) {
  const o = LAYOUT.outlets.nescafe;
  const g = new THREE.Group();
  g.position.set(o.x, 0, o.z);
  world.scene.add(g);
  const front = o.d / 2;
  const red = flatMat(0xc8102e, 0.65);
  const maroon = flatMat(0x7a1622, 0.75);
  const dark = flatMat(0x191b20, 0.7);

  addBox(g, o.w + 0.5, 0.4, o.d + 0.5, M.concreteDark, 0, 0.2, 0, { tile: 2.2 });
  const body = addBox(g, o.w, 3.0, o.d, maroon, 0, 1.9, 0);
  markOccluder(world, body);
  boxCollider(world, o.x, o.z, o.w, o.d, { tag: 'nescafe' });

  // white trim band + red fascia
  addBox(g, o.w + 0.3, 0.28, o.d + 0.3, M.white, 0, 3.35, 0);
  addBox(g, o.w + 0.7, 1.0, o.d + 0.7, red, 0, 3.95, 0);
  addBox(g, o.w + 1.4, 0.24, o.d + 1.5, M.roof, 0, 4.55, 0.05);
  // Nescafe sign front
  const sign = makeSignMesh({
    text: 'NESCAFÉ',
    sub: 'COFFEE · COLD BREW · SHAKES',
    bg: '#c8102e',
    color: '#ffffff',
    width: 7.4,
    height: 1.35,
    radius: 4,
    accent: '#ffd54a',
  });
  sign.position.set(0, 4.0, front + 0.42);
  g.add(sign);
  // side sign
  const sideSign = makeSignMesh({ text: 'NESCAFÉ', bg: '#c8102e', color: '#fff', width: 4.6, height: 0.95, radius: 4 });
  sideSign.position.set(o.w / 2 + 0.4, 3.95, 0);
  sideSign.rotation.y = Math.PI / 2;
  g.add(sideSign);

  // counter window
  addBox(g, 6.4, 1.7, 0.16, dark, 0, 1.8, front + 0.02, { cast: false, receive: false });
  addBox(g, 6.8, 0.12, 0.7, M.wood, 0, 0.98, front + 0.35, { cast: true });
  addBox(g, 6.8, 0.5, 0.2, flatMat(0x2c2f36, 0.5), 0, 0.6, front + 0.08, { cast: false });
  // menu board + warm strip
  addBox(g, 1.8, 0.95, 0.08, M.windowGlow, -3.7, 2.25, front + 0.14, { cast: false, receive: false });
  addBox(g, 1.8, 0.95, 0.08, M.windowGlow, 3.7, 2.25, front + 0.14, { cast: false, receive: false });
  addBox(g, 5.6, 0.08, 0.14, M.lampGlow, 0, 2.75, front + 0.26, { cast: false, receive: false });
  // curb-side bar stools
  for (const sx of [-2.4, 0, 2.4]) {
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 12), red);
    seat.position.set(sx, 0.72, front + 1.15);
    seat.castShadow = true;
    g.add(seat);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.72, 8), M.metalDark);
    leg.position.set(sx, 0.36, front + 1.15);
    g.add(leg);
  }
  return g;
}

function buildCheCanteen(world) {
  const o = LAYOUT.outlets.cheCanteen;
  const g = new THREE.Group();
  g.position.set(o.x, 0, o.z);
  g.rotation.y = o.rotY || 0;
  world.scene.add(g);
  const front = o.d / 2;
  const green = flatMat(0x1f6b45, 0.7);
  const cream = flatMat(0xf3ead2, 0.85);

  addBox(g, o.w + 0.6, 0.45, o.d + 0.6, M.concreteDark, 0, 0.22, 0, { tile: 2.2 });
  const body = addBox(g, o.w, 3.4, o.d, cream, 0, 2.1, 0);
  markOccluder(world, body);
  boxCollider(world, o.x, o.z, o.w, o.d, { tag: 'che-canteen' });

  addBox(g, o.w + 0.4, 0.75, o.d + 0.4, green, 0, 4.1, 0);
  addBox(g, o.w + 1.2, 0.22, o.d + 1.3, M.roof, 0, 4.6, 0.05);
  const sign = makeSignMesh({
    text: 'CHE CANTEEN',
    sub: 'GIRLS HOSTEL CANTEEN · SNACKS · MEALS',
    bg: '#1f6b45',
    color: '#fff4d6',
    border: '#f2c230',
    width: 8.2,
    height: 1.35,
    radius: 6,
  });
  sign.position.set(0, 4.1, front + 0.25);
  g.add(sign);

  // warm windows/counter
  addBox(g, 5.4, 1.8, 0.16, M.windowGlow, -2.2, 1.85, front + 0.02, { cast: false, receive: false });
  addBox(g, 1.8, 2.5, 0.16, M.windowGlow, 3.6, 1.75, front + 0.02, { cast: false, receive: false });
  addBox(g, 6.0, 0.12, 0.75, M.wood, -2.2, 0.98, front + 0.38, { cast: true });
  stripedCanopy(g, -2.2, 3.15, front + 0.95, 7.4, 1.8, green, M.white, 10, 0.16);
  addBox(g, 0.2, 3.1, 0.2, M.metalDark, -5.8, 1.55, front + 1.7);
  addBox(g, 0.2, 3.1, 0.2, M.metalDark, 1.6, 1.55, front + 1.7);
  pottedPlant(g, -4.8, front + 0.5, 0.9);
  pottedPlant(g, 4.8, front + 0.5, 0.9);
  // side board
  const side = makeSignMesh({ text: 'CHE CANTEEN', bg: '#1f6b45', color: '#fff4d6', width: 5, height: 0.9 });
  side.position.set(o.w / 2 + 0.22, 3.4, 0);
  side.rotation.y = Math.PI / 2;
  g.add(side);
  return g;
}

function buildUrbanVadaPav(world) {
  const o = LAYOUT.outlets.urbanVadaPav;
  const g = new THREE.Group();
  g.position.set(o.x, 0, o.z);
  world.scene.add(g);
  const front = o.d / 2;
  const orange = flatMat(0xf36b1d, 0.7);
  const orangeDark = flatMat(0xc84f12, 0.75);
  const yellow = flatMat(0xf7c81e, 0.65);
  const black = flatMat(0x18191c, 0.65);

  addBox(g, o.w + 0.5, 0.35, o.d + 0.5, M.concreteDark, 0, 0.17, 0, { tile: 2.2 });
  const body = addBox(g, o.w, 3.05, o.d, orange, 0, 1.8, 0);
  markOccluder(world, body);
  boxCollider(world, o.x, o.z, o.w, o.d, { tag: 'urban-vada-pav' });
  // black base panels
  addBox(g, o.w + 0.04, 0.8, o.d + 0.04, black, 0, 0.75, 0);
  // corner graphic columns
  for (const sx of [-1, 1]) {
    addBox(g, 0.3, 3.05, o.d + 0.1, orangeDark, sx * (o.w / 2 + 0.05), 1.8, 0);
  }
  // bright yellow pagoda-style canopy
  const canopy = addBox(g, o.w + 1.7, 0.18, o.d + 1.7, yellow, 0, 3.62, 0, { cast: true });
  canopy.rotation.z = 0.02;
  addBox(g, o.w + 0.9, 0.16, o.d + 0.9, orangeDark, 0, 3.82, 0, { cast: true });
  addBox(g, o.w + 0.2, 0.16, o.d + 0.2, yellow, 0, 4.0, 0, { cast: true });
  addBox(g, 1.1, 0.42, 1.1, black, 0, 4.28, 0, { cast: true });
  addBox(g, 1.4, 0.1, 1.4, yellow, 0, 4.54, 0, { cast: true });
  // sign boards
  const sign = makeSignMesh({
    text: 'URBAN VADA PAV',
    bg: '#131417',
    color: '#ffffff',
    border: '#ffffff',
    width: 4.4,
    height: 0.82,
    radius: 5,
  });
  sign.position.set(0, 2.85, front + 0.08);
  g.add(sign);
  const tag = makeSignMesh({
    text: 'AAP KA SWAD, HAMARA VAAD',
    bg: '#f7c81e',
    color: '#121212',
    width: 4.2,
    height: 0.5,
    radius: 2,
  });
  tag.position.set(0, 2.32, front + 0.08);
  g.add(tag);
  // serving window with wooden shutter + counter
  addBox(g, 3.1, 1.25, 0.14, M.glassBlue, -0.35, 1.55, front + 0.03, { cast: false, receive: false });
  addBox(g, 0.2, 1.5, 0.2, M.woodDark, -2.04, 1.55, front + 0.06, { cast: false });
  addBox(g, 0.2, 1.5, 0.2, M.woodDark, 1.34, 1.55, front + 0.06, { cast: false });
  addBox(g, 3.6, 0.12, 0.75, M.wood, -0.35, 0.9, front + 0.37, { cast: true });
  addBox(g, 0.12, 1.25, 0.16, M.woodDark, -0.35, 1.55, front + 0.06, { cast: false });
  // little menu on the side panel
  addBox(g, 0.08, 1.3, 1.3, flatMat(0x2a2b30, 0.6), o.w / 2 + 0.08, 1.7, 0.6, { cast: false });
  // menu box at right
  addBox(g, 1.2, 1.25, 0.14, M.windowGlow, 1.4, 1.55, front + 0.03, { cast: false, receive: false });
  // warm under-canopy strip
  addBox(g, 4.6, 0.07, 0.16, M.lampGlow, 0, 3.48, front + 0.65, { cast: false, receive: false });
  // side big sign
  const side = makeSignMesh({ text: 'URBAN VADA PAV', bg: '#131417', color: '#fff', width: 4.4, height: 0.9, radius: 5 });
  side.position.set(o.w / 2 + 0.2, 2.4, 0);
  side.rotation.y = Math.PI / 2;
  g.add(side);
  return g;
}

function buildAmul(world) {
  const o = LAYOUT.outlets.amul;
  const g = new THREE.Group();
  g.position.set(o.x, 0, o.z);
  world.scene.add(g);
  const front = o.d / 2;
  const red = flatMat(0xd71920, 0.65);
  const white = flatMat(0xf7f4ee, 0.85);
  const dark = flatMat(0x1c2028, 0.7);

  addBox(g, o.w + 0.5, 0.35, o.d + 0.5, M.concreteDark, 0, 0.17, 0, { tile: 2.2 });
  const body = addBox(g, o.w, 2.85, o.d, white, 0, 1.78, 0);
  markOccluder(world, body);
  boxCollider(world, o.x, o.z, o.w, o.d, { tag: 'amul' });

  // red bands
  addBox(g, o.w + 0.06, 0.55, o.d + 0.06, red, 0, 3.0, 0);
  addBox(g, o.w + 0.06, 0.4, o.d + 0.06, red, 0, 0.6, 0);
  addBox(g, o.w + 0.5, 0.2, o.d + 0.6, M.roof, 0, 3.38, 0.05);
  // sign
  const sign = makeSignMesh({
    text: 'Amul',
    sub: 'THE TASTE OF INDIA',
    bg: '#d71920',
    color: '#ffffff',
    width: 4.4,
    height: 1.25,
    uppercase: false,
    radius: 4,
  });
  sign.position.set(0, 3.02, front + 0.08);
  g.add(sign);
  // red-and-white awning
  stripedCanopy(g, 0, 2.72, front + 0.7, o.w + 1.2, 1.5, red, white, 8, 0.2);
  // counter
  addBox(g, 3.3, 1.35, 0.16, dark, 0, 1.65, front + 0.03, { cast: false, receive: false });
  addBox(g, 3.8, 0.12, 0.7, white, 0, 0.95, front + 0.35);
  addBox(g, 3.2, 0.06, 0.12, M.lampGlow, 0, 2.5, front + 0.55, { cast: false, receive: false });
  // vertical stripes on side (red / white)
  for (let i = 0; i < 4; i++) {
    addBox(g, 0.06, 2.85, 0.55, i % 2 ? white : red, o.w / 2 + 0.03, 1.78, -1.5 + i * 1.0, { cast: false });
  }
  const side = makeSignMesh({ text: 'Amul', bg: '#d71920', color: '#fff', width: 3.4, height: 0.95, uppercase: false });
  side.position.set(o.w / 2 + 0.08, 2.2, 0.4);
  side.rotation.y = Math.PI / 2;
  g.add(side);
  return g;
}

function buildSamocha(world) {
  const o = LAYOUT.outlets.samocha;
  const g = new THREE.Group();
  g.position.set(o.x, 0, o.z);
  world.scene.add(g);
  const front = o.d / 2;
  const yellow = flatMat(0xf7c81e, 0.68);
  const green = flatMat(0x23824b, 0.68);
  const red = flatMat(0xb3261e, 0.7);
  const dark = flatMat(0x1b1d22, 0.7);

  addBox(g, o.w + 0.5, 0.35, o.d + 0.5, M.concreteDark, 0, 0.17, 0, { tile: 2.2 });
  const body = addBox(g, o.w, 2.9, o.d, yellow, 0, 1.8, 0);
  markOccluder(world, body);
  boxCollider(world, o.x, o.z, o.w, o.d, { tag: 'samocha' });

  addBox(g, o.w + 0.3, 0.35, o.d + 0.3, green, 0, 0.65, 0);
  addBox(g, o.w + 0.4, 0.55, o.d + 0.4, green, 0, 3.15, 0);
  addBox(g, o.w + 0.9, 0.18, o.d + 1.0, M.roof, 0, 3.5, 0.05);
  const sign = makeSignMesh({
    text: 'SAMOCHA',
    sub: 'HOT · FRESH · CRISPY',
    bg: '#ffd21e',
    color: '#b3261e',
    border: '#23824b',
    width: 4.4,
    height: 1.25,
    radius: 5,
  });
  sign.position.set(0, 3.18, front + 0.22);
  g.add(sign);
  // striped green/white awning
  stripedCanopy(g, 0, 2.72, front + 0.85, o.w + 0.9, 1.7, green, M.white, 8, 0.22);
  // counter with glass display
  addBox(g, 3.3, 1.3, 0.16, M.windowGlow, -0.3, 1.6, front + 0.03, { cast: false, receive: false });
  addBox(g, 0.14, 1.5, 0.2, green, -2.0, 1.55, front + 0.05, { cast: false });
  addBox(g, 0.14, 1.5, 0.2, green, 1.4, 1.55, front + 0.05, { cast: false });
  addBox(g, 3.8, 0.12, 0.75, M.wood, -0.3, 0.92, front + 0.35, { cast: true });
  addBox(g, 3.2, 0.06, 0.14, M.lampGlow, 0, 2.4, front + 0.5, { cast: false, receive: false });
  // samosa poster (golden triangles on red side panel)
  addBox(g, 0.08, 1.2, 1.4, red, o.w / 2 + 0.06, 1.7, 0.8, { cast: false });
  const side = makeSignMesh({ text: 'SAMOCHA', bg: '#ffd21e', color: '#b3261e', border: '#23824b', width: 4, height: 0.9 });
  side.position.set(o.w / 2 + 0.12, 2.45, -0.5);
  side.rotation.y = Math.PI / 2;
  g.add(side);
  // small price board front
  const price = makeSignMesh({ text: '₹15 · ₹20', bg: '#b3261e', color: '#fff4d6', width: 1.4, height: 0.55, radius: 3 });
  price.position.set(-1.55, 2.25, front + 0.08);
  g.add(price);
  return g;
}

function buildBrio(world) {
  const o = LAYOUT.outlets.brio;
  const g = new THREE.Group();
  g.position.set(o.x, 0, o.z);
  world.scene.add(g);
  const front = o.d / 2;
  const charcoal = flatMat(0x22252b, 0.72);
  const cream = flatMat(0xf4ecdc, 0.85);
  const green = flatMat(0x2f8f5b, 0.65);
  const wood = M.wood;

  addBox(g, o.w + 0.5, 0.35, o.d + 0.5, M.concreteDark, 0, 0.17, 0, { tile: 2.2 });
  const body = addBox(g, o.w, 2.8, o.d, charcoal, 0, 1.75, 0);
  markOccluder(world, body);
  boxCollider(world, o.x, o.z, o.w, o.d, { tag: 'brio' });
  // wooden frontage
  addBox(g, o.w + 0.05, 1.25, 0.14, wood, 0, 0.95, front + 0.02, { tile: 1.4 });
  addBox(g, o.w + 0.4, 0.35, o.d + 0.4, green, 0, 3.05, 0);
  addBox(g, o.w + 0.8, 0.18, o.d + 0.9, M.roof, 0, 3.38, 0.05);

  const sign = makeSignMesh({
    text: 'BRIO',
    sub: 'CAFE · BAKERY',
    bg: '#1c1f24',
    color: '#f4ecdc',
    border: '#2f8f5b',
    width: 3.8,
    height: 1.15,
    radius: 5,
    accent: '#2f8f5b',
  });
  sign.position.set(0, 3.06, front + 0.2);
  g.add(sign);
  // green-white striped awning
  stripedCanopy(g, 0, 2.62, front + 0.8, o.w + 0.8, 1.6, green, cream, 8, 0.22);
  // counter window warm + wooden frame
  addBox(g, 2.9, 1.35, 0.16, M.windowGlow, -0.25, 1.75, front + 0.04, { cast: false, receive: false });
  addBox(g, 0.14, 1.55, 0.22, wood, -1.75, 1.72, front + 0.06, { cast: false });
  addBox(g, 0.14, 1.55, 0.22, wood, 1.25, 1.72, front + 0.06, { cast: false });
  addBox(g, 3.3, 0.12, 0.7, wood, -0.25, 0.98, front + 0.33, { cast: true });
  addBox(g, 2.8, 0.06, 0.13, M.lampGlow, 0, 2.42, front + 0.5, { cast: false, receive: false });
  // side lettering
  const side = makeSignMesh({ text: 'BRIO', bg: '#1c1f24', color: '#f4ecdc', border: '#2f8f5b', width: 2.8, height: 0.95 });
  side.position.set(o.w / 2 + 0.08, 2.2, 0);
  side.rotation.y = Math.PI / 2;
  g.add(side);
  return g;
}

export function buildOutlets(world) {
  buildCafe2004(world);
  buildNescafe(world);
  buildCheCanteen(world);
  buildUrbanVadaPav(world);
  buildAmul(world);
  buildSamocha(world);
  buildBrio(world);
}
