import { LAYOUT } from './world/layout.js';

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor(callbacks = {}) {
    this.cb = callbacks;
    this.chatOpen = false;
    this.isTouchDevice = navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches;


    this.el = {
      login: $('login'),
      loginForm: $('login-form'),
      loginStatus: $('login-status'),
      playBtn: $('play-btn'),
      studentId: $('student-id'),
      wing: $('wing'),
      outfit: $('outfit'),
      outfitLabel: $('outfit-label'),
      hud: $('hud'),
      clockTime: $('clock-time'),
      clockPhase: $('clock-phase'),
      clockCountdown: $('clock-countdown'),
      staminaFill: $('stamina-fill'),
      missionTitle: $('mission-title'),
      objectiveText: $('objective-text'),
      objectiveSub: $('objective-sub'),
      objectiveDistance: $('objective-distance'),
      netStatus: $('net-status'),
      onlineCount: $('online-count'),
      pairId: $('pair-id'),
      pairBtn: $('pair-btn'),
      pairStatus: $('pair-status'),
      radar: $('radar'),
      stealthBadge: $('stealth-badge'),
      hideBadge: $('hide-badge'),
      instructionsToggle: $('instructions-toggle'),
      instructionsContent: $('instructions-content'),
      detection: $('detection-meter'),
      detectionFill: $('detection-fill'),
      prompt: $('prompt'),
      toasts: $('toast-container'),
      hintToast: $('hint-toast'),
      crosshair: $('crosshair'),
      chatLog: $('chat-log'),
      chatInputWrap: $('chat-input-wrap'),
      chatInput: $('chat-input'),
      clickHint: $('click-hint'),
      vignette: $('vignette'),
      dangerVignette: $('danger-vignette'),
      busted: $('busted'),
      bustedBtn: $('busted-btn'),
      complete: $('complete'),
      completeText: $('complete-text'),
      completeBtn: $('complete-btn'),
      bustedTip: $('busted-tip'),
      pause: $('pause-menu'),
      resumeBtn: $('resume-btn'),
      freeRoamBtn: $('free-roam-btn'),
    };
    this.radarCtx = this.el.radar.getContext('2d');

    // ---- login ----
    try {
      const saved = JSON.parse(localStorage.getItem('iit-bhauti-profile') || 'null');
      if (saved) {
        if (saved.studentId) this.el.studentId.value = saved.studentId;
        if (saved.wing) this.el.wing.value = saved.wing;
        if (saved.color) this.el.outfit.value = saved.color;
      }
    } catch (e) {
      /* ignore */
    }
    this.el.outfitLabel.textContent = this.el.outfit.value;
    this.el.outfit.addEventListener('input', () => {
      this.el.outfitLabel.textContent = this.el.outfit.value;
    });
    this.el.playBtn.disabled = true;
    this.el.loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const studentId = this.el.studentId.value.trim().replace(/\s+/g, '-').slice(0, 24) || 'Student-24';
      const wing = this.el.wing.value === 'girls' ? 'girls' : 'boys';
      const color = this.el.outfit.value || '#1f6feb';
      const profile = { studentId, wing, color };
      try {
        localStorage.setItem('iit-bhauti-profile', JSON.stringify(profile));
      } catch (err) {
        /* ignore */
      }
      if (this.cb.onStart) this.cb.onStart(profile);
    });

    // ---- pair up ----
    this.el.pairBtn.addEventListener('click', () => {
      if (this.cb.onPair) this.cb.onPair(this.el.pairId.value.trim());
    });
    this.el.pairId.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (this.cb.onPair) this.cb.onPair(this.el.pairId.value.trim());
        this.el.pairId.blur();
      }
    });
    this.el.instructionsToggle.addEventListener('click', () => {
      this.toggleInstructions();
    });

    // ---- overlays ----
    this.el.bustedBtn.addEventListener('click', () => {
      if (this.cb.onBustedBack) this.cb.onBustedBack();
    });
    this.el.completeBtn.addEventListener('click', () => {
      if (this.cb.onCompleteContinue) this.cb.onCompleteContinue();
    });
    this.el.resumeBtn.addEventListener('click', () => {
      if (this.cb.onResume) this.cb.onResume();
    });
    this.el.freeRoamBtn.addEventListener('click', () => {
      if (this.cb.onFreeRoam) this.cb.onFreeRoam();
    });

    // ---- chat input ----
    this.el.chatInput.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        const text = this.el.chatInput.value.trim();
        this.el.chatInput.value = '';
        this.closeChat();
        if (text && this.cb.onChatSubmit) this.cb.onChatSubmit(text);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        this.el.chatInput.value = '';
        this.closeChat();
      }
    });
    this.el.chatInput.addEventListener('blur', () => {
      if (this.chatOpen) {
        // avoid closing while submitting; close on next tick if still focused elsewhere
        setTimeout(() => {
          if (this.chatOpen && document.activeElement !== this.el.chatInput) {
            this.el.chatInput.value = '';
            this.closeChat();
          }
        }, 0);
      }
    });
  }

  setLoadingStatus(text) {
    if (this.el.loginStatus) this.el.loginStatus.textContent = text;
  }

  enableLogin() {
    this.el.playBtn.disabled = false;
    this.setLoadingStatus('');
  }

  showGame(profile) {
    this.el.login.classList.add('hidden');
    this.el.hud.classList.remove('hidden');
    this.el.vignette.style.opacity = '0.85';
  }

  // ---------------- clock / objective ----------------
  updateClock({ timeStr, curfew, secToCurfew, freeRoam = false }) {
    this.el.clockTime.textContent = timeStr;
    if (freeRoam) {
      this.el.clockPhase.textContent = 'FREE ROAM';
      this.el.clockPhase.className = 'phase-free';
      this.el.clockCountdown.textContent = 'No curfew';
    } else if (curfew) {
      this.el.clockPhase.textContent = 'CURFEW ACTIVE';
      this.el.clockPhase.className = 'phase-curfew';
      this.el.clockCountdown.textContent = 'Guards on patrol';
    } else {
      this.el.clockPhase.textContent = 'PRE-CURFEW';
      this.el.clockPhase.className = 'phase-dusk';
      const s = Math.max(0, Math.ceil(secToCurfew));
      this.el.clockCountdown.textContent = `${s}s to whistle`;
    }
  }

  updateObjective(objective, sub = '') {
    if (typeof objective === 'object' && objective) {
      this.el.missionTitle.textContent = objective.title || '';
      this.el.objectiveText.textContent = this.formatInputHint(objective.text || '');
      this.el.objectiveSub.textContent = this.formatInputHint(objective.sub || '');
      this.el.objectiveDistance.textContent = objective.distance || '';
      this.el.objectiveDistance.classList.toggle('hidden', !objective.distance);
      return;
    }
    this.el.missionTitle.textContent = 'CAMPUS OBJECTIVE';
    this.el.objectiveText.textContent = this.formatInputHint(objective || '');
    this.el.objectiveSub.textContent = this.formatInputHint(sub);
    this.el.objectiveDistance.textContent = '';
    this.el.objectiveDistance.classList.add('hidden');
  }

  setStamina(value) {
    const percent = Math.max(0, Math.min(100, value));
    this.el.staminaFill.style.width = `${percent}%`;
    this.el.staminaFill.classList.toggle('low', percent < 22);
  }

  showHint(text, ms = 4600) {
    if (this.hintTimer) clearTimeout(this.hintTimer);
    if (this.hintHideTimer) clearTimeout(this.hintHideTimer);
    this.el.hintToast.textContent = this.formatInputHint(text);
    this.el.hintToast.classList.remove('hidden', 'hint-out');
    this.hintTimer = setTimeout(() => {
      this.el.hintToast.classList.add('hint-out');
      this.hintHideTimer = setTimeout(() => this.el.hintToast.classList.add('hidden'), 280);
    }, ms);
  }

  // ---------------- network / partner ----------------
  setOnline(count, connected) {
    this.el.netStatus.textContent = connected ? '● ONLINE' : '● SINGLE PLAYER';
    this.el.netStatus.className = connected ? 'net-online' : 'net-offline';
    this.el.onlineCount.textContent = connected ? `${count} on campus` : '';
  }

  setPairStatus(text) {
    this.el.pairStatus.textContent = text;
  }

  setPartnerInfo(studentId, distance) {
    if (!studentId) {
      this.el.pairStatus.textContent = 'Not paired — enter a Student ID and press Pair';
      return;
    }
    const d = Number.isFinite(distance) ? `${Math.round(distance)}m` : '—';
    this.el.pairStatus.textContent = `♥ Paired with ${studentId} · ${d} away (follow the heart beam)`;
  }

  // ---------------- stealth / detection ----------------
  setStealth({ safe, hidden }) {
    this.el.stealthBadge.textContent = safe ? 'SAFE ZONE' : 'EXPOSED';
    this.el.stealthBadge.className = 'badge-' + (safe ? 'safe' : 'exposed');
    this.el.hideBadge.classList.toggle('hidden', !hidden);
  }

  setDetection(alert) {
    if (alert <= 0.015) {
      this.el.detection.classList.add('hidden');
      this.el.dangerVignette.classList.remove('active');
      return;
    }
    this.el.detection.classList.remove('hidden');
    this.el.detectionFill.style.width = `${Math.min(100, alert * 100).toFixed(0)}%`;
    this.el.dangerVignette.classList.add('active');
  }

  setPrompt(text) {
    if (!text) {
      this.el.prompt.classList.add('hidden');
    } else {
      const key = document.createElement('b');
      key.textContent = this.isTouchDevice ? 'USE' : 'E';
      const label = document.createElement('span');
      label.textContent = text;
      this.el.prompt.replaceChildren(key, label);
      this.el.prompt.classList.remove('hidden');
    }
  }

  setClickHint(visible) {
    this.el.clickHint.classList.toggle('hidden', !visible);
  }

  toggleInstructions() {
    const expanded = this.el.instructionsToggle.getAttribute('aria-expanded') === 'true';
    this.setInstructionsExpanded(!expanded);
  }

  setInstructionsExpanded(expanded) {
    this.el.instructionsToggle.setAttribute('aria-expanded', String(expanded));
    this.el.instructionsContent.classList.toggle('hidden', !expanded);
    this.el.instructionsToggle.textContent = expanded ? 'Hide Instructions' : 'Show Instructions';
  }

  toast(text, cls = '', ms = 4200) {
    const div = document.createElement('div');
    div.className = `toast ${cls}`;
    div.textContent = text;
    this.el.toasts.appendChild(div);
    while (this.el.toasts.children.length > 3) {
      this.el.toasts.removeChild(this.el.toasts.firstChild);
    }
    setTimeout(() => {
      div.classList.add('out');
      setTimeout(() => div.remove(), 320);
    }, ms);
  }

  // ---------------- chat ----------------
  addChatLine({ studentId, text, own, system }) {
    const div = document.createElement('div');
    div.className = 'chat-line' + (system ? ' sys' : '');
    if (system) {
      div.textContent = text;
    } else {
      div.innerHTML = `<b>${escapeHtml(own ? 'You' : studentId)}:</b> ${escapeHtml(text)}`;
    }
    this.el.chatLog.appendChild(div);
    while (this.el.chatLog.children.length > 6) {
      this.el.chatLog.removeChild(this.el.chatLog.firstChild);
    }
  }

  openChat() {
    if (this.chatOpen) return;
    this.chatOpen = true;
    this.el.chatInputWrap.classList.remove('hidden');
    setTimeout(() => this.el.chatInput.focus(), 0);
  }

  closeChat() {
    this.chatOpen = false;
    this.el.chatInputWrap.classList.add('hidden');
    this.el.chatInput.blur();
    // let the game know pointer lock can be re-requested
    if (this.cb.onChatClose) this.cb.onChatClose();
  }

  // ---------------- overlays ----------------
  showBusted(tip = 'Tip: Press C to crouch behind bushes or duck into an open room.') {
    this.el.bustedTip.textContent = this.formatInputHint(tip);
    this.el.busted.classList.remove('hidden');
  }

  formatInputHint(text) {
    if (!this.isTouchDevice) return text;
    return String(text)
      .replace(/\[E\]/gi, '[USE]')
      .replace(/Press C/gi, 'Tap CROUCH')
      .replace(/\bWASD\b/gi, 'the left joystick')
      .replace(/\bShift\b/gi, 'RUN');
  }

  hideBusted() {
    this.el.busted.classList.add('hidden');
  }

  showComplete(text) {
    if (text) this.el.completeText.textContent = text;
    this.el.complete.classList.remove('hidden');
  }

  hideComplete() {
    this.el.complete.classList.add('hidden');
  }

  showPause() {
    this.el.pause.classList.remove('hidden');
  }

  hidePause() {
    this.el.pause.classList.add('hidden');
  }

  // ---------------- radar ----------------
  updateRadar({ player, guards, partner, targetRoom, curfew }) {
    const ctx = this.radarCtx;
    const W = 168;
    const C = 84;
    const R = 80;
    const range = 62; // meters shown from center to edge
    const scale = R / range;
    ctx.clearRect(0, 0, W, W);

    ctx.save();
    ctx.beginPath();
    ctx.arc(C, C, R, 0, Math.PI * 2);
    ctx.clip();

    // bg
    ctx.fillStyle = 'rgba(6,10,16,0.92)';
    ctx.fillRect(0, 0, W, W);

    // world -> radar
    const tx = (x) => C + (x - player.pos.x) * scale;
    const tz = (z) => C + (z - player.pos.z) * scale;

    // lawn tint
    ctx.fillStyle = 'rgba(34, 66, 42, 0.35)';
    ctx.fillRect(0, 0, W, W);

    // Hostel Rd band (z -7..7)
    const roadTop = tz(-7);
    const roadH = 14 * scale;
    ctx.fillStyle = curfew ? 'rgba(255,70,90,0.16)' : 'rgba(150,155,165,0.34)';
    ctx.fillRect(0, roadTop, W, roadH);
    ctx.strokeStyle = 'rgba(230,220,200,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, roadTop);
    ctx.lineTo(W, roadTop);
    ctx.moveTo(0, roadTop + roadH);
    ctx.lineTo(W, roadTop + roadH);
    ctx.stroke();
    // dashed centre
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(0, tz(0));
    ctx.lineTo(W, tz(0));
    ctx.stroke();
    ctx.setLineDash([]);

    // approach road
    const ar = LAYOUT.approachRoad;
    ctx.fillStyle = 'rgba(150,155,165,0.28)';
    ctx.fillRect(tx(ar.x - ar.width / 2), tz(ar.zMin), ar.width * scale, (ar.zMax - ar.zMin) * scale);

    // chokepoint marker
    const cp = LAYOUT.curfewChokepoint;
    ctx.strokeStyle = curfew ? 'rgba(255,70,90,0.9)' : 'rgba(255,197,107,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(tx(cp.x), tz(cp.z), 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = ctx.strokeStyle;
    ctx.font = 'bold 7px Inter, Arial';
    ctx.textAlign = 'center';
    ctx.fillText('7PM', tx(cp.x), tz(cp.z) - 10);

    // target room
    if (targetRoom) {
      const x = tx(targetRoom.x);
      const y = tz(targetRoom.z);
      ctx.fillStyle = '#53d8ff';
      ctx.beginPath();
      ctx.moveTo(x, y - 5);
      ctx.lineTo(x + 5, y);
      ctx.lineTo(x, y + 5);
      ctx.lineTo(x - 5, y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(83,216,255,0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.stroke();
    }

    // partner
    if (partner) {
      ctx.fillStyle = '#ff6fa5';
      ctx.font = 'bold 11px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('♥', tx(partner.x), tz(partner.z));
    }

    // guards
    if (guards) {
      for (const g of guards) {
        const x = tx(g.pos.x);
        const y = tz(g.pos.z);
        ctx.fillStyle = '#ff4054';
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // player arrow
    const px = tx(player.pos.x);
    const py = tz(player.pos.z);
    const fx = Math.sin(player.modelYaw);
    const fz = Math.cos(player.modelYaw);
    const rot = Math.atan2(fx, -fz);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();

    // ring
    ctx.strokeStyle = curfew ? 'rgba(255,70,90,0.7)' : 'rgba(255,197,107,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(C, C, R - 1, 0, Math.PI * 2);
    ctx.stroke();
    // N marker
    ctx.fillStyle = 'rgba(255,243,223,0.75)';
    ctx.font = 'bold 9px Inter, Arial';
    ctx.textAlign = 'center';
    ctx.fillText('N', C, 11);
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
