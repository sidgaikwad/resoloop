import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

// Who may import whom. An arrow only ever points one way,
// so you can change one folder without breaking everything.
const MAY_USE = {
  core: [],
  validators: ["core"],
  env: [],
  db: ["core", "env"],
  "test-kit": ["core", "env", "db"],
  api: ["core", "validators", "env"],
  web: ["core", "validators"],
};

// The rules about folders. The website adds these to the rules Next.js gives it.
export function boundariesFor(folder) {
  const allowed = MAY_USE[folder];
  if (!allowed) {
    throw new Error(
      `Add "${folder}" to MAY_USE in packages/eslint-config/index.js.`,
    );
  }
  const others = allowed.map((name) => `${name}(/|$)`).join("|");

  return defineConfig({
    files: ["**/*.ts", "**/*.tsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: allowed.length
                ? `^@resoloop/(?!${others})`
                : "^@resoloop/",
              message: `${folder} may only use: ${allowed.join(", ") || "nothing"}. The list is in packages/eslint-config/index.js.`,
            },
            {
              regex: "^(\\.\\./)+[^./][^/]*/src/",
              message:
                "Import another folder by its name, such as @resoloop/core/ids.",
            },
          ],
        },
      ],
      "no-restricted-properties": [
        folder === "env" ? "off" : "error",
        {
          object: "process",
          property: "env",
          message: "Read settings with readSettings() from @resoloop/env.",
        },
      ],
    },
  });
}

// Every rule, for the folders that are plain TypeScript.
export function rulesFor(folder) {
  return defineConfig(
    {
      files: ["**/*.ts"],
      extends: [
        js.configs.recommended,
        tseslint.configs.recommendedTypeChecked,
      ],
      languageOptions: { parserOptions: { projectService: true } },
      rules: {
        // Fastify needs async functions, even when there is nothing to wait for.
        "@typescript-eslint/require-await": "off",
      },
    },
    boundariesFor(folder),
  );
}
