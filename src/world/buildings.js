import * as THREE from 'three';
import { LAYOUT } from './layout.js';
import { M, addBox, flatMat } from './materials.js';
import { boxCollider, markOccluder } from './helpers.js';
import { makeSignMesh, makeWallText } from '../signage.js';

let _jaaliTex = null;
function jaaliMaterial() {
  if (!_jaaliTex) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#9c4e35';
    ctx.fillRect(0, 0, 128, 128);
    // brick joints
    ctx.strokeStyle = 'rgba(60,25,15,0.35)';
    ctx.lineWidth = 2;
    for (let y = 0; y <= 128; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(128, y);
      ctx.stroke();
    }
    ctx.fillStyle = '#2c140d';
    for (let gy = 0; gy < 4; gy++) {
      for (let gx = 0; gx < 4; gx++) {
        const cx = 22 + gx * 28;
        const cy = 22 + gy * 28;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 8);
        ctx.lineTo(cx + 8, cy);
        ctx.lineTo(cx, cy + 8);
        ctx.lineTo(cx - 8, cy);
        ctx.closePath();
        ctx.fill();
      }
    }
    _jaaliTex = new THREE.CanvasTexture(c);
    _jaaliTex.colorSpace = THREE.SRGBColorSpace;
    _jaaliTex.wrapS = THREE.RepeatWrapping;
    _jaaliTex.wrapT = THREE.RepeatWrapping;
  }
  return new THREE.MeshStandardMaterial({ map: _jaaliTex, roughness: 0.95 });
}

function addDoubleSign(parent, opts, x, y, z, rotY = 0, backZ = null) {
  const a = makeSignMesh(opts);
  a.position.set(x, y, z);
  a.rotation.y = rotY;
  parent.add(a);
  const b = a.clone();
  b.material = a.material;
  b.rotation.y = rotY + Math.PI;
  b.position.set(x, y, backZ === null ? z - 0.06 : backZ);
  parent.add(b);
  return a;
}

