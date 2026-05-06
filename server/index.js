import express from "express";
import http from "http";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { Server } from "socket.io";
import { randomUUID } from "crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3002;
const GRACE_MS = 5000;
const MAX_MSG = 500;
const BUFFER_CAP = 200;
const IS_PROD = process.env.NODE_ENV === "production";

// One of "development" | "staging" | "production". Used to show a visible
// environment pill in the client so staging and prod are never confused.
const APP_ENV =
  process.env.APP_ENV || (IS_PROD ? "production" : "development");

// Comma-separated allowlist for CORS + Socket.io origin check. In dev we
// default to the Vite port; in prod it MUST be set to the real domain(s).
const ALLOWED_ORIGINS = (
  process.env.ALLOWED_ORIGINS ||
  (IS_PROD ? "" : "http://localhost:5174,http://127.0.0.1:5174")
)
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const originCheck = (origin, cb) => {
  // same-origin requests, server-to-server, and the health check have no origin
  if (!origin) return cb(null, true);
  if (ALLOWED_ORIGINS.length === 0) return cb(null, true); // permissive only if unset
  if (ALLOWED_ORIGINS.includes(origin)) return cb(null, true);
  return cb(new Error("Origin not allowed"), false);
};

// --- Safety knobs ---
const MAX_SOCKETS_PER_IP = 10;       // concurrent connections from one IP
const MAX_JOINS_PER_IP_MIN = 12;     // new identities per IP per minute
const MSG_BUCKET_CAPACITY = 8;       // tokens
const MSG_BUCKET_REFILL_MS = 1000;   // ms per token

const app = express();
app.set("trust proxy", 1); // honor X-Forwarded-For behind Cloudflare / Fly / etc.
app.use(
  helmet({
    // Socket.io needs WebSocket connections and inline data URIs for some
    // assets; tighten CSP further once the asset pipeline is final.
    contentSecurityPolicy: IS_PROD
      ? {
          useDefaults: true,
          directives: {
            "default-src": ["'self'"],
            "connect-src": ["'self'", "ws:", "wss:"],
            "img-src": ["'self'", "data:"],
            "style-src": ["'self'", "'unsafe-inline'", "https://rsms.me"],
            "font-src": ["'self'", "https://rsms.me"],
            "script-src": ["'self'"],
          },
        }
      : false,
    crossOriginEmbedderPolicy: false,
  })
);
app.use(cors({ origin: originCheck, credentials: true }));
app.use(express.json({ limit: "8kb" }));

// Generic HTTP rate limit. Static assets are cheap; this mainly protects
// JSON endpoints from a crude hammer.
const httpLimiter = rateLimit({
  windowMs: 60_000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});
app.use(httpLimiter);

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: originCheck, credentials: true },
  pingInterval: 20_000,
  pingTimeout: 25_000,
  maxHttpBufferSize: 1e5, // 100kb — messages cap at 500 chars anyway
});

// --- State ---
const users = new Map();              // sessionToken -> User
const dmRooms = new Map();            // pairId -> Set<sessionToken>
const pendingPurge = new Map();       // sessionToken -> timeout handle
const pendingBuffers = new Map();     // sessionToken -> queued events

// Per-IP tracking for abuse protection
const ipSockets = new Map();          // ip -> Set<socketId>
const ipJoinHistory = new Map();      // ip -> array of recent join timestamps

const clientIp = (socket) => {
  const xff = socket.handshake.headers["x-forwarded-for"];
  if (xff) return String(xff).split(",")[0].trim();
  return socket.handshake.address || "unknown";
};

const nameTaken = (name) => {
  const lower = name.trim().toLowerCase();
  for (const u of users.values()) {
    if (u.name.toLowerCase() === lower) return true;
  }
  return false;
};

const randomTag = () => String(Math.floor(1000 + Math.random() * 9000));

