import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import jsxA11y from "eslint-plugin-jsx-a11y";
import { boundariesFor } from "@resoloop/eslint-config";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Next.js turns on 6 of the accessibility rules. This turns on the full recommended set,
  // so a button or picture that a screen reader cannot understand is a mistake.
  {
    files: ["**/*.tsx"],
    rules: jsxA11y.flatConfigs.recommended.rules,
  },
  ...boundariesFor("web"),
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
