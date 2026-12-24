import { existsSync } from "node:fs";
import { z } from "zod";

// On your computer, the values come from a file called .env at the top of the project.
// It is never committed. A real server has no such file and sets the values itself.
const ENV_FILE = new URL("../../../.env", import.meta.url);

const PORT_RULE = "Use a whole number from 1 to 65535.";
const DATABASE_RULE = "Use an address that starts with postgres://.";

const databaseUrl = z.url({
  protocol: /^postgres(ql)?$/,
  error: DATABASE_RULE,
});

// Every setting the app has, and what it is for.
const settingsSchema = z.object({
  // The port the API listens on.
  API_PORT: z.coerce
    .number(PORT_RULE)
    .int(PORT_RULE)
    .min(1, PORT_RULE)
    .max(65535, PORT_RULE)
    .default(4000),

  // The database, through PgBouncer. The app uses this one.
  DATABASE_URL: databaseUrl,

  // The database itself. Only for changing tables and running tests.
  DATABASE_DIRECT_URL: databaseUrl,
});

export type Settings = z.infer<typeof settingsSchema>;

// Values that are already set win over the ones in the file.
function readComputer() {
  if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
  return process.env;
}

// Call this once, when an app starts. It is the only place that reads process.env.
// Tests pass their own values instead.
export function readSettings(
  values: Record<string, string | undefined> = readComputer(),
): Settings {
  const result = settingsSchema.safeParse(values);
  if (result.success) return result.data;

  // Name the setting, but never print its value. Some settings will be passwords.
  const problems = result.error.issues.map(
    (issue) => `  ${issue.path.join(".")}: ${issue.message}`,
  );
  throw new Error(
    `These settings need fixing (see .env.example):\n${problems.join("\n")}`,
  );
}