const publicUser = (u) => ({
  id: u.id,
  name: u.name,
  tag: u.tag,
  gender: u.gender,
  age: u.age,
  country: u.country,
});

const onlineList = () => Array.from(users.values()).map(publicUser);
const pairId = (a, b) => [a, b].sort().join(":");

function bufferFor(sessionToken, event, payload) {
  if (!pendingPurge.has(sessionToken)) return;
  let buf = pendingBuffers.get(sessionToken);
  if (!buf) {
    buf = [];
    pendingBuffers.set(sessionToken, buf);
  }
  buf.push({ event, payload });
  if (buf.length > BUFFER_CAP) buf.splice(0, buf.length - BUFFER_CAP);
}

// Token bucket: returns true if a token is available and consumes it.
function takeMsgToken(socket) {
  const now = Date.now();
  let b = socket.data.msgBucket;
  if (!b) {
    b = { tokens: MSG_BUCKET_CAPACITY, last: now };
    socket.data.msgBucket = b;
  }
  const elapsed = now - b.last;
  if (elapsed > 0) {
    const refill = Math.floor(elapsed / MSG_BUCKET_REFILL_MS);
    if (refill > 0) {
      b.tokens = Math.min(MSG_BUCKET_CAPACITY, b.tokens + refill);
      b.last = now;
    }
  }
  if (b.tokens <= 0) return false;
  b.tokens -= 1;
  return true;
}

function canJoinFromIp(ip) {
  const now = Date.now();
  const hist = (ipJoinHistory.get(ip) || []).filter((t) => now - t < 60_000);
  ipJoinHistory.set(ip, hist);
  return hist.length < MAX_JOINS_PER_IP_MIN;
}

function recordJoin(ip) {
  const hist = ipJoinHistory.get(ip) || [];
  hist.push(Date.now());
  ipJoinHistory.set(ip, hist);
}

// Connection-cap middleware (before the connect handler)
io.use((socket, next) => {
  const ip = clientIp(socket);
  const set = ipSockets.get(ip) || new Set();
  if (set.size >= MAX_SOCKETS_PER_IP) {
    return next(new Error("Too many connections from this IP"));
  }
  set.add(socket.id);
  ipSockets.set(ip, set);
  socket.data.ip = ip;
  next();
});

