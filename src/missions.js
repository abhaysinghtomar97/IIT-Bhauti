import * as THREE from 'three';
import { LAYOUT, oppositeWing } from './world/layout.js';
import { M } from './world/materials.js';
import { addCollider } from './world/helpers.js';
import { makeHeartSprite } from './signage.js';

const START_MINUTES = 18 * 60 + 55;
const CURFEW_MINUTES = 19 * 60;

const MISSION_NAMES = {
  1: 'Beat the 7 PM Whistle',
  2: 'Midnight Cravings',
  3: 'The G-to-J Ghost Run',
  4: 'Find Your Partner in Rooms',
  5: 'Warden Lockdown',
  6: 'Free Roam',
};

const ACADEMIC_ROUTE = [
  { x: -145, z: 30.5, label: 'Block G entrance' },
  { x: -130, z: 51, label: 'West corridor' },
  { x: -43, z: 51, label: 'Admin corridor' },
  { x: 50, z: 53, label: 'East corridor' },
  { x: 75, z: 30.5, label: 'Block J exit' },
];

const SNACK_OUTLETS = [
  { key: 'urbanVadaPav', label: 'Urban', offsetZ: 5.2 },
  { key: 'amul', label: 'Amul', offsetZ: 4.4 },
  { key: 'brio', label: 'Brio', offsetZ: 4.2 },
  { key: 'nescafe', label: 'Nescafé', offsetZ: 5 },
];