function buildHostel(world, h, wing) {
  const H = LAYOUT.hostel;
  const g = new THREE.Group();
  g.position.set(h.x, 0, h.z);
  world.scene.add(g);

  const stories = H.stories;
  const floorH = H.floorH;
  const totalH = H.height;
  const halfW = H.width / 2;
  const halfD = H.depth / 2;

  // plinth
  addBox(g, H.width + 0.5, 0.7, H.depth + 0.5, M.concreteDark, 0, 0.35, 0, { tile: 2.6 });
  // main body
  const body = addBox(g, H.width, totalH, H.depth, M.brick, 0, totalH / 2 + 0.3, 0, { tile: 2.3 });
  markOccluder(world, body);
  boxCollider(world, h.x, h.z, H.width, H.depth, { tag: 'hostel', wing });

  // floor slabs + roof
  for (let f = 1; f <= stories; f++) {
    const y = 0.3 + f * floorH;
    if (f < stories) {
      addBox(g, H.width + 0.5, 0.26, H.depth + 0.5, M.concrete, 0, y, 0, { tile: 3 });
    }
  }
  addBox(g, H.width + 2.6, 0.5, H.depth + 2.8, M.concrete, 0, totalH + 0.5, 0, { tile: 3 });
  addBox(g, H.width + 3.0, 0.24, H.depth + 3.2, M.roof, 0, totalH + 0.86, 0);
  // roof parapet
  addBox(g, H.width + 1.0, 0.7, 0.35, M.brick, 0, totalH + 1.3, halfD + 1.0, { tile: 2.2 });
  addBox(g, H.width + 1.0, 0.7, 0.35, M.brick, 0, totalH + 1.3, -halfD - 1.0, { tile: 2.2 });

  // vertical brick fins on front + sides
  const finXs = [-8.3, -3.3, 3.3, 8.3];
  for (const fx of finXs) {
    const fin = addBox(g, 0.85, totalH - 0.6, 0.62, M.brick, fx, totalH / 2 + 0.4, halfD + 0.24, { tile: 2.2 });
    fin.castShadow = true;
  }
  for (const s of [-1, 1]) {
    for (const fz of [-6.5, 0, 6.5]) {
      addBox(g, 0.55, totalH - 0.6, 0.8, M.brick, s * (halfW + 0.2), totalH / 2 + 0.4, fz, { tile: 2.2 });
    }
  }

  // windows on front facade + glowing glass
  const winXs = [-6.4, -5.0, -1.3, 1.3, 5.0, 6.4];
  const jaali = jaaliMaterial();
  for (let f = 0; f < stories; f++) {
    const baseY = 0.3 + f * floorH;
    const wy = baseY + 1.72;
    for (let i = 0; i < winXs.length; i++) {
      const wx = winXs[i];
      const lit = (f * 3 + i + (h.key.charCodeAt(0) % 5)) % 3 !== 0;
      const glass = addBox(g, 1.02, 1.72, 0.12, lit ? M.windowGlow : M.windowDim, wx, wy, halfD + 0.03, {
        cast: false,
        receive: false,
      });
      // lintel + sill
      addBox(g, 1.3, 0.12, 0.24, M.concrete, wx, wy + 0.96, halfD + 0.08, { cast: false, receive: false });
      addBox(g, 1.3, 0.12, 0.26, M.concrete, wx, wy - 0.94, halfD + 0.08, { cast: false, receive: false });
    }
    // jaali panels on the fins for every floor
    for (const fx of finXs) {
      const jp = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.5), jaali);
      jp.position.set(fx, baseY + 1.9, halfD + 0.24 + 0.33);
      g.add(jp);
    }
    // small balcony slab at centre bay
    if (f > 0) {
      addBox(g, 3.4, 0.14, 0.85, M.concrete, 0, baseY + 0.02, halfD + 0.55, { tile: 2.5 });
      addBox(g, 3.4, 0.08, 0.08, M.metalDark, 0, baseY + 0.85, halfD + 0.95, { cast: false });
      for (const bx of [-1.65, -0.55, 0.55, 1.65]) {
        addBox(g, 0.05, 0.82, 0.05, M.metalDark, bx, baseY + 0.45, halfD + 0.95, { cast: false, receive: false });
      }
    }
  }

  // side windows (sparser, dimmer)
  const sideOffsets = [-5.5, 0, 5.5];
  for (let f = 1; f < stories; f++) {
    const wy = 0.3 + f * floorH + 1.75;
    for (const s of [-1, 1]) {
      for (let i = 0; i < sideOffsets.length; i++) {
        const wz = sideOffsets[i];
        const lit = (f + i + (s > 0 ? 1 : 0)) % 3 === 0;
        addBox(g, 0.12, 1.6, 1.0, lit ? M.windowGlow : M.windowDim, s * (halfW + 0.03), wy, wz, {
          cast: false,
          receive: false,
        });
      }
    }
  }

  // entrance porch
  addBox(g, 7.0, 0.3, 3.2, M.concrete, 0, 3.45, halfD + 1.5, { tile: 2.6 });
  addBox(g, 6.6, 0.16, 3.0, M.concreteDark, 0, 3.66, halfD + 1.5);
  for (const s of [-1, 1]) {
    addBox(g, 0.62, 3.3, 0.62, M.brick, s * 3.0, 1.65, halfD + 2.55, { tile: 1.8 });
    boxCollider(world, h.x + s * 3.0, h.z + halfD + 2.55, 0.62, 0.62, { tag: 'column' });
  }
  addBox(g, 4.2, 0.16, 1.7, M.concrete, 0, 0.14, halfD + 1.1, { tile: 2.2, cast: false });
  addBox(g, 4.2, 0.16, 0.9, M.concrete, 0, 0.3, halfD + 0.55, { tile: 2.2, cast: false });
  // dark glass doorway
  addBox(g, 2.5, 2.75, 0.14, M.glassBlue, 0, 1.68, halfD + 0.06, { cast: false, receive: false });
  addBox(g, 0.1, 2.75, 0.18, M.metalDark, 0, 1.68, halfD + 0.1, { cast: false });
  // warm lobby light above door
  addBox(g, 1.7, 0.14, 0.3, M.lampGlow, 0, 3.14, halfD + 0.6, { cast: false, receive: false });

  // building name on brick facade (cream lettering)
  const sign = makeWallText(h.name, { width: 12.5, height: 1.35, color: '#f6ecd9' });
  sign.position.set(0, 12.4, halfD + 0.66);
  g.add(sign);

  // bold entrance board under canopy
  const board = makeSignMesh({
    text: h.name,
    bg: '#241712',
    color: '#f6e7c8',
    border: '#c98a4b',
    width: 5.8,
    height: 0.82,
    radius: 8,
  });
  board.position.set(0, 4.3, halfD + 2.24);
  g.add(board);

  // hanging letter block (hostel key)
  const letter = makeSignMesh({
    text: h.key,
    bg: '#f3ead8',
    color: '#8a3a24',
    width: 1.15,
    height: 1.15,
    radius: 10,
  });
  letter.position.set(-6.4, 13.7, halfD + 0.68);
  g.add(letter);

  return g;
}

