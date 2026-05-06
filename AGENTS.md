# AGENTS.md — OnlyChat.com onboarding

Self-contained instructions to bootstrap, run, and work on this codebase on any
machine. Intended for humans arriving cold and for LLM agents that need to
reproduce the environment without further questions.

---

## 1. What this is

OnlyChat.com is an anonymous, ephemeral real-time chat. Users enter a display
name / gender / country / age, land in a shared Global lounge, can open
private 1-on-1 DMs, and lose everything when they click Leave or close the
tab. **No database. No accounts. No persisted messages.** All server state is
in memory.

Stack:

- **Server:** Node.js + Express + Socket.io (ESM)
- **Client:** React 18 + Vite 5 + Tailwind 3
- **Transport:** Socket.io (WebSocket, polling fallback)
- **Security:** helmet + CORS allowlist + express-rate-limit + per-socket token bucket + per-IP connection cap
- **Environments:** `development` | `staging` | `production` via `APP_ENV`

---

## 2. Prerequisites

| Tool     | Minimum version | Install on macOS                  | Install on Debian/Ubuntu |
|----------|-----------------|-----------------------------------|--------------------------|
| Node.js  | 20+ (tested on 25) | `brew install node`             | use nvm: `curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh \| bash && nvm install 20` |
| npm      | 10+ (ships with Node) | —                             | —                        |
| git      | any             | `brew install git`                | `sudo apt install git`   |
| Docker (optional) | 24+   | Docker Desktop from docker.com    | `sudo apt install docker.io` |

Verify:

```bash
node --version   # v20+ expected
npm --version    # 10+
```

No Python, no database server, no Redis required for development.

---

## 3. Project layout

```
onlychat/
├── AGENTS.md           ← you are here
├── DEPLOY.md           ← hosting plan (Fly.io + Cloudflare)
├── Dockerfile          ← one-image build (prod)
├── README.md           ← product + socket events reference
├── package.json        ← root scripts (install:all, build, start, dev)
├── client/             ← React + Vite frontend
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx
│       ├── countries.js        ← country flags + gender signs
│       ├── useChatRoom.js      ← socket + sessionStorage state hook
│       ├── index.css
│       ├── main.jsx
│       └── components/
│           ├── Avatar.jsx
│           ├── ChatRoom.jsx
│           ├── Composer.jsx
│           ├── EntryScreen.jsx
│           ├── EnvBadge.jsx    ← staging pill, reads window.__ENV__
│           ├── LeaveModal.jsx
│           ├── MessageFeed.jsx
│           ├── Sidebar.jsx
│           └── TabBar.jsx
└── server/             ← Express + Socket.io backend
    ├── index.js        ← single file, all logic
    └── package.json
```

---

## 4. Install

From the `onlychat/` root:

```bash
npm run install:all
```

This installs dependencies for both `server/` and `client/`. It is idempotent —
safe to re-run any time.

Alternatively do them explicitly:

```bash
npm --prefix server install
npm --prefix client install
```

---

## 5. Run it (pick one)

### 5.1 Development (hot reload)

Two terminals, two processes:

```bash
# Terminal 1 — Socket.io server with --watch
npm --prefix server run start     # http://localhost:3002

# Terminal 2 — Vite dev server with HMR
npm --prefix client run dev       # http://localhost:5174
```

Open **http://localhost:5174**. The Vite dev server proxies `/socket.io/*`
to the Node server on `:3002`.

### 5.2 Production preview (single origin, what prod actually looks like)

```bash
npm --prefix client run build     # produces client/dist/
npm start                         # NODE_ENV=production node server/index.js
```

Open **http://localhost:3002**. Express serves both the SPA (from
`client/dist`) and the Socket.io endpoint from one origin.

### 5.3 Staging-mode preview (shows the "staging" pill in the UI)

```bash
npm --prefix client run build
NODE_ENV=production APP_ENV=staging PORT=3003 \
  ALLOWED_ORIGINS="http://localhost:3003" \
  node server/index.js
```

Open **http://localhost:3003**. Same code, but the header shows an amber
`staging` pill so you can't confuse it with prod.

### 5.4 Docker

```bash
docker build -t onlychat .
docker run --rm -p 3002:3002 onlychat
```

---

## 6. Environment variables

All are optional in dev. **Set them in prod.**

