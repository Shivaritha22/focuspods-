# FocusPods

> A UMD-only campus intelligence tool that helps students find focus, study with nearby accountability, and turn campus study activity into a living focus map.

Plant a seed (your study commitment) → run a focus session → your seed **blooms** into a flower in your grove's shared garden, visible in real time to everyone studying there. The campus map glows where students are studying right now.

## What's in it

- **Live UMD campus map** (Leaflet + OpenStreetMap) with grove markers that pulse and glow based on real activity.
- **Real-time multi-user gardens** powered by Socket.io — when anyone in your grove blooms, everyone sees it instantly.
- **Claude-parsed commitments** turn casual text ("study compilers 1hr") into a clean study card with goal, subject, duration, and a warm one-line encouragement.
- **Lecture Focus Mode** — upload a short lecture clip and the app routes its audio through a live Web Audio graph: speech-band EQ (+5dB peak at 2.5 kHz), a dynamics compressor, and a **mic-driven adaptive makeup gain**. Your browser continuously measures your room's ambient noise and automatically boosts the lecture by the right amount so it cuts through chatter, without blowing your ears out when the room quiets down. Available at `/tools` (standalone) and inside every focus session.
- **Adaptive audio mode** samples your environment via your mic, sends compact features to Claude, and recommends a soundscape (Library / Cafe / Lecture / Dorm / Outdoor / Quiet). The same preset also re-tunes Lecture Focus Mode's EQ and responsiveness.
- **Forest music** — six procedurally generated soundscapes (brown noise, rain, cafe hum, forest, white noise, silence) using only the Web Audio API. No audio assets needed.

## Tech stack

- **Client**: Vite + React + TypeScript + Tailwind + framer-motion + react-leaflet + socket.io-client
- **Server**: Express + Socket.io + lowdb (JSON persistence) + zod
- **AI**: Anthropic Claude via `@anthropic-ai/sdk` (proxied through the server so the API key never ships to the browser)

## Quick start

### 1. Install

```bash
cd focuspods
npm run install:all
```

This installs root, server, and client deps in one go.

### 2. Set your Anthropic key

Copy `.env.example` to `.env` in the project root:

```bash
cp .env.example .env
# then edit .env and paste your ANTHROPIC_API_KEY
```

> If you skip this step the app still works — Claude calls fall back to local heuristics so the demo never breaks.

### 3. Run

```bash
npm run dev
```

This starts:

- Server on http://localhost:5174
- Client on http://localhost:5173

Open http://localhost:5173 in two browsers (or one normal + one incognito) to demo the multi-user garden.

## Demo flow