function addWindowGrid(g, world, opts) {
  const { frontZ, width, height, stories, cols, baseY = 0.4, floorH, litMod = 3 } = opts;
  const spacing = width / (cols + 1);
  for (let f = 0; f < stories; f++) {
    const wy = baseY + f * floorH + floorH * 0.56;
    for (let c = 1; c <= cols; c++) {
      const wx = -width / 2 + spacing * c;
      const lit = (f * 2 + c) % litMod === 0;
      addBox(g, 1.25, 1.8, 0.14, lit ? M.windowGlow : M.windowDim, wx, wy, frontZ + 0.03, {
        cast: false,
        receive: false,
      });
    }
  }
}

function buildAcademic(world) {
  const s = LAYOUT.se.academic;
  const g = new THREE.Group();
  g.position.set(s.x, 0, s.z);
  world.scene.add(g);
  const halfW = s.w / 2;
  const halfD = s.d / 2;

  addBox(g, s.w + 1, 0.8, s.d + 1, M.concreteDark, 0, 0.4, 0, { tile: 2.6 });
  const body = addBox(g, s.w, s.h, s.d, M.brick, 0, s.h / 2 + 0.4, 0, { tile: 2.4 });
  markOccluder(world, body);
  boxCollider(world, s.x, s.z, s.w, s.d, { tag: 'academic' });

  const floorH = s.h / s.stories;
  for (let f = 1; f < s.stories; f++) {
    addBox(g, s.w + 0.6, 0.28, s.d + 0.6, M.concrete, 0, 0.4 + f * floorH, 0, { tile: 3 });
  }
  addBox(g, s.w + 1.8, 0.5, s.d + 1.8, M.concrete, 0, s.h + 0.65, 0, { tile: 3 });
  addBox(g, s.w + 2.2, 0.2, s.d + 2.2, M.roof, 0, s.h + 0.98, 0);

  // vertical brick fins across the front
  const finCount = 9;
  for (let i = 0; i < finCount; i++) {
    const fx = -halfW + 2 + (i * (s.w - 4)) / (finCount - 1);
    addBox(g, 0.85, s.h - 0.6, 0.7, M.brick, fx, s.h / 2 + 0.5, halfD + 0.3, { tile: 2.2 });
  }
  addWindowGrid(g, world, {
    frontZ: halfD,
    width: s.w - 4,
    height: s.h,
    stories: s.stories,
    cols: 12,
    baseY: 0.4,
    floorH,
    litMod: 3,
  });

  // solar panels on roof
  for (let i = 0; i < 4; i++) {
    addBox(g, 7.5, 0.14, 4.2, M.sunPanel, -14 + i * 9, s.h + 1.2, -3, { rotX: -0.22, cast: false });
  }
  // entrance canopy
  addBox(g, 12, 0.34, 4.2, M.concrete, 0, 4.0, halfD + 1.9, { tile: 2.8 });
  addBox(g, 12.4, 0.14, 4.4, M.brickDark, 0, 4.22, halfD + 1.9, { tile: 2.4 });
  for (const cx of [-4.6, 4.6]) {
    addBox(g, 0.6, 4, 0.6, M.brick, cx, 2, halfD + 3.5, { tile: 1.8 });
    boxCollider(world, s.x + cx, s.z + halfD + 3.5, 0.6, 0.6, { tag: 'column' });
  }
  addBox(g, 7, 3.1, 0.16, M.glassBlue, 0, 1.9, halfD + 0.07, { cast: false });
  addBox(g, 11, 0.14, 4.4, M.concrete, 0, 0.13, halfD + 2.0, { tile: 2.4, cast: false });

  // mounted board
  const sign = makeSignMesh({
    text: 'ACADEMIC / G BLOCK',
    sub: 'LECTURE HALLS · LABS · SEMINAR ROOMS',
    bg: '#1a2430',
    color: '#f7eedb',
    border: '#d9a441',
    width: 17,
    height: 1.9,
    radius: 8,
  });
  sign.position.set(0, s.h - 1.6, halfD + 0.72);
  g.add(sign);
  const wallText = makeWallText('PSIT', { width: 5, height: 1.5, color: '#f3e6d0' });
  wallText.position.set(0, s.h + 2.2, halfD - 0.5);
  g.add(wallText);
  // rooftop lettering frame
  addBox(g, 6.2, 1.9, 0.25, M.cream, 0, s.h + 2.1, halfD - 0.8, { cast: true });
  g.remove(wallText);
  const roofText = makeWallText('PSIT', { width: 5.4, height: 1.5, color: '#7a2a1c' });
  roofText.position.set(0, s.h + 2.1, halfD - 0.65);
  g.add(roofText);

  return g;
}

