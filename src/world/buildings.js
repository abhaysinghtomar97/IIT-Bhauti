import * as THREE from 'three';
import { LAYOUT } from './layout.js';
import { M, addBox, flatMat } from './materials.js';
import { addCollider, boxCollider, markOccluder } from './helpers.js';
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
  const accessible = wing === 'girls' || h.room;

  if (accessible) {
    // Raised perimeter plinth leaves the ground-floor lobby open.
    addBox(g, H.width + 0.5, 0.7, 0.5, M.concreteDark, 0, 0.35, halfD, { tile: 2.6 });
    addBox(g, H.width + 0.5, 0.7, 0.5, M.concreteDark, 0, 0.35, -halfD, { tile: 2.6 });
    for (const side of [-1, 1]) {
      addBox(g, 0.5, 0.7, H.depth, M.concreteDark, side * halfW, 0.35, 0, { tile: 2.6 });
    }
  } else {
    addBox(g, H.width + 0.5, 0.7, H.depth + 0.5, M.concreteDark, 0, 0.35, 0, { tile: 2.6 });
  }
  // main body
  const body = addBox(g, H.width, totalH, H.depth, M.brick, 0, totalH / 2 + 0.3, 0, { tile: 2.3 });
  markOccluder(world, body);
  if (accessible) {
    const wallThickness = 0.5;
    const frontZ = h.z + halfD;
    const backZ = h.z - halfD;
    addCollider(world, h.x - halfW, h.x - halfW + wallThickness, h.z - halfD, h.z + halfD, { tag: 'hostel-wall', wing });
    addCollider(world, h.x + halfW - wallThickness, h.x + halfW, h.z - halfD, h.z + halfD, { tag: 'hostel-wall', wing });
    addCollider(world, h.x - halfW, h.x + halfW, backZ - wallThickness, backZ, { tag: 'hostel-wall', wing });
    const entryWidth = 3.2;
    const frontSegment = (H.width - entryWidth) / 2;
    for (const side of [-1, 1]) {
      const cx = h.x + side * (entryWidth / 2 + frontSegment / 2);
      addCollider(world, cx - frontSegment / 2, cx + frontSegment / 2, frontZ - wallThickness, frontZ, { tag: 'hostel-wall', wing });
    }
    const hostel = { data: h, wing, group: g, entryX: h.x, entryZ: frontZ - 0.18 };
    world.hostelBuildings.push(hostel);
  } else {
    boxCollider(world, h.x, h.z, H.width, H.depth, { tag: 'hostel', wing });
  }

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
  // Glass entrance frame; the moving door is installed with the interior.
  addBox(g, 0.12, 2.75, 0.18, M.metalDark, -1.6, 1.68, halfD + 0.1, { cast: false });
  addBox(g, 0.12, 2.75, 0.18, M.metalDark, 1.6, 1.68, halfD + 0.1, { cast: false });
  addBox(g, 3.32, 0.14, 0.18, M.metalDark, 0, 3.08, halfD + 0.1, { cast: false });
  if (!accessible) {
    addBox(g, 2.5, 2.75, 0.14, M.glassBlue, 0, 1.68, halfD + 0.06, { cast: false, receive: false });
  }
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
  const { frontZ, width, stories, cols, baseY = 0.4, floorH, litMod = 3, pointed = false } = opts;
  const spacing = width / (cols + 1);
  const archShape = new THREE.Shape();
  archShape.moveTo(-0.625, 0);
  archShape.lineTo(0.625, 0);
  archShape.lineTo(0, 0.62);
  archShape.closePath();
  const archGeometry = pointed ? new THREE.ShapeGeometry(archShape) : null;
  for (let f = 0; f < stories; f++) {
    const wy = baseY + f * floorH + floorH * 0.56;
    for (let c = 1; c <= cols; c++) {
      const wx = -width / 2 + spacing * c;
      const lit = (f * 2 + c) % litMod === 0;
      const glass = lit ? M.windowGlow : M.windowDim;
      addBox(g, 1.25, 1.8, 0.14, lit ? M.windowGlow : M.windowDim, wx, wy, frontZ + 0.03, {
        cast: false,
        receive: false,
      });
      if (archGeometry) {
        const arch = new THREE.Mesh(archGeometry, glass);
        arch.position.set(wx, wy + 0.9, frontZ + 0.105);
        g.add(arch);
      }
    }
  }
}

