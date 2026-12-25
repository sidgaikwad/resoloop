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
  // One folder for each topic. A topic may open the connection and touch
  // its own tables, and nobody else's.
  workspaces: ["core", "validators", "db/client", "db/schema/workspaces"],
  // The API may open the connection, but it touches no table.
  // It asks the folder of that topic instead.
  api: ["core", "validators", "env", "db/client", "workspaces"],
  web: ["core", "validators"],
};

// Only the tests of a folder may import these, so the real app never loads test code.
const TESTS_MAY_ALSO_USE = {
  // A test may look into any table, to see what was really saved.
  api: ["test-kit", "db"],
  workspaces: ["test-kit"],
};

// The rules about folders. The website adds these to the rules Next.js gives it.
export function boundariesFor(folder) {
  const allowed = MAY_USE[folder];
  if (!allowed) {
    throw new Error(
      `Add "${folder}" to MAY_USE in packages/eslint-config/index.js.`,
    );
  }
  const allowedInTests = [...allowed, ...(TESTS_MAY_ALSO_USE[folder] ?? [])];

  return defineConfig(
    {
      files: ["**/*.ts", "**/*.tsx"],
      rules: {
        "no-restricted-imports": onlyImport(folder, allowed),
        "no-restricted-properties": [
          folder === "env" ? "off" : "error",
          {
            object: "process",
            property: "env",
            message: "Read settings with readSettings() from @resoloop/env.",
          },
        ],
      },
    },
    {
      files: ["**/*.test.ts", "**/*.test.tsx"],
      rules: { "no-restricted-imports": onlyImport(folder, allowedInTests) },
    },
  );
}

function onlyImport(folder, allowed) {
  const others = allowed.map((name) => `${name}(/|$)`).join("|");

  return [
    "error",
    {
      patterns: [
        {
          regex: allowed.length ? `^@resoloop/(?!${others})` : "^@resoloop/",
          message: `${folder} may only use: ${allowed.join(", ") || "nothing"}. The list is in packages/eslint-config/index.js.`,
        },
        {
          regex: "^(\\.\\./)+[^./][^/]*/src/",
          message:
            "Import another folder by its name, such as @resoloop/core/ids.",
        },
      ],
    },
  ];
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
