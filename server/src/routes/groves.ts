import { Router } from "express";
import { GROVES, findGrove } from "../data/groves.js";
import { getAllGroveSummaries, getGroveSeeds } from "../data/store.js";

export const grovesRouter = Router();

grovesRouter.get("/", async (_req, res) => {
  const summaries = await getAllGroveSummaries();
  const byId = new Map(summaries.map((s) => [s.groveId, s]));
  const data = GROVES.map((g) => ({
    ...g,
    growing: byId.get(g.id)?.growing ?? 0,
    bloomed: byId.get(g.id)?.bloomed ?? 0,
    recentBloom: byId.get(g.id)?.recentBloom,
  }));
  res.json({ groves: data });
});

grovesRouter.get("/:id", async (req, res) => {
  const grove = findGrove(req.params.id);
  if (!grove) return res.status(404).json({ error: "Grove not found" });
  const seeds = await getGroveSeeds(grove.id);
  res.json({ grove, seeds });
});
