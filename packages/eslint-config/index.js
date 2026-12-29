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
  // Remembers what was already done. It has one table of its own.
  idempotency: ["core", "db/client", "db/schema/idempotency-keys"],
  // Work that is too long to wait for. It has one table of its own too.
  jobs: ["core", "db/client", "db/schema/jobs"],
  // One folder for each topic. A topic may open the connection and touch
  // its own tables, and nobody else's.
  workspaces: ["core", "validators", "db/client", "db/schema/workspaces"],
  analytics: [
    "core",
    "db/client",
    "db/schema/metric-day-reports",
    "db/schema/metric-snapshots",
  ],
  // The API may open the connection, but it touches no table.
  // It asks the folder of that topic instead.
  api: [
    "core",
    "validators",
    "env",
    "db/client",
    "idempotency",
    "jobs",
    "workspaces",
  ],
  // The website's way to call the API. It is made from the API's description of
  // itself, a file, so it needs none of our code.
  "api-client": [],
  web: ["core", "validators", "api-client"],
  // Small programs to see something for yourself. They are no part of the product.
  // One of them asks the database a lot of questions, so it needs the address.
  labs: ["env"],
};

// Only the tests of a folder may import these, so the real app never loads test code.
const TESTS_MAY_ALSO_USE = {
  // A test may look into any table, to see what was really saved.
  // One test reads the description the client was made from, to see it is still true.
  api: ["test-kit", "db", "api-client"],
  workspaces: ["test-kit"],
  analytics: ["test-kit"],
  idempotency: ["test-kit", "db"],
  jobs: ["test-kit", "db"],
};

// The folder of a topic has three layers inside, each in a folder of its own.
// The rules of a topic sit in the middle and import nothing from the outside,
// so they do not change when the database or Instagram does.
//
//   domain       The rules of the topic. It knows no database and no web.
//   application  What you can do, step by step. It reaches the outside
//                only through what the domain describes.
//   adapters     The outside: the database now, Instagram, YouTube and X later.
//
// "folders" says which of the folders its topic may use, a layer may use too.
const TOPICS = ["workspaces", "analytics"];
const LAYERS = {
  domain: { folders: ["core", "validators"], layers: [] },
  application: { folders: ["core", "validators"], layers: ["domain"] },
  adapters: { folders: "all", layers: ["domain"] },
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
    ...layerRules(folder, allowed),
    {
      files: ["**/*.test.ts", "**/*.test.tsx"],
      rules: { "no-restricted-imports": onlyImport(folder, allowedInTests) },
    },
  );
}

// One set of rules for each layer of a topic.
// Tests are left out here: they follow the rules of the whole folder.
function layerRules(folder, allowed) {
  if (!TOPICS.includes(folder)) return [];

  return Object.entries(LAYERS).map(([layer, may]) => {
    const folders = allowed.filter(
      (name) =>
        may.folders === "all" || may.folders.includes(name.split("/")[0]),
    );
    const closedLayers = Object.keys(LAYERS).filter(
      (other) => other !== layer && !may.layers.includes(other),
    );

    return {
      files: [`src/${layer}/**/*.ts`],
      ignores: ["**/*.test.ts"],
      rules: {
        "no-restricted-imports": onlyImport(
          `The ${layer} of ${folder}`,
          folders,
          closedLayers,
        ),
      },
    };
  });
}

function onlyImport(folder, allowed, closedLayers = []) {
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
        ...closedLayers.map((layer) => ({
          regex: `^(\\.\\./)+${layer}/`,
          message: `${folder} may not use the ${layer}. The list is LAYERS in packages/eslint-config/index.js.`,
        })),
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
