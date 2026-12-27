import * as THREE from 'three';
import { LAYOUT } from './layout.js';
import { M, addBox, addPlane, flatMat } from './materials.js';
import { boxCollider, addCollider, mulberry32, markOccluder } from './helpers.js';
import { makeCourtTexture, makeSignMesh } from '../signage.js';

function addPath(world, x, zFrom, zTo, width = 2.6) {
  const len = Math.abs(zTo - zFrom);
  const z = (zFrom + zTo) / 2;
  addBox(world.scene, width, 0.09, len, M.sidewalk, x, 0.045, z, { tile: 2.2, cast: false });
}

function addCurfewBarrier(world, config) {
  const { scene } = world;
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(config.x, 2.1, 0);
    arm.rotation.x = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    scene.add(arm);
    addBox(arm, 0.16, 0.16, 7, M.yellow, 0, 0, side * 3.5);
    for (let z = 1; z < 7; z += 2) {
      addBox(arm, 0.19, 0.19, 0.9, z % 4 === 1 ? M.red : M.white, 0, 0, side * z);
    }
    arms.push({ group: arm, raisedRotation: arm.rotation.x });
  }
  const post = addBox(scene, 0.65, 2.1, 0.65, M.concreteDark, config.x, 1.05, 0, { cast: true });
  post.name = 'curfew-barrier-post';
  const sign = makeSignMesh({
    text: config.name,
    bg: '#7e1f1c',
    color: '#fff6e6',
    border: '#f2f2f2',
    width: 5.2,
    height: 0.72,
    radius: 4,
  });
  sign.position.set(config.x, 3.2, 0);
  scene.add(sign);
  const collider = boxCollider(world, config.x, LAYOUT.road.z, 0.45, LAYOUT.road.halfWidth * 2, {
    tag: 'curfew-barrier',
    enabled: false,
  });
  world.barriers.push({ arms, collider });
}

function makeTree(world, x, z, scale, rng, variant = 0, collide = true) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  const trunkH = 3.4 * scale;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * scale, 0.34 * scale, trunkH, 7), M.bark);
  trunk.position.y = trunkH / 2;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  const leafMats = [M.leafMid, M.leafDark, M.leafLight, M.leafMid];
  const clusters = 4;
  for (let i = 0; i < clusters; i++) {
    const geo = i === 0 ? new THREE.IcosahedronGeometry(1.85 * scale, 1) : new THREE.IcosahedronGeometry((1.15 + rng() * 0.55) * scale, 1);
    const leaf = new THREE.Mesh(geo, leafMats[(i + variant) % leafMats.length]);
    const ang = (i / clusters) * Math.PI * 2 + rng();
    const rad = i === 0 ? 0 : (0.8 + rng() * 0.7) * scale;
    leaf.position.set(Math.cos(ang) * rad, trunkH + (0.5 + rng() * 0.7) * scale, Math.sin(ang) * rad);
    leaf.scale.y = 0.82 + rng() * 0.2;
    leaf.rotation.set(rng() * 2, rng() * 3, rng() * 2);
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    group.add(leaf);
  }
  world.scene.add(group);
  if (collide) boxCollider(world, x, z, 0.7, 0.7, { tag: 'tree' });
  return group;
}

function makeBush(world, x, z, rng, scale = 1) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  const n = 4;
  for (let i = 0; i < n; i++) {
    const geo = new THREE.IcosahedronGeometry((0.72 + rng() * 0.35) * scale, 1);
    const m = new THREE.Mesh(geo, i % 2 ? M.leafDark : M.leafMid);
    const a = rng() * Math.PI * 2;
    const r = i === 0 ? 0 : (0.45 + rng() * 0.4) * scale;
    m.position.set(Math.cos(a) * r, (0.5 + rng() * 0.25) * scale, Math.sin(a) * r * 0.8);
    m.scale.set(1.15, 0.82, 1.15);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }
  world.scene.add(group);
  world.hideSpots.push({ x, z, r: 2.7 * scale });
  return group;
}

