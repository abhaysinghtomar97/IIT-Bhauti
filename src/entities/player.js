import * as THREE from 'three';
import { LAYOUT } from '../world/layout.js';
import { resolveCircle } from '../world/helpers.js';
import { makeTextSprite } from '../signage.js';

const geometryCache = new Map();
const materialCache = new Map();

function colorKey(color) {
  return new THREE.Color(color).getHex();
}

function mat(color, roughness = 0.85, metalness = 0) {
  const key = `${colorKey(color)}|${roughness}|${metalness}`;
  if (!materialCache.has(key)) {
    materialCache.set(key, new THREE.MeshStandardMaterial({ color, roughness, metalness }));
  }
  return materialCache.get(key);
}

function cachedGeometry(key, factory) {
  if (!geometryCache.has(key)) geometryCache.set(key, factory());
  return geometryCache.get(key);
}

function sphereGeo(radius, widthSegments = 12, heightSegments = 10) {
  return cachedGeometry(`sphere|${radius}|${widthSegments}|${heightSegments}`, () =>
    new THREE.SphereGeometry(radius, widthSegments, heightSegments)
  );
}

function capsuleGeo(radius, length, capSegments = 4, radialSegments = 8) {
  return cachedGeometry(`capsule|${radius}|${length}|${capSegments}|${radialSegments}`, () =>
    new THREE.CapsuleGeometry(radius, length, capSegments, radialSegments)
  );
}

function cylinderGeo(topRadius, bottomRadius, height, radialSegments = 10) {
  return cachedGeometry(`cylinder|${topRadius}|${bottomRadius}|${height}|${radialSegments}`, () =>
    new THREE.CylinderGeometry(topRadius, bottomRadius, height, radialSegments)
  );
}

const HAIR_STYLES = {
  boy: ['crop', 'messy', 'sidePart'],
  girl: ['bun', 'ponytail', 'shoulderLength'],
};

/**
 * Smooth shared-geometry student/guard rig. The face points along local +Z.
 */
