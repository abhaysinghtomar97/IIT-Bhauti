import * as THREE from 'three';
import { LAYOUT } from '../world/layout.js';
import { createHuman, animateHuman } from './player.js';
import { makeTextSprite } from '../signage.js';

const ROUTES = [
  { name: 'Road West', speed: 1.75, points: [[-144, 0], [-112, 0.5], [-78, 0], [-50, 0.4]] },
  { name: 'Chokepoint', speed: 1.45, points: [[-25, -10.2], [-14.5, -10.6], [-14.5, 2.2], [-26, 2.6]] },
  { name: 'Road East North', speed: 1.7, points: [[-5, -2.6], [24, -2.6], [52, -2.4]] },
  { name: 'Road East South', speed: 1.7, points: [[56, 2.8], [24, 2.8], [-5, 2.6]] },
  { name: 'South Sidewalk', speed: 1.65, points: [[-66, 14.8], [-38, 14.8], [2, 14.8], [42, 14.8]] },
];

const CHOKEPOINT_X = -20;
const GIRLS_SAFE_X = -8;

export function isInAnyRoom(world, pos) {
  for (const room of world.rooms) {
    const b = room.inside;
    if (
      b &&
      Math.abs(pos.y - b.floorY) < 1 &&
      pos.x > b.minX &&
      pos.x < b.maxX &&
      pos.z > b.minZ &&
      pos.z < b.maxZ
    ) {
      return true;
    }
  }
  return false;
}

export function isSafeZone(world, player) {
  if (isInAnyRoom(world, player.pos)) return true;
  if (player.pos.z > -10.8) return false;
  if (player.wing === 'boys') return player.pos.x < CHOKEPOINT_X;
  return player.pos.x > GIRLS_SAFE_X;
}

