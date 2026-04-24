import { Router } from "express";
import { z } from "zod";
import { getUser, upsertUser } from "../data/store.js";

export const authRouter = Router();

const loginSchema = z.object({
  email: z.string().email().max(120),
  displayName: z.string().min(1).max(40),
});

authRouter.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid email or display name." });
  }
  const user = await upsertUser(parsed.data.email.trim(), parsed.data.displayName.trim());
  return res.json({ user });
});

authRouter.get("/me/:id", async (req, res) => {
  const user = await getUser(req.params.id);
  if (!user) return res.status(404).json({ error: "Not found" });
  return res.json({ user });
});