function buildAdmin(world) {
  const s = LAYOUT.se.admin;
  const g = new THREE.Group();
  g.position.set(s.x, 0, s.z);
  world.scene.add(g);
  const halfW = s.w / 2;
  const halfD = s.d / 2;

  addBox(g, s.w + 1.6, 0.9, s.d + 1.6, M.concreteDark, 0, 0.45, 0, { tile: 2.8 });
  const body = addBox(g, s.w, s.h, s.d, M.brick, 0, s.h / 2 + 0.45, 0, { tile: 2.4 });
  markOccluder(world, body);
  boxCollider(world, s.x, s.z, s.w, s.d, { tag: 'admin' });

  const floorH = s.h / s.stories;
  for (let f = 1; f < s.stories; f++) {
    addBox(g, s.w + 0.6, 0.26, s.d + 0.6, M.concrete, 0, 0.45 + f * floorH, 0, { tile: 3 });
  }
  addBox(g, s.w + 1.8, 0.55, s.d + 1.8, M.concrete, 0, s.h + 0.72, 0, { tile: 3 });
  addBox(g, s.w + 2.0, 0.2, s.d + 2.0, M.roof, 0, s.h + 1.08, 0);

  // corner brick towers
  for (const sx of [-1, 1]) {
    addBox(g, 3.2, s.h + 2.2, 3.4, M.brick, sx * (halfW - 1.4), (s.h + 2.2) / 2 + 0.4, halfD - 1.2, { tile: 2.3 });
  }

  // central portico with tall columns
  const porticoZ = halfD + 3.2;
  addBox(g, 23, 0.85, 6.6, M.concrete, 0, 8.7, halfD + 3.0, { tile: 3.2 });
  addBox(g, 24, 0.4, 7.2, M.brickDark, 0, 9.32, halfD + 3.0, { tile: 2.6 });
  const colXs = [-10, -6, -2, 2, 6, 10];
  for (const cx of colXs) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.6, 8.3, 12), M.concrete);
    col.position.set(cx, 4.45, porticoZ);
    col.castShadow = true;
    col.receiveShadow = true;
    g.add(col);
    addBox(g, 1.5, 0.45, 1.5, M.concreteDark, cx, 0.22, porticoZ);
    addBox(g, 1.4, 0.4, 1.4, M.concrete, cx, 8.45, porticoZ);
    boxCollider(world, s.x + cx, s.z + porticoZ, 1.1, 1.1, { tag: 'column' });
  }
  // steps
  for (let i = 0; i < 4; i++) {
    addBox(g, 23 - i * 1.2, 0.18, 1.1, M.concrete, 0, 0.09 + (3 - i) * 0.18, halfD + 6.9 - i * 0.8, { tile: 2.4 });
  }
  // glass doors
  addBox(g, 5.4, 3.8, 0.16, M.glassBlue, 0, 2.2, halfD + 0.08, { cast: false });
  addBox(g, 0.16, 3.8, 0.2, M.metalDark, 0, 2.2, halfD + 0.14, { cast: false });

  addWindowGrid(g, world, {
    frontZ: halfD,
    width: s.w - 12,
    height: s.h,
    stories: s.stories,
    cols: 8,
    baseY: 0.45,
    floorH,
    litMod: 3,
  });
  for (const sx of [-1, 1]) {
    for (let f = 0; f < s.stories; f++) {
      for (const wx of [-6, 0, 6]) {
        addBox(g, 1.2, 1.8, 0.14, (f + Math.abs(wx)) % 3 === 0 ? M.windowGlow : M.windowDim, sx * halfW + sx * 0.03, 0.45 + f * floorH + floorH * 0.56, wx, {
          cast: false,
          receive: false,
        }).rotation.y = Math.PI / 2;
      }
    }
  }

  const sign = makeSignMesh({
    text: 'ADMIN & LIBRARY',
    sub: 'ADMINISTRATION · CENTRAL LIBRARY · EXAM CELL',
    bg: '#20160f',
    color: '#f8ecd4',
    border: '#d9a441',
    width: 17,
    height: 1.9,
    radius: 8,
  });
  sign.position.set(0, 10.9, halfD + 0.75);
  g.add(sign);

  // glass reading-room wing
  addBox(g, 9, 4.4, 0.3, M.glassBlue, halfW + 1.2, 2.9, halfD - 0.2, { cast: false, receive: false });

  return g;
}

