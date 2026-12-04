import express from "express";
import { config } from "../config/index.ts";

export const jsonBodyParser = express.json({ limit: config.app.bodyLimit });