function buildAcademic(world, s, innerLabel = 'G BLOCK', rearLabel = 'AA BLOCK') {
  const g = new THREE.Group();
  g.position.set(s.x, 0, s.z);
  g.rotation.y = s.rotY || 0;
  world.scene.add(g);
  const halfW = s.w / 2;
  const halfD = s.d / 2;

  addBox(g, s.w + 1, 0.8, s.d + 1, M.concreteDark, 0, 0.4, 0, { tile: 2.6 });
  const body = addBox(g, s.w, s.h, s.d, M.brick, 0, s.h / 2 + 0.4, 0, { tile: 2.4 });
  markOccluder(world, body);
  const c = Math.abs(Math.cos(g.rotation.y));
  const sn = Math.abs(Math.sin(g.rotation.y));
  boxCollider(world, s.x, s.z, s.w * c + s.d * sn, s.d * c + s.w * sn, { tag: 'academic' });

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
    pointed: true,
  });

  // Folded-plate roof panels and solar arrays sized to each block footprint.
  const roofPanelCount = Math.max(3, Math.floor(s.w / 4.5));
  const roofPanelWidth = (s.w + 2.2) / roofPanelCount;
  for (let i = 0; i < roofPanelCount; i++) {
    const x = -halfW - 1.1 + roofPanelWidth * (i + 0.5);
    addBox(g, roofPanelWidth + 0.2, 0.18, s.d + 2.2, M.concrete, x, s.h + 1.17 + (i % 2) * 0.22, 0, {
      rotZ: i % 2 ? -0.14 : 0.14,
      cast: true,
    });
  }
  const solarCount = Math.max(2, Math.floor((s.w - 2) / 6));
  const solarStep = (s.w - 4) / solarCount;
  for (let i = 0; i < solarCount; i++) {
    const x = -halfW + 2 + solarStep * (i + 0.5);
    addBox(g, Math.min(3.8, solarStep - 0.8), 0.14, Math.min(4.2, s.d - 3), M.sunPanel, x, s.h + 1.52, -1.2, {
      rotX: -0.22,
      cast: false,
    });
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
    text: innerLabel,
    sub: 'LECTURE HALLS · LABS · SEMINAR ROOMS',
    bg: '#1a2430',
    color: '#f7eedb',
    border: '#d9a441',
    width: Math.min(17, s.w - 2),
    height: 1.9,
    radius: 8,
  });
  sign.position.set(0, s.h - 1.6, halfD + 0.72);
  g.add(sign);
  const rearSign = makeSignMesh({
    text: rearLabel,
    sub: 'ACADEMIC BUILDING',
    bg: '#1a2430',
    color: '#f7eedb',
    border: '#d9a441',
    width: Math.min(17, s.w - 2),
    height: 1.9,
    radius: 8,
  });
  rearSign.position.set(0, s.h - 1.6, -halfD - 0.72);
  rearSign.rotation.y = Math.PI;
  g.add(rearSign);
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

  // Tall brick fins frame the recessed windows and the glass ribbon.
  for (const fx of [-13, -9, -5, 5, 9, 13]) {
    addBox(g, 0.72, s.h - 0.7, 0.72, M.brick, fx, s.h / 2 + 0.45, halfD + 0.2, { tile: 2.2 });
  }
  for (const fx of [-13.1, -10.8, 10.8, 13.1]) {
    addBox(g, 0.62, 1.9, 0.12, M.windowDim, fx, 1.75, halfD + 0.12, { cast: false, receive: false });
  }

  // Cantilevered glass band wraps the upper story on all four sides.
  const glassY = s.h - 1.9;
  const glassHeight = 2.35;
  const glassFrontZ = halfD + 0.52;
  addBox(g, s.w + 1.4, glassHeight, 0.24, M.glassBlue, 0, glassY, glassFrontZ, { cast: false, receive: false });
  addBox(g, s.w + 1.4, glassHeight, 0.24, M.glassBlue, 0, glassY, -glassFrontZ, { cast: false, receive: false });
  for (const sx of [-1, 1]) {
    addBox(g, 0.24, glassHeight, s.d + 1.4, M.glassBlue, sx * (halfW + 0.52), glassY, 0, {
      cast: false,
      receive: false,
    });
  }
  addBox(g, s.w + 2.2, 0.32, s.d + 2.2, M.concrete, 0, s.h + 0.76, 0, { tile: 3 });

  // Cream jaali crown parapet, with open grid cells along every roof edge.
  const crownY = s.h + 1.64;
  const crownZ = halfD + 0.24;
  for (const side of [-1, 1]) {
    addBox(g, s.w + 1.4, 0.12, 0.14, M.plaster, 0, crownY - 0.65, side * crownZ);
    addBox(g, s.w + 1.4, 0.12, 0.14, M.plaster, 0, crownY + 0.65, side * crownZ);
    for (let x = -halfW - 0.5; x <= halfW + 0.5; x += 1.35) {
      addBox(g, 0.12, 1.3, 0.14, M.plaster, x, crownY, side * crownZ);
    }
    for (let x = -halfW; x < halfW; x += 2.7) {
      addBox(g, 1.9, 0.1, 0.14, M.plaster, x + 1.35, crownY, side * crownZ, {
        rotZ: Math.PI / 4,
      });
    }
    addBox(g, 0.14, 0.12, s.d + 1.4, M.plaster, side * (halfW + 0.24), crownY - 0.65, 0);
    addBox(g, 0.14, 0.12, s.d + 1.4, M.plaster, side * (halfW + 0.24), crownY + 0.65, 0);
    for (let z = -halfD - 0.5; z <= halfD + 0.5; z += 1.35) {
      addBox(g, 0.14, 1.3, 0.12, M.plaster, side * (halfW + 0.24), crownY, z);
    }
  }

  const sign = makeSignMesh({
    text: 'MAIN BUILDING · ADMIN',
    sub: 'ADMINISTRATION · CENTRAL LIBRARY · EXAM CELL',
    bg: '#20160f',
    color: '#f8ecd4',
    border: '#d9a441',
    width: Math.min(26, s.w - 2),
    height: 1.9,
    radius: 8,
  });
  sign.position.set(0, 10.9, halfD + 0.75);
  g.add(sign);

  // glass reading-room wing
  addBox(g, 9, 4.4, 0.3, M.glassBlue, halfW + 1.2, 2.9, halfD - 0.2, { cast: false, receive: false });

  return g;
}