function buildAuditorium(world) {
  const s = LAYOUT.se.auditorium;
  const g = new THREE.Group();
  g.position.set(s.x, 0, s.z);
  world.scene.add(g);
  const halfW = s.w / 2;
  const halfD = s.d / 2;

  addBox(g, s.w + 1.4, 0.9, s.d + 1.4, M.concreteDark, 0, 0.45, 0, { tile: 2.8 });
  const body = addBox(g, s.w, s.h, s.d, M.brick, 0, s.h / 2 + 0.45, 0, { tile: 2.4 });
  markOccluder(world, body);
  boxCollider(world, s.x, s.z, s.w, s.d, { tag: 'auditorium' });

  addBox(g, s.w + 2.4, 0.6, s.d + 2.4, M.concrete, 0, s.h + 0.8, 0, { tile: 3.2 });
  addBox(g, s.w + 2.8, 0.24, s.d + 2.8, M.roof, 0, s.h + 1.22, 0);

  // tall dramatic fins
  for (let i = 0; i < 11; i++) {
    const fx = -halfW + 1.6 + (i * (s.w - 3.2)) / 10;
    const fh = s.h - 1.0 + (i % 2 === 0 ? 1.2 : 0);
    addBox(g, 0.95, fh, 0.9, M.brick, fx, 0.45 + fh / 2, halfD + 0.35, { tile: 2.2 });
  }
  // warm tall lobby glazing
  addBox(g, 10, 6.2, 0.16, M.windowGlow, 0, 3.5, halfD + 0.08, { cast: false, receive: false });
  for (const gx of [-3.2, 0, 3.2]) {
    addBox(g, 0.22, 6.2, 0.22, M.metalDark, gx, 3.5, halfD + 0.16, { cast: false });
  }
  // cantilevered canopy
  addBox(g, 16, 0.42, 5.2, M.concrete, 0, 7.4, halfD + 2.3, { tile: 3 });
  addBox(g, 16.6, 0.2, 5.6, M.metalDark, 0, 7.66, halfD + 2.3);
  for (const cx of [-6.6, 6.6]) {
    addBox(g, 0.55, 7.2, 0.55, M.concrete, cx, 3.6, halfD + 4.4);
    boxCollider(world, s.x + cx, s.z + halfD + 4.4, 0.55, 0.55, { tag: 'column' });
  }
  addBox(g, 14, 0.16, 7, M.concrete, 0, 0.14, halfD + 2.8, { tile: 2.6, cast: false });

  const sign = makeSignMesh({
    text: 'AUDITORIUM',
    sub: 'SEMINAR HALL · CULTURAL CENTRE',
    bg: '#131a22',
    color: '#f8ecd4',
    border: '#d9a441',
    width: 15,
    height: 1.8,
    radius: 8,
  });
  sign.position.set(0, s.h - 1.9, halfD + 1.0);
  g.add(sign);

  return g;
}