| Var                | Default (dev)                          | What it does                                                |
|--------------------|----------------------------------------|-------------------------------------------------------------|
| `PORT`             | `3002`                                 | TCP port the server binds to. Most PaaS hosts inject this.  |
| `NODE_ENV`         | unset                                  | Set to `production` to enable helmet CSP + static serving.  |
| `APP_ENV`          | `development` (or `production` if `NODE_ENV=production`) | One of `development` \| `staging` \| `production`. Drives the visible env pill. |
| `ALLOWED_ORIGINS`  | `http://localhost:5174,http://127.0.0.1:5174` | Comma-separated CORS allowlist. MUST include the real domain in prod. |
| `VITE_SERVER_URL`  | derived                                | Force the client's Socket.io URL. Rarely needed; leave unset. |

Quick reference for what a prod host should set:

```
NODE_ENV=production
APP_ENV=production
ALLOWED_ORIGINS=https://onlychat.example,https://www.onlychat.example
```

For staging host:

```
NODE_ENV=production
APP_ENV=staging
ALLOWED_ORIGINS=https://staging.onlychat.example
```

---

## 7. Ports used

| Port | Who  | When                                  |
|------|------|---------------------------------------|
| 3002 | Node/Express + Socket.io              | Always. Also serves SPA when `NODE_ENV=production`. |
| 5174 | Vite dev server                       | Dev only. Proxies `/socket.io/*` → `:3002`.         |
| 3003 | Node (staging preview)                | Local staging smoke-test convention.                |

---

## 8. Scripts reference

From the repo root:

```bash
npm run install:all    # install deps for server + client
npm run build          # build client + install prod server deps
npm start              # NODE_ENV=production node server/index.js
npm run dev:server     # proxy to server start
npm run dev:client     # proxy to vite dev
npm run dev            # both in one shell (detached)
```

From `client/`:

```bash
npm run dev            # vite dev server on :5174
npm run build          # outputs client/dist
npm run preview        # preview the built bundle
```

From `server/`:

```bash
npm run start          # node --watch index.js (restarts on file change)
npm run dev            # same thing
```

---

## 9. Key architectural facts

Read these once; they explain every surprising behavior.

1. **No database, no persisted messages.** All server state is in memory:
   `users`, `dmRooms`, `pendingPurge`, `pendingBuffers`, `ipSockets`,
   `ipJoinHistory`. Server restart = everyone gone. This is intentional.
2. **Session identity is a UUID** (`sessionToken`) stored in the client's
   `sessionStorage` under the key `onlychat_session`. Reload-safe, dies on tab
   close.
3. **Message history survives reload** via two cooperating mechanisms:
   - Client mirrors every received message to `sessionStorage` under
     `onlychat_messages` and hydrates synchronously on mount.
   - Server keeps a per-user **replay buffer** (capped at 200 events) for the
     5-second grace window after a socket disconnects. On `resume`, the
     buffer is drained to the reconnecting socket. Messages have stable ids;
     the client dedupes on append.
4. **DM pair id = two sessionTokens joined in sorted order.** Both sockets
   join `dm:{pairId}`. Messages emit only to that room.
5. **Name collision handling:** case-insensitive compare at join. If taken,
   append a random 4-digit `#tag`. Internal pk is always the UUID `id`;
   `name#tag` is display only.
6. **Leave semantics:** click Leave → `leave` event → immediate purge +
   `presence:leave`. Browser navigation away fires `popstate` → same as Leave.
   Tab close → socket drops → 5s grace → purge.
7. **Scalability: single-instance only right now.** Horizontal scale needs
   `@socket.io/redis-adapter` + moving `users` map into Redis with TTLs +
   sticky sessions at the load balancer. Not yet implemented; only needed
   when one instance saturates.

---

## 10. Safety / abuse protection

Numbers are set in `server/index.js` (top of file, search for "Safety knobs"):

- `MAX_SOCKETS_PER_IP = 10` — 11th connection rejected at the middleware layer
- `MAX_JOINS_PER_IP_MIN = 12` — new-identity creation capped per IP per minute
- `MSG_BUCKET_CAPACITY = 8` + `MSG_BUCKET_REFILL_MS = 1000` — per-socket
  token bucket for `global:message` and `dm:message`
