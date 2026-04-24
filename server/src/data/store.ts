import { JSONFilePreset } from "lowdb/node";
import { nanoid } from "nanoid";
import { fileURLToPath } from "node:url";
import path from "node:path";

export type SeedStatus = "growing" | "bloomed" | "wilted";

export interface User {
  id: string;
  email: string;
  displayName: string;
  createdAt: number;
}

export interface Seed {
  id: string;
  groveId: string;
  userId: string;
  userName: string;
  commitment: string;
  parsedGoal?: string;
  parsedSubject?: string;
  durationSec: number;
  startedAt: number;
  endsAt: number;
  completedAt?: number;
  status: SeedStatus;
}

interface DbShape {
  users: User[];
  seeds: Seed[];
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.resolve(__dirname, "../../data.json");

const defaultData: DbShape = { users: [], seeds: [] };

export const dbReady = JSONFilePreset<DbShape>(DB_PATH, defaultData);

export async function getDb() {
  return dbReady;
}

// ----------------- Users -----------------

export async function upsertUser(email: string, displayName: string): Promise<User> {
  const db = await getDb();
  const existing = db.data.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (existing) {
    if (existing.displayName !== displayName) {
      existing.displayName = displayName;
      await db.write();
    }
    return existing;
  }
  const user: User = {
    id: nanoid(10),
    email,
    displayName,
    createdAt: Date.now(),
  };
  db.data.users.push(user);
  await db.write();
  return user;
}

export async function getUser(id: string): Promise<User | undefined> {
  const db = await getDb();
  return db.data.users.find((u) => u.id === id);
}

// ----------------- Seeds -----------------

export interface CreateSeedInput {
  groveId: string;
  userId: string;
  userName: string;
  commitment: string;
  durationSec: number;
  parsedGoal?: string;
  parsedSubject?: string;
}

export async function createSeed(input: CreateSeedInput): Promise<Seed> {
  const db = await getDb();
  const now = Date.now();
  const seed: Seed = {
    id: nanoid(10),
    groveId: input.groveId,
    userId: input.userId,
    userName: input.userName,
    commitment: input.commitment.slice(0, 200),
    parsedGoal: input.parsedGoal,
    parsedSubject: input.parsedSubject,
    durationSec: input.durationSec,
    startedAt: now,
    endsAt: now + input.durationSec * 1000,
    status: "growing",
  };
  db.data.seeds.push(seed);
  await db.write();
  return seed;
}

export async function bloomSeed(id: string): Promise<Seed | undefined> {
  const db = await getDb();
  const seed = db.data.seeds.find((s) => s.id === id);
  if (!seed || seed.status !== "growing") return seed;
  seed.status = "bloomed";
  seed.completedAt = Date.now();
  await db.write();
  return seed;
}

export async function wiltSeed(id: string): Promise<Seed | undefined> {
  const db = await getDb();
  const seed = db.data.seeds.find((s) => s.id === id);
  if (!seed || seed.status !== "growing") return seed;
  seed.status = "wilted";
  seed.completedAt = Date.now();
  await db.write();
  return seed;
}

export async function getSeed(id: string): Promise<Seed | undefined> {
  const db = await getDb();
  return db.data.seeds.find((s) => s.id === id);
}

// Seeds for a grove: all bloomed in last 6h + currently growing.
export async function getGroveSeeds(groveId: string): Promise<Seed[]> {
  const db = await getDb();
  const cutoff = Date.now() - 6 * 60 * 60 * 1000;
  return db.data.seeds
    .filter(
      (s) =>
        s.groveId === groveId &&
        (s.status === "growing" || (s.status === "bloomed" && (s.completedAt ?? 0) > cutoff)),
    )
    .sort((a, b) => b.startedAt - a.startedAt);
}

export interface GroveSummary {
  groveId: string;
  growing: number;
  bloomed: number;
  recentBloom?: number;
}

export async function getAllGroveSummaries(): Promise<GroveSummary[]> {
  const db = await getDb();
  const cutoff = Date.now() - 6 * 60 * 60 * 1000;
  const map = new Map<string, GroveSummary>();
  for (const s of db.data.seeds) {
    if (!map.has(s.groveId)) {
      map.set(s.groveId, { groveId: s.groveId, growing: 0, bloomed: 0 });
    }
    const sum = map.get(s.groveId)!;
    if (s.status === "growing") sum.growing += 1;
    if (s.status === "bloomed" && (s.completedAt ?? 0) > cutoff) {
      sum.bloomed += 1;
      sum.recentBloom = Math.max(sum.recentBloom ?? 0, s.completedAt ?? 0);
    }
  }
  return Array.from(map.values());
}

// Periodic sweep: auto-wilt seeds whose timer ended >2 min ago without bloom.
export async function sweepExpiredSeeds(): Promise<Seed[]> {
  const db = await getDb();
  const now = Date.now();
  const expired: Seed[] = [];
  for (const s of db.data.seeds) {
    if (s.status === "growing" && now > s.endsAt + 2 * 60 * 1000) {
      s.status = "wilted";
      s.completedAt = now;
      expired.push(s);
    }
  }
  if (expired.length > 0) await db.write();
  return expired;
}
