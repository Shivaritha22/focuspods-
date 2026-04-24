import { Router } from "express";
import { z } from "zod";
import { classifyAudio, isClaudeConfigured, parseCommitment } from "../services/claude.js";

export const claudeRouter = Router();

claudeRouter.get("/status", (_req, res) => {
  res.json({ configured: isClaudeConfigured() });
});

const commitmentSchema = z.object({
  commitment: z.string().min(1).max(200),
});

claudeRouter.post("/commitment", async (req, res) => {
  const parsed = commitmentSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });
  const result = await parseCommitment(parsed.data.commitment);
  res.json(result);
});

const audioSchema = z.object({
  avgRms: z.number().min(0).max(2),
  peakRms: z.number().min(0).max(2),
  dynamicRange: z.number().min(0).max(2),
  lowMid: z.number().min(0).max(1),
  highEnergy: z.number().min(0).max(1),
  voicedRatio: z.number().min(0).max(1),
});

claudeRouter.post("/audio", async (req, res) => {
  const parsed = audioSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid features" });
  const result = await classifyAudio(parsed.data);
  res.json(result);
});
