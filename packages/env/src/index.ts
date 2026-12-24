import { z } from "zod";

const PORT_RULE = "Use a whole number from 1 to 65535.";

// Every setting the app has, and what it is for.
const settingsSchema = z.object({
  // The port the API listens on.
  API_PORT: z.coerce
    .number(PORT_RULE)
    .int(PORT_RULE)
    .min(1, PORT_RULE)
    .max(65535, PORT_RULE)
    .default(4000),
});

export type Settings = z.infer<typeof settingsSchema>;

// Call this once, when an app starts. It is the only place that reads process.env.
// Tests pass their own values instead.
export function readSettings(
  values: Record<string, string | undefined> = process.env,
): Settings {
  const result = settingsSchema.safeParse(values);
  if (result.success) return result.data;

  // Name the setting, but never print its value. Some settings will be passwords.
  const problems = result.error.issues.map(
    (issue) => `  ${issue.path.join(".")}: ${issue.message}`,
  );
  throw new Error(`These settings need fixing:\n${problems.join("\n")}`);
}
