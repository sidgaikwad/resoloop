import type { Id } from "@resoloop/core/ids";
import { fail, ok, type Result } from "@resoloop/core/result";

// A cursor is a bookmark in a list: "the page before this one stopped here".
// The API hands one out with each page, and the caller hands it back to get the next.
//
// Today a cursor holds one id. It is wrapped, so that to a caller it is a ticket
// to hand back, and nothing to read or to build. That leaves us free to put
// something else inside later, such as a date and an id, and no caller breaks.
//
// A cursor is not a secret. Anyone can unwrap it, and it holds nothing that was
// not already in the page.

// "base64url" writes any text with letters, digits, - and _ only.
// All of those are safe in an address.
export function makeCursor(id: string): string {
  return Buffer.from(id).toString("base64url");
}

// What an id of ours looks like. A cursor with anything else inside was not made
// by us, and it has to stop here: Postgres fails when it is asked about an id
// that is not one, and the caller would get "something went wrong on our side".
const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

// "Kind" says what the id belongs to, so the answer of readCursor<"workspace">
// fits where a workspace's id is expected, and nowhere else.
export function readCursor<Kind extends string>(
  cursor: string,
): Result<Id<Kind>, "not-ours"> {
  const id = Buffer.from(cursor, "base64url").toString();

  if (!ID.test(id)) return fail("not-ours");
  return ok(id as Id<Kind>);
}
