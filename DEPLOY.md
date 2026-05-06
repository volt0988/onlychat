# Deploying OnlyChat.com

The app is a single Node process: Express serves both the Socket.io endpoint
and the built React bundle, so one hostname (e.g. `onlychat.com`) handles
everything. TLS terminates at the platform's edge. No database, no external
services.

## Ship checklist (pick one host + one registrar)

1. **Buy the domain** at a registrar you trust
   - Namecheap, Cloudflare Registrar, Porkbun — all fine. Cloudflare tends to
     be cheapest at renewal and gives you DNS + proxy in one place.
   - Note: `onlychat.com` is almost certainly taken. You may need an
     alternative (onlychat.chat, justonlychat.com, getonlychat.com, etc.) —
     confirm before buying.

2. **Pick a host** that supports persistent WebSocket connections. Serverless
   platforms (Vercel/Netlify functions) are NOT suitable because Socket.io
   needs long-lived TCP connections.

   | Host      | Free tier? | Notes                                                     |
   |-----------|------------|-----------------------------------------------------------|
   | Fly.io    | Yes (small) | Great for this; `fly launch` reads the Dockerfile.        |
   | Railway   | Trial + paid | Easiest click-through; detects the Dockerfile.           |
   | Render    | Paid only now | Reliable; set start command `node server/index.js`.    |
   | DO App    | Paid       | $5/mo basic; straightforward.                             |
   | Small VPS | Cheap      | Bring nginx + certbot yourself; more moving parts.        |

3. **Deploy**. The repo already has a production-ready `Dockerfile`. Any of
   the hosts above will build and run it without additional config.

4. **Point DNS** at the deployed service:
   - A record for `@` (apex) and `www` CNAME → the platform's target host.
   - Most platforms will issue a TLS certificate automatically once DNS
     resolves correctly.

## Environment

- `PORT` — the host will inject this automatically. The server already reads
  `process.env.PORT` with a fallback to 3002.
- `NODE_ENV=production` — set so the server serves `client/dist` statically.
  The Dockerfile sets this for you. The root `npm start` also sets it.

## Commands you'll actually run

```bash
# Local preview of the production build (single origin)
npm --prefix client run build
npm start                           # serves SPA + sockets on :3002
open http://localhost:3002

# Build and run the container locally
docker build -t onlychat .
docker run --rm -p 3002:3002 onlychat

# Deploy on Fly.io (one-time setup)
fly launch                          # detects Dockerfile
fly deploy
fly certs add onlychat.com          # after DNS is pointed
```

## What I need from you to actually ship

1. Which registrar you're buying the domain from (and the actual domain,
   since `onlychat.com` is likely unavailable).
2. Which host you want to use.
3. Either hand me the platform CLI access (e.g. `fly auth login` on your
   machine) or run the three `fly` commands yourself after I've set up the
   config.

Once you've told me the host, I'll generate the right config file (`fly.toml`,
`railway.json`, `render.yaml`, etc.) and walk through the deploy.

## What NOT to expect after going live

- **Data never survives restart.** The server is stateless about messages.
  Every deploy = everyone currently online gets kicked and their chat wipes.
  This is by design.
- **Sessions are per-tab.** Closing the tab ends the session; another device
  is a separate session.
- **Horizontal scaling is not plug-and-play.** Socket.io with multiple
  server instances needs a Redis adapter. For a single-box host on Fly/
  Railway that's fine and not needed. If you later scale, that's a real
  change.
