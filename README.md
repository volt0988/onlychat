# OnlyChat.com

Anonymous, ephemeral real-time chat. No accounts, no database, no history.

Users enter a display name, gender, country, and age, land in a shared Global
lounge with everyone online, and can open private 1-on-1 DMs with any user on
the sidebar. Reloading is safe — identity, DM tabs, and message history all
survive. Close the tab or click Leave and everything disappears.

Stack: **Node.js + Express + Socket.io** (server) · **React + Vite + Tailwind** (client).

---

## Run it locally

```bash
# One-time setup
npm run install:all

# Dev (Vite + nodemon on two ports)
npm --prefix server run start      # :3002
npm --prefix client run dev        # :5174  → open http://localhost:5174

# Production preview (single origin; what prod actually looks like)
npm --prefix client run build
npm start                          # :3002  → http://localhost:3002
```

## Run it in Docker

```bash
docker build -t onlychat .
docker run --rm -p 3002:3002 onlychat
```

See [DEPLOY.md](./DEPLOY.md) for hosting steps.

---

## Architecture

**Server** keeps everything in memory. Three maps:

- `users: Map<sessionToken, User>` — full online presence
- `dmRooms: Map<pairId, Set<sessionToken>>` — active DM pairs
- `pendingBuffers: Map<sessionToken, Event[]>` — replay queue for disconnected users (5s grace)

Server restart = everyone gone. Intentional.

**Client** uses `sessionStorage` (per-tab, cleared on tab close) for:

- `onlychat_session` — `{ id, name, tag, gender, age, country, sessionToken, openDms }`
- `onlychat_messages` — `{ global: Message[], dms: { [otherId]: Message[] } }`

Hydrated synchronously on mount so reloads never flash empty.

**Reload behavior**

- Client has the messages it saw before reload (sessionStorage)
- Server buffers messages sent *during* the reload and replays on resume (5s grace)
- Client dedupes by message id
- Net effect: zero message loss across reload

---

## Socket events

### Client → Server

| Event            | Payload                          | Ack                                                      |
|------------------|----------------------------------|----------------------------------------------------------|
| `join`           | `{ name, gender, age, country }` | `{ ok, user: { id, name, tag, ..., sessionToken } }`     |
| `resume`         | `{ sessionToken }`               | `{ ok, user, online: PublicUser[] }`                     |
| `global:message` | `{ body }`                       | `{ ok }`                                                 |
| `dm:open`        | `{ otherId }`                    | `{ ok, pairId, other: PublicUser }`                      |
| `dm:close`       | `{ otherId }`                    | —                                                        |
| `dm:message`     | `{ otherId, body }`              | `{ ok }`                                                 |
| `leave`          | —                                | —                                                        |

### Server → Client

| Event              | Payload                                                        |
|--------------------|----------------------------------------------------------------|
| `presence:update`  | `PublicUser[]`                                                 |
| `presence:join`    | `PublicUser`                                                   |
| `presence:leave`   | `{ id }`                                                       |
| `global:message`   | `{ id, senderId, senderName, senderTag, ..., body, sentAt }`   |
| `dm:opened`        | `{ pairId, other: PublicUser }`                                |
| `dm:message`       | `{ id, pairId, senderId, ..., recipientId, body, sentAt }`     |
| `dm:system`        | `{ pairId, otherId, text }` — "Alex left the chat"             |

`PublicUser`: `{ id, name, tag, gender, age, country }`. DM pair id is the two
session tokens joined in sorted order.

---

## Limits

- 500 characters per message (enforced both sides)
- Replay buffer capped at 200 events per disconnected user
- 5-second grace window before a dropped socket is purged