function buildMainGate(world) {
  const gate = LAYOUT.mainGate;
  const g = new THREE.Group();
  g.position.set(gate.x, 0, gate.z);
  world.scene.add(g);

  const opening = gate.opening;
  const pierX = opening / 2 + 1.1; // 7.1

  // brick piers
  for (const s of [-1, 1]) {
    const pier = addBox(g, 2.2, 6.2, 2.4, M.brick, s * pierX, 3.1, 0, { tile: 2.2 });
    markOccluder(world, pier);
    addBox(g, 2.7, 0.4, 2.9, M.concrete, s * pierX, 6.4, 0, { cast: true });
    addBox(g, 2.5, 0.6, 2.7, M.concreteDark, s * pierX, 0.3, 0);
    boxCollider(world, gate.x + s * pierX, gate.z, 2.2, 2.4, { tag: 'gate-pier' });
  }
  // overhead arch beam
  const beam = addBox(g, opening + 3.2, 1.9, 2.2, M.brick, 0, 6.15, 0, { tile: 2.2 });
  markOccluder(world, beam);
  addBox(g, opening + 4.0, 0.28, 2.7, M.concrete, 0, 7.22, 0, { tile: 2.6 });
  // "IN" boards both sides
  addDoubleSign(
    g,
    { text: 'IN', bg: '#f2ebdc', color: '#7c2f1f', border: '#7c2f1f', width: 4.2, height: 1.5, radius: 4 },
    0,
    6.2,
    1.16,
    0,
    -1.16
  );

  // glass guard cabin (left of gate, inside)
  const cabin = new THREE.Group();
  cabin.position.set(-pierX - 3.4, 0, 0.4);
  g.add(cabin);
  addBox(cabin, 4.2, 0.35, 3.6, M.concreteDark, 0, 0.18, 0);
  addBox(cabin, 3.8, 2.9, 3.2, M.glassBlue, 0, 1.8, 0, { cast: false, receive: false });
  for (const cx of [-1.85, 1.85]) {
    for (const cz of [-1.55, 1.55]) {
      addBox(cabin, 0.16, 2.9, 0.16, M.metalDark, cx, 1.8, cz);
    }
  }
  addBox(cabin, 4.8, 0.28, 4.2, M.concrete, 0, 3.4, 0, { tile: 2.4 });
  addBox(cabin, 4.4, 0.16, 3.8, M.roof, 0, 3.62, 0);
  addBox(cabin, 1.4, 0.12, 0.5, M.lampGlow, 0, 3.18, 0, { cast: false });
  boxCollider(world, gate.x - pierX - 3.4, gate.z + 0.4, 4.2, 3.6, { tag: 'guard-cabin' });

  // green sliding gate (part-open, bars)
  for (const s of [-1, 1]) {
    const panel = new THREE.Group();
    const px = s * 4.1;
    panel.position.set(px, 0, -0.3);
    g.add(panel);
    addBox(panel, 4.3, 0.12, 0.12, M.green, 0, 2.5, 0);
    addBox(panel, 4.3, 0.12, 0.12, M.green, 0, 0.35, 0);
    addBox(panel, 4.3, 0.1, 0.1, M.green, 0, 1.45, 0);
    for (let i = -6; i <= 6; i++) {
      addBox(panel, 0.07, 2.25, 0.07, M.green, i * 0.33, 1.4, 0, { cast: false });
    }
    addBox(panel, 0.16, 2.6, 0.16, M.greenDark, -2.15, 1.35, 0);
    addBox(panel, 0.16, 2.6, 0.16, M.greenDark, 2.15, 1.35, 0);
    boxCollider(world, gate.x + px, gate.z - 0.3, 4.3, 0.4, { tag: 'sliding-gate' });
    markOccluder(world, panel, false);
  }

  // yellow / red barricades labelled IIT BHAUTI
  for (const s of [-1, 1]) {
    const bar = new THREE.Group();
    bar.position.set(s * 4.3, 0, -4.6);
    bar.rotation.y = s * 0.07;
    g.add(bar);
    addBox(bar, 3.6, 0.14, 0.14, M.yellow, 0, 1.05, 0);
    addBox(bar, 3.6, 0.14, 0.14, M.yellow, 0, 0.42, 0);
    for (const lx of [-1.7, 1.7]) {
      addBox(bar, 0.14, 1.35, 0.14, M.yellow, lx, 0.68, 0);
      addBox(bar, 0.14, 0.14, 0.9, M.yellow, lx, 0.07, 0);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 10), M.black);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(lx, 0.12, 0.35);
      bar.add(wheel);
    }
    addDoubleSign(
      bar,
      { text: 'IIT BHAUTI', bg: '#7e1f1c', color: '#fff6e6', border: '#f2f2f2', width: 3.2, height: 0.72, radius: 4 },
      0,
      0.75,
      0.0,
      0
    );
    boxCollider(world, gate.x + s * 4.3, gate.z - 4.6, 3.6, 0.9, { tag: 'barricade' });
  }

  // Gate head board on the right pier
  addDoubleSign(
    g,
    { text: 'IIT BHAUTI', bg: '#1a1c22', color: '#f6e7c8', border: '#d9a441', width: 4.4, height: 1.0, radius: 6 },
    pierX + 0.0,
    8.2,
    1.28,
    0,
    -1.28
  );
  addBox(g, 0.25, 2.6, 0.25, M.metalDark, pierX, 7.0, 0, { cast: true, receive: false });

  // approach gate plaza paving
  addBox(world.scene, 22, 0.1, 10, M.concrete, gate.x, 0.05, gate.z - 2.5, { tile: 3, cast: false });

  return g;
}

export function buildBuildings(world) {
  for (const h of LAYOUT.boysHostels) buildHostel(world, h, 'boys');
  for (const h of LAYOUT.girlsHostels) buildHostel(world, h, 'girls');
  buildAdmin(world);
  buildAcademic(world);
  buildAuditorium(world);
  buildMainGate(world);
}