export function createStudentAvatar(options = {}) {
  const gender = options.gender || (options.female ? 'girl' : 'boy');
  const isGirl = gender === 'girl' || gender === 'female';
  const genderKey = isGirl ? 'girl' : 'boy';
  const topColor = options.topColor !== undefined ? options.topColor : options.hoodie || 0x1f6feb;
  const bottomColor = options.bottomColor !== undefined ? options.bottomColor : options.pants || 0x24272f;
  const skinTone = options.skinTone !== undefined ? options.skinTone : options.skin || 0xc98e6a;
  const hairColor = options.hairColor !== undefined ? options.hairColor : options.hair || 0x1a1410;
  const accentColor = options.accentColor !== undefined ? options.accentColor : options.accent || 0xf2c230;
  const hairStyle = options.hairStyle || HAIR_STYLES[genderKey][Math.floor(Math.random() * 3)];
  const outfitStyle = options.outfitStyle || (isGirl && Math.random() < 0.3 ? 'kurti' : Math.random() < 0.45 ? 'tee' : 'hoodie');
  const backpack = options.backpack !== false;
  const cap = options.cap === true;
  const scale = options.scale || 1;
  const castShadow = options.castShadow !== false;

  const topMat = mat(topColor, 0.82);
  const sleeveMat = options.sleeves !== null && options.sleeves !== undefined ? mat(options.sleeves, 0.82) : topMat;
  const bottomMat = mat(bottomColor, 0.88);
  const skinMat = mat(skinTone, 0.7);
  const hairMat = mat(hairColor, 0.9);
  const accentMat = mat(accentColor, 0.72);
  const darkMat = mat(0x1c1e23, 0.8);
  const shoeMat = mat(0x24272b, 0.72);
  const bagMat = mat(0x30343a, 0.82);

  const group = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0.06;
  group.add(body);

  const addMesh = (parent, geometry, material, position, opts = {}) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(position[0], position[1], position[2]);
    mesh.rotation.set(opts.rx || 0, opts.ry || 0, opts.rz || 0);
    if (opts.scale) mesh.scale.set(opts.scale[0], opts.scale[1], opts.scale[2]);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = false;
    parent.add(mesh);
    return mesh;
  };

  const shoulderWidth = isGirl ? 0.31 : 0.36;
  const hipWidth = isGirl ? 0.2 : 0.18;
  const torsoHeight = outfitStyle === 'kurti' ? 0.76 : 0.62;
  const torsoY = outfitStyle === 'kurti' ? 1.22 : 1.29;
  const torsoTop = isGirl ? 0.255 : 0.29;
  const torsoBottom = isGirl ? 0.18 : 0.205;
  const hips = addMesh(
    body,
    cylinderGeo(hipWidth, isGirl ? 0.22 : 0.2, 0.27, 12),
    bottomMat,
    [0, 0.9, 0]
  );
  const torso = addMesh(
    body,
    cylinderGeo(torsoTop, torsoBottom, torsoHeight, 12),
    topMat,
    [0, torsoY, 0]
  );
  addMesh(body, cylinderGeo(0.073, 0.082, 0.14, 10), skinMat, [0, 1.67, 0]);

  if (outfitStyle === 'hoodie') {
    const hoodColor = new THREE.Color(topColor).multiplyScalar(0.68);
    const hood = addMesh(body, sphereGeo(0.19), mat(hoodColor, 0.86), [0, 1.59, -0.13], {
      scale: [1, 0.8, 0.68],
    });
    hood.castShadow = castShadow;
  }
  if (outfitStyle !== 'tee') {
    addMesh(body, capsuleGeo(0.012, 0.34), accentMat, [0, torsoY, torsoBottom + 0.055]);
    addMesh(body, sphereGeo(0.018, 8, 6), accentMat, [-0.045, torsoY + 0.14, torsoBottom + 0.07]);
    addMesh(body, sphereGeo(0.018, 8, 6), accentMat, [0.045, torsoY + 0.14, torsoBottom + 0.07]);
  }
  if (outfitStyle === 'kurti') {
    addMesh(body, capsuleGeo(0.025, 0.44), accentMat, [isGirl ? -0.11 : 0.11, 1.23, torsoBottom + 0.06]);
  }

  if (backpack) {
    addMesh(body, capsuleGeo(0.14, 0.27), bagMat, [0, 1.32, -0.24], { scale: [1.05, 1.1, 0.72] });
    for (const side of [-1, 1]) {
      addMesh(body, capsuleGeo(0.025, 0.34), accentMat, [side * 0.2, 1.35, 0.12], { rz: side * 0.12 });
    }
  }

  const head = new THREE.Group();
  head.position.set(0, 1.76, 0);
  body.add(head);
  const headScale = isGirl ? [0.91, 1.04, 0.94] : [0.96, 1.04, 0.96];
  addMesh(head, sphereGeo(0.175, 14, 12), skinMat, [0, 0, 0], { scale: headScale });
  addMesh(head, sphereGeo(0.178, 12, 10), hairMat, [0, 0.105, -0.018], {
    scale: [0.98, 0.54, 0.98],
  });

  const eyeGeo = sphereGeo(0.018, 8, 6);
  const browGeo = capsuleGeo(0.01, 0.035, 3, 6);
  for (const side of [-1, 1]) {
    addMesh(head, eyeGeo, darkMat, [side * 0.061, 0.008, 0.153]);
    addMesh(head, browGeo, hairMat, [side * 0.061, 0.047, 0.151], { rz: Math.PI / 2 });
  }
  addMesh(head, sphereGeo(0.023, 8, 6), skinMat, [0, -0.025, 0.166]);
  addMesh(head, capsuleGeo(0.008, 0.035, 3, 6), darkMat, [0, -0.073, 0.151], { rz: Math.PI / 2 });

  if (hairStyle === 'messy') {
    for (const [x, y, z, s] of [
      [-0.08, 0.15, 0.0, 0.62],
      [0.02, 0.17, -0.015, 0.7],
      [0.085, 0.13, -0.005, 0.58],
    ]) {
      addMesh(head, sphereGeo(0.085, 10, 8), hairMat, [x, y, z], { scale: [s, 0.7, 0.72] });
    }
  } else if (hairStyle === 'sidePart') {
    addMesh(head, capsuleGeo(0.045, 0.15), hairMat, [0.045, 0.14, 0.015], { rz: Math.PI / 2, ry: 0.12 });
  } else if (hairStyle === 'bun') {
    addMesh(head, sphereGeo(0.095, 10, 8), hairMat, [0, 0.13, -0.16], { scale: [1, 1.05, 1] });
  } else if (hairStyle === 'ponytail') {
    addMesh(head, capsuleGeo(0.052, 0.24), hairMat, [0, -0.13, -0.18], { rx: -0.35 });
    addMesh(head, sphereGeo(0.07, 10, 8), hairMat, [0, 0.08, -0.16]);
  } else if (hairStyle === 'shoulderLength') {
    for (const side of [-1, 1]) {
      addMesh(head, capsuleGeo(0.047, 0.28), hairMat, [side * 0.14, -0.16, -0.01], { rz: side * 0.08 });
    }
  }

  if (cap) {
    const capMat = mat(0x1f2933, 0.8);
    addMesh(head, cylinderGeo(0.14, 0.18, 0.1, 12), capMat, [0, 0.16, -0.01]);
    addMesh(head, sphereGeo(0.16), capMat, [0, 0.115, 0.12], { scale: [1.15, 0.13, 0.62] });
    addMesh(head, capsuleGeo(0.015, 0.045, 3, 6), accentMat, [0, 0.16, 0.15], { rz: Math.PI / 2 });
  }

  const makeArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * shoulderWidth, 1.52, 0);
    body.add(shoulder);
    addMesh(shoulder, capsuleGeo(isGirl ? 0.068 : 0.078, 0.27), sleeveMat, [0, -0.2, 0]);
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.4, 0);
    shoulder.add(elbow);
    addMesh(elbow, capsuleGeo(isGirl ? 0.06 : 0.068, 0.27), sleeveMat, [0, -0.2, 0]);
    const hand = new THREE.Group();
    hand.position.set(0, -0.4, 0);
    elbow.add(hand);
    addMesh(hand, sphereGeo(0.067, 10, 8), skinMat, [0, 0, 0]);
    return { shoulder, elbow, hand };
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  const makeLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.14, 0.88, 0);
    body.add(hip);
    addMesh(hip, capsuleGeo(isGirl ? 0.085 : 0.095, 0.32), bottomMat, [0, -0.23, 0]);
    const knee = new THREE.Group();
    knee.position.set(0, -0.46, 0);
    hip.add(knee);
    addMesh(knee, capsuleGeo(isGirl ? 0.073 : 0.082, 0.34), bottomMat, [0, -0.23, 0]);
    addMesh(knee, sphereGeo(0.115, 10, 8), shoeMat, [0, -0.43, 0.065], {
      scale: [1, 0.62, 1.42],
    });
    return { hip, knee };
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  group.scale.setScalar(scale);
  return {
    group,
    phase: Math.random() * Math.PI * 2,
    crouch: 0,
    baseY: 0.06,
    gender: genderKey,
    hairStyle,
    parts: {
      body,
      torso,
      hips,
      head,
      shoulderL: armL.shoulder,
      shoulderR: armR.shoulder,
      elbowL: armL.elbow,
      elbowR: armR.elbow,
      handL: armL.hand,
      handR: armR.hand,
      hipL: legL.hip,
      hipR: legR.hip,
      kneeL: legL.knee,
      kneeR: legR.knee,
    },
  };
}

