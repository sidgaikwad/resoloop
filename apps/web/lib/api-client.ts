import { createApiClient } from "@resoloop/api-client";
import { fail, ok, type Result } from "@resoloop/core/result";
import { type Problem, problemSchema } from "@resoloop/validators/problem";
import { unstable_rethrow } from "next/navigation";

// Next.js reads its own settings, so the website does not use @resoloop/env.
// eslint-disable-next-line no-restricted-properties
const API_URL = process.env.API_URL ?? "http://localhost:4000";

// Every route of the API, with its types. It is made from the API's own description,
// so a path or a field the API does not have is a mistake you see while typing.
export const api = createApiClient(API_URL);

// What went wrong. It has no status, because when nothing answers, there is none.
type Reason = Omit<Problem, "status">;

// One call made with "api", before we know how it ended.
type Call<Answer> = Promise<{
  data?: Answer;
  error?: unknown;
  response: Response;
}>;

// Asks the API for something, from the website's server.
// You get either the answer or a reason. It never throws.
//
//   const health = await askApi(api.GET("/health"));
//   if (health.ok) health.value.status;
export async function askApi<Answer>(
  call: Call<Answer>,
): Promise<Result<Answer, Reason>> {
  try {
    const { data, error, response } = await call;

    if (!response.ok) return fail(problemSchema.parse(error));
    // A yes from the API always carries the answer, so we can promise its type.
    return ok(data as Answer);
  } catch (error) {
    // Next.js stops a page on purpose with errors of its own, such as "not found"
    // or "fill this part in later". Those are not ours to catch, so hand them back.
    unstable_rethrow(error);

    // The API is off, too slow, or sent something we do not understand.
    console.error("Asking the API failed:", error);
    return fail({
      type: "/problems/no-answer",
      title: "We could not get an answer. Please try again.",
    });
  }
}
