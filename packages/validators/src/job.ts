import { z } from "zod";

// Work that takes long, such as an import, is answered at once with a job.
// You ask for the job again to see how far it is.
export const jobSchema = z.object({
  id: z.uuid(),
  // waiting    nobody has started on it yet
  // working    some items are done
  // finished   all of them are
  // failed     it stopped at an item. What was done before that one stays
  // cancelled  someone stopped it. What was done before that stays
  status: z.enum(["waiting", "working", "finished", "failed", "cancelled"]),
  // "12 of 200", for a progress bar.
  done: z.int(),
  total: z.int(),
});
export type Job = z.infer<typeof jobSchema>;

// The id in the address of one job, /v1/jobs/<id>.
export const jobAddressSchema = z.object({
  id: z.uuid("This is not the id of a job."),
});
