import { expect, test } from "vitest";
import { pretendPosts } from "./pretend.ts";

const today = new Date("2026-12-27T12:00:00Z");

const viewsNow = (posts: ReturnType<typeof pretendPosts>) =>
  posts.map((post) => post.views.at(-1) ?? 0);

test("one post a day for 90 days, and 4,095 counts", () => {
  const posts = pretendPosts(today);

  expect(posts).toHaveLength(90);
  expect(posts[0]?.views).toHaveLength(90);
  expect(posts[89]?.views).toHaveLength(1);
  expect(posts.flatMap((post) => post.views)).toHaveLength(4095);
});

// The number is written down here, so this also fails when tomorrow, or another computer, gives
// other views than today.
test("post 17 is the best, every time", () => {
  const views = viewsNow(pretendPosts(today));

  expect(Math.max(...views)).toBe(14123);
  expect(views.indexOf(14123) + 1).toBe(17);
});

test("another day moves the dates, and keeps the views", () => {
  const tomorrow = new Date("2026-12-28T12:00:00Z");

  const before = pretendPosts(today);
  const after = pretendPosts(tomorrow);

  expect(before[89]?.postedAt).toEqual(new Date("2026-12-26T12:00:00Z"));
  expect(after[89]?.postedAt).toEqual(today);
  expect(viewsNow(after)).toEqual(viewsNow(before));
});

test("the views of a post never go down", () => {
  for (const { views } of pretendPosts(today)) {
    expect(views).toEqual([...views].sort((a, b) => a - b));
  }
});