export function createHuman(options = {}) {
  return createStudentAvatar({
    ...options,
    gender: options.gender || (options.female ? 'girl' : 'boy'),
    topColor: options.topColor !== undefined ? options.topColor : options.hoodie,
    bottomColor: options.bottomColor !== undefined ? options.bottomColor : options.pants,
    skinTone: options.skinTone !== undefined ? options.skinTone : options.skin,
    hairColor: options.hairColor !== undefined ? options.hairColor : options.hair,
    accentColor: options.accentColor !== undefined ? options.accentColor : options.accent,
  });
}

/** Procedural walk / sprint / crouch / idle animation. */
export function animateHuman(rig, dt, opts = {}) {
  const { speed = 0, sprint = false, crouching = false, time = 0, carryPose = false } = opts;
  const p = rig.parts;
  const targetCrouch = crouching ? 1 : 0;
  rig.crouch += (targetCrouch - rig.crouch) * Math.min(1, dt * 9);
  const cr = rig.crouch;

  const moving = speed > 0.3;
  const stride = Math.min(1.15, speed / 4.0);
  if (moving) rig.phase += dt * (4.2 + speed * 1.35);
  const s = Math.sin(rig.phase);
  const s2 = Math.sin(rig.phase + Math.PI);
  const amp = (moving ? stride * (0.5 + (sprint ? 0.22 : 0)) : 0) * (1 - 0.32 * cr);

  // legs: negative hip rot swings leg forward (+Z)
  p.hipL.rotation.x = -cr * 0.98 + s * amp;
  p.hipR.rotation.x = -cr * 0.98 + s2 * amp;
  const kneeBase = cr * 1.62;
  p.kneeL.rotation.x = kneeBase + amp * (0.22 + 0.72 * Math.max(0, Math.sin(rig.phase + 0.9)));
  p.kneeR.rotation.x = kneeBase + amp * (0.22 + 0.72 * Math.max(0, Math.sin(rig.phase + Math.PI + 0.9)));

  // arms swing opposite to legs
  p.shoulderL.rotation.x = -s * amp * 0.8 - cr * 0.25;
  p.shoulderR.rotation.x = -s2 * amp * 0.8 - cr * 0.25;
  p.shoulderL.rotation.z = 0.07 + cr * 0.08;
  p.shoulderR.rotation.z = -0.07 - cr * 0.08;
  p.elbowL.rotation.x = -(0.18 + amp * 0.65 + cr * 0.55 + (sprint ? 0.35 : 0));
  p.elbowR.rotation.x = -(0.18 + amp * 0.65 + cr * 0.55 + (sprint ? 0.35 : 0));
  if (carryPose) {
    p.shoulderL.rotation.x = p.shoulderR.rotation.x = -0.5;
    p.elbowL.rotation.x = p.elbowR.rotation.x = -1.1;
  }

  // body bob + lean
  const bob = moving ? Math.abs(Math.cos(rig.phase)) * 0.045 * stride : Math.sin(time * 1.6) * 0.006;
  p.body.position.y = rig.baseY - cr * 0.34 + bob;
  p.body.rotation.x = 0.04 * amp + cr * 0.2 + (sprint && moving ? 0.1 : 0);
  p.head.rotation.x = -cr * 0.16 - (sprint && moving ? 0.08 : 0);
}