1. Sign in with any email + display name (no password — it's a hackathon).
2. See the UMD campus map: each grove pulses if anyone is studying there.
3. Click a grove (e.g. **Iribe**, **McKeldin**) → enter that grove.
4. Plant a seed: "study compilers chapter 4 for an hour" → 25/45/60 min.
5. Focus session starts. Sample your environment with the **Adaptive audio** card to let Claude pick a soundscape, or pick one yourself in **Forest music**.
6. When the timer ends, hit **Bloom my seed** → confetti petals fly, your flower joins the garden, and everyone in the grove sees it appear live.
7. Go back to the campus map: the grove badge updated, the marker pulses brighter.

## Project structure

```
focuspods/
├── package.json            # concurrently runs server + client
├── .env.example            # ANTHROPIC_API_KEY
├── server/                 # Express + Socket.io
│   └── src/
│       ├── index.ts
│       ├── routes/         # auth, groves, sessions, claude
│       ├── services/claude.ts
│       ├── data/
│       │   ├── groves.ts   # real UMD coordinates
│       │   └── store.ts    # lowdb-backed persistence
│       └── realtime.ts     # socket broadcast helpers
└── client/                 # React + Vite
    └── src/
        ├── main.tsx, App.tsx
        ├── pages/          # Login, MapHome, Grove, Focus
        ├── components/     # CampusMap, GardenCanvas, SeedFlower,
        │                   # CommitmentInput, SessionTimer,
        │                   # AudioModeCard, MusicPlayer
        ├── hooks/          # useAuth, useGroves, useGrove, useSession,
        │                   # useAudioEnv
        └── lib/            # api, socket, soundscape (Web Audio engine)
```

## Architecture

```
Browser (React + Vite + Leaflet)
        ↕   /api/*         Express
        ↕   socket.io      Socket.io  ←→  lowdb data.json
                                ↕
                        Anthropic Claude API
                       (commitment + audio classifier)
```

- Client never holds the Claude API key — all Claude calls go through `/api/claude/*`.
- Realtime events: `seed:created`, `seed:bloomed`, `seed:wilted`, `groves:update`.
- Sessions whose timer ends >2 min ago without a bloom are auto-wilted by a 30s sweep.

## Deploying to Railway

The repo ships with a `railway.json` so a single Railway service deploys both the API/Socket.io and the built Vite client (Express serves `client/dist` in production, so there's no separate frontend service or CORS to worry about).

### One-time setup

1. Push this repo to GitHub.
2. In Railway, **New Project → Deploy from GitHub repo**, pick this repo. If the repo root is the workspace root (with `focuspods/` inside it), set **Settings → Service → Root Directory** to `focuspods`.
3. Railway auto-detects `railway.json` and runs:
   - **Build**: `npm run railway:build` (installs `server/` + `client/` deps and builds both).
   - **Start**: `npm start` (runs `node server/dist/index.js`).
   - **Healthcheck**: `GET /api/health`.

### Set the `ANTHROPIC_API_KEY` env variable

Claude calls run server-side, so the key only needs to live on Railway — never in the client bundle.

1. Open your service in Railway → **Variables** tab.
2. Click **+ New Variable** and add:
   - Name: `ANTHROPIC_API_KEY`
   - Value: `sk-ant-...` (your real key from [console.anthropic.com](https://console.anthropic.com/))
3. (Optional) Add `CLAUDE_MODEL` if you want to override the default `claude-sonnet-4-5`.
4. Click **Deploy** (or push a commit) so the new env var is picked up.

> `PORT` is set automatically by Railway — the server already reads `process.env.PORT`. Don't override it.
>
> If you skip `ANTHROPIC_API_KEY` the app still boots; commitment parsing and audio-mode detection fall back to local heuristics. Check `/api/health` — it returns `{ "claudeConfigured": true | false }`.

### Verify the deploy

- `https://<your-service>.up.railway.app/api/health` → `{ "ok": true, "claudeConfigured": true }`
- `https://<your-service>.up.railway.app/` → the FocusPods UI (Socket.io connects to the same origin, so realtime "just works").

### Persistence note

The server uses lowdb (`server/data.json`) for users + seeds. Railway's filesystem is ephemeral across deploys, so each redeploy resets the demo data. For the hackathon that's fine; for anything longer-lived attach a Railway **Volume** mounted at `/app/server` (or swap `server/src/data/store.ts` for Postgres).

## Deploy to Railway

The app deploys as a **single service**: the Express server serves the compiled Vite client from `/`, so one domain handles UI, `/api/*`, and `/socket.io` all on the same origin.

### Files that make this work

- `[railway.json](railway.json)` — points Railway at `npm run build` and `npm run start`
- `[nixpacks.toml](nixpacks.toml)` — explicit install / build / start phases so Nixpacks installs deps in **all three** `package.json` files and keeps devDependencies during build (Vite, tsc, and Tailwind are devDeps)
- `[Procfile](Procfile)` — fallback for non-Nixpacks builders
- Root `build` / `start` scripts chain install → build client → build server → start server
- Server has an `express.static` + SPA fallback block that looks for `client/dist` in four candidate paths so it survives whichever layout Nixpacks ends up producing (see `[server/src/index.ts](server/src/index.ts)`)

### Steps

1. **Push this folder to a GitHub repo.** The repo root should be `focuspods/` (so `railway.json` sits at the repo root).
2. In Railway: **New Project → Deploy from GitHub** → pick the repo.
3. Railway auto-detects Node via Nixpacks, reads `railway.json`, and runs:
   - Install: `npm install` + server + client installs (from `nixpacks.toml`)
   - Build: `npm run build` (builds client then server)
   - Start: `npm run start` (runs compiled server, which listens on `$PORT` — Railway injects this, we honor it via `process.env.PORT`)
4. **Set the Claude key**: in the Railway service → **Variables** → add
   ```
   ANTHROPIC_API_KEY = sk-ant-...
   ```
   Optional: `CLAUDE_MODEL = claude-sonnet-4-5` (defaults are fine).
5. Railway assigns a `*.up.railway.app` domain. Open it — you should land on the login page served directly by Express. `/api/health` on that same domain should return `{"ok":true,"claudeConfigured":true}`.

If you skip `ANTHROPIC_API_KEY`, the app still runs — Claude calls fall back to local heuristics and `claudeConfigured` reports `false`.

### Deploy sanity check (local)

You can simulate a Railway build locally before pushing:

```bash
npm run build          # install:all + client build + server build
NODE_ENV=production PORT=5174 npm run start
```

Open http://localhost:5174 — the server both serves the Vite build and exposes the API + Socket.io on the same origin.

## Notes on the rough proposal

The pitch suggested Firebase Auth + Firestore. We swapped to Express + Socket.io + lowdb so the entire app boots from `npm run dev` with no external dashboards or service-account JSONs, and deploys to Railway as a single service. The Firebase pieces can be dropped back in by replacing `server/src/data/store.ts` and the `useAuth` hook — every other component is storage-agnostic.
