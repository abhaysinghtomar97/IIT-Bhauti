import * as THREE from 'three';
import { loadMaterials, M } from './world/materials.js';
import { setSignAnisotropy } from './signage.js';
import { LAYOUT, oppositeWing } from './world/layout.js';
import { createSky, buildCampus } from './world/campus.js';
import { buildBuildings } from './world/buildings.js';
import { buildOutlets } from './world/outlets.js';
import { buildHostelRooms, updateDoors, toggleDoor, roomForStudent, roomContains, useStairs } from './world/hostelRoom.js';
import { Player } from './entities/player.js';
import { Guards } from './entities/guards.js';
import { Net } from './net.js';
import { Hud } from './hud.js';
import { CampusAudio } from './audio.js';

const START_MINUTES = 18 * 60 + 52; // 6:52 PM golden hour
const CURFEW_MINUTES = 19 * 60; // 7:00 PM
const SECONDS_PER_GAME_MINUTE = 3.2;

const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1020);
const campusRoot = new THREE.Group();
campusRoot.position.set(-LAYOUT.worldOrigin.x, 0, -LAYOUT.worldOrigin.z);
scene.add(campusRoot);
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 1400);
camera.position.set(-130, 42, 70);
campusRoot.add(camera);

const world = {
  scene: campusRoot,
  camera,
  renderer,
  colliders: [],
  occluders: [],
  camBlockers: [],
  hideSpots: [],
  doors: [],
  rooms: [],
  roomsByWing: { boys: [], girls: [] },
  hostelBuildings: [],
  stairs: [],
  streetLights: [],
  roomLights: [],
  barriers: [],
  sky: null,
  player: null,
};

const audio = new CampusAudio();
const keys = {};

const state = {
  started: false,
  paused: null, // null | 'busted' | 'complete'
  pointerLocked: false,
  curfew: false,
  gameMinutes: START_MINUTES,
  nightFactor: 0,
  elapsed: 0,
  missionDone: false,
  bustedCooldown: 0,
  nearDoor: null,
  targetRoom: null,
};

let player = null;
let guards = null;
let net = null;
let hud = null;
let sun = null;
let hemi = null;
let ambient = null;

// =====================================================================
// HUD / menu callbacks
// =====================================================================
function onStart(profile) {
  if (state.started) return;
  audio.init();
  audio.click();

  const ownRoom = roomForStudent(world, profile.studentId, profile.wing);
  const targetWing = oppositeWing(profile.wing);
  const targetRoom = roomForStudent(world, profile.studentId, targetWing);
  if (ownRoom) {
    profile.spawn = ownRoom.spawn;
    profile.assignedRoom = ownRoom.targetLabel;
  }
  player = new Player(world, profile);
  world.player = player;
  state.started = true;
  state.paused = null;
  state.curfew = false;
  state.missionDone = false;
  state.gameMinutes = START_MINUTES;
  state.nightFactor = 0;
  state.bustedCooldown = 0.5;
  state.targetRoom = targetRoom;
  guards.resetCurfew();

  hud.showGame(profile);
  hud.updateClock({ timeStr: formatTime(state.gameMinutes), curfew: false, secToCurfew: (CURFEW_MINUTES - state.gameMinutes) * SECONDS_PER_GAME_MINUTE });
  hud.setStealth({ safe: true, hidden: false });
  hud.setDetection(0);
  hud.setPairStatus('Not paired — enter a Student ID and press Pair');
  hud.addChatLine({ system: true, text: `Welcome ${profile.studentId}. Your room is ${ownRoom ? ownRoom.targetLabel : 'not assigned'}.` });
  hud.addChatLine({ system: true, text: `Objective: after the 7:00 PM whistle, reach ${state.targetRoom.targetLabel}. Press T to skip to 7:00 PM.` });
  hud.toast(`Sneak to ${state.targetRoom.targetLabel} after 7:00 PM`, '', 5000);

  net = new Net(world, {
    onStatus: (ok, warn) => {
      hud.setOnline(net ? net.onlineCount : 1, ok);
      if (warn) {
        hud.toast('Multiplayer offline — playing Single Player', '', 4200);
        hud.addChatLine({ system: true, text: 'Multiplayer server not reachable. Solo mode active (chat still works locally).' });
      }
    },
    onCount: (count, ok) => hud.setOnline(count, ok),
    onChat: (msg) => {
      hud.addChatLine(msg);
      if (!msg.own) audio.chatBlip();
    },
    onPaired: (partner) => {
      hud.setPairStatus(`♥ Paired with ${partner.studentId} — follow the heart beam!`);
      hud.toast(`Paired with ${partner.studentId} ♥`, 'good', 4200);
      hud.addChatLine({ system: true, text: `You paired up with ${partner.studentId}. A live heart beacon now marks their location.` });
      audio.pairChime();
    },
    onUnpaired: () => {
      hud.setPairStatus('Partner left — not paired');
      hud.toast('Partner disconnected', '', 3200);
    },
    onPairError: (message) => {
      hud.setPairStatus(message);
      hud.toast(message, '', 3600);
    },
  });
  net.connect(profile, player);

  hud.setClickHint(true);
  // request pointer lock right away (login button click is a user gesture)
  lockPointer();
}

