import { z } from "zod";

// What the API sends back. The API promises these shapes and the website checks them,
// so changing one side without the other is an error you see before your users do.

// The answer of /health.
export const healthSchema = z.object({ status: z.literal("ok") });
export type Health = z.infer<typeof healthSchema>;

// The answer of /ready, when it is.
export const readySchema = z.object({ status: z.literal("ready") });
export type Ready = z.infer<typeof readySchema>;

// Every failure, whatever went wrong.
export const failureSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});
export type Failure = z.infer<typeof failureSchema>;
