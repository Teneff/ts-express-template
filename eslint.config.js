import node from "@teneff/eslint-config/node";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig(
  globalIgnores(["coverage/", "pnpm-lock.yaml"]),
  node({ tsconfigRootDir: import.meta.dirname }),
);