const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _target = new THREE.Vector3();
const _desired = new THREE.Vector3();
const _look = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();

export class Player {
  constructor(world, profile) {
    this.world = world;
    this.profile = profile;
    this.studentId = profile.studentId;
    this.wing = profile.wing;
    this.color = profile.color;

    const spawn = profile.spawn || LAYOUT.spawn[profile.wing];
    this.pos = new THREE.Vector3(spawn.x, spawn.y || 0, spawn.z);
    this.vel = new THREE.Vector3();
    this.yaw = spawn.yaw;
    this.pitch = profile.spawn ? 0.32 : 0.12;
    this.modelYaw = 0;
    this.crouching = false;
    this.sprinting = false;
    this.hidden = false;
    this.speed = 0;
    this.stamina = 100;
    this.sprintMultiplier = 1;
    this.sprintDrainMultiplier = 1;
    this.distanceToPartner = Infinity;

    const girl = profile.wing === 'girls';
    const appearanceSeed = Array.from(String(profile.studentId || 'student')).reduce(
      (hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0,
      7
    );
    const hairStyles = girl ? HAIR_STYLES.girl : HAIR_STYLES.boy;
    this.rig = createStudentAvatar({
      gender: girl ? 'girl' : 'boy',
      topColor: new THREE.Color(profile.color),
      bottomColor: 0x22252c,
      accentColor: girl ? 0xff7fb2 : 0x53a7ff,
      hairStyle: hairStyles[appearanceSeed % hairStyles.length],
      outfitStyle: girl
        ? ['hoodie', 'tee', 'kurti'][appearanceSeed % 3]
        : ['hoodie', 'tee'][appearanceSeed % 2],
      backpack: true,
    });
    this.group = new THREE.Group();
    this.group.add(this.rig.group);
    world.scene.add(this.group);

    this.tag = makeTextSprite(`${profile.studentId}`, {
      sub: profile.wing === 'boys' ? 'BOYS HOSTEL' : 'GIRLS HOSTEL',
      height: 0.31,
      border: profile.wing === 'boys' ? 'rgba(83,167,255,0.85)' : 'rgba(255,127,178,0.85)',
    });
    this.tag.position.set(0, 2.32, 0);
    this.group.add(this.tag);

    this.knockPlayer = null;
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = 8;
    this.camDist = profile.spawn ? 2.2 : 5.2;
    this.camPos = new THREE.Vector3();
    this.aimPoint = new THREE.Vector3();
    this.stepAcc = 0;
    this.time = 0;
    this.cameraInitialized = false;
  }

  respawn(x, z, yaw = this.yaw, y = 0) {
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    this.stamina = 100;
    this.yaw = yaw;
    this.pitch = 0.12;
    this.crouching = false;
    this.modelYaw = 0;
    this.group.position.set(x, y, z);
    this.camDist = 5.2;
    this.cameraInitialized = false;
  }

  toggleCrouch() {
    this.crouching = !this.crouching;
    return this.crouching;
  }

  update(dt, keys, chatMode, audio) {
    this.time += dt;

    // ---- movement ----
    let fi = 0;
    let ri = 0;
    if (!chatMode) {
      const keyboardForward = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
      const keyboardRight = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
      fi = Math.max(-1, Math.min(1, keyboardForward + (keys.touchForward || 0)));
      ri = Math.max(-1, Math.min(1, keyboardRight + (keys.touchRight || 0)));
    }
    _fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    _dir.set(0, 0, 0).addScaledVector(_fwd, fi).addScaledVector(_right, ri);
    if (_dir.lengthSq() > 0) _dir.normalize();

    const sprintRequested = !!(keys.ShiftLeft || keys.ShiftRight) && !this.crouching && _dir.lengthSq() > 0;
    const wantSprint = sprintRequested && this.stamina > 0;
    if (wantSprint) {
      this.stamina = Math.max(0, this.stamina - dt * 16 * this.sprintDrainMultiplier);
    } else if (!sprintRequested) {
      this.stamina = Math.min(100, this.stamina + dt * 18);
    }
    this.sprinting = wantSprint;
    const maxSpeed = this.crouching ? 2.15 : wantSprint ? 7.0 * this.sprintMultiplier : 4.35;

    const accel = _dir.lengthSq() > 0 ? (wantSprint ? 30 : 24) : 18;
    const k = Math.min(1, accel * dt);
    this.vel.x += (_dir.x * maxSpeed - this.vel.x) * k;
    this.vel.z += (_dir.z * maxSpeed - this.vel.z) * k;
    if (Math.abs(this.vel.x) < 0.01) this.vel.x = 0;
    if (Math.abs(this.vel.z) < 0.01) this.vel.z = 0;

    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    resolveCircle(this.pos, 0.42, this.world.colliders);
    const b = LAYOUT.bounds;
    this.pos.x = Math.max(b.minX, Math.min(b.maxX, this.pos.x));
    this.pos.z = Math.max(b.minZ, Math.min(b.maxZ, this.pos.z));

    this.speed = Math.hypot(this.vel.x, this.vel.z);
    this.group.position.set(this.pos.x, this.pos.y, this.pos.z);

    // face velocity direction
    if (this.speed > 0.4) {
      const targetYaw = Math.atan2(this.vel.x, this.vel.z);
      let diff = targetYaw - this.modelYaw;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.modelYaw += diff * Math.min(1, dt * 11);
    }
    this.group.rotation.y = this.modelYaw;

    animateHuman(this.rig, dt, {
      speed: this.speed,
      sprint: wantSprint,
      crouching: this.crouching,
      time: this.time,
    });

    // hidden in bushes when crouched
    this.hidden = false;
    if (this.crouching) {
      for (const spot of this.world.hideSpots) {
        const dx = this.pos.x - spot.x;
        const dz = this.pos.z - spot.z;
        if (dx * dx + dz * dz < spot.r * spot.r) {
          this.hidden = true;
          break;
        }
      }
    }

    // footsteps
    if (this.speed > 0.6) {
      this.stepAcc += this.speed * dt;
      const strideLen = wantSprint ? 2.7 : this.crouching ? 1.4 : 1.95;
      if (this.stepAcc > strideLen) {
        this.stepAcc = 0;
        if (audio) {
          const approach = LAYOUT.approachRoad;
          const perimeter = LAYOUT.academicPerimeterRoad;
          const onRoad =
            Math.abs(this.pos.z - LAYOUT.road.z) < LAYOUT.road.halfWidth + 0.3 ||
            (Math.abs(this.pos.x - approach.x) < approach.width / 2 + 0.3 &&
              this.pos.z > approach.zMin &&
              this.pos.z < approach.zMax) ||
            ((Math.abs(this.pos.x - perimeter.westX) < perimeter.halfWidth + 0.3 ||
              Math.abs(this.pos.x - perimeter.eastX) < perimeter.halfWidth + 0.3) &&
              this.pos.z >= LAYOUT.road.z - perimeter.halfWidth &&
              this.pos.z <= perimeter.southZ + perimeter.halfWidth) ||
            (Math.abs(this.pos.z - perimeter.southZ) < perimeter.halfWidth + 0.3 &&
              this.pos.x >= perimeter.westX - perimeter.halfWidth &&
              this.pos.x <= perimeter.eastX + perimeter.halfWidth);
          audio.footstep(wantSprint, onRoad ? 'asphalt' : 'grass');
        }
      }
    } else {
      this.stepAcc = 0;
    }

    this.updateCamera(dt);
  }

  updateCamera(dt) {
    const indoors = this.world.hostelBuildings.some(({ data }) =>
      Math.abs(this.pos.x - data.x) < LAYOUT.hostel.width / 2 &&
      Math.abs(this.pos.z - data.z) < LAYOUT.hostel.depth / 2
    );
    const camera = this.world.camera;
    const target = _target.set(this.pos.x, this.pos.y + 1.62 - this.rig.crouch * 0.5, this.pos.z);
    const f = _fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const r = _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    if (indoors) {
      this.group.visible = false;
      if (camera.fov !== 68) {
        camera.fov = 68;
        camera.updateProjectionMatrix();
      }
      camera.position.set(target.x, target.y, target.z);
      camera.lookAt(
        target.x + f.x * 10 + this.world.scene.position.x,
        target.y - Math.sin(this.pitch) * 10 + this.world.scene.position.y,
        target.z + f.z * 10 + this.world.scene.position.z
      );
      this.cameraInitialized = true;
      return;
    }
    this.group.visible = true;
    if (camera.fov !== 62) {
      camera.fov = 62;
      camera.updateProjectionMatrix();
    }
    const cosP = Math.cos(this.pitch);
    const sinP = Math.sin(this.pitch);
    const baseDist = 5.0;
    const cameraLift = 0.55;
    _desired
      .copy(target)
      .addScaledVector(f, -baseDist * cosP)
      .addScaledVector(r, 0.85)
      .add(new THREE.Vector3(0, cameraLift + sinP * baseDist, 0));

    _rayDir.copy(_desired).sub(target);
    const maxDist = _rayDir.length();
    _rayDir.divideScalar(maxDist || 1);

    _rayOrigin.copy(target).add(this.world.scene.position);
    this.raycaster.set(_rayOrigin, _rayDir);
    this.raycaster.far = maxDist + 0.3;
    let allowed = maxDist;
    if (this.world.camBlockers.length) {
      const hits = this.raycaster.intersectObjects(this.world.camBlockers, false);
      if (hits.length && hits[0].distance < maxDist) {
        allowed = Math.max(0.6, hits[0].distance - 0.35);
      }
    }
    // avoid camera going under ground
    const wantedY = target.y + cameraLift + sinP * baseDist;
    if (wantedY < 0.5) {
      allowed = Math.min(allowed, ((target.y - 0.5) / Math.max(0.001, target.y - wantedY)) * maxDist);
    }
    const smooth = 1 - Math.exp(-dt * (allowed < this.camDist ? 26 : 12));
    this.camDist += (allowed - this.camDist) * smooth;

    _desired.copy(target).addScaledVector(_rayDir, this.camDist);
    if (_desired.y < 0.45) _desired.y = 0.45;

    if (!this.cameraInitialized) {
      this.camPos.copy(_desired);
      this.cameraInitialized = true;
    } else {
      this.camPos.lerp(_desired, 1 - Math.exp(-dt * 22));
    }

    camera.position.copy(this.camPos);
    // subtle head-bob on camera
    camera.position.y += Math.sin(this.rig.phase * 2) * 0.018 * Math.min(1, this.speed / 4);
    _look.copy(target).addScaledVector(f, 6).add(new THREE.Vector3(0, 0.18, 0));
    camera.lookAt(
      _look.x + this.world.scene.position.x,
      _look.y + this.world.scene.position.y,
      _look.z + this.world.scene.position.z
    );
  }
}
