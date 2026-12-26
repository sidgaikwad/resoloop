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

const MOST_NAMES = 1000;

// What you send to make many workspaces at once, such as one for each of your clients.
// Every name follows the rule above, and one wrong name refuses the whole list. So you
// can fix it and send it again, and never have to find out which half was made.
export const workspaceImportSchema = z.object({
  names: z
    .array(newWorkspaceSchema.shape.name, "Write a list of names.")
    .min(1, "Write at least one name.")
    .max(MOST_NAMES, `Send at most ${MOST_NAMES} names at a time.`),
});

// What you get back.
export const workspaceSchema = z.object({ id: z.uuid(), name: z.string() });
export type Workspace = z.infer<typeof workspaceSchema>;
