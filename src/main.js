import * as THREE from 'three';
import { loadMaterials, M } from './world/materials.js';
import { setSignAnisotropy } from './signage.js';
import { LAYOUT } from './world/layout.js';
import { createSky, buildCampus } from './world/campus.js';
import { buildBuildings } from './world/buildings.js';
import { buildOutlets } from './world/outlets.js';
import { buildHostelRooms, updateDoors, toggleDoor, roomForStudent, useStairs } from './world/hostelRoom.js';
import { Player } from './entities/player.js';
import { Guards } from './entities/guards.js';
import { Net } from './net.js';
import { Hud } from './hud.js';
import { CampusAudio } from './audio.js';
import { MissionSystem } from './missions.js';
import { inject } from '@vercel/analytics';

inject();

const START_MINUTES = 18 * 60 + 55;
const CURFEW_MINUTES = 19 * 60; // 7:00 PM
const SECONDS_PER_GAME_MINUTE = 3.2;
const isTouchDevice = navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches;
const portraitQuery = window.matchMedia('(orientation: portrait)');

const canvas = document.getElementById('game-canvas');
const rotateOverlay = document.getElementById('rotate-overlay');
const touchControls = document.getElementById('touch-controls');
const movePad = document.getElementById('move-pad');
const moveThumb = document.getElementById('move-thumb');
touchControls.classList.toggle('hidden', !isTouchDevice);
document.body.classList.toggle('touch-device', isTouchDevice);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouchDevice, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouchDevice ? 1.5 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = !isTouchDevice;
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
let touchMovePointerId = null;
let touchMoveOrigin = { x: 0, y: 0 };
let touchLookPointerId = null;
let touchLookPosition = { x: 0, y: 0 };

const state = {
  started: false,
  paused: null, // null | 'busted' | 'transition' | 'menu'
  pointerLocked: false,
  orientationBlocked: false,
  curfew: false,
  gameMinutes: START_MINUTES,
  nightFactor: 0,
  elapsed: 0,
  bustedCooldown: 0,
  nearDoor: null,
  targetRoom: null,
};

let player = null;
let guards = null;
let net = null;
let hud = null;
let missions = null;
let sun = null;
let hemi = null;
let ambient = null;

function clearPressedKeys() {
  for (const key of Object.keys(keys)) delete keys[key];
  touchMovePointerId = null;
  touchLookPointerId = null;
  moveThumb.style.transform = 'translate(0px, 0px)';
  const sprintButton = touchControls.querySelector('[data-touch-action="sprint"]');
  if (sprintButton) sprintButton.classList.remove('pressed');
}

function syncOrientation() {
  state.orientationBlocked = isTouchDevice && (portraitQuery.matches || window.innerHeight > window.innerWidth);
  rotateOverlay.classList.toggle('hidden', !state.orientationBlocked);
  if (state.orientationBlocked) {
    clearPressedKeys();
    if (hud) hud.setPrompt('');
  }
}

syncOrientation();

function syncTouchCrouchButton() {
  const crouchButton = touchControls.querySelector('[data-touch-action="crouch"]');
  if (!crouchButton || !player) return;
  crouchButton.textContent = player.crouching ? 'STAND' : 'CROUCH';
  crouchButton.setAttribute('aria-pressed', String(player.crouching));
  crouchButton.classList.toggle('pressed', player.crouching);
}

function updateTouchMovement(event) {
  const maxOffset = Math.max(0, (movePad.clientWidth - moveThumb.clientWidth) / 2);
  let dx = event.clientX - touchMoveOrigin.x;
  let dy = event.clientY - touchMoveOrigin.y;
  const distance = Math.hypot(dx, dy);
  if (distance > maxOffset) {
    dx = (dx / distance) * maxOffset;
    dy = (dy / distance) * maxOffset;
  }
  keys.touchRight = Math.abs(dx) < 4 ? 0 : dx / maxOffset;
  keys.touchForward = Math.abs(dy) < 4 ? 0 : -dy / maxOffset;
  moveThumb.style.transform = `translate(${dx}px, ${dy}px)`;
}