function onPair(targetId) {
  if (!net) return;
  hud.setPairStatus(`Sending Pair Up request to ${targetId || '…'}…`);
  net.requestPair(targetId);
}

function onChatSubmit(text) {
  if (net) net.sendChat(text);
}

function onChatClose() {
  for (const k of Object.keys(keys)) delete keys[k];
  hud.setClickHint(state.started && !state.pointerLocked && !state.paused);
}

function onBustedBack() {
  hud.hideBusted();
  state.paused = null;
  guards.resetAlert();
  const spawn = LAYOUT.spawn[player.wing];
  player.respawn(spawn.x, spawn.z, spawn.yaw);
  hud.toast('Back at your hostel gate. Try the bushes or the under-construction flank!', '', 4600);
  lockPointer();
}

function onCompleteContinue() {
  hud.hideComplete();
  state.paused = null;
  hud.setClickHint(!state.pointerLocked);
  lockPointer();
}

// =====================================================================
// Helpers
// =====================================================================
function formatTime(minutes) {
  let m = Math.floor(minutes) % 1440;
  const h24 = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, '0');
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  let h12 = h24 % 12;
  if (h12 === 0) h12 = 12;
  return `${h12}:${mm} ${suffix}`;
}

function lockPointer() {
  try {
    const p = canvas.requestPointerLock();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (e) {
    /* pointer lock may be unavailable */
  }
}

function triggerCurfew() {
  if (state.curfew) return;
  state.curfew = true;
  guards.onCurfew();
  audio.whistle();
  hud.toast('7 baj gaye! Apne-apne hostel jao!', 'curfew', 7000);
  hud.addChatLine({ system: true, text: "7:00 PM WHISTLE — guards lowered the Boys' and Girls' Hostel Rd barriers!" });
  hud.addChatLine({ system: true, text: 'Stay crouched in bushes, use cover, and avoid the flashlight cones. Reach your assigned room in the opposite wing.' });
}

function triggerBusted(seenBy) {
  if (state.paused) return;
  state.paused = 'busted';
  state.bustedCooldown = 1.0;
  guards.resetAlert();
  audio.busted();
  for (const k of Object.keys(keys)) delete keys[k];
  hud.setPrompt(null);
  hud.showBusted();
  hud.updateObjective('Busted by the curfew patrol!', 'You were caught in a guard flashlight cone after 7:00 PM.');
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  if (seenBy && seenBy.guard) {
    hud.addChatLine({ system: true, text: `Caught by ${seenBy.guard.name} guard after curfew.` });
  }
}

function triggerMissionComplete() {
  if (state.missionDone) return;
  state.missionDone = true;
  state.paused = 'complete';
  audio.success();
  for (const k of Object.keys(keys)) delete keys[k];
  hud.setPrompt(null);
  hud.setDetection(0);
  const pairedNote =
    net && net.partnerStudentId ? ` You also met up with ${net.partnerStudentId}.` : '';
  hud.showComplete(
    `You slipped past the 7:00 PM curfew guards and reached ${state.targetRoom.targetLabel}.${pairedNote} The GF/BF meetup is complete!`
  );
  hud.addChatLine({ system: true, text: `Mission complete — reached ${state.targetRoom.targetLabel}!` });
  if (document.pointerLockElement === canvas) document.exitPointerLock();
}

// =====================================================================
// Lighting setup & day/night blend
// =====================================================================
function setupLighting() {
  hemi = new THREE.HemisphereLight(0xffd9b0, 0x5c4a34, 0.9);
  world.scene.add(hemi);
  ambient = new THREE.AmbientLight(0x38445a, 0.22);
  world.scene.add(ambient);

  sun = new THREE.DirectionalLight(0xffb36b, 2.9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -58;
  sun.shadow.camera.right = 58;
  sun.shadow.camera.top = 58;
  sun.shadow.camera.bottom = -58;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 170;
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.045;
  world.scene.add(sun);
  world.scene.add(sun.target);
  sun.position.set(-60, 50, 40);

  scene.fog = new THREE.Fog(0xe6b78a, 55, 330);
}

const _cSunDay = new THREE.Color(0xffb36b);
const _cSunNight = new THREE.Color(0x86a4e0);
const _cHemiSkyDay = new THREE.Color(0xffd9b0);
const _cHemiSkyNight = new THREE.Color(0x24365e);
const _cHemiGndDay = new THREE.Color(0x5c4a34);
const _cHemiGndNight = new THREE.Color(0x0b0e17);
const _cFogDay = new THREE.Color(0xe8b98a);
const _cFogNight = new THREE.Color(0x080d1c);

function applyLighting(nfRaw) {
  const nf = Math.max(0, Math.min(1, nfRaw));
  const smooth = nf * nf * (3 - 2 * nf);

  sun.color.lerpColors(_cSunDay, _cSunNight, smooth);
  sun.intensity = (2.9 * (1 - smooth) + 0.38 * smooth) * 1.0;
  hemi.color.lerpColors(_cHemiSkyDay, _cHemiSkyNight, smooth);
  hemi.groundColor.lerpColors(_cHemiGndDay, _cHemiGndNight, smooth);
  hemi.intensity = 0.9 * (1 - smooth) + 0.34 * smooth;
  ambient.intensity = 0.22 * (1 - smooth) + 0.12 * smooth;

  scene.fog.color.lerpColors(_cFogDay, _cFogNight, smooth);
  scene.fog.near = 55 * (1 - smooth) + 28 * smooth;
  scene.fog.far = 330 * (1 - smooth) + 190 * smooth;
  scene.background.copy(_cFogNight);
  renderer.toneMappingExposure = 1.08 * (1 - smooth) + 0.98 * smooth;

  if (world.sky) {
    const { golden, night, day } = world.sky;
    golden.material.opacity = 1 - Math.min(1, smooth * 1.25);
    day.material.opacity = 0;
    night.material.opacity = Math.max(0, Math.min(1, (smooth - 0.25) / 0.75));
  }

  M.windowGlow.emissiveIntensity = 0.05 + smooth * 2.4;
  M.lampGlow.emissiveIntensity = 0.08 + smooth * 3.6;
  for (const s of world.streetLights) s.light.intensity = smooth * s.intensity;
  for (const r of world.roomLights) r.light.intensity = (0.35 + smooth * 0.85) * r.intensity;

  hud.el.vignette.style.opacity = String(0.55 + smooth * 0.4);
  if (audio && audio.ctx) audio.setNight(smooth > 0.6);
}

// =====================================================================
// Camera / input
// =====================================================================
function bindInput() {
  window.addEventListener('keydown', (e) => {
    if (!state.started) return;
    const code = e.code;
    const isFormField = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT');
    if (isFormField) return; // chat / pair inputs handle their own keys

    if (code === 'Enter') {
      e.preventDefault();
      if (!state.paused && !hud.chatOpen) {
        for (const k of Object.keys(keys)) delete keys[k];
        if (document.pointerLockElement === canvas) document.exitPointerLock();
        hud.openChat();
        hud.setClickHint(false);
      }
      return;
    }
    if (hud.chatOpen || state.paused) return;

    if (code === 'KeyC' && !e.repeat) {
      const on = player.toggleCrouch();
      hud.toast(on ? 'Crouching — detection range reduced' : 'Standing', '', 1300);
      return;
    }
    if (code === 'KeyE' && !e.repeat) {
      if (state.nearDoor) {
        if (state.nearDoor.type === 'stairs') {
          useStairs(player, state.nearDoor);
          hud.toast(state.nearDoor.label, '', 1500);
        } else {
          const opened = toggleDoor(state.nearDoor);
          audio.door();
          hud.toast(`${opened ? 'Opened' : 'Closed'} ${state.nearDoor.label}`, '', 1500);
        }
      }
      return;
    }
    if (code === 'KeyT' && !e.repeat) {
      if (!state.curfew) {
        state.gameMinutes = CURFEW_MINUTES;
        hud.toast('Skipped to 7:00 PM', '', 1800);
      }
      return;
    }
    keys[code] = true;
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    if (code === 'ShiftLeft' || code === 'ShiftRight') keys[code] = true;
  });

  window.addEventListener('keyup', (e) => {
    const isFormField = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT');
    if (isFormField) return;
    delete keys[e.code];
  });

  window.addEventListener('blur', () => {
    for (const k of Object.keys(keys)) delete keys[k];
  });

  canvas.addEventListener('click', () => {
    if (!state.started || hud.chatOpen || state.paused) return;
    audio.resume();
    if (document.pointerLockElement !== canvas) lockPointer();
  });

  document.addEventListener('pointerlockchange', () => {
    state.pointerLocked = document.pointerLockElement === canvas;
    if (!state.pointerLocked) {
      for (const k of Object.keys(keys)) delete keys[k];
    }
    hud.setClickHint(state.started && !state.pointerLocked && !hud.chatOpen && !state.paused);
  });

  document.addEventListener('mousemove', (e) => {
    if (!state.pointerLocked || !player || state.paused || hud.chatOpen) return;
    player.yaw -= e.movementX * 0.0024;
    player.pitch += e.movementY * 0.0021;
    player.pitch = Math.max(-0.32, Math.min(0.95, player.pitch));
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // prevent context menu on canvas
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

function updateNearDoor() {
  let near = null;
  let best = 3.1;
  if (player && !state.paused) {
    for (const d of world.doors.concat(world.stairs)) {
      if (Math.abs(player.pos.y - d.floorY) > 0.9) continue;
      const dx = player.pos.x - d.x;
      const dz = player.pos.z - d.z;
      const dist = Math.hypot(dx, dz);
      if (dist < best) {
        best = dist;
        near = d;
      }
    }
  }
  state.nearDoor = near;
  if (near && !hud.chatOpen) {
    hud.setPrompt(near.type === 'stairs' ? `E · ${near.label}` : `E · ${near.open ? 'Close' : 'Open'} ${near.label}`);
  } else {
    hud.setPrompt(null);
  }
}

// =====================================================================
// Objective text
// =====================================================================
function updateObjectiveHud(isInsideTarget) {
  if (state.paused === 'busted') return;
  if (state.missionDone) {
    hud.updateObjective('Meetup complete ♥', 'Keep exploring the campus — guards still patrol after 7:00 PM.');
    return;
  }
  const room = state.targetRoom;
  const pairLine =
    net && net.partnerStudentId
      ? `Partner: ${net.partnerStudentId} (${Number.isFinite(net.partnerDistance) ? Math.round(net.partnerDistance) + 'm' : '—'}) — follow the heart beam.`
      : '';
  if (!state.curfew) {
    if (isInsideTarget) {
      hud.updateObjective(`You reached ${room.targetLabel} early`, `Wait for the 7:00 PM curfew whistle while hidden inside. Press T to skip to 7:00 PM. ${pairLine}`);
    } else {
      hud.updateObjective('Wait for the 7:00 PM curfew whistle…', `At 7:00 PM sneak to ${room.targetLabel} in the ${oppositeWing(player.wing) === 'girls' ? "Girls'" : "Boys'"} wing. Cross Hostel Rd via cover or the Under Construction flank. ${pairLine}`);
    }
    return;
  }
  if (isInsideTarget) {
    hud.updateObjective(`Inside ${room.targetLabel}!`, 'Stay a moment…');
    return;
  }
  hud.updateObjective(
    `Sneak to ${room.targetLabel}`,
    `Avoid guard flashlights. Crouch in bushes to hide. Your wing's NW lawn is safe; the road, SE side and opposite wing are exposed. ${pairLine}`
  );
}

// =====================================================================
// Game update
// =====================================================================
function updateGame(dt) {
  state.elapsed += dt;

  // clock advances while playing (not while overlays pause the action)
  if (!state.paused) {
    state.gameMinutes += dt / SECONDS_PER_GAME_MINUTE;
    if (!state.curfew && state.gameMinutes >= CURFEW_MINUTES) {
      state.gameMinutes = CURFEW_MINUTES;
      triggerCurfew();
    }
  }
  // dusk fades into night over ~7 real seconds after the 7:00 PM whistle
  // state.nightFactor = Math.max(0, Math.min(1, (state.gameMinutes - CURFEW_MINUTES) / 2.2));

  let guardResult = { alert: 0, spotted: false, safe: true, hidden: false, seenBy: null };

  if (!state.paused) {
    player.update(dt, keys, hud.chatOpen, audio);
    updateDoors(dt, world);
    guardResult = guards.update(dt, state.elapsed, player, audio);
    if (state.bustedCooldown > 0) state.bustedCooldown -= dt;

    const inTarget = roomContains(state.targetRoom, player.pos);

    // Mission completion: curfew active + inside the assigned opposite-wing room.
    if (state.curfew && state.missionDone === false && inTarget) {
      triggerMissionComplete();
    }

    // busted
    if (!state.paused && guardResult.spotted && state.bustedCooldown <= 0) {
      triggerBusted(guardResult.seenBy);
    }

    updateNearDoor();

    // HUD stealth / detection (skip if an overlay just paused the game)
    if (!state.paused) {
      hud.setStealth({ safe: guardResult.safe, hidden: guardResult.hidden });
      hud.setDetection(state.curfew ? guardResult.alert : 0);
      updateObjectiveHud(inTarget);
    }
  } else {
    hud.setDetection(0);
  }

  // multiplayer keeps syncing (remotes interpolate) even while paused, local player stands still
  if (net) {
    net.update(state.paused ? Math.min(dt, 0.016) : dt, player, state.elapsed);
    hud.setPartnerInfo(net.partnerStudentId, net.partnerDistance);
  }

  // clock + countdown
  hud.updateClock({
    timeStr: formatTime(state.gameMinutes),
    curfew: state.curfew,
    secToCurfew: (CURFEW_MINUTES - state.gameMinutes) * SECONDS_PER_GAME_MINUTE,
  });

  // radar
  let partnerPos = null;
  if (net && net.partnerId && net.remotes.has(net.partnerId)) {
    partnerPos = net.remotes.get(net.partnerId).group.position;
  }
  hud.updateRadar({
    player,
    guards: guards.guards,
    partner: partnerPos,
    targetRoom: state.targetRoom,
    curfew: state.curfew,
  });
}

// =====================================================================
// Render loop
// =====================================================================
let lastFrame = performance.now();
let skyTime = 0;

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
  lastFrame = now;
  skyTime += dt;

  if (!state.started) {
    // cinematic drift behind the login screen
    const a = skyTime * 0.035;
    camera.position.set(-70 + Math.sin(a) * 55, 26 + Math.sin(a * 0.7) * 4, 38 + Math.cos(a) * 26);
    camera.lookAt(-20 + campusRoot.position.x, 5, -26 + campusRoot.position.z);
    sun.target.position.set(-20, 0, -20);
    sun.position.set(-80, 52, 8);
    sun.target.updateMatrixWorld();
    applyLighting(0);
    followSky();
    renderer.render(scene, camera);
    return;
  }

  if (!state.paused) {
    // anchor shadow camera around the player
    sun.target.position.set(player.pos.x, 0, player.pos.z);
    sun.position.set(player.pos.x - 42, 44, player.pos.z + 30);
    sun.target.updateMatrixWorld();
  }

  updateGame(dt);
  applyLighting(state.nightFactor);
  followSky();
  renderer.render(scene, camera);
}

function followSky() {
  if (!world.sky) return;
  for (const m of [world.sky.golden, world.sky.day, world.sky.night]) {
    m.position.x = camera.position.x;
    m.position.y = camera.position.y;
    m.position.z = camera.position.z;
  }
}

// =====================================================================
// Boot
// =====================================================================
async function boot() {
  hud = new Hud({
    onStart,
    onPair,
    onChatSubmit,
    onChatClose,
    onBustedBack,
    onCompleteContinue,
  });

  try {
    await loadMaterials(renderer);
  } catch (err) {
    console.error('Texture load failed', err);
    hud.setLoadingStatus('Some textures failed to load — continuing with fallbacks.');
  }
  setSignAnisotropy(renderer.capabilities.getMaxAnisotropy());

  world.audio = audio;
  createSky(world);
  setupLighting();
  buildCampus(world);
  buildBuildings(world);
  buildOutlets(world);
  buildHostelRooms(world);
  guards = new Guards(world);
  world.guards = guards;

  bindInput();
  // prime one render to compile shaders before the player enters
  applyLighting(0);
  followSky();
  renderer.compile(scene, camera);
  renderer.render(scene, camera);

  hud.setLoadingStatus('Campus ready. Choose your Student ID, wing and hoodie color.');
  hud.enableLogin();
  requestAnimationFrame(loop);
}

boot();
