import express from "express";
import { config } from "../config.ts";

export const jsonBodyParser = express.json({ limit: config.BODY_LIMIT });