export class Guards {
  constructor(world) {
    this.world = world;
    this.curfew = false;
    this.alert = 0;
    this.spotted = false;
    this.alertLevel = 0;
    this.guards = [];
    this._ray = new THREE.Raycaster();
    this._origin = new THREE.Vector3();
    this._target = new THREE.Vector3();
    this._dir = new THREE.Vector3();
    this._lastTick = 0;

    ROUTES.forEach((route, i) => {
      const start = route.points[0];
      const next = route.points[1];
      const rig = createHuman({
        hoodie: 0xb09a66,
        pants: 0x262c34,
        cap: true,
        backpack: false,
        accent: 0xf2c230,
        skin: 0xb97f5c,
        hair: 0x14110e,
      });
      const group = rig.group;
      group.position.set(start[0], 0, start[1]);
      const yaw0 = Math.atan2(next[0] - start[0], next[1] - start[1]);
      group.rotation.y = yaw0;
      world.scene.add(group);

      const tag = makeTextSprite(`GUARD · ${route.name.toUpperCase()}`, {
        height: 0.25,
        bg: 'rgba(40,8,12,0.82)',
        border: 'rgba(255,80,95,0.75)',
        color: '#ffd9dd',
        fontSize: 42,
      });
      tag.position.set(0, 2.25, 0);
      group.add(tag);

      // Flashlight cone (additive volumetric look)
      const coneLen = 12.5;
      const coneGeo = new THREE.ConeGeometry(2.25, coneLen, 22, 1, true);
      coneGeo.rotateX(-Math.PI / 2);
      coneGeo.translate(0, 0, coneLen / 2);
      const coneMat = new THREE.MeshBasicMaterial({
        color: 0xffd58a,
        transparent: true,
        opacity: 0.13,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        fog: false,
      });
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(0.3, 1.38, 0.35);
      cone.visible = false;
      cone.renderOrder = 4;
      group.add(cone);

      // Real flickering spotlight
      const spot = new THREE.SpotLight(0xffe2a8, 0, 36, 0.42, 0.6, 1.35);
      spot.position.set(0.3, 1.45, 0.35);
      const spotTarget = new THREE.Object3D();
      spotTarget.position.set(0.3, 0.9, 11);
      group.add(spotTarget);
      spot.target = spotTarget;
      group.add(spot);

      // small torch in hand
      const torch = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.24, 8), new THREE.MeshStandardMaterial({ color: 0x20242a, roughness: 0.5, metalness: 0.6 }));
      torch.rotation.x = Math.PI / 2;
      torch.position.set(0.3, 1.38, 0.42);
      group.add(torch);

      this.guards.push({
        id: i,
        name: route.name,
        route,
        speed: route.speed,
        points: route.points,
        idx: 1,
        dir: 1,
        group,
        rig,
        yaw: yaw0,
        pos: new THREE.Vector3(start[0], 0, start[1]),
        cone,
        coneMat,
        spot,
        torch,
        whistleTimer: 0,
        moving: 0,
        time: Math.random() * 10,
        phase: 'stand',
      });
    });
  }

  /** Trigger 7:00 PM curfew: guards freeze, raise arm & blow whistle, flashlights on. */
  onCurfew() {
    if (this.curfew) return;
    this.curfew = true;
    this.alert = 0;
    for (const barrier of this.world.barriers) {
      barrier.collider.enabled = true;
      for (const arm of barrier.arms) arm.group.rotation.x = 0;
    }
    for (const g of this.guards) {
      g.whistleTimer = 2.1;
      g.spot.intensity = 48;
      g.cone.visible = true;
    }
  }

  setAlertLevel(level = 0) {
    this.alertLevel = Math.max(0, Math.min(2, level));
    const scale = 1 + this.alertLevel * 0.1;
    for (const guard of this.guards) {
      guard.cone.scale.set(scale, scale, scale);
      guard.spot.distance = 36 + this.alertLevel * 5;
      guard.spot.angle = 0.42 + this.alertLevel * 0.08;
    }
  }

  /** Reset guards to pre-curfew state (used on full restart). */
  resetCurfew() {
    this.curfew = false;
    this.alert = 0;
    for (const barrier of this.world.barriers) {
      barrier.collider.enabled = false;
      for (const arm of barrier.arms) arm.group.rotation.x = arm.raisedRotation;
    }
    for (const g of this.guards) {
      g.whistleTimer = 0;
      g.spot.intensity = 0;
      g.cone.visible = false;
    }
  }

  resetAlert() {
    this.alert = 0;
    this.spotted = false;
  }

  _advance(g, dt) {
    const target = g.points[g.idx];
    const dx = target[0] - g.pos.x;
    const dz = target[1] - g.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.45) {
      if (g.idx >= g.points.length - 1) g.dir = -1;
      else if (g.idx <= 0) g.dir = 1;
      g.idx = Math.max(0, Math.min(g.points.length - 1, g.idx + g.dir));
      return 0;
    }
    const patrolSpeed = g.speed * (1 + this.alertLevel * 0.3);
    const step = Math.min(dist, patrolSpeed * dt);
    g.pos.x += (dx / dist) * step;
    g.pos.z += (dz / dist) * step;
    const targetYaw = Math.atan2(dx, dz);
    let diff = targetYaw - g.yaw;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    g.yaw += diff * Math.min(1, dt * 6);
    return patrolSpeed;
  }

  /**
   * @returns {{alert:number, spotted:boolean, safe:boolean, hidden:boolean, seenBy:object|null}}
   */
  update(dt, time, player, audio) {
    this.spotted = false;
    let seenBy = null;
    const safe = player ? isSafeZone(this.world, player) : true;
    const inRoom = player ? isInAnyRoom(this.world, player.pos) : false;

    for (const g of this.guards) {
      g.time += dt;
      let speed = 0;

      if (g.whistleTimer > 0) {
        g.whistleTimer -= dt;
        // stand still and hold the whistle pose
      } else if (this.curfew) {
        speed = this._advance(g, dt);
      }
      g.moving = speed;
      if (speed > 0.05) g.phase = 'patrol';
      else g.phase = this.curfew ? 'watch' : 'stand';

      // sync transform
      g.group.position.set(g.pos.x, 0, g.pos.z);
      g.group.rotation.y = g.yaw;

      animateHuman(g.rig, dt, { speed, sprint: false, crouching: false, time: g.time });
      if (g.whistleTimer > 0) {
        // arm up, whistle pose
        g.rig.parts.shoulderR.rotation.x = -2.5;
        g.rig.parts.shoulderR.rotation.z = -0.28;
        g.rig.parts.elbowR.rotation.x = -0.3;
        g.rig.parts.head.rotation.x = -0.22;
      }
      if (this.curfew) {
        g.coneMat.opacity = 0.115 + Math.sin(time * 7 + g.id * 1.7) * 0.018;
        g.cone.visible = true;
        g.spot.intensity = 46 + Math.sin(time * 5 + g.id) * 4;
      } else {
        g.cone.visible = false;
        g.spot.intensity = 0;
      }
    }

    // ---------------- detection ----------------
    let visibleAny = false;
    if (this.curfew && player && !safe && !inRoom) {
      const hidden = player.hidden;
      const crouchFactor = player.crouching ? 0.62 : 1;
      const bushFactor = hidden ? 0.3 : 1;
      const sprintFactor = player.sprinting ? 1.1 : 1;

      for (const g of this.guards) {
        if (g.whistleTimer > 0) continue;
        const dx = player.pos.x - g.pos.x;
        const dz = player.pos.z - g.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.001) continue;
        const range = 15.5 * (1 + this.alertLevel * 0.28) * crouchFactor * bushFactor * sprintFactor;
        if (dist > range) continue;

        // field of view
        const fx = Math.sin(g.yaw);
        const fz = Math.cos(g.yaw);
        const dot = (dx * fx + dz * fz) / dist;
        if (dist > 2.6 && dot < 0.83) continue; // ~34 deg half angle

        // line of sight against solid occluders
        this._origin.set(
          g.pos.x + this.world.scene.position.x,
          1.55 + this.world.scene.position.y,
          g.pos.z + this.world.scene.position.z
        );
        this._target.set(
          player.pos.x + this.world.scene.position.x,
          1.1 + this.world.scene.position.y,
          player.pos.z + this.world.scene.position.z
        );
        this._dir.copy(this._target).sub(this._origin);
        const len = this._dir.length();
        this._dir.divideScalar(len || 1);
        this._ray.set(this._origin, this._dir);
        this._ray.far = len - 0.45;
        this._ray.near = 0.1;
        let blocked = false;
        if (this.world.occluders.length) {
          const hits = this._ray.intersectObjects(this.world.occluders, false);
          if (hits.length) blocked = true;
        }
        if (blocked) continue;

        visibleAny = true;
        if (!seenBy || dist < seenBy.dist) seenBy = { guard: g, dist };
      }
    }

    if (visibleAny) {
      const rate = 1.85 * (player && player.crouching ? 0.78 : 1) * (player && player.hidden ? 0.55 : 1);
      this.alert = Math.min(1.0001, this.alert + dt * rate);
      if (audio && (this.alert > 0.33 && this._lastTick <= 0.33)) audio.alertTick();
      if (audio && (this.alert > 0.68 && this._lastTick <= 0.68)) audio.alertTick();
    } else {
      this.alert = Math.max(0, this.alert - dt * 1.15);
    }
    this._lastTick = this.alert;
    this.spotted = this.alert >= 1;

    return {
      alert: Math.min(1, this.alert),
      spotted: this.spotted,
      safe,
      hidden: !!(player && player.hidden),
      inRoom,
      seenBy,
    };
  }
}
