import * as THREE from 'three';

let maxAniso = 4;
export function setSignAnisotropy(v) {
  maxAniso = Math.min(v || 4, 8);
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function fitFont(ctx, text, maxWidth, startPx, weight = 900, family = 'Inter, Arial, sans-serif') {
  let px = startPx;
  for (let i = 0; i < 24; i++) {
    ctx.font = `${weight} ${px}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth || px < 12) break;
    px *= 0.93;
  }
  return px;
}

function canvasTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Flat mounted sign board (plane) with crisp canvas text.
 */
export function makeSignMesh(opts) {
  const {
    text = '',
    sub = '',
    bg = '#14161b',
    color = '#ffffff',
    accent = null,
    border = null,
    width = 6,
    height = 1,
    transparent = false,
    radius = 10,
    fontFamily = 'Inter, Arial, sans-serif',
    weight = 900,
    letterSpacing = 0,
    uppercase = true,
  } = opts;

  const W = Math.max(256, Math.min(2048, Math.round(width * 96)));
  const H = Math.max(48, Math.round((W * height) / width));
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  if (!transparent) {
    ctx.fillStyle = bg;
    roundRect(ctx, 0, 0, W, H, radius * (W / (width * 96)) * 1.0);
    ctx.fill();
  }
  if (accent) {
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, Math.max(6, W * 0.012), H);
  }
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = Math.max(2, H * 0.035);
    roundRect(ctx, ctx.lineWidth, ctx.lineWidth, W - ctx.lineWidth * 2, H - ctx.lineWidth * 2, radius);
    ctx.stroke();
  }

  const label = uppercase ? text.toUpperCase() : text;
  const padX = W * 0.06;
  const subPx = sub ? H * 0.2 : 0;
  const mainStart = (H - subPx) * 0.7;
  const mainPx = fitFont(ctx, label, W - padX * 2, mainStart, weight, fontFamily);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  if (letterSpacing && 'letterSpacing' in ctx) ctx.letterSpacing = `${letterSpacing}px`;
  ctx.fillText(label, W / 2 + (accent ? W * 0.006 : 0), (H - subPx) / 2 + H * 0.015);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

  if (sub) {
    const spx = fitFont(ctx, sub, W - padX * 2, H * 0.22, 700, fontFamily);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.82;
    ctx.fillText(sub, W / 2, H - spx * 0.85);
    ctx.globalAlpha = 1;
  }

  const tex = canvasTexture(canvas);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    alphaTest: transparent ? 0.08 : 0.02,
    toneMapped: false,
    side: THREE.FrontSide,
    depthWrite: transparent ? false : true,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  mesh.renderOrder = 2;
  return mesh;
}

/** Text-only transparent overlay sign (for brick-wall typography like "BOYS HOSTEL"). */
export function makeWallText(text, opts = {}) {
  const {
    width = 12,
    height = 1.4,
    color = '#f4ead8',
    sub = '',
    shadow = 'rgba(20,8,4,0.9)',
    weight = 800,
    fontFamily = 'Inter, Arial, sans-serif',
  } = opts;
  const W = 1536;
  const H = Math.max(96, Math.round((W * height) / width));
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const label = text.toUpperCase();
  const px = fitFont(ctx, label, W * 0.86, H * 0.62, weight, fontFamily);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = shadow;
  ctx.shadowBlur = H * 0.06;
  ctx.lineWidth = Math.max(3, H * 0.035);
  ctx.strokeStyle = shadow;
  ctx.strokeText(label, W / 2, H * 0.5);
  ctx.shadowBlur = 0;
  ctx.fillStyle = color;
  ctx.fillText(label, W / 2, H * 0.5);
  if (sub) {
    ctx.font = `700 ${H * 0.16}px ${fontFamily}`;
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.85;
    ctx.fillText(sub.toUpperCase(), W / 2, H * 0.86);
  }
  const tex = canvasTexture(canvas);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.06,
    toneMapped: false,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  mesh.renderOrder = 3;
  return mesh;
}

/** Floating name tag / label sprite. */
export function makeTextSprite(text, opts = {}) {
  const {
    height = 0.34,
    color = '#fff6e6',
    bg = 'rgba(8,11,18,0.78)',
    border = 'rgba(255,197,107,0.55)',
    weight = 700,
    fontSize = 46,
    sub = '',
    textColor = null,
  } = opts;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = `${weight} ${fontSize}px Inter, Arial, sans-serif`;
  ctx.font = font;
  const tw = Math.ceil(ctx.measureText(text).width);
  let subW = 0;
  if (sub) {
    ctx.font = `600 ${Math.round(fontSize * 0.62)}px Inter, Arial, sans-serif`;
    subW = Math.ceil(ctx.measureText(sub).width);
  }
  const padX = 26;
  const W = Math.min(1024, Math.max(tw, subW) + padX * 2);
  const baseH = 74;
  const H = baseH + (sub ? 36 : 0);
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');

  if (bg) {
    c.fillStyle = bg;
    roundRect(c, 4, 4, W - 8, H - 8, 22);
    c.fill();
    if (border) {
      c.strokeStyle = border;
      c.lineWidth = 3;
      c.stroke();
    }
  }
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = font;
  c.fillStyle = textColor || color;
  c.fillText(text, W / 2, sub ? 36 : H / 2 + 2, W - padX);
  if (sub) {
    c.font = `600 ${Math.round(fontSize * 0.62)}px Inter, Arial, sans-serif`;
    c.fillStyle = 'rgba(255,246,230,0.72)';
    c.fillText(sub, W / 2, baseH + 2, W - padX);
  }

  const tex = canvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const sprite = new THREE.Sprite(mat);
  const h = height * (H / baseH);
  sprite.scale.set((h * W) / H, h, 1);
  sprite.renderOrder = 20;
  return sprite;
}

function wrapText(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

/** Chat bubble sprite. */
export function makeBubbleSprite(text, opts = {}) {
  const { color = '#fff6e6', bg = 'rgba(12,15,24,0.92)', border = 'rgba(255,197,107,0.7)', accent = '#ffc56b' } = opts;
  const fontSize = 42;
  const canvas = document.createElement('canvas');
  let ctx = canvas.getContext('2d');
  ctx.font = `600 ${fontSize}px Inter, Arial, sans-serif`;
  const maxTextW = 440;
  const lines = wrapText(ctx, text, maxTextW);
  const lineH = fontSize * 1.28;
  const padX = 26;
  const padY = 20;
  const textW = Math.min(maxTextW, Math.max(60, ...lines.map((l) => ctx.measureText(l).width)));
  const W = Math.ceil(textW + padX * 2 + 8);
  const H = Math.ceil(lines.length * lineH + padY * 2 + 22);
  canvas.width = W;
  canvas.height = H;
  ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  roundRect(ctx, 3, 3, W - 6, H - 26, 20);
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 3;
  ctx.stroke();
  // tail
  ctx.beginPath();
  ctx.moveTo(W / 2 - 14, H - 27);
  ctx.lineTo(W / 2, H - 6);
  ctx.lineTo(W / 2 + 14, H - 27);
  ctx.closePath();
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.font = `600 ${fontSize}px Inter, Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  lines.forEach((l, i) => {
    ctx.fillText(l, W / 2, padY + lineH * (i + 0.5) + 2);
  });

  const tex = canvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const sprite = new THREE.Sprite(mat);
  const h = 0.52 * (lines.length > 1 ? 1 + (lines.length - 1) * 0.35 : 1);
  sprite.scale.set((h * W) / H, h, 1);
  sprite.renderOrder = 30;
  sprite.userData.isBubble = true;
  return sprite;
}

export function makeHeartSprite(size = 1.1) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.shadowColor = 'rgba(255,80,150,0.95)';
  ctx.shadowBlur = 20;
  ctx.font = '104px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff5c95';
  ctx.fillText('♥', 64, 70);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffd3e4';
  ctx.font = '84px Arial, sans-serif';
  ctx.globalAlpha = 0.55;
  ctx.fillText('♥', 64, 68);
  const tex = canvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(size, size, 1);
  sprite.renderOrder = 25;
  return sprite;
}

/** Draw a sports court surface texture on a canvas. */
export function makeCourtTexture(kind = 'basketball') {
  const W = 1024;
  const H = kind === 'basketball' ? 704 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  // base with subtle grain
  const grad = ctx.createLinearGradient(0, 0, W, H);
  if (kind === 'basketball') {
    grad.addColorStop(0, '#2f6f58');
    grad.addColorStop(1, '#255b48');
  } else {
    grad.addColorStop(0, '#2b6f5c');
    grad.addColorStop(1, '#215a4a');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 5000; i++) {
    ctx.fillStyle = `rgba(${Math.random() > 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.035})`;
    ctx.fillRect(Math.random() * W, Math.random() * H, 3, 3);
  }
  ctx.strokeStyle = '#f4f1e6';
  ctx.lineWidth = 7;
  if (kind === 'basketball') {
    const m = 42;
    ctx.strokeRect(m, m, W - m * 2, H - m * 2);
    ctx.beginPath();
    ctx.moveTo(W / 2, m);
    ctx.lineTo(W / 2, H - m);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 92, 0, Math.PI * 2);
    ctx.stroke();
    // keys & hoops (left / right)
    for (const side of [-1, 1]) {
      const bx = side < 0 ? m : W - m;
      const dir = side < 0 ? 1 : -1;
      ctx.strokeRect(side < 0 ? m : W - m - 172, H / 2 - 88, 172, 176);
      ctx.beginPath();
      ctx.arc(bx + dir * 172, H / 2, 72, -Math.PI / 2, Math.PI / 2, side > 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(bx + dir * 30, H / 2, 64, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    const m = 46;
    ctx.strokeRect(m, m, W - m * 2, H - m * 2);
    ctx.beginPath();
    ctx.moveTo(m, H / 2 - 66);
    ctx.lineTo(m + 150, H / 2 - 66);
    ctx.moveTo(m, H / 2 + 66);
    ctx.lineTo(m + 150, H / 2 + 66);
    ctx.moveTo(W - m, H / 2 - 66);
    ctx.lineTo(W - m - 150, H / 2 - 66);
    ctx.moveTo(W - m, H / 2 + 66);
    ctx.lineTo(W - m - 150, H / 2 + 66);
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(m, H / 2 + 66);
    ctx.lineTo(m + 150, H / 2 + 66);
    ctx.moveTo(W - m, H / 2 + 66);
    ctx.lineTo(W - m - 150, H / 2 + 66);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(m, H / 2);
    ctx.lineTo(m + 300, H / 2);
    ctx.moveTo(W - m, H / 2);
    ctx.lineTo(W - m - 300, H / 2);
    ctx.stroke();
  }
  const tex = canvasTexture(canvas);
  return tex;
}
