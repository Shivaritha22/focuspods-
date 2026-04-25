import dotenv from "dotenv";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// Load .env from project root (one level up from server/) and from server/.env if present.
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../.env"), override: false });
import express from "express";
import cors from "cors";
import http from "node:http";
import { Server as IOServer } from "socket.io";
import { authRouter } from "./routes/auth.js";
import { grovesRouter } from "./routes/groves.js";
import { sessionsRouter } from "./routes/sessions.js";
import { claudeRouter } from "./routes/claude.js";
import { broadcastGroveUpdate, broadcastSeedEvent, setIo } from "./realtime.js";
import { sweepExpiredSeeds } from "./data/store.js";
import { isClaudeConfigured } from "./services/claude.js";

const PORT = Number(process.env.PORT || 5174);

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, claudeConfigured: isClaudeConfigured() });
});

app.use("/api/auth", authRouter);
app.use("/api/groves", grovesRouter);
app.use("/api/sessions", sessionsRouter);
app.use("/api/claude", claudeRouter);

// In production (Railway et al), serve the built Vite client from the same origin.
// Look for client/dist in a few candidate locations to be robust across builders.
const candidateClientDirs = [
  path.resolve(__dirname, "../../client/dist"), // server/dist/index.js -> ../../client/dist
  path.resolve(__dirname, "../client/dist"), // server/src/index.ts (tsx) -> ../client/dist
  path.resolve(process.cwd(), "client/dist"),
  path.resolve(process.cwd(), "../client/dist"),
];
const clientDist = candidateClientDirs.find((p) => fs.existsSync(path.join(p, "index.html")));
if (clientDist) {
  console.log(`[focuspods] serving static client from ${clientDist}`);
  app.use(express.static(clientDist));
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    if (req.path.startsWith("/api") || req.path.startsWith("/socket.io")) return next();
    res.sendFile(path.join(clientDist, "index.html"));
  });
} else {
  console.log("[focuspods] client/dist not found; running API-only (Vite dev handles UI)");
}

const server = http.createServer(app);
const io = new IOServer(server, {
  cors: { origin: "*" },
});
setIo(io);

io.on("connection", (socket) => {
  socket.on("grove:join", (groveId: string) => {
    if (typeof groveId === "string") socket.join(`grove:${groveId}`);
  });
  socket.on("grove:leave", (groveId: string) => {
    if (typeof groveId === "string") socket.leave(`grove:${groveId}`);
  });
});

setInterval(async () => {
  const expired = await sweepExpiredSeeds();
  if (expired.length > 0) {
    for (const s of expired) broadcastSeedEvent("seed:wilted", s);
    await broadcastGroveUpdate();
  }
}, 30 * 1000);

server.listen(PORT, () => {
  console.log(`[focuspods] server listening on http://localhost:${PORT}`);
  if (!isClaudeConfigured()) {
    console.warn(
      "[focuspods] ANTHROPIC_API_KEY not set. Commitment parsing + audio mode will use heuristic fallbacks.",
    );
  }
});