function clearTouchMovement(event) {
  if (event && event.pointerId !== touchMovePointerId) return;
  touchMovePointerId = null;
  delete keys.touchRight;
  delete keys.touchForward;
  moveThumb.style.transform = 'translate(0px, 0px)';
}

// =====================================================================
// HUD / menu callbacks
// =====================================================================
function onStart(profile) {
  if (state.started) return;
  audio.init();
  audio.click();

  const ownRoom = roomForStudent(world, profile.studentId, profile.wing);
  missions = new MissionSystem(world, profile);
  profile.spawn = missions.getSpawn(1);
  if (ownRoom) {
    profile.assignedRoom = ownRoom.targetLabel;
  }
  player = new Player(world, profile);
  world.player = player;
  syncTouchCrouchButton();
  state.started = true;
  state.paused = null;
  state.curfew = false;
  state.gameMinutes = START_MINUTES;
  state.nightFactor = 0;
  state.bustedCooldown = 0.5;
  state.targetRoom = null;
  guards.resetCurfew();
  guards.setAlertLevel(0);

  hud.showGame(profile);
  hud.updateClock({
    timeStr: formatTime(state.gameMinutes),
    curfew: false,
    secToCurfew: (CURFEW_MINUTES - state.gameMinutes) * SECONDS_PER_GAME_MINUTE,
  });
  hud.setStealth({ safe: true, hidden: false });
  hud.setDetection(0);
  hud.setStamina(player.stamina);
  hud.setPairStatus('Not paired — enter a Student ID/Name and press Pair');
  hud.updateObjective(missions.objective(player, state.gameMinutes, state.curfew));
  hud.showHint(isTouchDevice
    ? 'Use the left pad to move, drag the right side to look, and tap the on-screen controls.'
    : 'Use WASD to move, Mouse to look, and Shift to sprint.');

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

  hud.setClickHint(!isTouchDevice);
  // request pointer lock right away (login button click is a user gesture)
  lockPointer();
}

function onPair(targetId) {
  if (!net) return;
  hud.setPairStatus(`Sending Pair Up request to ${targetId || '…'}…`);
  net.requestPair(targetId);
}

function onChatSubmit(text) {
  const pairCommand = text.match(/^\/pair\s+(.+)$/i);
  if (pairCommand) {
    onPair(pairCommand[1].trim());
    return;
  }
  if (net) net.sendChat(text);
}

function onChatClose() {
  clearPressedKeys();
  hud.setClickHint(state.started && !isTouchDevice && !state.pointerLocked && !state.paused);
}

function onBustedBack() {
  hud.hideBusted();
  state.paused = null;
  guards.resetAlert();
  const retry = missions.retry();
  state.gameMinutes = retry.gameMinutes;
  state.curfew = false;
  guards.resetCurfew();
  guards.setAlertLevel(retry.alertLevel);
  if (retry.curfew) {
    state.curfew = true;
    guards.onCurfew();
  }
  player.respawn(retry.spawn.x, retry.spawn.z, retry.spawn.yaw, retry.spawn.y);
  syncTouchCrouchButton();
  state.targetRoom = null;
  hud.updateObjective(missions.objective(player, state.gameMinutes, state.curfew));
  hud.setPrompt(null);
  hud.showHint(`Retrying Mission ${missions.current}. ${missions.objective(player, state.gameMinutes, state.curfew).text}`);
  lockPointer();
}

function onCompleteContinue() {
  hud.hideComplete();
  onFreeRoam();
}

function onResume() {
  hud.hidePause();
  state.paused = null;
  lockPointer();
}

