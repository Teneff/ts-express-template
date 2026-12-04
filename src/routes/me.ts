import { Router } from "express";
import { UnauthorizedError } from "../errors/index.ts";

/** `/me` — the authenticated caller, as `authenticate` resolved them. Mounted behind it. */
export const meRouter = Router();

meRouter.get("/me", (_req, res) => {
  const { auth } = res.locals;
  if (auth === undefined) {
    throw new UnauthorizedError();
  }
  res.json({ subject: auth.subject, roles: auth.roles });
});