io.on("connection", (socket) => {
  socket.on("join", (payload, cb) => {
    if (!canJoinFromIp(socket.data.ip)) {
      return cb?.({ ok: false, error: "Slow down a bit." });
    }
    const { name, gender, age, country } = payload || {};
    if (!name || !gender || !country || age == null) {
      return cb?.({ ok: false, error: "Missing fields" });
    }
    const validGender = ["Male", "Female", "Other"].includes(gender);
    if (!validGender) return cb?.({ ok: false, error: "Invalid gender" });
    const ageNum = Number(age);
    if (!Number.isFinite(ageNum) || ageNum < 13 || ageNum > 120) {
      return cb?.({ ok: false, error: "Invalid age" });
    }
    const cleanName = String(name).trim().slice(0, 40);
    const cleanCountry = String(country).trim().slice(0, 60);
    if (!cleanName) return cb?.({ ok: false, error: "Name required" });
    if (!cleanCountry) return cb?.({ ok: false, error: "Country required" });

    recordJoin(socket.data.ip);

    const tag = nameTaken(cleanName) ? randomTag() : null;
    const sessionToken = randomUUID();
    const id = randomUUID();

    const user = {
      id,
      name: cleanName,
      tag,
      gender,
      age: ageNum,
      country: cleanCountry,
      sessionToken,
      socketId: socket.id,
      openDms: new Set(),
    };
    users.set(sessionToken, user);
    socket.data.sessionToken = sessionToken;

    cb?.({ ok: true, user: { ...publicUser(user), sessionToken } });
    io.emit("presence:update", onlineList());
    io.emit("presence:join", publicUser(user));
  });

  socket.on("resume", ({ sessionToken } = {}, cb) => {
    if (typeof sessionToken !== "string" || sessionToken.length > 64) {
      return cb?.({ ok: false, error: "Bad session" });
    }
    const user = users.get(sessionToken);
    if (!user) return cb?.({ ok: false, error: "Unknown session" });

    const t = pendingPurge.get(sessionToken);
    if (t) {
      clearTimeout(t);
      pendingPurge.delete(sessionToken);
    }
    user.socketId = socket.id;
    socket.data.sessionToken = sessionToken;

    for (const otherToken of user.openDms) {
      const pid = pairId(sessionToken, otherToken);
      socket.join(`dm:${pid}`);
    }

    const buf = pendingBuffers.get(sessionToken);
    if (buf && buf.length) {
      for (const { event, payload } of buf) socket.emit(event, payload);
    }
    pendingBuffers.delete(sessionToken);

    cb?.({
      ok: true,
      user: { ...publicUser(user), sessionToken },
      online: onlineList(),
    });
    io.emit("presence:update", onlineList());
  });

  socket.on("global:message", ({ body } = {}, cb) => {
    const st = socket.data.sessionToken;
    const user = users.get(st);
    if (!user) return cb?.({ ok: false });
    if (typeof body !== "string" || !body) return cb?.({ ok: false });
    if (!takeMsgToken(socket)) {
      return cb?.({ ok: false, error: "rate_limited" });
    }
    const text = body.slice(0, MAX_MSG);
    const msg = {
      id: randomUUID(),
      senderId: user.id,
      senderName: user.name,
      senderTag: user.tag,
      senderGender: user.gender,
      senderAge: user.age,
      senderCountry: user.country,
      body: text,
      sentAt: Date.now(),
    };
    io.emit("global:message", msg);
    for (const token of pendingPurge.keys()) {
      bufferFor(token, "global:message", msg);
    }
    cb?.({ ok: true });
  });

  socket.on("dm:open", ({ otherId } = {}, cb) => {
    const st = socket.data.sessionToken;
    const me = users.get(st);
    if (!me) return cb?.({ ok: false });
    if (typeof otherId !== "string") return cb?.({ ok: false });
    const other = [...users.values()].find((u) => u.id === otherId);
    if (!other) return cb?.({ ok: false, error: "User offline" });

    const pid = pairId(st, other.sessionToken);
    const room = `dm:${pid}`;
    me.openDms.add(other.sessionToken);
    other.openDms.add(st);

    if (!dmRooms.has(pid)) dmRooms.set(pid, new Set());
    dmRooms.get(pid).add(st);
    dmRooms.get(pid).add(other.sessionToken);

    socket.join(room);
    const otherSocket = io.sockets.sockets.get(other.socketId);
    if (otherSocket) otherSocket.join(room);

    const openedPayload = { pairId: pid, other: publicUser(me) };
    io.to(other.socketId).emit("dm:opened", openedPayload);
    bufferFor(other.sessionToken, "dm:opened", openedPayload);

    cb?.({ ok: true, pairId: pid, other: publicUser(other) });
  });

  socket.on("dm:close", ({ otherId } = {}) => {
    const st = socket.data.sessionToken;
    const me = users.get(st);
    if (!me) return;
    if (typeof otherId !== "string") return;
    const other = [...users.values()].find((u) => u.id === otherId);
    if (!other) return;
    me.openDms.delete(other.sessionToken);
    const pid = pairId(st, other.sessionToken);
    socket.leave(`dm:${pid}`);
  });

  socket.on("dm:message", ({ otherId, body } = {}, cb) => {
    const st = socket.data.sessionToken;
    const me = users.get(st);
    if (!me) return cb?.({ ok: false });
    if (typeof otherId !== "string") return cb?.({ ok: false });
    if (typeof body !== "string" || !body) return cb?.({ ok: false });
    const other = [...users.values()].find((u) => u.id === otherId);
    if (!other) return cb?.({ ok: false, error: "User offline" });
    if (!takeMsgToken(socket)) {
      return cb?.({ ok: false, error: "rate_limited" });
    }
    const text = body.slice(0, MAX_MSG);
    const pid = pairId(st, other.sessionToken);
    const msg = {
      id: randomUUID(),
      pairId: pid,
      senderId: me.id,
      senderName: me.name,
      senderTag: me.tag,
      senderGender: me.gender,
      senderAge: me.age,
      senderCountry: me.country,
      recipientId: other.id,
      body: text,
      sentAt: Date.now(),
    };
    io.to(`dm:${pid}`).emit("dm:message", msg);
    bufferFor(other.sessionToken, "dm:message", msg);
    cb?.({ ok: true });
  });

  socket.on("leave", () => {
    purgeUser(socket.data.sessionToken, true);
  });

  socket.on("disconnect", () => {
    // Drop from per-IP counter
    const ip = socket.data.ip;
    if (ip) {
      const set = ipSockets.get(ip);
      if (set) {
        set.delete(socket.id);
        if (set.size === 0) ipSockets.delete(ip);
      }
    }
    const st = socket.data.sessionToken;
    if (!st) return;
    const user = users.get(st);
    if (!user) return;
    const timeout = setTimeout(() => purgeUser(st, true), GRACE_MS);
    pendingPurge.set(st, timeout);
  });
});