function buildRangManch(world) {
  const s = LAYOUT.se.rangManch;
  const g = new THREE.Group();
  g.position.set(s.x, 0, s.z);
  world.scene.add(g);
  const frontZ = s.d / 2;
  const wingHalfW = s.w / 2;

  addBox(g, s.w + 1, 0.6, s.d + 0.6, M.concreteDark, 0, 0.3, 0, { tile: 2.4 });
  const body = addBox(g, s.w, 7.2, s.d, M.brick, 0, 4.2, 0, { tile: 2.3 });
  markOccluder(world, body);
  addBox(g, s.w + 1.8, 0.32, s.d + 1.6, M.concrete, 0, 7.82, 0, { tile: 2.8 });

  // Deep, dark-framed double-height lobby glazing behind the entrance pillars.
  addBox(g, 18, 5.8, 0.16, M.glassBlue, 0, 3.65, frontZ + 0.12, { cast: false, receive: false });
  for (const x of [-8, -4, 0, 4, 8]) {
    addBox(g, 0.13, 5.8, 0.22, M.metalDark, x, 3.65, frontZ + 0.2, { cast: false });
  }
  for (const y of [0.8, 3.3, 6.5]) {
    addBox(g, 18, 0.14, 0.22, M.metalDark, 0, y, frontZ + 0.2, { cast: false });
  }

  // Red-brick piers and angled concrete brackets carry the three entrance bays.
  const pillarXs = [-12, -4, 4, 12];
  for (const x of pillarXs) {
    addBox(g, 1.35, 7.1, 1.15, M.brick, x, 3.85, frontZ + 0.9, { tile: 2 });
    for (const side of [-1, 1]) {
      addBox(g, 1.8, 0.32, 1.35, M.concrete, x + side * 0.8, 7.25, frontZ + 0.9, {
        rotZ: side * -0.38,
      });
    }
  }

  // Three broad folded-plate gables form the projecting central canopy.
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-4.15, 0);
  gableShape.lineTo(4.15, 0);
  gableShape.lineTo(0, 1.45);
  gableShape.closePath();
  const gableFace = new THREE.ShapeGeometry(gableShape);
  for (const centerX of [-8, 0, 8]) {
    addBox(g, 4.7, 0.34, 9.5, M.concrete, centerX - 2.05, 7.78, frontZ + 1.55, {
      rotZ: 0.34,
      cast: true,
    });
    addBox(g, 4.7, 0.34, 9.5, M.concrete, centerX + 2.05, 7.78, frontZ + 1.55, {
      rotZ: -0.34,
      cast: true,
    });
    const face = new THREE.Mesh(gableFace, M.concrete);
    face.position.set(centerX, 6.95, frontZ + 6.2);
    g.add(face);
  }

  // Open concrete pergolas continue the eaves on both flanks.
  for (const side of [-1, 1]) {
    const wingCenter = side * (12 + (wingHalfW - 12) / 2);
    addBox(g, wingHalfW - 12, 0.28, 0.35, M.concrete, wingCenter, 7.15, frontZ + 1.5);
    for (let x = 13; x <= wingHalfW - 0.4; x += 0.9) {
      addBox(g, 0.18, 0.18, 6.2, M.concrete, side * x, 7.2, frontZ + 1.4);
    }
    addBox(g, 0.9, 6.8, 0.9, M.brick, side * (wingHalfW - 1), 3.7, frontZ + 0.6, { tile: 2 });

    // Upper pointed-arch windows and dark rectangular ground-floor glazing.
    for (const x of [side * 15, side * 18]) {
      addBox(g, 1.7, 1.6, 0.14, M.windowDim, x, 1.75, frontZ + 0.1, { cast: false });
      addBox(g, 1.7, 2.0, 0.14, M.windowDim, x, 4.55, frontZ + 0.1, { cast: false });
      const archShape = new THREE.Shape();
      archShape.moveTo(-0.85, 0);
      archShape.lineTo(0.85, 0);
      archShape.lineTo(0, 0.8);
      archShape.closePath();
      const arch = new THREE.Mesh(new THREE.ShapeGeometry(archShape), M.windowDim);
      arch.position.set(x, 5.55, frontZ + 0.18);
      g.add(arch);
    }
  }

  const sign = makeSignMesh({
    text: 'RANG MANCH',
    bg: '#241712',
    color: '#f6e7c8',
    border: '#d9a441',
    width: 9,
    height: 0.72,
    radius: 6,
  });
  sign.position.set(0, 6.45, frontZ + 0.28);
  g.add(sign);

  // Six wide terracotta steps, side hedges, and accessible ramps lead to the lobby.
  const stepCount = 6;
  const stepDepth = 0.9;
  const stepWidth = 52;
  const stepHeight = 0.14;
  const terracotta = flatMat(0xa34b39, 0.88);
  for (let i = 0; i < stepCount; i++) {
    const height = (i + 1) * stepHeight;
    const z = frontZ + (stepCount - i - 0.5) * stepDepth;
    addBox(g, stepWidth, height, stepDepth, terracotta, 0, height / 2, z, { tile: 2.2 });
  }
  addBox(g, stepWidth, 0.16, 1.0, M.concrete, 0, stepCount * stepHeight, frontZ + 0.35, { tile: 2.4 });

  const hedgeMat = flatMat(0x356b38, 0.9);
  for (const side of [-1, 1]) {
    addBox(g, 0.72, 0.5, stepCount * stepDepth, hedgeMat, side * (stepWidth / 2 + 0.8), 0.25, frontZ + (stepCount * stepDepth) / 2, { tile: 1.4 });
    addBox(g, 0.16, 0.2, stepCount * stepDepth, M.concrete, side * (stepWidth / 2 + 1.25), 0.1, frontZ + (stepCount * stepDepth) / 2);
    addBox(
      g,
      4.0,
      0.16,
      stepCount * stepDepth,
      M.concrete,
      side * (stepWidth / 2 + 3.2),
      stepCount * stepHeight / 2,
      frontZ + (stepCount * stepDepth) / 2,
      { rotX: 0.14, cast: false }
    );
    addBox(g, 0.3, 0.25, 1.0, hedgeMat, side * (stepWidth / 2 + 0.8), 0.12, frontZ + 0.3);
  }
  for (const x of [-22, 22]) {
    addBox(g, 2.4, 0.52, 0.8, M.concreteDark, x, 1.1, frontZ + 0.55, { tile: 1.6 });
    addBox(g, 2.2, 0.12, 0.65, hedgeMat, x, 1.39, frontZ + 0.55, { cast: false });
    for (const offset of [-0.65, 0, 0.65]) {
      const flower = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), flatMat(0xe34775, 0.75));
      flower.position.set(x + offset, 1.66, frontZ + 0.55);
      flower.castShadow = true;
      g.add(flower);
    }
  }

  boxCollider(world, s.x, s.z, s.w, s.d, { tag: 'rang-manch' });
}

