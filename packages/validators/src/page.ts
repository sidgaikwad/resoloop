import { z } from "zod";

// A long list is sent one page at a time. Every list uses these same shapes,
// so a caller who has learned one list knows them all.

const MOST = 100;

// How many you get at a time. There is a top, because one request for a million
// rows would keep the database busy while everyone else waits.
export const pageSizeSchema = z.coerce
  // Everything in an address is text, so 20 arrives as "20".
  // "coerce" turns it into a number before the rules below look at it.
  .number("Write a number.")
  .int("Write a whole number.")
  .min(1, "Ask for at least 1.")
  .max(MOST, `Ask for at most ${MOST} at a time.`)
  .default(20);

// What you add to the address of a list, such as ?limit=20&cursor=abc
export const pageQuerySchema = z.object({
  limit: pageSizeSchema,
  // A bookmark: where the page before this one stopped. Leave it out for the
  // first page. The API makes it and only the API reads it, so to a caller it
  // is a piece of text to hand back unchanged.
  cursor: z.string().max(200, "This cursor is not one of ours.").optional(),
});

// What a list sends back: one page, and the bookmark for the next one.
export function pageOf<Item extends z.ZodType>(item: Item) {
  return z.object({
    items: z.array(item),
    // Send this back as "cursor" to get the next page.
    // null means this was the last page.
    nextCursor: z.string().nullable(),
  });
}
