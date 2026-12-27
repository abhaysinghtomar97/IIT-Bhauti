import * as THREE from 'three';
import { LAYOUT } from '../world/layout.js';
import { resolveCircle } from '../world/helpers.js';
import { makeTextSprite } from '../signage.js';

function mat(color, roughness = 0.85) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

/**
 * Articulated low-poly human rig (torso, head, 2-segment arms & legs).
 * Facing direction is local +Z.
 */
export function createHuman(opts = {}) {
  const {
    hoodie = 0x1f6feb,
    pants = 0x24272f,
    skin = 0xc98e6a,
    hair = 0x1a1410,
    accent = 0xf2c230,
    backpack = true,
    cap = false,
    scale = 1,
    sleeves = null,
    female = false,
  } = opts;

  const hoodieMat = mat(hoodie, 0.82);
  const hoodieDarkMat = mat(new THREE.Color(hoodie).multiplyScalar(0.68), 0.85);
  const sleeveMat = sleeves !== null ? mat(sleeves, 0.82) : hoodieMat;
  const pantsMat = mat(pants, 0.88);
  const skinMat = mat(skin, 0.7);
  const hairMat = mat(hair, 0.9);
  const shoeMat = mat(0x16181c, 0.75);
  const accentMat = mat(accent, 0.7);
  const darkMat = mat(0x1c1e23, 0.8);

  const group = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0.06;
  group.add(body);

  const addMesh = (parent, geo, material, x, y, z) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = false;
    parent.add(m);
    return m;
  };

  // hips + torso
  addMesh(body, new THREE.BoxGeometry(0.46, 0.26, 0.3), pantsMat, 0, 0.9, 0);
  const torso = addMesh(body, new THREE.BoxGeometry(female ? 0.56 : 0.62, 0.64, female ? 0.3 : 0.34), hoodieMat, 0, 1.3, 0);
  // hood collar
  addMesh(body, new THREE.BoxGeometry(0.46, 0.16, 0.34), hoodieDarkMat, 0, 1.6, -0.06);
  // zipper / front stripe
  addMesh(body, new THREE.BoxGeometry(0.04, 0.6, 0.02), accentMat, 0, 1.3, female ? 0.155 : 0.176);
  if (female) {
    // scarf / dupatta hint
    addMesh(body, new THREE.BoxGeometry(0.5, 0.1, 0.36), accentMat, 0, 1.63, 0.0);
  }

  // backpack
  if (backpack) {
    addMesh(body, new THREE.BoxGeometry(0.42, 0.5, 0.18), darkMat, 0, 1.32, -0.27);
    addMesh(body, new THREE.BoxGeometry(0.42, 0.16, 0.06), accentMat, 0, 1.2, -0.37);
    for (const s of [-1, 1]) {
      addMesh(body, new THREE.BoxGeometry(0.06, 0.58, 0.04), darkMat, s * 0.21, 1.36, 0.18);
    }
  }

  // head
  const head = new THREE.Group();
  head.position.set(0, 1.74, 0);
  body.add(head);
  const skull = addMesh(head, new THREE.SphereGeometry(0.185, 14, 12), skinMat, 0, 0, 0);
  skull.scale.set(0.95, 1.06, 1.0);
  const hairMesh = addMesh(head, new THREE.SphereGeometry(0.196, 14, 12), hairMat, 0, 0.045, -0.02);
  hairMesh.scale.set(0.98, 0.92, 1.0);
  // eyes
  for (const s of [-1, 1]) {
    addMesh(head, new THREE.BoxGeometry(0.035, 0.03, 0.02), darkMat, s * 0.07, 0.01, 0.176);
  }
  // nose
  addMesh(head, new THREE.BoxGeometry(0.035, 0.055, 0.04), skinMat, 0, -0.02, 0.195);
  if (cap) {
    // guard cap
    const capMat = mat(0x1f2933, 0.8);
    const capTop = addMesh(head, new THREE.CylinderGeometry(0.2, 0.21, 0.12, 12), capMat, 0, 0.16, 0);
    const brim = addMesh(head, new THREE.BoxGeometry(0.3, 0.03, 0.2), capMat, 0, 0.11, 0.24);
    addMesh(head, new THREE.BoxGeometry(0.12, 0.06, 0.02), accentMat, 0, 0.15, 0.21);
    capTop.castShadow = true;
    brim.castShadow = true;
  } else if (female) {
    // long hair
    const tail = addMesh(head, new THREE.BoxGeometry(0.36, 0.42, 0.2), hairMat, 0, -0.24, -0.2);
    tail.rotation.x = 0.12;
  }

  // arms
  const makeArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.39, 1.55, 0);
    body.add(shoulder);
    addMesh(shoulder, new THREE.BoxGeometry(0.16, 0.46, 0.18), sleeveMat, 0, -0.23, 0);
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.46, 0);
    shoulder.add(elbow);
    addMesh(elbow, new THREE.BoxGeometry(0.14, 0.42, 0.16), sleeveMat, 0, -0.21, 0);
    addMesh(elbow, new THREE.SphereGeometry(0.082, 10, 8), skinMat, 0, -0.46, 0);
    return { shoulder, elbow };
  };
  const armL = makeArm(-1); // character's left (-x)
  const armR = makeArm(1);

  // legs
  const makeLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.155, 0.88, 0);
    body.add(hip);
    addMesh(hip, new THREE.BoxGeometry(0.22, 0.46, 0.24), pantsMat, 0, -0.23, 0);
    const knee = new THREE.Group();
    knee.position.set(0, -0.46, 0);
    hip.add(knee);
    addMesh(knee, new THREE.BoxGeometry(0.19, 0.44, 0.21), pantsMat, 0, -0.22, 0);
    addMesh(knee, new THREE.BoxGeometry(0.21, 0.12, 0.35), shoeMat, 0, -0.45, 0.055);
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
    parts: {
      body,
      torso,
      head,
      shoulderL: armL.shoulder,
      shoulderR: armR.shoulder,
      elbowL: armL.elbow,
      elbowR: armR.elbow,
      hipL: legL.hip,
      hipR: legR.hip,
      kneeL: legL.knee,
      kneeR: legR.knee,
    },
  };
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
    this.distanceToPartner = Infinity;

    this.rig = createHuman({
      hoodie: new THREE.Color(profile.color),
      pants: 0x22252c,
      accent: profile.wing === 'boys' ? 0x53a7ff : 0xff7fb2,
      female: profile.wing === 'girls',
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
      fi = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
      ri = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    }
    _fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    _dir.set(0, 0, 0).addScaledVector(_fwd, fi).addScaledVector(_right, ri);
    if (_dir.lengthSq() > 0) _dir.normalize();

    const wantSprint = !!(keys.ShiftLeft || keys.ShiftRight) && !this.crouching && _dir.lengthSq() > 0;
    this.sprinting = wantSprint;
    const maxSpeed = this.crouching ? 2.15 : wantSprint ? 7.0 : 4.35;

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