function buildTownHall(world) {
  const s = LAYOUT.se.townHall;
  const g = new THREE.Group();
  g.position.set(s.x, 0, s.z);
  world.scene.add(g);
  addBox(g, s.w + 1, 0.6, s.d + 1, M.concreteDark, 0, 0.3, 0, { tile: 2 });
  const body = addBox(g, s.w, s.h, s.d, M.brick, 0, s.h / 2 + 0.3, 0, { tile: 2 });
  markOccluder(world, body);
  addBox(g, s.w + 1.2, 0.45, s.d + 1.2, M.concrete, 0, s.h + 0.55, 0, { tile: 2.5 });
  const sign = makeSignMesh({
    text: 'TOWN HALL',
    sub: 'CAMPUS ASSEMBLY · EVENTS',
    bg: '#241712',
    color: '#f6e7c8',
    border: '#d9a441',
    width: 13,
    height: 1.4,
    radius: 6,
  });
  sign.position.set(0, s.h - 0.8, s.d / 2 + 0.12);
  g.add(sign);
  boxCollider(world, s.x, s.z, s.w, s.d, { tag: 'town-hall' });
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
  // Traffic entering from the left uses the IN lane; the right lane is OUT.
  addDoubleSign(
    g,
    { text: 'IN', bg: '#f2ebdc', color: '#7c2f1f', border: '#7c2f1f', width: 3.4, height: 1.5, radius: 4 },
    -4.1,
    6.2,
    1.16,
    0,
    -1.16
  );
  addDoubleSign(
    g,
    { text: 'OUT', bg: '#f2ebdc', color: '#7c2f1f', border: '#7c2f1f', width: 3.4, height: 1.5, radius: 4 },
    4.1,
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
    addBox(panel, 6.2, 0.12, 0.12, M.green, 0, 2.5, 0);
    addBox(panel, 6.2, 0.12, 0.12, M.green, 0, 0.35, 0);
    addBox(panel, 6.2, 0.1, 0.1, M.green, 0, 1.45, 0);
    for (let i = -6; i <= 6; i++) {
      addBox(panel, 0.07, 2.25, 0.07, M.green, i * 0.33, 1.4, 0, { cast: false });
    }
    addBox(panel, 0.16, 2.6, 0.16, M.greenDark, -3.1, 1.35, 0);
    addBox(panel, 0.16, 2.6, 0.16, M.greenDark, 3.1, 1.35, 0);
    boxCollider(world, gate.x + px, gate.z - 0.3, 6.2, 0.4, { tag: 'sliding-gate' });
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

function addCoveredCorridor(world, start, end, width = 3.2) {
  const dx = end[0] - start[0];
  const dz = end[1] - start[1];
  const length = Math.hypot(dx, dz);
  const corridor = new THREE.Group();
  corridor.position.set((start[0] + end[0]) / 2, 0, (start[1] + end[1]) / 2);
  corridor.rotation.y = Math.atan2(dx, dz);
  world.scene.add(corridor);

  addBox(corridor, width, 0.1, length, M.sidewalk, 0, 0.05, 0, { tile: 2.4, cast: false });
  addBox(corridor, width + 0.45, 0.2, length + 0.3, M.concrete, 0, 3.65, 0, { tile: 2.8 });
  const postSpacing = 7;
  for (let z = -length / 2; z <= length / 2; z += postSpacing) {
    for (const side of [-1, 1]) {
      addBox(corridor, 0.18, 3.55, 0.18, M.concrete, side * (width / 2 - 0.12), 1.82, z);
    }
  }
}

export function buildBuildings(world) {
  for (const h of LAYOUT.boysHostels) buildHostel(world, h, 'boys');
  for (const h of LAYOUT.girlsHostels) buildHostel(world, h, 'girls');
  buildAdmin(world);
  buildAcademic(world, LAYOUT.se.psitTower, 'IIT BHAUTI TOWER', 'IIT BHAUTI TOWER');
  buildTownHall(world);
  for (const block of LAYOUT.se.academicBlocks) {
    buildAcademic(world, block, block.name, block.rearName || block.name);
  }
  buildRangManch(world);
  buildMainGate(world);

  // Open-sided covered walk route between G, H, Admin, and J.
  addCoveredCorridor(world, [-145, 30.5], [-130, 51]);
  addCoveredCorridor(world, [-130, 51], [50, 51]);
  addCoveredCorridor(world, [36, 29.5], [36, 51]);
  addCoveredCorridor(world, [-43, 49.5], [-43, 51], 2.6);
  addCoveredCorridor(world, [50, 51], [50, 53], 2.6);
  addCoveredCorridor(world, [50, 53], [75, 53], 2.6);
  addCoveredCorridor(world, [75, 30.5], [75, 53]);
}
