import { Router } from "express";
import { z } from "zod";
import { findGrove } from "../data/groves.js";
import {
  bloomSeed,
  createSeed,
  getSeed,
  getUser,
  wiltSeed,
} from "../data/store.js";
import { parseCommitment } from "../services/claude.js";
import { broadcastGroveUpdate, broadcastSeedEvent } from "../realtime.js";

export const sessionsRouter = Router();

const startSchema = z.object({
  userId: z.string().min(1),
  groveId: z.string().min(1),
  commitment: z.string().min(1).max(200),
  durationSec: z.number().int().min(60).max(3 * 60 * 60).optional(),
});

sessionsRouter.post("/start", async (req, res) => {
  const parsed = startSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  const user = await getUser(parsed.data.userId);
  if (!user) return res.status(401).json({ error: "Unknown user" });

  const grove = findGrove(parsed.data.groveId);
  if (!grove) return res.status(404).json({ error: "Unknown grove" });

  const claudeParsed = await parseCommitment(parsed.data.commitment);
  const durationSec = parsed.data.durationSec ?? claudeParsed.durationMinutes * 60;

  const seed = await createSeed({
    groveId: grove.id,
    userId: user.id,
    userName: user.displayName,
    commitment: parsed.data.commitment,
    durationSec,
    parsedGoal: claudeParsed.goal,
    parsedSubject: claudeParsed.subject,
  });

  broadcastSeedEvent("seed:created", seed);
  await broadcastGroveUpdate();

  res.json({ seed, parsed: claudeParsed });
});

sessionsRouter.post("/:id/complete", async (req, res) => {
  const seed = await bloomSeed(req.params.id);
  if (!seed) return res.status(404).json({ error: "Seed not found" });
  broadcastSeedEvent("seed:bloomed", seed);
  await broadcastGroveUpdate();
  res.json({ seed });
});

sessionsRouter.post("/:id/abandon", async (req, res) => {
  const seed = await wiltSeed(req.params.id);
  if (!seed) return res.status(404).json({ error: "Seed not found" });
  broadcastSeedEvent("seed:wilted", seed);
  await broadcastGroveUpdate();
  res.json({ seed });
});

sessionsRouter.get("/:id", async (req, res) => {
  const seed = await getSeed(req.params.id);
  if (!seed) return res.status(404).json({ error: "Seed not found" });
  res.json({ seed });
});
