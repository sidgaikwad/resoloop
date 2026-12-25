import { z } from "zod";

// Every time the API says "no", the answer has this shape, whatever went wrong.
// It is a standard (RFC 9457), so tools we did not write understand it too.
export const problemSchema = z.object({
  // Which problem this is, such as "/problems/not-found".
  // Code decides by this one, so it must never change.
  type: z.string(),
  // The same thing for people. We may find better words at any time.
  title: z.string(),
  // The same number as the answer itself, such as 404.
  status: z.number(),
  // More about this one time, when there is more to say.
  detail: z.string().optional(),
  // Only when what you sent is wrong: which fields, and what to change.
  // A form can show each message next to its own box.
  fields: z
    .array(z.object({ field: z.string(), message: z.string() }))
    .optional(),
});
export type Problem = z.infer<typeof problemSchema>;