function onFreeRoam() {
  missions.setFreeRoam(true);
  state.curfew = false;
  state.targetRoom = null;
  guards.resetCurfew();
  guards.setAlertLevel(0);
  state.paused = null;
  hud.hidePause();
  hud.hideComplete();
  hud.updateObjective(missions.objective(player, state.gameMinutes, state.curfew));
  hud.toast('Free Roam enabled — explore, chat, or pair with /pair StudentID.', 'good', 4200);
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
  if (isTouchDevice) return;
  try {
    const p = canvas.requestPointerLock();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (e) {
    /* pointer lock may be unavailable */
  }
}

function openChat() {
  if (!state.started || state.paused || hud.chatOpen || state.orientationBlocked) return;
  clearPressedKeys();
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  hud.openChat();
  hud.setClickHint(false);
}

function openPauseMenu() {
  if (!state.started || state.paused || state.orientationBlocked) return;
  state.paused = 'menu';
  clearPressedKeys();
  hud.showPause();
  if (document.pointerLockElement === canvas) document.exitPointerLock();
}

function toggleCrouch() {
  if (!player || state.paused || state.orientationBlocked || hud.chatOpen) return;
  const on = player.toggleCrouch();
  syncTouchCrouchButton();
  hud.toast(on ? 'Crouching — detection range reduced' : 'Standing', '', 1300);
}

function interactWithWorld() {
  if (!missions || !player || state.paused || state.orientationBlocked || hud.chatOpen) return;
  const action = missions.interact(player, state.nearDoor, state.curfew);
  if (action && action.completed) {
    handleMissionEvent(action);
  } else if (action && action.type === 'door') {
    const door = action.door;
    if (door.type === 'stairs') {
      useStairs(player, door);
      hud.toast(door.label, '', 1500);
    } else {
      const opened = toggleDoor(door);
      audio.door();
      hud.toast(`${opened ? 'Opened' : 'Closed'} ${door.label}`, '', 1500);
    }
  } else if (action && action.text) {
    hud.toast(action.text, action.type === 'partner' ? 'good' : '', 2400);
  }
}

function triggerCurfew() {
  if (state.curfew) return;
  state.curfew = true;
  guards.onCurfew();
  audio.whistle();
  hud.toast('7 baj gaye! Apne-apne hostel jao!', 'curfew', 7000);
  hud.showHint('7:00 PM Whistle! Apne-apne hostel jao — Press C to crouch and stay out of guard flashlights.');
  hud.addChatLine({ system: true, text: "7:00 PM WHISTLE — guards lowered the Boys' and Girls' Hostel Rd barriers!" });
  hud.addChatLine({ system: true, text: 'Stay crouched, use cover, and avoid the flashlight cones. Your current mission objective is on the HUD.' });
}

function triggerBusted(seenBy, reason = 'Caught after 7 PM · Sent to Warden’s Office') {
  if (state.paused) return;
  state.paused = 'busted';
  state.bustedCooldown = 1.0;
  guards.resetAlert();
  audio.busted();
  for (const k of Object.keys(keys)) delete keys[k];
  hud.setPrompt(null);
  hud.showBusted(
    player.crouching
      ? 'Tip: Crouch behind bushes or break the guard’s line of sight before sprinting.'
      : 'Tip: Press C to crouch behind bushes or duck into an open room.'
  );
  const message = document.getElementById('busted-message');
  if (message) message.textContent = reason;
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  if (seenBy && seenBy.guard) {
    hud.addChatLine({ system: true, text: `Caught by ${seenBy.guard.name} guard after curfew.` });
  }
}

function handleMissionEvent(event) {
  if (!event) return;
  if (event.completed) {
    state.paused = 'transition';
    for (const k of Object.keys(keys)) delete keys[k];
    hud.setPrompt(null);
    hud.setDetection(0);
    hud.toast('Mission Complete!', 'good', 2500);
    audio.success();
    return;
  }
  if (event.failed) {
    triggerBusted(null, event.reason);
    return;
  }
  if (event.hint) hud.showHint(event.hint);
  if (event.transitionFinished) {
    state.paused = null;
    if (event.spawn) {
      player.respawn(event.spawn.x, event.spawn.z, event.spawn.yaw, event.spawn.y);
    }
    state.targetRoom = null;
    const alertLevel = missions.current === 5 ? 2 : missions.current === 3 ? 1 : 0;
    guards.setAlertLevel(alertLevel);
    if (missions.current === 6) {
      onFreeRoam();
      return;
    }
    const objective = missions.objective(player, state.gameMinutes, state.curfew);
    hud.updateObjective(objective);
    hud.toast(`MISSION ${missions.current} · ${missions.missionTitle}`, '', 3200);
    hud.showHint(objective.text);
  }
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
  syncOrientation();

  window.addEventListener('keydown', (e) => {
    if (!state.started) return;
    const code = e.code;
    const isFormField = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT');
    if (isFormField) return; // chat / pair inputs handle their own keys

    if (code === 'Escape') {
      e.preventDefault();
      if (state.paused === 'menu') {
        onResume();
      } else if (!state.paused) {
        openPauseMenu();
      }
      return;
    }

    if (code === 'Enter') {
      e.preventDefault();
      openChat();
      return;
    }
    if (hud.chatOpen || state.paused || state.orientationBlocked) return;

    if (code === 'KeyI') {
      hud.toggleInstructions();
      return;
    }

    if (code === 'KeyC' && !e.repeat) {
      toggleCrouch();
      return;
    }
    if (code === 'KeyE' && !e.repeat) {
      interactWithWorld();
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
    clearPressedKeys();
  });

  canvas.addEventListener('click', () => {
    if (!state.started || hud.chatOpen || state.paused) return;
    audio.resume();
    if (!isTouchDevice && document.pointerLockElement !== canvas) lockPointer();
  });

  document.addEventListener('pointerlockchange', () => {
    state.pointerLocked = document.pointerLockElement === canvas;
    if (!state.pointerLocked) {
      clearPressedKeys();
    }
    hud.setClickHint(state.started && !isTouchDevice && !state.pointerLocked && !hud.chatOpen && !state.paused);
  });

  document.addEventListener('mousemove', (e) => {
    if (!state.pointerLocked || !player || state.paused || hud.chatOpen) return;
    player.yaw -= e.movementX * 0.0024;
    player.pitch += e.movementY * 0.0021;
    player.pitch = Math.max(-0.32, Math.min(0.95, player.pitch));
  });

  movePad.addEventListener('pointerdown', (e) => {
    if (!isTouchDevice || !state.started || state.paused || state.orientationBlocked || hud.chatOpen) return;
    e.preventDefault();
    touchMovePointerId = e.pointerId;
    const rect = movePad.getBoundingClientRect();
    touchMoveOrigin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    movePad.setPointerCapture(e.pointerId);
    updateTouchMovement(e);
  });
  movePad.addEventListener('pointermove', (e) => {
    if (e.pointerId === touchMovePointerId) updateTouchMovement(e);
  });
  movePad.addEventListener('pointerup', clearTouchMovement);
  movePad.addEventListener('pointercancel', clearTouchMovement);
  movePad.addEventListener('lostpointercapture', clearTouchMovement);

  const touchActions = document.getElementById('touch-actions');
  touchActions.addEventListener('pointerdown', (e) => {
    const button = e.target.closest('[data-touch-action]');
    if (!button || !isTouchDevice || !state.started || state.paused || state.orientationBlocked || hud.chatOpen) return;
    if (button.dataset.touchAction === 'sprint') {
      e.preventDefault();
      keys.ShiftLeft = true;
      button.classList.add('pressed');
      button.setPointerCapture(e.pointerId);
    }
  });
  const releaseTouchSprint = (e) => {
    const button = e.target.closest('[data-touch-action="sprint"]');
    if (button) {
      keys.ShiftLeft = false;
      button.classList.remove('pressed');
    }
  };
  touchActions.addEventListener('pointerup', releaseTouchSprint);
  touchActions.addEventListener('pointercancel', releaseTouchSprint);
  touchActions.addEventListener('lostpointercapture', releaseTouchSprint);
  touchActions.addEventListener('click', (e) => {
    const button = e.target.closest('[data-touch-action]');
    if (!button || button.dataset.touchAction === 'sprint' || state.paused || state.orientationBlocked) return;
    e.preventDefault();
    if (button.dataset.touchAction === 'crouch') toggleCrouch();
    else if (button.dataset.touchAction === 'interact') interactWithWorld();
    else if (button.dataset.touchAction === 'chat') openChat();
    else if (button.dataset.touchAction === 'pause') openPauseMenu();
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (!isTouchDevice || e.clientX < window.innerWidth * 0.42 ||
      !state.started || state.paused || state.orientationBlocked || hud.chatOpen) return;
    e.preventDefault();
    touchLookPointerId = e.pointerId;
    touchLookPosition = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== touchLookPointerId || !player || state.paused || state.orientationBlocked || hud.chatOpen) return;
    const dx = e.clientX - touchLookPosition.x;
    const dy = e.clientY - touchLookPosition.y;
    touchLookPosition = { x: e.clientX, y: e.clientY };
    player.yaw -= dx * 0.0045;
    player.pitch = Math.max(-0.32, Math.min(0.95, player.pitch + dy * 0.0038));
  });
  const clearTouchLook = (e) => {
    if (e.pointerId === touchLookPointerId) touchLookPointerId = null;
  };
  canvas.addEventListener('pointerup', clearTouchLook);
  canvas.addEventListener('pointercancel', clearTouchLook);
  canvas.addEventListener('lostpointercapture', clearTouchLook);

  window.addEventListener('resize', () => {
    syncOrientation();
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
  window.addEventListener('orientationchange', syncOrientation);
  if (portraitQuery.addEventListener) portraitQuery.addEventListener('change', syncOrientation);
  else portraitQuery.addListener(syncOrientation);

  // prevent context menu on canvas
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

function updateNearDoor() {
  if (state.paused || hud.chatOpen) {
    state.nearDoor = null;
    hud.setPrompt('');
    return;
  }
  let near = null;
  let best = 3.1;
  if (player) {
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
  const prompt = missions
    ? missions.interactionPrompt(player, near, state.curfew)
    : near
      ? near.type === 'stairs'
        ? near.label
        : `${near.open ? 'Close' : 'Open'} ${near.label}`
      : '';
  hud.setPrompt(prompt);
}

// =====================================================================
// Game update
// =====================================================================
function updateGame(dt) {
  if (state.orientationBlocked) {
    hud.setDetection(0);
    hud.setPrompt('');
    return;
  }

  state.elapsed += dt;

  if (state.paused === 'transition') {
    handleMissionEvent(missions.update(dt, player, state.gameMinutes, state.curfew));
  }

  // clock advances while playing (not while overlays pause the action)
  if (!state.paused) {
    state.gameMinutes += dt / SECONDS_PER_GAME_MINUTE;
    if (!missions.freeRoam && !state.curfew && state.gameMinutes >= CURFEW_MINUTES) {
      state.gameMinutes = CURFEW_MINUTES;
      triggerCurfew();
    }
  }

  let guardResult = { alert: 0, spotted: false, safe: true, hidden: false, seenBy: null };

  if (!state.paused) {
    player.sprintMultiplier = missions.current === 1 ? 1.75 : 1;
    player.sprintDrainMultiplier = missions.current === 1 ? 0.4 : 1;
    player.update(dt, keys, hud.chatOpen, audio);
    syncTouchCrouchButton();
    updateDoors(dt, world);
    guardResult = guards.update(dt, state.elapsed, player, audio);
    if (state.bustedCooldown > 0) state.bustedCooldown -= dt;

    handleMissionEvent(missions.update(dt, player, state.gameMinutes, state.curfew));

    // busted
    if (!state.paused && guardResult.spotted && state.bustedCooldown <= 0) {
      triggerBusted(guardResult.seenBy);
    }

    updateNearDoor();

    // HUD stealth / detection (skip if an overlay just paused the game)
    if (!state.paused) {
      hud.setStealth({ safe: guardResult.safe, hidden: guardResult.hidden });
      hud.setDetection(state.curfew ? guardResult.alert : 0);
      hud.setStamina(player.stamina);
      hud.updateObjective(missions.objective(player, state.gameMinutes, state.curfew));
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
    freeRoam: missions.freeRoam,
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
    onResume,
    onFreeRoam,
  });
  hud.setInstructionsExpanded(!isTouchDevice);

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