- HTTP rate limit: 300 req/min/IP (applies to all non-WebSocket HTTP)
- Message body cap: 500 chars (client + server)
- Helmet CSP, HSTS, X-Frame, Referrer, COOP, CORP headers enabled in prod

Tune by editing the constants at the top of `server/index.js`.

---

## 11. Socket event contract (brief)

See `README.md` for the full table. Changing this contract requires updating
both sides + the README.

Client → server: `join`, `resume`, `global:message`, `dm:open`, `dm:close`,
`dm:message`, `leave`.

Server → client: `presence:update`, `presence:join`, `presence:leave`,
`global:message`, `dm:opened`, `dm:message`, `dm:system`.

Every message has a UUID `id`; clients dedupe on append.

---

## 12. HTTP endpoints

| Path         | What it returns                                       |
|--------------|-------------------------------------------------------|
| `/health`    | `{ ok, env, online, buffered }` — cheap liveness      |
| `/env.json`  | `{ env: "development" \| "staging" \| "production" }` |
| `/socket.io/*` | Socket.io transport (WS + polling fallback)         |
| `*`          | In prod: SPA index.html with `window.__ENV__` inlined |

---

## 13. Common troubleshooting

**"Connecting…" never ends.** Server isn't running or `ALLOWED_ORIGINS`
rejects your origin. Check the server log; in dev, the client's origin is
`http://localhost:5174`.

**CORS error in browser console.** `ALLOWED_ORIGINS` is set but doesn't
include the origin you're loading the client from. Add it (comma-separated).

**Rate-limit kicked me out.** You hit one of the caps. In dev, either wait,
restart the server, or raise the limits in `server/index.js`. In prod, this
is working as designed.

**Staging pill showing in prod.** `APP_ENV` is set to `staging` on the
production host. Fix the env var.

**Port already in use.** Kill the stale process:

```bash
lsof -iTCP:3002 -sTCP:LISTEN   # find the pid
kill <pid>
```

**Fresh build, old bundle loading.** Hard-refresh the browser tab
(Cmd+Shift+R on macOS, Ctrl+Shift+R elsewhere). Static assets are cached
aggressively by the production server.

**Messages disappeared after reload but identity survived.** `sessionStorage`
was cleared by the browser (private mode, extension). This is expected — V2
still falls back to empty feeds if `onlychat_messages` is missing.

---

## 14. What NOT to do

- **Don't add a database.** The app's design guarantee is zero persistence.
  If you need a DB for a new feature, flag that as a design change first.
- **Don't rename Socket.io events.** They're part of the protocol contract
  between server and client. Add new events instead.
- **Don't commit `.env`** with real origin values. Use platform secrets.
- **Don't skip `NODE_ENV=production`** when running as prod. It disables CSP
  and static file serving.
- **Don't set `ALLOWED_ORIGINS=*`** or leave it unset in prod. That opens CORS.
- **Don't upgrade Socket.io major without testing WebSocket behavior.** Version
  changes have historically broken mobile Safari WS handshakes.
- **Don't add inline scripts to `client/index.html`.** Breaks CSP.
- **Don't pin Node lower than 20.** Uses Node 20+ APIs (`crypto.randomUUID`,
  top-level await tolerant ESM).

---

## 15. For LLM agents specifically

If you're an agent reading this to execute changes:

1. **Before editing:** run `npm run install:all` once if `node_modules` is
   missing.
2. **Verify builds stay green:** after non-trivial changes, run
   `npm --prefix client run build` and `node --check server/index.js`.
3. **When you change server/index.js:** restart the server
   (`npm --prefix server run start`). The `--watch` flag handles this in dev.
4. **When you change a socket event:** update the handler on the client
   (`client/src/useChatRoom.js` and any component that emits/listens), update
   the README table, and update section 11 above if the contract widens.
5. **When you change env-var behavior:** update sections 6 and 13 above.
6. **Don't introduce a build step that mutates `client/src/` at build time.**
   Vite handles bundling; keep source clean.
7. **Don't invent new storage keys.** There are only two:
   `onlychat_session` and `onlychat_messages`.
8. **Smoke tests that always work:**

   ```bash
   curl -sS http://localhost:3002/health
   curl -sS http://localhost:3002/env.json
   ```

   Both should return JSON. If either errors, the server isn't up or has
   thrown at startup — check the server log.
