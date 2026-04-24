import type { Server as IOServer } from "socket.io";
import { getAllGroveSummaries, type Seed } from "./data/store.js";

let io: IOServer | null = null;

export function setIo(server: IOServer) {
  io = server;
}

export type SeedEventType = "seed:created" | "seed:bloomed" | "seed:wilted";

export function broadcastSeedEvent(type: SeedEventType, seed: Seed) {
  if (!io) return;
  io.to(`grove:${seed.groveId}`).emit(type, seed);
  io.emit(type, seed);
}

export async function broadcastGroveUpdate() {
  if (!io) return;
  const summaries = await getAllGroveSummaries();
  io.emit("groves:update", summaries);
}