function makeStreetlight(world, x, z, towardRoad, withLight) {
  const g = new THREE.Group();
  const side = towardRoad; // +1 if lamp arm extends toward +z
  const poleMat = M.metalDark;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.7, 10), M.concreteDark);
  base.position.y = 0.35;
  base.castShadow = true;
  g.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.15, 7.2, 10), poleMat);
  pole.position.y = 3.9;
  pole.castShadow = true;
  g.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 2.7), poleMat);
  arm.position.set(0, 7.35, side * 1.3);
  arm.rotation.x = side * -0.07;
  arm.castShadow = true;
  g.add(arm);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 1.0), M.metal);
  head.position.set(0, 7.2, side * 2.65);
  head.castShadow = true;
  g.add(head);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.07, 0.82), M.lampGlow);
  lamp.position.set(0, 7.1, side * 2.65);
  g.add(lamp);
  g.position.set(x, 0, z);
  world.scene.add(g);
  boxCollider(world, x, z, 0.5, 0.5, { tag: 'pole' });
  if (withLight) {
    const light = new THREE.PointLight(0xffb765, 0, 34, 1.7);
    light.position.set(x, 6.7, z + side * 2.6);
    world.scene.add(light);
    world.streetLights.push({ light, intensity: 85 });
  }
}

function buildSky(world) {
  const loader = new THREE.TextureLoader();
  const goldenTex = loader.load('/sky/golden.webp');
  goldenTex.colorSpace = THREE.SRGBColorSpace;
  goldenTex.wrapS = THREE.RepeatWrapping;
  const dayTex = loader.load('/sky/day.webp');
  dayTex.colorSpace = THREE.SRGBColorSpace;
  dayTex.wrapS = THREE.RepeatWrapping;

  // Night sky canvas (deep blue gradient + stars + faint moon glow)
  const nc = document.createElement('canvas');
  nc.width = 2048;
  nc.height = 512;
  const ctx = nc.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#040814');
  grad.addColorStop(0.55, '#0b1430');
  grad.addColorStop(0.82, '#1a2748');
  grad.addColorStop(1, '#3a3a52');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2048, 512);
  const rng = mulberry32(77);
  for (let i = 0; i < 650; i++) {
    const x = rng() * 2048;
    const y = rng() * 330;
    const r = rng() * 1.3 + 0.25;
    ctx.fillStyle = `rgba(${220 + rng() * 35},${225 + rng() * 30},255,${0.35 + rng() * 0.6})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // city glow on horizon
  const glow = ctx.createLinearGradient(0, 350, 0, 512);
  glow.addColorStop(0, 'rgba(255,150,80,0)');
  glow.addColorStop(1, 'rgba(255,140,80,0.22)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 350, 2048, 162);
  const nightTex = new THREE.CanvasTexture(nc);
  nightTex.colorSpace = THREE.SRGBColorSpace;
  nightTex.wrapS = THREE.RepeatWrapping;

  // A sphere keeps the horizon and zenith tied to the camera in every direction.
  // It also avoids the visible top/bottom edges caused by an open sky cylinder.
  const geo = new THREE.SphereGeometry(700, 64, 32);
  const mkMat = (map, opacity) =>
    new THREE.MeshBasicMaterial({
      map,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
      depthTest: true,
      transparent: true,
      opacity,
      toneMapped: false,
    });

  const golden = new THREE.Mesh(geo, mkMat(goldenTex, 1));
  golden.position.set(0, 185, 0);
  golden.renderOrder = -102;
  golden.frustumCulled = false;
  world.scene.add(golden);

  const day = new THREE.Mesh(geo, mkMat(dayTex, 0));
  day.position.set(0, 185, 0);
  day.renderOrder = -101;
  day.frustumCulled = false;
  world.scene.add(day);

  const night = new THREE.Mesh(geo, mkMat(nightTex, 0));
  night.position.set(0, 185, 0);
  night.renderOrder = -100;
  night.frustumCulled = false;
  world.scene.add(night);

  world.sky = { golden, day, night, goldenTex, dayTex, nightTex };
}

export function createSky(world) {
  buildSky(world);
}

export function buildCampus(world) {
  const { scene } = world;
  const rng = mulberry32(2024);
  const road = LAYOUT.road;
  const roadLen = road.xMax - road.xMin;
  const roadMidX = (road.xMin + road.xMax) / 2;

  // Base ground (grass)
  const ground = addPlane(
    scene,
    roadLen + 200,
    360,
    M.grass,
    roadMidX,
    -0.03,
    10,
    { tile: 7, rotX: -Math.PI / 2, cast: false, receive: true }
  );
  ground.name = 'ground';

  // Hostel Rd (asphalt spine)
  addPlane(scene, roadLen, road.halfWidth * 2, M.asphalt, roadMidX, 0.005, 0, {
    tile: 7,
    rotX: -Math.PI / 2,
    receive: true,
  }).name = 'hostel-road';

  // Divided approach boulevard from the Main Gate to Rang Manch.
  const ar = LAYOUT.approachRoad;
  const arLen = ar.zMax - ar.zMin;
  const laneWidth = (ar.width - 2.2) / 2;
  const laneOffset = 1.1 + laneWidth / 2;
  for (const s of [-1, 1]) {
    const laneX = ar.x + s * laneOffset;
    addPlane(scene, laneWidth, arLen, M.asphalt, laneX, 0.008, (ar.zMin + ar.zMax) / 2, {
      tile: 7,
      rotX: -Math.PI / 2,
      receive: true,
    });
    for (const edge of [-1, 1]) {
      addPlane(
        scene,
        0.14,
        arLen - 1,
        flatMat(0xe8e2d2, 0.85),
        laneX + edge * laneWidth / 2,
        0.022,
        (ar.zMin + ar.zMax) / 2,
        { rotX: -Math.PI / 2, receive: false, cast: false }
      );
    }
    for (let z = ar.zMin + 5; z < ar.zMax - 4; z += 8) {
      addPlane(scene, 0.18, 3.2, flatMat(0xe6dfc9, 0.9), laneX, 0.024, z, {
        rotX: -Math.PI / 2,
        receive: false,
        cast: false,
      });
    }
  }
  addBox(scene, 1.8, 0.1, arLen - 2, M.grass, ar.x, 0.055, (ar.zMin + ar.zMax) / 2, {
    tile: 5,
    cast: false,
  });
  for (let z = ar.zMin + 6; z < ar.zMax - 5; z += 9) {
    addBox(scene, 0.9, 0.55, 1.3, M.leafDark, ar.x, 0.32, z, { cast: true });
  }

  // Road edge lines
  for (const zLine of [-road.halfWidth + 0.35, road.halfWidth - 0.35]) {
    addPlane(scene, roadLen, 0.16, flatMat(0xe8e2d2, 0.85), roadMidX, 0.02, zLine, {
      rotX: -Math.PI / 2,
      receive: false,
      cast: false,
    });
  }
  // Dashed centre lines
  const dashMat = flatMat(0xe6dfc9, 0.9);
  for (let x = road.xMin + 4; x < road.xMax - 4; x += 9) {
    addPlane(scene, 3.4, 0.18, dashMat, x, 0.02, 0, { rotX: -Math.PI / 2, receive: false, cast: false });
  }
  // Zebra crossing at the gate approach.
  for (let z = LAYOUT.mainGate.z - 13; z < LAYOUT.mainGate.z - 7; z += 1.2) {
    for (const s of [-1, 1]) {
      addPlane(scene, laneWidth - 0.5, 0.55, flatMat(0xf4f0e5, 0.95), ar.x + s * laneOffset, 0.028, z, {
        rotX: -Math.PI / 2,
        receive: false,
        cast: false,
      });
    }
  }

  // Sidewalks (raised slabs) both sides of Hostel Rd
  const swW = LAYOUT.sidewalkOuter - road.halfWidth;
  for (const s of [-1, 1]) {
    const zc = s * (road.halfWidth + swW / 2);
    addBox(scene, roadLen, 0.14, swW, M.sidewalk, roadMidX, 0.07, zc, { tile: 2.4, cast: false });
    // curb edge
    addBox(scene, roadLen, 0.18, 0.3, M.concreteDark, roadMidX, 0.09, s * (road.halfWidth + 0.12), {
      tile: 2,
      cast: false,
    });
  }
  // Approach road sidewalks
  for (const s of [-1, 1]) {
    const xc = ar.x + s * (ar.width / 2 + 1.15);
    addBox(scene, 2.2, 0.14, arLen, M.sidewalk, xc, 0.07, (ar.zMin + ar.zMax) / 2, { tile: 2.4, cast: false });
  }

  const perimeter = LAYOUT.academicPerimeterRoad;
  const perimeterLen = perimeter.southZ - road.z;
  const perimeterMidZ = (perimeter.southZ + road.z) / 2;
  for (const x of [perimeter.westX, perimeter.eastX]) {
    addPlane(scene, perimeter.halfWidth * 2, perimeterLen, M.asphalt, x, 0.008, perimeterMidZ, {
      tile: 7,
      rotX: -Math.PI / 2,
      receive: true,
    });
    for (const side of [-1, 1]) {
      addBox(scene, 2.2, 0.14, perimeterLen, M.sidewalk, x + side * (perimeter.halfWidth + 2.2), 0.07, perimeterMidZ, {
        tile: 2.4,
        cast: false,
      });
    }
  }
  const southRoadLen = perimeter.eastX - perimeter.westX + perimeter.halfWidth * 2;
  const southRoadX = (perimeter.eastX + perimeter.westX) / 2;
  addPlane(scene, southRoadLen, perimeter.halfWidth * 2, M.asphalt, southRoadX, 0.008, perimeter.southZ, {
    tile: 7,
    rotX: -Math.PI / 2,
    receive: true,
  });
  for (const side of [-1, 1]) {
    addBox(
      scene,
      southRoadLen,
      0.14,
      2.2,
      M.sidewalk,
      southRoadX,
      0.07,
      perimeter.southZ + side * (perimeter.halfWidth + 2.2),
      { tile: 2.4, cast: false }
    );
  }
  for (const barrier of LAYOUT.barriers) addCurfewBarrier(world, barrier);

  // Walkways from Hostel Rd to hostels and outlets
  const allHostels = [...LAYOUT.boysHostels, ...LAYOUT.girlsHostels];
  for (const h of allHostels) {
    if (h.z > -60) addPath(world, h.x, -10.4, h.z + LAYOUT.hostel.depth / 2 + 1.5, 2.4);
  }
  // Hostel AC sits behind the Nescafe/court strip; its path skirts the west side of Hostel B.
  const hostelAc = LAYOUT.boysHostels.find((h) => h.key === 'AC');
  if (hostelAc) {
    const approachX = hostelAc.x - 26;
    const frontZ = hostelAc.z + LAYOUT.hostel.depth / 2 + 1.5;
    addPath(world, approachX, -10.4, frontZ, 2.4);
    addBox(world.scene, Math.abs(hostelAc.x - approachX), 0.09, 2.4, M.sidewalk, (hostelAc.x + approachX) / 2, 0.045, frontZ, {
      tile: 2.2,
      cast: false,
    });
  }
  addPath(world, -32, -10.4, -16.6, 3.0);
  addPath(world, -80, -10.4, -14.8, 2.6);
  addPath(world, -58, -10.4, -15.9, 2.6);
  const cheCanteen = LAYOUT.outlets.cheCanteen;
  addPath(world, cheCanteen.x, LAYOUT.road.halfWidth + 3.4, cheCanteen.z - cheCanteen.d / 2, 2.6);
  // Academic-courtyard paths, garden, and lawns flanking the gate approach.
  const se = LAYOUT.se;
  addPath(world, se.centralLawn.x, 60, 95, 4);
  addBox(scene, se.centralLawn.w, 0.08, se.centralLawn.d, M.grass, se.centralLawn.x, 0.04, se.centralLawn.z, {
    tile: 7,
    cast: false,
    receive: true,
  });
  for (const field of se.grounds) {
    addBox(scene, field.w, 0.08, field.d, M.grass, field.x, 0.04, field.z, {
      tile: 7,
      cast: false,
      receive: true,
    });
  }
  const helipadField = se.grounds[1];
  const helipadMat = flatMat(0xf4f2e9, 0.95);
  const helipadRing = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.12, 8, 48), helipadMat);
  helipadRing.rotation.x = -Math.PI / 2;
  helipadRing.position.set(helipadField.x, 0.1, helipadField.z);
  scene.add(helipadRing);
  addPlane(scene, 0.7, 4.2, helipadMat, helipadField.x - 1.1, 0.105, helipadField.z, {
    rotX: -Math.PI / 2,
    receive: false,
    cast: false,
  });
  addPlane(scene, 0.7, 4.2, helipadMat, helipadField.x + 1.1, 0.105, helipadField.z, {
    rotX: -Math.PI / 2,
    receive: false,
    cast: false,
  });
  addPlane(scene, 3.0, 0.7, helipadMat, helipadField.x, 0.105, helipadField.z, {
    rotX: -Math.PI / 2,
    receive: false,
    cast: false,
  });
  const rang = se.rangManch;
  const forecourt = rang.forecourt;
  const forecourtMat = flatMat(0x9d4737, 0.88);
  addBox(scene, forecourt.w, 0.12, forecourt.d, forecourtMat, rang.x, 0.06, forecourt.z, {
    tile: 2.2,
    cast: false,
  });
  const paverJoint = flatMat(0x71352c, 0.95);
  for (let x = rang.x - forecourt.w / 2 + 2.8; x < rang.x + forecourt.w / 2; x += 2.8) {
    addPlane(scene, 0.045, forecourt.d - 0.25, paverJoint, x, 0.124, forecourt.z, {
      rotX: -Math.PI / 2,
      receive: false,
      cast: false,
    });
  }
  for (let z = forecourt.z - forecourt.d / 2 + 2.2; z < forecourt.z + forecourt.d / 2; z += 2.2) {
    addPlane(scene, forecourt.w - 0.25, 0.045, paverJoint, rang.x, 0.124, z, {
      rotX: -Math.PI / 2,
      receive: false,
      cast: false,
    });
  }

  const garden = rang.rightGarden;
  addBox(scene, garden.w, 0.1, garden.d, M.grass, garden.x, 0.05, garden.z, {
    tile: 4,
    cast: false,
    receive: true,
  });
  for (const side of [-1, 1]) {
    addBox(scene, 0.3, 0.24, garden.d + 0.3, M.concreteDark, garden.x + side * (garden.w / 2), 0.12, garden.z, {
      cast: false,
    });
    addBox(scene, garden.w, 0.24, 0.3, M.concreteDark, garden.x, 0.12, garden.z + side * (garden.d / 2), {
      cast: false,
    });
  }
  for (const x of [garden.x - 10, garden.x + 10]) {
    makeTree(world, x, garden.z, 0.65, rng, 1, false);
  }
  const flowerColors = [0xe34775, 0xf2c230, 0x8c65c7, 0xf3eee0];
  for (let row = -1; row <= 1; row += 2) {
    for (let i = 0; i < 6; i++) {
      const x = garden.x + (i - 2.5) * 3.4;
      const z = garden.z + row * 3.4;
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.38, 10), M.concreteDark);
      pot.position.set(x, 0.29, z);
      pot.castShadow = true;
      scene.add(pot);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.5, 6), M.leafDark);
      stem.position.set(x, 0.72, z);
      scene.add(stem);
      const blossom = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), flatMat(flowerColors[i % flowerColors.length], 0.75));
      blossom.position.set(x, 1.02, z);
      blossom.castShadow = true;
      scene.add(blossom);
    }
  }

  const bumpZ = rang.speedBreakerZ;
  const bumpBlack = flatMat(0x171719, 0.82);
  const bumpYellow = flatMat(0xf2c230, 0.75);
  for (const side of [-1, 1]) {
    const laneX = ar.x + side * laneOffset;
    addBox(scene, laneWidth, 0.16, 0.72, bumpBlack, laneX, 0.08, bumpZ, { cast: false });
    const stripeWidth = laneWidth / 6;
    for (let i = 0; i < 6; i++) {
      if (i % 2 === 0) {
        addBox(
          scene,
          stripeWidth - 0.04,
          0.05,
          0.74,
          bumpYellow,
          laneX - laneWidth / 2 + stripeWidth * (i + 0.5),
          0.17,
          bumpZ,
          { cast: false }
        );
      }
    }
  }

  const billboard = rang.billboard;
  const screenMat = flatMat(0x050608, 0.32);
  for (const xSide of [-1, 1]) {
    addBox(scene, 0.28, 3.6, 0.28, M.metalDark, billboard.x + xSide * 3.3, 1.8, billboard.z, { cast: true });
  }
  addBox(scene, 8, 4.5, 0.38, screenMat, billboard.x, 5.25, billboard.z, { cast: false, receive: false });
  addBox(scene, 8.3, 0.2, 0.55, M.metalDark, billboard.x, 7.6, billboard.z, { cast: true });
  const billboardSign = makeSignMesh({
    text: 'IIT BHAUTI',
    sub: 'RANG MANCH',
    bg: '#050608',
    color: '#f2c230',
    border: '#6f737a',
    width: 7.2,
    height: 2.4,
    radius: 2,
  });
  billboardSign.position.set(billboard.x, 5.35, billboard.z + 0.22);
  scene.add(billboardSign);

  // ---------------- Sports courts ----------------
  const courts = LAYOUT.courts;
  for (const kind of ['badminton', 'basketball']) {
    const c = courts[kind];
    // apron
    addBox(scene, c.w + 3, 0.08, c.d + 3, M.concrete, c.x, 0.04, c.z, { tile: 2.8, cast: false });
    const tex = makeCourtTexture(kind);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92 });
    const surface = addPlane(scene, c.w, c.d, mat, c.x, 0.1, c.z, { rotX: -Math.PI / 2, receive: true, cast: false });
    surface.name = kind + '-court';
    if (kind === 'basketball') {
      for (const s of [-1, 1]) {
        const hx = c.x + s * (c.w / 2 + 0.9);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.6, 8), M.metalDark);
        pole.position.set(hx, 1.8, c.z);
        pole.castShadow = true;
        scene.add(pole);
        const board = addBox(scene, 0.12, 1.05, 1.8, M.white, hx - s * 0.35, 3.55, c.z, { cast: true });
        board.rotation.y = 0;
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.045, 8, 18), M.orange);
        rim.rotation.x = Math.PI / 2;
        rim.position.set(hx - s * 0.95, 3.08, c.z);
        scene.add(rim);
        boxCollider(world, hx, c.z, 0.5, 0.5, { tag: 'hoop' });
      }
    } else {
      // badminton net across the middle of the long axis (x)
      const netMat = new THREE.MeshStandardMaterial({
        color: 0x1c1f24,
        roughness: 0.9,
        transparent: true,
        opacity: 0.6,
        side: THREE.DoubleSide,
      });
      addPlane(scene, c.d - 0.6, 1.15, netMat, c.x, 0.72, c.z, { rotY: Math.PI / 2, receive: false, cast: false });
      for (const s of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.65, 8), M.metal);
        post.position.set(c.x, 0.82, c.z + s * (c.d / 2 - 0.2));
        post.castShadow = true;
        scene.add(post);
        boxCollider(world, c.x, c.z + s * (c.d / 2 - 0.2), 0.35, 0.35, { tag: 'pole' });
      }
    }
  }
  // Court sign boards
  const bbSign = makeSignMesh({ text: 'BASKETBALL COURT', bg: '#152a3d', color: '#f4ead8', border: '#f4ead8', width: 5.4, height: 0.8 });
  bbSign.position.set(courts.basketball.x, 2.6, courts.basketball.z - courts.basketball.d / 2 - 1.4);
  bbSign.rotation.y = Math.PI;
  scene.add(bbSign);
  const bdSign = makeSignMesh({ text: 'BADMINTON COURT', bg: '#152a3d', color: '#f4ead8', border: '#f4ead8', width: 5.4, height: 0.8 });
  bdSign.position.set(courts.badminton.x, 2.6, courts.badminton.z - courts.badminton.d / 2 - 1.4);
  bdSign.rotation.y = Math.PI;
  scene.add(bdSign);

  // ---------------- Under Construction flank ----------------
  const uc = LAYOUT.se.underConstruction;
  const ucW = uc.xMax - uc.xMin;
  const ucD = uc.zMax - uc.zMin;
  const ucX = (uc.xMin + uc.xMax) / 2;
  const ucZ = (uc.zMin + uc.zMax) / 2;
  const ucScale = 0.25;
  const mapConstruction = (x, z) => [ucX + (x + 80) * ucScale, ucZ + (z - 52) * ucScale];
  addBox(scene, ucW, 0.09, ucD, M.dust, ucX, 0.045, ucZ, { tile: 6, cast: false });

  // construction sign facing Hostel Rd
  const ucSign = makeSignMesh({
    text: 'UNDER CONSTRUCTION',
    sub: 'WORK IN PROGRESS · FLANK ROUTE',
    bg: '#e0a416',
    color: '#16130b',
    border: '#16130b',
    width: 8,
    height: 1.7,
    radius: 6,
  });
  const ucBoard = new THREE.Group();
  ucBoard.position.set(ucX, 0, uc.zMin + 0.4);
  ucBoard.rotation.y = Math.PI;
  scene.add(ucBoard);
  addBox(ucBoard, 0.16, 3.2, 0.16, M.woodDark, -3.6, 1.6, 0);
  addBox(ucBoard, 0.16, 3.2, 0.16, M.woodDark, 3.6, 1.6, 0);
  ucSign.position.set(0, 2.9, 0.1);
  ucBoard.add(ucSign);
  boxCollider(world, ucX, uc.zMin + 0.4, 8, 0.6, { tag: 'construction-sign' });

  // Half-built brick walls arranged as cover corridors
  const wallSpecs = [
    // [x, z, lengthX, depthZ, height]
    [-112, 30, 14, 0.45, 3.0],
    [-100, 34, 0.45, 9, 2.4],
    [-108, 44, 12, 0.45, 2.8],
    [-90, 40, 0.45, 12, 3.4],
    [-98, 54, 16, 0.45, 2.6],
    [-116, 58, 0.45, 10, 3.0],
    [-104, 68, 12, 0.45, 3.2],
    [-84, 62, 0.45, 14, 2.5],
    [-72, 52, 10, 0.45, 3.0],
    [-62, 36, 0.45, 8, 2.6],
    [-56, 48, 12, 0.45, 2.8],
    [-46, 62, 0.45, 12, 3.1],
    [-70, 72, 14, 0.45, 2.7],
    [-88, 76, 0.45, 8, 2.4],
    [-42, 38, 9, 0.45, 2.5],
    [-38, 66, 0.45, 8, 2.6],
  ];
  for (const [sourceX, sourceZ, sourceW, sourceD, sourceH] of wallSpecs) {
    const [x, z] = mapConstruction(sourceX, sourceZ);
    const w = sourceW * ucScale;
    const d = sourceD * ucScale;
    const h = Math.max(1.7, sourceH * 0.72);
    const mesh = addBox(scene, w, h, d, M.brick, x, h / 2, z, { tile: 1.8, cast: true, receive: true });
    markOccluder(world, mesh);
    boxCollider(world, x, z, w, d, { tag: 'uc-wall' });
    // exposed concrete cap + rebar
    addBox(scene, w + 0.08, 0.12, d + 0.08, M.concreteDark, x, h + 0.06, z, { tile: 1.5, cast: true });
    const n = Math.max(2, Math.round(Math.max(w, d) / 1.6));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n - 0.5;
      const rx = w > d ? x + t * w * 0.9 : x + (rng() - 0.5) * 0.2;
      const rz = w > d ? z + (rng() - 0.5) * 0.2 : z + t * d * 0.9;
      const rebar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9 + rng() * 0.8, 5), M.metalDark);
      rebar.position.set(rx, h + 0.5, rz);
      rebar.rotation.z = (rng() - 0.5) * 0.2;
      rebar.rotation.x = (rng() - 0.5) * 0.2;
      scene.add(rebar);
    }
  }

  // Sand mounds
  const mounds = [
    [-120, 38, 6.5, 2.2],
    [-94, 48, 8, 2.8],
    [-78, 66, 7, 2.3],
    [-118, 70, 7.5, 2.6],
    [-54, 58, 6.5, 2.1],
    [-64, 30, 5, 1.7],
    [-84, 30, 5.5, 1.9],
  ];
  for (const [sourceX, sourceZ, sourceR, sourceH] of mounds) {
    const [x, z] = mapConstruction(sourceX, sourceZ);
    const r = sourceR * ucScale;
    const h = Math.max(0.65, sourceH * 0.4);
    const geo = new THREE.IcosahedronGeometry(r, 1);
    const mound = new THREE.Mesh(geo, M.dust);
    mound.scale.y = h / r;
    mound.position.set(x, -0.2, z);
    mound.castShadow = true;
    mound.receiveShadow = true;
    scene.add(mound);
    boxCollider(world, x, z, r * 1.1, r * 1.1, { tag: 'mound' });
  }
  // Cement bags & crates
  for (let i = 0; i < 14; i++) {
    const bag = addBox(scene, 0.9, 0.32, 0.55, M.sand, uc.xMin + 6 + rng() * (ucW - 12), 0.2, uc.zMin + 6 + rng() * (ucD - 12), {
      cast: true,
      rotY: rng() * 1.4,
    });
    bag.receiveShadow = true;
  }
  // Site hut (small tin shed as cover)
  const [shedX, shedZ] = mapConstruction(-68, 44);
  addBox(scene, 3.2, 2.3, 2.5, M.plaster, shedX, 1.15, shedZ, { cast: true });
  addBox(scene, 3.6, 0.14, 2.9, M.metal, shedX, 2.4, shedZ, { cast: true, rotZ: 0.05 });
  markOccluder(world, addBox(scene, 0.8, 1.7, 0.12, M.woodDark, shedX + 0.35, 0.85, shedZ + 1.27));
  boxCollider(world, shedX, shedZ, 3.2, 2.5, { tag: 'shed' });

  // ---------------- Boundary wall along south edge + gate plaza ----------------
  const bz = LAYOUT.boundaryZ;
  const gate = LAYOUT.mainGate;
  const wallMat = M.brick;
  const minX = LAYOUT.bounds.minX;
  const maxX = LAYOUT.bounds.maxX;
  for (const seg of [
    [(minX + (gate.x - gate.opening / 2)) / 2, gate.x - gate.opening / 2 - minX],
    [((gate.x + gate.opening / 2) + maxX) / 2, maxX - (gate.x + gate.opening / 2)],
  ]) {
    const [cx, len] = seg;
    if (len <= 0) continue;
    const wall = addBox(scene, len, 2.4, 0.5, wallMat, cx, 1.2, bz, { tile: 2.2, cast: true });
    addBox(scene, len, 0.16, 0.7, M.concreteDark, cx, 2.48, bz, { cast: true });
    markOccluder(world, wall);
    boxCollider(world, cx, bz, len, 0.7, { tag: 'boundary' });
    for (let px = cx - len / 2 + 2; px < cx + len / 2; px += 12) {
      addBox(scene, 1.0, 3.1, 1.0, M.brick, px, 1.55, bz, { tile: 1.8, cast: true });
      addBox(scene, 1.24, 0.2, 1.24, M.concrete, px, 3.2, bz, { cast: true });
    }
  }

  // ---------------- Streetlights ----------------
  const lightXs = new Set([-150, -112, -72, -30, 10, 52, 96, 140]);
  const poleXs = [-168, -150, -132, -112, -94, -76, -58, -40, -22, -2, 16, 38, 58, 76, 96, 120, 140, 162];
  poleXs.forEach((px, i) => {
    // NW side pole (arm toward +z), keep clear of outlets by shifting some
    const zNW = -11.4;
    makeStreetlight(world, px, zNW, 1, lightXs.has(px));
    if (i % 2 === 0) {
      makeStreetlight(world, px + 10, 8.5, -1, lightXs.has(px + 10));
    }
  });
  // Approach road lights
  makeStreetlight(world, -27.2, 34, 1, false);
  makeStreetlight(world, -12.8, 62, -1, false);
  makeStreetlight(world, -27.2, 84, 1, true);

  // ---------------- Trees ----------------
  // NW roadside (placed in gaps between outlets, chokepoint kept clear)
  const nwTrees = [-168, -160, -142, -108, -100, -90, -80, -64.5, -51, -41.5, -37.5, -12.8, 1.5, 20.8, 34.5, 47, 72, 103, 136, 170];
  for (const x of nwTrees) {
    makeTree(world, x + (rng() - 0.5) * 0.8, -12.2, 0.85 + rng() * 0.35, rng, Math.floor(rng() * 3));
  }
  // Hostel front corners (framing buildings)
  for (const h of allHostels) {
    const frontZ = h.z + LAYOUT.hostel.depth / 2 + 2;
    const cornerZ = h.key === 'AC' ? frontZ + 5 : frontZ + rng() * 2;
    makeTree(world, h.x - 11.6, cornerZ, 0.9 + rng() * 0.3, rng, 1);
    if (h.x === -86) {
      // keep the basketball court clear
      makeTree(world, h.x + 11.6, -34.5, 0.9 + rng() * 0.3, rng, 2);
    } else {
      makeTree(world, h.x + 11.6, cornerZ, 0.9 + rng() * 0.3, rng, 2);
    }
  }
  // Behind hostel rows
  const backTrees = [-160, -141, -126, -110, -46, -36, 16, 42, 46, 72, 76, 104, 106, 136, 140, 168];
  for (const x of backTrees) {
    makeTree(world, x, -58 - rng() * 6, 0.9 + rng() * 0.4, rng, Math.floor(rng() * 3));
  }
  // Trees around the two entrance lawns, clear of the academic block footprints.
  for (const [x, z] of [[-126, 120], [-80, 120], [-126, 136], [-80, 136], [-6, 120], [46, 120], [-6, 136], [46, 136]]) {
    makeTree(world, x, z, 0.85 + rng() * 0.2, rng, Math.floor(rng() * 3));
  }

  // ---------------- Bushes / hiding spots ----------------
  const bushSpots = [
    [-38.5, -11.6, 1.0],
    [-26.5, -11.9, 0.95],
    [-14.5, -12.1, 1.05],
    [-1.5, -12.0, 1.0],
    [21, -12.0, 1.05],
    [37.5, -12.2, 0.95],
    [84, -12.3, 1.0],
    [104, -12.0, 1.0],
    [-126, 120, 0.8],
    [-80, 120, 0.8],
    [-6, 120, 0.8],
    [46, 120, 0.8],
    [-126, 136, 0.8],
    [-80, 136, 0.8],
    [-6, 136, 0.8],
    [46, 136, 0.8],
    [-98, -24.5, 1.0],
    [70, -24.5, 1.0],
    [-134, -11.5, 1.0],
    [156, -12.0, 1.0],
  ];
  for (const [x, z, s] of bushSpots) makeBush(world, x, z, rng, s);
}
