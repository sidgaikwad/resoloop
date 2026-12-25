import { fail, ok, type Result } from "@resoloop/core/result";
import { type Problem, problemSchema } from "@resoloop/validators/problem";
import type { z } from "zod";

// Next.js reads its own settings, so the website does not use @resoloop/env.
// eslint-disable-next-line no-restricted-properties
const API_URL = process.env.API_URL ?? "http://localhost:4000";

// What went wrong. It has no status, because when nothing answers, there is none.
type Reason = Omit<Problem, "status">;

// Asks the API for something, from the website's server. You say what shape you expect,
// and you get either that shape or a reason. It never throws.
//
//   const health = await askApi("/health", healthSchema);
//   if (health.ok) health.value.status;
export async function askApi<Answer>(
  path: string,
  shape: z.ZodType<Answer>,
): Promise<Result<Answer, Reason>> {
  try {
    const response = await fetch(new URL(path, API_URL), {
      // Give up after 5 seconds, so a page never hangs.
      signal: AbortSignal.timeout(5000),
    });
    const body: unknown = await response.json();

    if (!response.ok) return fail(problemSchema.parse(body));
    return ok(shape.parse(body));
  } catch (error) {
    // The API is off, too slow, or sent something we do not understand.
    console.error(`Asking the API for ${path} failed:`, error);
    return fail({
      type: "/problems/no-answer",
      title: "We could not get an answer. Please try again.",
    });
  }
}
