# FocusPods

> A UMD-only campus intelligence tool that helps students find focus, study with nearby accountability, and turn campus study activity into a living focus map.

Plant a seed (your study commitment) → run a focus session → your seed **blooms** into a flower in your grove's shared garden, visible in real time to everyone studying there. The campus map glows where students are studying right now.

## What's in it

- **Live UMD campus map** (Leaflet + OpenStreetMap) with grove markers that pulse and glow based on real activity.
- **Real-time multi-user gardens** powered by Socket.io — when anyone in your grove blooms, everyone sees it instantly.
- **Claude-parsed commitments** turn casual text ("study compilers 1hr") into a clean study card with goal, subject, duration, and a warm one-line encouragement.
- **Adaptive audio mode** samples your environment via your mic, sends compact features to Claude, and recommends a soundscape (Library / Cafe / Lecture / Dorm / Outdoor / Quiet).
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

## Notes on the rough proposal

The pitch suggested Firebase Auth + Firestore. We swapped to Express + Socket.io + lowdb so the entire app boots from `npm run dev` with no external dashboards or service-account JSONs. The Firebase pieces can be dropped back in by replacing `server/src/data/store.ts` and the `useAuth` hook — every other component is storage-agnostic.
