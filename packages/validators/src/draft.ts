import { z } from "zod";

export const draftSchema = z.object({
  text: z.string().trim().min(1, "Write something first."),
});