function purgeUser(sessionToken, emit) {
  if (!sessionToken) return;
  const user = users.get(sessionToken);
  if (!user) return;

  const t = pendingPurge.get(sessionToken);
  if (t) {
    clearTimeout(t);
    pendingPurge.delete(sessionToken);
  }
  pendingBuffers.delete(sessionToken);

  for (const otherToken of user.openDms) {
    const other = users.get(otherToken);
    if (!other) continue;
    const pid = pairId(sessionToken, otherToken);
    const payload = {
      pairId: pid,
      text: `${user.name}${user.tag ? "#" + user.tag : ""} left the chat`,
      otherId: user.id,
    };
    io.to(`dm:${pid}`).emit("dm:system", payload);
    bufferFor(otherToken, "dm:system", payload);
    other.openDms.delete(sessionToken);
    io.socketsLeave(`dm:${pid}`);
    dmRooms.delete(pid);
  }

  users.delete(sessionToken);
  if (emit) {
    io.emit("presence:leave", { id: user.id });
    io.emit("presence:update", onlineList());
  }
}

// ---- HTTP endpoints ----
app.get("/health", (_req, res) =>
  res.json({
    ok: true,
    env: APP_ENV,
    online: users.size,
    buffered: pendingBuffers.size,
  })
);

app.get("/env.json", (_req, res) => res.json({ env: APP_ENV }));

// In production, serve the built SPA from the same origin. We inject a small
// inline script so the client knows its environment at render time — enables
// the "STAGING" pill without a round-trip.
if (IS_PROD) {
  const dist = path.resolve(__dirname, "../client/dist");
  const indexFile = path.join(dist, "index.html");
  let cachedTemplate = null;

  app.use(express.static(dist, { index: false, maxAge: "1y", etag: true }));

  app.get("*", async (_req, res, next) => {
    try {
      if (!cachedTemplate) cachedTemplate = await fs.readFile(indexFile, "utf8");
      const injected = cachedTemplate.replace(
        "</head>",
        `<script>window.__ENV__=${JSON.stringify({ app: APP_ENV })};</script></head>`
      );
      res.set("Cache-Control", "no-store").type("html").send(injected);
    } catch (e) {
      next(e);
    }
  });
}

server.listen(PORT, () => {
  console.log(
    `[OnlyChat.com] ${APP_ENV} server listening on :${PORT} — origins: ${
      ALLOWED_ORIGINS.length ? ALLOWED_ORIGINS.join(", ") : "(any)"
    }`
  );
});
