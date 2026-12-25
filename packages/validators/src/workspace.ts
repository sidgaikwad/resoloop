import { z } from "zod";

// What you send to make a workspace.
// Anything else you send, such as your own id, is dropped before our code sees it.
export const newWorkspaceSchema = z.object({
  name: z
    .string("Write a name.")
    // First remove the spaces around it, so a name of only spaces counts as empty.
    .trim()
    .min(1, "Write a name.")
    .max(80, "Use at most 80 letters.")
    // Characters you cannot see, such as a new line. Postgres refuses one of them.
    // Emoji and every language still work.
    .regex(/^\P{Cc}*$/u, "Remove the hidden characters."),
});
export type NewWorkspace = z.infer<typeof newWorkspaceSchema>;

// What you get back.
export const workspaceSchema = z.object({ id: z.uuid(), name: z.string() });
export type Workspace = z.infer<typeof workspaceSchema>;
