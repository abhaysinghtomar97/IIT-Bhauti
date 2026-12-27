import * as THREE from 'three';
import { io } from 'socket.io-client';
import { createHuman, animateHuman } from './entities/player.js';
import { makeTextSprite, makeBubbleSprite, makeHeartSprite } from './signage.js';

function serverUrl() {
  if (import.meta.env.VITE_SERVER_URL) return import.meta.env.VITE_SERVER_URL;
  if (import.meta.env.DEV) {
    return `${location.protocol}//${location.hostname}:3001`;
  }
  return location.origin;
}

export class Net {
  constructor(world, callbacks = {}) {
    this.world = world;
    this.cb = callbacks;
    this.socket = null;
    this.connected = false;
    this.selfId = null;
    this.localPlayer = null;
    this.remotes = new Map();
    this.partnerId = null;
    this.partnerStudentId = '';
    this.partnerDistance = Infinity;
    this.bubbles = [];
    this.stateAcc = 0;
    this.time = 0;
    this.warnedOffline = false;
    this.onlineCount = 1;
    this._lastSnapshotAt = 0;

    // heart beacon
    const beacon = new THREE.Group();
    this.heart = makeHeartSprite(1.35);
    this.heart.position.y = 3.1;
    beacon.add(this.heart);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xff5c95,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.3, 26, 10, 1, true), beamMat);
    this.beam.position.y = 13;
    beacon.add(this.beam);
    beacon.visible = false;
    beacon.renderOrder = 15;
    world.scene.add(beacon);
    this.beacon = beacon;
  }

  connect(profile, localPlayer) {
    this.localPlayer = localPlayer;
    this.profile = profile;
    const url = serverUrl();
    try {
      this.socket = io(url, {
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 2500,
        timeout: 2500,
        autoConnect: true,
      });
    } catch (err) {
      this.setConnected(false, true);
      return;
    }

    const s = this.socket;
    s.on('connect', () => {
      this.selfId = s.id;
      this.setConnected(true);
      s.emit('join', {
        studentId: profile.studentId,
        wing: profile.wing,
        color: profile.color,
        x: localPlayer.pos.x,
        y: 0,
        z: localPlayer.pos.z,
        rotY: localPlayer.modelYaw,
      });
    });
    s.on('disconnect', () => {
      this.setConnected(false);
      this.clearPartner();
      this.clearRemotes();
    });
    s.on('connect_error', () => {
      this.setConnected(false, true);
    });

    s.on('snapshot', (data) => {
      this._lastSnapshotAt = performance.now();
      const players = Array.isArray(data?.players) ? data.players : [];
      this.onlineCount = Math.max(1, players.length);
      const seen = new Set();
      for (const p of players) {
        if (p.id === this.selfId) continue;
        seen.add(p.id);
        let remote = this.remotes.get(p.id);
        if (!remote) remote = this.createRemote(p);
        this.updateRemoteData(remote, p);
      }
      for (const [id, remote] of this.remotes) {
        if (!seen.has(id)) this.removeRemote(id);
      }
      if (typeof this.cb.onCount === 'function') this.cb.onCount(this.onlineCount, this.connected);
    });

    s.on('chat', (msg) => {
      if (!msg || !msg.text) return;
      const text = String(msg.text).slice(0, 80);
      if (msg.id === this.selfId) {
        this.spawnBubble(this.localPlayer.group, text, 2.55);
      } else {
        const remote = this.remotes.get(msg.id);
        if (remote) {
          remote.msg = text;
          this.spawnBubble(remote.group, text, 2.5);
        }
      }
      if (typeof this.cb.onChat === 'function') {
        this.cb.onChat({ id: msg.id, studentId: msg.studentId, wing: msg.wing, text, own: msg.id === this.selfId });
      }
    });

    s.on('paired', (data) => {
      this.partnerId = data.partner.id;
      this.partnerStudentId = data.partner.studentId;
      this.beacon.visible = true;
      if (typeof this.cb.onPaired === 'function') this.cb.onPaired(data.partner);
    });

    s.on('unpaired', () => {
      this.clearPartner();
      if (typeof this.cb.onUnpaired === 'function') this.cb.onUnpaired();
    });

    s.on('pair-error', (data) => {
      if (typeof this.cb.onPairError === 'function') this.cb.onPairError(data?.message || 'Pair failed');
    });
  }

  setConnected(ok, showWarn = false) {
    const changed = this.connected !== ok;
    this.connected = ok;
    if (typeof this.cb.onStatus === 'function' && (changed || showWarn)) {
      this.cb.onStatus(ok, showWarn && !this.warnedOffline);
    }
    if (!ok && showWarn) this.warnedOffline = true;
  }

  clearPartner() {
    this.partnerId = null;
    this.partnerStudentId = '';
    this.partnerDistance = Infinity;
    this.beacon.visible = false;
  }

  createRemote(p) {
    const rig = createHuman({
      hoodie: new THREE.Color(p.color || '#1f6feb'),
      pants: 0x22252c,
      accent: p.wing === 'boys' ? 0x53a7ff : 0xff7fb2,
      female: p.wing === 'girls',
      backpack: true,
    });
    const group = rig.group;
    group.position.set(p.x || 0, 0, p.z || 0);
    group.rotation.y = p.rotY || 0;
    this.world.scene.add(group);

    const tag = makeTextSprite(p.studentId || 'STUDENT', {
      sub: p.wing === 'boys' ? 'BOYS HOSTEL' : 'GIRLS HOSTEL',
      height: 0.31,
      border: p.wing === 'boys' ? 'rgba(83,167,255,0.85)' : 'rgba(255,127,178,0.85)',
    });
    tag.position.set(0, 2.32, 0);
    group.add(tag);

    const remote = {
      id: p.id,
      data: { ...p },
      group,
      rig,
      tag,
      target: new THREE.Vector3(p.x || 0, 0, p.z || 0),
      yaw: p.rotY || 0,
      speed: 0,
      moving: false,
      sprinting: false,
      crouching: false,
      msgAt: 0,
      phase: Math.random() * 6,
      time: Math.random() * 10,
    };
    this.remotes.set(p.id, remote);
    if (typeof this.cb.onCount === 'function') this.cb.onCount(this.onlineCount, this.connected);
    return remote;
  }

  updateRemoteData(remote, p) {
    remote.data = { ...remote.data, ...p };
    remote.target.set(p.x || 0, 0, p.z || 0);
    remote.yaw = p.rotY || 0;
    remote.moving = !!p.moving;
    remote.sprinting = !!p.sprinting;
    remote.crouching = !!p.crouching;
    remote.speed = typeof p.speed === 'number' ? p.speed : 0;
  }

  removeRemote(id) {
    const r = this.remotes.get(id);
    if (!r) return;
    this.world.scene.remove(r.group);
    // remove bubbles owned by this remote
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      if (this.bubbles[i].owner === id) {
        this.world.scene.remove(this.bubbles[i].sprite);
        this.bubbles.splice(i, 1);
      }
    }
    this.remotes.delete(id);
    if (this.partnerId === id) {
      this.clearPartner();
      if (typeof this.cb.onUnpaired === 'function') this.cb.onUnpaired();
    }
  }

  clearRemotes() {
    for (const id of [...this.remotes.keys()]) this.removeRemote(id);
  }

  spawnBubble(ownerGroupLike, text, yOff = 2.5, ttl = 5200, joinPing = false) {
    const sprite = makeBubbleSprite(joinPing ? `${text} joined` : text);
    const entry = {
      sprite,
      ownerGroup: ownerGroupLike,
      owner: null,
      yOff,
      expires: performance.now() + ttl + (joinPing ? 1200 : 0),
    };
    // find owning remote id (if any)
    for (const [id, r] of this.remotes) {
      if (r.group === ownerGroupLike) {
        entry.owner = id;
        break;
      }
    }
    entry.sprite.position.copy(ownerGroupLike.position);
    entry.sprite.position.y += yOff;
    this.world.scene.add(entry.sprite);
    this.bubbles.push(entry);
    return entry;
  }

  sendChat(text) {
    const clean = String(text || '').trim().slice(0, 80);
    if (!clean) return;
    if (this.connected && this.socket) {
      this.socket.emit('chat', { text: clean });
    } else {
      // offline echo
      this.spawnBubble(this.localPlayer.group, clean, 2.55);
      if (typeof this.cb.onChat === 'function') {
        this.cb.onChat({ id: 'local', studentId: this.profile.studentId, wing: this.profile.wing, text: clean, own: true });
      }
    }
  }

  requestPair(targetId) {
    const id = String(targetId || '').trim();
    if (!id) {
      if (typeof this.cb.onPairError === 'function') this.cb.onPairError('Enter your partner’s Student ID first');
      return;
    }
    if (!this.connected || !this.socket) {
      if (typeof this.cb.onPairError === 'function') {
        this.cb.onPairError('Multiplayer offline — run "node server.js" to pair up');
      }
      return;
    }
    if (id.toLowerCase() === String(this.profile.studentId).toLowerCase()) {
      if (typeof this.cb.onPairError === 'function') this.cb.onPairError('You cannot pair with yourself');
      return;
    }
    this.socket.emit('pair', { targetId: id });
  }

  update(dt, localPlayer, time) {
    this.time = time;
    this.localPlayer = localPlayer;

    // ---- send local state at 20 Hz ----
    this.stateAcc += dt;
    if (this.stateAcc >= 0.05) {
      this.stateAcc = 0;
      if (this.connected && this.socket && localPlayer) {
        this.socket.emit('state', {
          x: +localPlayer.pos.x.toFixed(2),
          y: 0,
          z: +localPlayer.pos.z.toFixed(2),
          rotY: +localPlayer.modelYaw.toFixed(3),
          moving: localPlayer.speed > 0.35,
          sprinting: localPlayer.sprinting,
          crouching: localPlayer.crouching,
          speed: +localPlayer.speed.toFixed(2),
        });
      }
    }

    // ---- interpolate remote avatars ----
    for (const [id, r] of this.remotes) {
      const beforeX = r.group.position.x;
      const beforeZ = r.group.position.z;
      const k = 1 - Math.exp(-dt * 11);
      r.group.position.x += (r.target.x - r.group.position.x) * k;
      r.group.position.z += (r.target.z - r.group.position.z) * k;
      // yaw smoothing
      let diff = r.yaw - r.group.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      r.group.rotation.y += diff * Math.min(1, dt * 9);

      const moved = Math.hypot(r.group.position.x - beforeX, r.group.position.z - beforeZ);
      const derived = dt > 0 ? Math.min(8, moved / dt) : 0;
      const animSpeed = r.moving ? Math.max(r.speed, derived, 2.2) : derived;
      r.time += dt;
      animateHuman(r.rig, dt, {
        speed: animSpeed,
        sprint: r.sprinting,
        crouching: r.crouching,
        time: r.time,
      });
    }

    // ---- bubbles ----
    const now = performance.now();
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      if (now > b.expires) {
        this.world.scene.remove(b.sprite);
        if (b.sprite.material.map) b.sprite.material.map.dispose();
        b.sprite.material.dispose();
        this.bubbles.splice(i, 1);
        continue;
      }
      b.sprite.position.set(b.ownerGroup.position.x, b.yOff, b.ownerGroup.position.z);
      if (b.owner !== null) {
        const r = this.remotes.get(b.owner);
        if (r) b.sprite.position.y = b.yOff - r.rig.crouch * 0.35;
      } else if (this.localPlayer) {
        b.sprite.position.y = b.yOff - this.localPlayer.rig.crouch * 0.35;
      }
      // gentle float
      b.sprite.position.y += Math.sin(this.time * 2.2 + i) * 0.03;
    }

    // ---- heart beacon / partner tracking ----
    if (this.partnerId) {
      const r = this.remotes.get(this.partnerId);
      if (r) {
        this.beacon.visible = true;
        this.beacon.position.set(r.group.position.x, 0, r.group.position.z);
        this.heart.position.y = 3.05 + Math.sin(this.time * 3.2) * 0.22;
        this.heart.material.rotation = Math.sin(this.time * 1.8) * 0.15;
        this.beam.material.opacity = 0.22 + Math.sin(this.time * 2.6) * 0.06;
        this.partnerDistance = localPlayer ? localPlayer.pos.distanceTo(r.group.position) : Infinity;
      } else {
        this.beacon.visible = false;
        this.partnerDistance = Infinity;
      }
    } else {
      this.beacon.visible = false;
      this.partnerDistance = Infinity;
    }
  }
}