function hashSeed(value) {
  let hash = 2166136261;
  for (const char of String(value)) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function distanceXZ(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function barrierFor(wing) {
  return LAYOUT.barriers.find((barrier) => barrier.name.startsWith(wing === 'boys' ? 'BOYS' : 'GIRLS'));
}

export class MissionSystem {
  constructor(world, profile) {
    this.world = world;
    this.profile = profile;
    this.current = 1;
    this.freeRoam = false;
    this.transitionRemaining = 0;
    this.nextMission = null;
    this.snackPicked = false;
    this.passedCafe = false;
    this.partnerMet = false;
    this.routeCheckpoint = 0;
    this.groundsVisited = new Set();
    this.hintsShown = new Set();
    this.partnerRoom = null;
    this.partnerStudent = null;
    this.partnerHeart = null;
    this.snackOutlet = this.pickSnackOutlet();
    this.createCafeBlockade();
    this.createSnackParcel();
    this.enterMission(1);
  }

  createSnackParcel() {
    this.parcelGroup = new THREE.Group();
    this.parcelGroup.position.set(this.snackOutlet.x, 0, this.snackOutlet.z);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.3, 0.38), M.woodLight);
    box.position.y = 0.28;
    this.parcelGroup.add(box);
    const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.32, 0.4), M.red);
    ribbon.position.set(0, 0.29, 0);
    this.parcelGroup.add(ribbon);
    this.parcelGroup.visible = false;
    this.world.scene.add(this.parcelGroup);
  }

  createCafeBlockade() {
    this.blockadeGroup = new THREE.Group();
    this.blockadeGroup.position.set(LAYOUT.outlets.cafe2004.x, 0, -2.6);
    this.blockadeGroup.visible = false;
    for (const x of [-7.4, 7.4]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.8, 0.3), M.concreteDark);
      post.position.set(x, 0.9, 0);
      this.blockadeGroup.add(post);
    }
    for (const y of [0.55, 1.2]) {
      for (let index = 0; index < 10; index++) {
        const segment = new THREE.Mesh(
          new THREE.BoxGeometry(1.48, 0.18, 0.14),
          index % 2 ? M.red : M.yellow
        );
        segment.position.set(-6.66 + index * 1.48, y, 0);
        this.blockadeGroup.add(segment);
      }
    }
    this.world.scene.add(this.blockadeGroup);
    this.blockadeCollider = addCollider(
      this.world,
      LAYOUT.outlets.cafe2004.x - 7.5,
      LAYOUT.outlets.cafe2004.x + 7.5,
      -2.72,
      -2.48,
      { tag: 'mission-cafe-blockade', enabled: false }
    );
  }

  pickSnackOutlet() {
    const seed = hashSeed(this.profile.studentId || 'student');
    const outlet = SNACK_OUTLETS[seed % SNACK_OUTLETS.length];
    const place = LAYOUT.outlets[outlet.key];
    return { ...outlet, x: place.x, z: place.z + outlet.offsetZ };
  }

  get targetWing() {
    return oppositeWing(this.profile.wing);
  }

  get targetHostel() {
    return this.world.hostelBuildings.find((hostel) => hostel.wing === this.targetWing) || null;
  }

  get targetGate() {
    const hostel = this.targetHostel;
    if (!hostel) return null;
    return {
      x: hostel.data.x,
      z: hostel.data.z + LAYOUT.hostel.depth / 2 + 1.2,
    };
  }

  get missionTitle() {
    return MISSION_NAMES[this.current] || MISSION_NAMES[6];
  }

  enterMission(number) {
    this.current = number;
    this.snackPicked = false;
    this.passedCafe = false;
    this.partnerMet = false;
    this.routeCheckpoint = 0;
    this.groundsVisited.clear();
    this.hintsShown.clear();
    this.clearPartnerTag();
    if (this.blockadeGroup) {
      this.blockadeGroup.visible = number === 3;
      this.blockadeCollider.enabled = number === 3;
    }
    this.parcelGroup.visible = number === 2 && !this.snackPicked;

    if (number === 4) this.selectPartnerRoom();
    return this.getSpawn(number);
  }

  clearPartnerTag() {
    if (this.partnerHeart && this.partnerHeart.parent) {
      this.partnerHeart.parent.remove(this.partnerHeart);
    }
    this.partnerHeart = null;
    this.partnerRoom = null;
    this.partnerStudent = null;
  }

  selectPartnerRoom() {
    const floorRooms = (this.world.roomsByWing[this.targetWing] || []).filter((room) => room.floor === 0);
    if (!floorRooms.length) return;
    const seed = hashSeed(`${this.profile.studentId}|partner-room`);
    this.partnerRoom = floorRooms[seed % floorRooms.length];
    const students = this.partnerRoom.students || [];
    if (!students.length) return;
    this.partnerStudent = students[(seed >>> 8) % students.length];
    this.partnerHeart = makeHeartSprite(0.52);
    this.partnerHeart.position.set(0, 2.25, 0);
    this.partnerHeart.visible = false;
    this.partnerStudent.rig.group.add(this.partnerHeart);
  }

  getSpawn(number = this.current) {
    if (number === 1) {
      return { x: LAYOUT.se.rangManch.x, z: LAYOUT.se.rangManch.z + 11, y: 0, yaw: 0 };
    }
    if (number === 2) {
      const spawn = LAYOUT.spawn[this.profile.wing];
      return { x: spawn.x, z: -7.5, y: 0, yaw: Math.PI };
    }
    if (number === 3) return { x: -32, z: -12, y: 0, yaw: Math.PI };

    const gate = this.targetGate;
    if (gate) {
      return { x: gate.x, z: gate.z, y: 0, yaw: 0 };
    }
    const spawn = LAYOUT.spawn[this.targetWing];
    return { x: spawn.x, z: spawn.z, y: 0, yaw: spawn.yaw };
  }

  retry() {
    this.transitionRemaining = 0;
    this.nextMission = null;
    this.freeRoam = false;
    const spawn = this.enterMission(this.current);
    return {
      spawn,
      gameMinutes: this.current === 1 ? START_MINUTES : CURFEW_MINUTES,
      curfew: this.current !== 1,
      alertLevel: this.current >= 5 ? 2 : this.current === 3 ? 1 : 0,
    };
  }

  setFreeRoam(enabled = true) {
    this.freeRoam = enabled;
    if (enabled) {
      this.current = 6;
      this.transitionRemaining = 0;
      this.nextMission = null;
      this.clearPartnerTag();
      this.blockadeGroup.visible = false;
      this.blockadeCollider.enabled = false;
      this.parcelGroup.visible = false;
    }
  }

  completeCurrent() {
    if (this.transitionRemaining > 0 || this.freeRoam) return null;
    this.nextMission = this.current + 1;
    this.transitionRemaining = 3;
    return { completed: true, mission: this.current };
  }

  update(dt, player, gameMinutes, curfew) {
    if (this.transitionRemaining > 0) {
      this.transitionRemaining = Math.max(0, this.transitionRemaining - dt);
      if (this.transitionRemaining === 0) {
        const next = this.nextMission;
        this.nextMission = null;
        const spawn = next > 5 ? null : this.enterMission(next);
        if (next > 5) this.setFreeRoam(true);
        return { transitionFinished: true, mission: this.current, spawn };
      }
      return { transitioning: true };
    }
    if (this.freeRoam) return {};

    if (this.current === 1) {
      const barrier = barrierFor(this.profile.wing);
      const crossed =
        barrier &&
        Math.abs(player.pos.z - LAYOUT.road.z) <= LAYOUT.road.halfWidth + 1.2 &&
        (this.profile.wing === 'boys'
          ? player.pos.x < barrier.x - 1.5
          : player.pos.x > barrier.x + 1.5);
      if (crossed && !curfew) return this.completeCurrent() || {};
      if (curfew) return { failed: true, reason: 'The 7:00 PM whistle beat you to the barrier.' };
    }

    if (this.current === 2 && this.snackPicked && !this.passedCafe) {
      const cafe = LAYOUT.outlets.cafe2004;
      if (distanceXZ(player.pos, cafe) < 14) this.passedCafe = true;
    }

    if (this.current === 3) {
      const checkpoint = ACADEMIC_ROUTE[this.routeCheckpoint];
      if (checkpoint && distanceXZ(player.pos, checkpoint) < 5.2) {
        this.routeCheckpoint++;
        if (this.routeCheckpoint >= ACADEMIC_ROUTE.length) return this.completeCurrent() || {};
      }
      if (!this.hintsShown.has('block-g') && distanceXZ(player.pos, ACADEMIC_ROUTE[0]) < 22) {
        this.hintsShown.add('block-g');
        return { hint: 'Hostel Rd is blocked! Take the covered academic corridor from Block G to Block J; follow each checkpoint.' };
      }
    }

    if (this.current === 4) {
      const insidePartnerRoom = this.partnerRoom && this.isInsideRoom(this.partnerRoom, player.pos);
      if (this.partnerHeart) this.partnerHeart.visible = !!insidePartnerRoom && !this.partnerMet;
      const insideOppositeHostel = this.world.rooms.some(
        (room) => room.wing === this.targetWing && this.isInsideRoom(room, player.pos)
      );
      if (insideOppositeHostel && !this.hintsShown.has('opposite-hostel-room')) {
        this.hintsShown.add('opposite-hostel-room');
        return { hint: 'Check the room with [E]. Hide inside if a corridor guard approaches.' };
      }
      if (this.partnerMet && this.crossedBarrierFromTarget(player.pos)) {
        return this.completeCurrent() || {};
      }
    }

    if (this.current === 5) {
      const construction = LAYOUT.se.underConstruction;
      if (!this.hintsShown.has('construction') && this.inConstruction(player.pos)) {
        this.hintsShown.add('construction');
        return { hint: 'Construction flank cleared. Cross the outer grounds and reach the Main Gate!' };
      }
      if (this.inConstruction(player.pos)) this.hintsShown.add('construction-passed');
      const grounds = LAYOUT.se.grounds;
      grounds.forEach((ground, index) => {
        if (
          Math.abs(player.pos.x - ground.x) <= ground.w / 2 &&
          Math.abs(player.pos.z - ground.z) <= ground.d / 2
        ) {
          this.groundsVisited.add(index);
        }
      });
      if (
        this.hintsShown.has('construction-passed') &&
        this.groundsVisited.size === grounds.length &&
        distanceXZ(player.pos, LAYOUT.mainGate) < 12
      ) {
        return this.completeCurrent() || {};
      }
    }

    return {};
  }

  isInsideRoom(room, pos) {
    const bounds = room.inside;
    return (
      Math.abs(pos.y - bounds.floorY) < 1 &&
      pos.x > bounds.minX &&
      pos.x < bounds.maxX &&
      pos.z > bounds.minZ &&
      pos.z < bounds.maxZ
    );
  }

  inConstruction(pos) {
    const zone = LAYOUT.se.underConstruction;
    return pos.x >= zone.xMin && pos.x <= zone.xMax && pos.z >= zone.zMin && pos.z <= zone.zMax;
  }

  crossedBarrierFromTarget(pos) {
    const barrier = barrierFor(this.targetWing);
    if (!barrier || Math.abs(pos.z - LAYOUT.road.z) > LAYOUT.road.halfWidth + 1.2) return false;
    return this.targetWing === 'boys' ? pos.x > barrier.x + 1.5 : pos.x < barrier.x - 1.5;
  }

  partnerPosition() {
    if (!this.partnerRoom || !this.partnerStudent) return null;
    const room = this.partnerRoom;
    const local = this.partnerStudent.rig.group.position;
    return {
      x: room.hostel.data.x + room.centerX + room.mirrorX * local.x,
      y: room.floorY + local.y,
      z: room.hostel.data.z + room.rowZ + local.z,
    };
  }

  gateDistance(player) {
    const gate = this.targetGate;
    return gate ? distanceXZ(player.pos, gate) : Infinity;
  }

  interactionPrompt(player, nearDoor, curfew) {
    if (this.current === 2 && curfew && !this.snackPicked && distanceXZ(player.pos, this.snackOutlet) < 4.4) {
      return `Pick up ${this.snackOutlet.label} snack parcel`;
    }
    if (
      this.current === 2 &&
      this.snackPicked &&
      this.passedCafe &&
      curfew &&
      this.gateDistance(player) < 4.2
    ) {
      return 'Enter opposite hostel gate';
    }
    if (this.current === 4 && !this.partnerMet && this.partnerRoom && this.partnerStudent) {
      const inside = this.isInsideRoom(this.partnerRoom, player.pos);
      const partner = this.partnerPosition();
      if (inside && partner && distanceXZ(player.pos, partner) < 2.7) return 'Talk to your partner';
    }
    if (!nearDoor) return '';
    return nearDoor.type === 'stairs'
      ? nearDoor.label
      : `${nearDoor.open ? 'Close' : 'Open'} ${nearDoor.label}`;
  }

  interact(player, nearDoor, curfew) {
    if (this.current === 2 && curfew && !this.snackPicked && distanceXZ(player.pos, this.snackOutlet) < 4.4) {
      this.snackPicked = true;
      this.parcelGroup.visible = false;
      return { type: 'snack', text: `${this.snackOutlet.label} parcel picked up.` };
    }
    if (
      this.current === 2 &&
      this.snackPicked &&
      this.passedCafe &&
      curfew &&
      this.gateDistance(player) < 4.2
    ) {
      return this.completeCurrent() || { type: 'gate' };
    }
    if (this.current === 4 && !this.partnerMet && this.partnerRoom && this.partnerStudent) {
      const inside = this.isInsideRoom(this.partnerRoom, player.pos);
      const partner = this.partnerPosition();
      if (inside && partner && distanceXZ(player.pos, partner) < 2.7) {
        this.partnerMet = true;
        if (this.partnerHeart) this.partnerHeart.visible = false;
        return { type: 'partner', text: 'Partner found! Now escape across the curfew line.' };
      }
    }
    if (nearDoor) return { type: 'door', door: nearDoor };
    return null;
  }

  objective(player, gameMinutes, curfew) {
    let text = '';
    let target = null;
    if (this.current === 1) {
      const barrier = barrierFor(this.profile.wing);
      text = 'Sprint across the Central Ground and cross your hostel barrier before 7:00 PM.';
      target = barrier ? { x: barrier.x, z: LAYOUT.road.z } : null;
    } else if (this.current === 2) {
      if (!curfew) {
        text = 'Reach the hostel road and hold until the 7:00 PM whistle.';
        target = LAYOUT.spawn[this.profile.wing];
      } else if (!this.snackPicked) {
        text = `Pick up the ${this.snackOutlet.label} snack parcel with [E].`;
        target = this.snackOutlet;
      } else if (!this.passedCafe) {
        text = 'Crouch through the Cafe 2004 patrol zone, using bushes for cover.';
        target = LAYOUT.outlets.cafe2004;
      } else {
        text = `Reach ${this.targetHostel ? this.targetHostel.data.name : 'the opposite hostel'} and press [E] at its gate.`;
        target = this.targetGate;
      }
    } else if (this.current === 3) {
      const checkpoint = ACADEMIC_ROUTE[this.routeCheckpoint];
      text = checkpoint
        ? `Follow the covered academic route: ${checkpoint.label} (${this.routeCheckpoint + 1}/${ACADEMIC_ROUTE.length}).`
        : 'Exit Block J beside the Girls’ Barrier.';
      target = checkpoint;
    } else if (this.current === 4) {
      if (this.partnerMet) {
        const barrier = barrierFor(this.targetWing);
        text = 'Escape the hostel side and cross the curfew line.';
        target = barrier ? { x: barrier.x, z: LAYOUT.road.z } : null;
      } else {
        text = 'Search the opposite hostel rooms; look for a heart and press [E] beside your partner.';
        const hostel = this.targetHostel;
        const insideHostel =
          hostel &&
          Math.abs(player.pos.x - hostel.data.x) < LAYOUT.hostel.width / 2 &&
          Math.abs(player.pos.z - hostel.data.z) < LAYOUT.hostel.depth / 2;
        target = insideHostel ? null : this.targetGate;
      }
    } else if (this.current === 5) {
      if (!this.inConstruction(player.pos)) {
        text = 'Flank behind the East wing through the Under Construction Zone.';
        target = { x: (LAYOUT.se.underConstruction.xMin + LAYOUT.se.underConstruction.xMax) / 2, z: (LAYOUT.se.underConstruction.zMin + LAYOUT.se.underConstruction.zMax) / 2 };
      } else if (this.groundsVisited.size < LAYOUT.se.grounds.length) {
        const ground = LAYOUT.se.grounds.find((_, index) => !this.groundsVisited.has(index));
        text = `Cross Outer Ground ${this.groundsVisited.size + 1} of ${LAYOUT.se.grounds.length}.`;
        target = ground;
      } else {
        text = 'Sprint to the Main Gate and escape campus.';
        target = LAYOUT.mainGate;
      }
    } else {
      text = 'Explore campus, chat, or pair with a friend using /pair StudentID.';
      target = null;
    }
    const distance = target ? `${Math.round(distanceXZ(player.pos, target))}m` : '';
    return {
      title: this.current <= 5 ? `MISSION ${this.current} · ${this.missionTitle}` : this.missionTitle,
      text,
      sub: this.current === 6 ? 'Free Roam · Chat and multiplayer remain available.' : '',
      distance,
    };
  }
}
