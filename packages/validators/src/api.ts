import { z } from "zod";

// What the API sends back. The API promises these shapes, and the website's client is
// made from them (pnpm api:client), so changing one side without the other is an
// error you see before your users do.
// For the shape of every "no", see problem.ts.

// The answer of /health.
export const healthSchema = z.object({ status: z.literal("ok") });
export type Health = z.infer<typeof healthSchema>;

const KEY_RULE =
  "Send an Idempotency-Key header: a new random id (a UUID) for each thing you ask for.";

// What a request that makes something must carry: a random id the caller makes up.
// When the same id arrives again, the API knows it is the same wish, and does not
// grant it twice. The other headers stay as they are.
export const onceHeadersSchema = z.looseObject({
  "idempotency-key": z
    .string(KEY_RULE)
    // The standard writes the id in quotes. Many programs leave them out, so we take both.
    .transform((text) => text.replace(/^"(.*)"$/, "$1"))
    .pipe(z.uuid(KEY_RULE)),
});

// The answer of /ready, when it is.
export const readySchema = z.object({ status: z.literal("ready") });
export type Ready = z.infer<typeof readySchema>;
