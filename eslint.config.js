import js from "@eslint/js";
import json from "@eslint/json";
import markdown from "@eslint/markdown";
import vitest from "@vitest/eslint-plugin";
import prettierRecommended from "eslint-plugin-prettier/recommended";
import yml from "eslint-plugin-yml";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig(
  globalIgnores(["coverage/", "pnpm-lock.yaml"]),

  // JavaScript / TypeScript
  {
    files: ["**/*.{js,ts}"],
    extends: [
      js.configs.recommended,
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
    ],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ["**/*.test.ts"],
    extends: [vitest.configs.recommended],
  },
  {
    files: ["**/*.js"],
    extends: [tseslint.configs.disableTypeChecked],
  },

  // JSON (JSONC for files that allow comments)
  {
    files: ["**/*.json"],
    ignores: ["**/tsconfig*.json", ".vscode/*.json"],
    plugins: { json },
    language: "json/json",
    extends: ["json/recommended"],
  },
  {
    files: ["**/tsconfig*.json", ".vscode/*.json"],
    plugins: { json },
    language: "json/jsonc",
    extends: ["json/recommended"],
  },

  // Markdown
  {
    files: ["**/*.md"],
    plugins: { markdown },
    language: "markdown/gfm",
    extends: ["markdown/recommended"],
  },

  // YAML (layout rules off: Prettier formats it)
  yml.configs["flat/recommended"],
  yml.configs["flat/prettier"],
  {
    // Triggers without options are written as empty keys (`pull_request:`).
    files: [".github/workflows/*.{yml,yaml}"],
    rules: { "yml/no-empty-mapping-value": "off" },
  },

  // Formatting: reports Prettier differences as lint errors and fixes them with --fix.
  // Includes eslint-config-prettier, which turns off rules that conflict with Prettier.
  prettierRecommended,
);
