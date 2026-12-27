import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3001;
const DIST = path.join(__dirname, 'dist');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
});

app.get('/health', (req, res) => {
  res.json({
    ok: true,
    players: players.size,
    pairs: [...players.values()].filter((p) => p.partnerId).length / 2,
    uptime: Math.round(process.uptime()),
  });
});

if (fs.existsSync(DIST)) {
  app.use(express.static(DIST));
  const indexHtml = path.join(DIST, 'index.html');
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next();
    if (req.path.startsWith('/socket.io')) return next();
    res.sendFile(indexHtml);
  });
} else {
  app.get('/', (req, res) => {
    res.type('text/plain').send(
      'IIT Bhauti multiplayer server is running. Build the client with "npm run build" (served here) or run "npm run dev" (Vite on :5173, server on :3001).'
    );
  });
}

// ---------------------------------------------------------------------------
// Lobby state
// ---------------------------------------------------------------------------
/** @type {Map<string, any>} socket.id -> player */
const players = new Map();

const clampNum = (v, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};
const cleanId = (v) => String(v ?? '').trim().replace(/\s+/g, '-').slice(0, 24);
const cleanColor = (v) => (/^#[0-9a-fA-F]{3,8}$/.test(String(v || '')) ? String(v) : '#1f6feb');

function publicPartner(p) {
  return { id: p.id, studentId: p.studentId, wing: p.wing, color: p.color };
}

function sendTo(id, event, payload) {
  const sock = io.sockets.sockets.get(id);
  if (sock) sock.emit(event, payload);
}

function breakPair(id) {
  const p = players.get(id);
  if (!p || !p.partnerId) return;
  const partner = players.get(p.partnerId);
  p.partnerId = null;
  if (partner && partner.partnerId === p.id) {
    partner.partnerId = null;
    sendTo(partner.id, 'unpaired', { message: 'Partner left the campus' });
  }
}

io.on('connection', (socket) => {
  socket.on('join', (data) => {
    const d = data || {};
    const studentId = cleanId(d.studentId) || `Student-${socket.id.slice(0, 4)}`;
    const p = {
      id: socket.id,
      studentId,
      wing: d.wing === 'girls' ? 'girls' : 'boys',
      color: cleanColor(d.color),
      x: clampNum(d.x, 0),
      y: 0,
      z: clampNum(d.z, 0),
      rotY: clampNum(d.rotY, 0),
      moving: false,
      sprinting: false,
      crouching: false,
      speed: 0,
      partnerId: null,
      joinedAt: Date.now(),
    };
    players.set(socket.id, p);
  });

  socket.on('state', (d) => {
    const p = players.get(socket.id);
    if (!p || !d) return;
    p.x = clampNum(d.x, p.x);
    p.y = 0;
    p.z = clampNum(d.z, p.z);
    p.rotY = clampNum(d.rotY, p.rotY);
    p.moving = !!d.moving;
    p.sprinting = !!d.sprinting;
    p.crouching = !!d.crouching;
    p.speed = clampNum(d.speed, 0);
  });

  socket.on('chat', (d) => {
    const p = players.get(socket.id);
    if (!p || !d) return;
    const text = String(d.text ?? '').trim().slice(0, 80);
    if (!text) return;
    io.emit('chat', {
      id: p.id,
      studentId: p.studentId,
      wing: p.wing,
      color: p.color,
      text,
      at: Date.now(),
    });
  });

  socket.on('pair', (d) => {
    const me = players.get(socket.id);
    if (!me) return;
    const targetId = String(d?.targetId ?? '').trim();
    if (!targetId) {
      socket.emit('pair-error', { message: 'Enter your partner\u2019s Student ID first' });
      return;
    }
    if (targetId.toLowerCase() === me.studentId.toLowerCase()) {
      socket.emit('pair-error', { message: 'You cannot pair with yourself' });
      return;
    }
    let target = null;
    for (const p of players.values()) {
      if (p.id === me.id) continue;
      if (p.studentId.toLowerCase() === targetId.toLowerCase()) {
        // prefer someone who is not already paired
        if (!target || !p.partnerId) target = p;
        if (!p.partnerId) break;
      }
    }
    if (!target) {
      socket.emit('pair-error', { message: `No student online with ID "${targetId.slice(0, 24)}"` });
      return;
    }
    if (me.partnerId && me.partnerId !== target.id) breakPair(me.id);
    if (target.partnerId && target.partnerId !== me.id) breakPair(target.id);

    me.partnerId = target.id;
    target.partnerId = me.id;
    sendTo(target.id, 'paired', { partner: publicPartner(me) });
    sendTo(me.id, 'paired', { partner: publicPartner(target) });
  });

  socket.on('disconnect', () => {
    breakPair(socket.id);
    players.delete(socket.id);
  });
});

// ---------------------------------------------------------------------------
// Snapshot broadcast (20 Hz)
// ---------------------------------------------------------------------------
const SNAPSHOT_MS = 50;
setInterval(() => {
  if (players.size === 0) return;
  const list = [];
  for (const p of players.values()) {
    list.push({
      id: p.id,
      studentId: p.studentId,
      wing: p.wing,
      color: p.color,
      x: +p.x.toFixed(2),
      y: 0,
      z: +p.z.toFixed(2),
      rotY: +p.rotY.toFixed(3),
      moving: p.moving,
      sprinting: p.sprinting,
      crouching: p.crouching,
      speed: +p.speed.toFixed(2),
    });
  }
  io.emit('snapshot', { t: Date.now(), players: list });
}, SNAPSHOT_MS);

server.listen(PORT, () => {
  console.log(`IIT Bhauti server running on http://localhost:${PORT}`);
  console.log(fs.existsSync(DIST) ? `Serving built client from ${DIST}` : 'dist/ not found — run "npm run build" or use "npm run dev"');
});
