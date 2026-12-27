// Pretend posts of one creator, with their views, so our pages have something to show before
// Instagram is connected. We invent the numbers, but they are the same every time. So a test can
// say "post 17 is the best", and that is still true tomorrow, on another computer.
//
//   pnpm db:pretend

type PretendPost = {
  postedAt: Date;
  // All the views so far, counted once a day. A post from 3 days ago was counted 3 times.
  views: number[];
};

export const ONE_DAY = 24 * 60 * 60 * 1000;

// Any number works here. Another one gives other views. With this one, post 17 is the best.
const START = 2302;

// One post a day. With 90 days, the first post was counted 90 times and the last one once.
// "today" moves the dates along, so the last post is always from yesterday.
export function pretendPosts(today: Date, days = 90): PretendPost[] {
  const next = sameNumbersEveryTime();

  return Array.from({ length: days }, (_, i) => {
    const daysOld = days - i;
    // Between 300 and 30,000 views in the end. Most posts stay small, and a few get big.
    const inTheEnd = 300 / (0.01 + next());

    return {
      postedAt: new Date(today.getTime() - daysOld * ONE_DAY),
      // Every day brings 40% of the views that are still to come. So it is quick at first, then
      // slow, and the number never goes down.
      views: Array.from({ length: daysOld }, (_, day) =>
        Math.round(inTheEnd * (1 - 0.6 ** (day + 1))),
      ),
    };
  });
}

// Gives a number between 0 and 1, like Math.random(). But Math.random() starts somewhere else
// every time, and we cannot tell it where. This one always starts at START, so the first number,
// the second and all the others are the same in every run.
//
// It multiplies the last number, divides by a big one, and keeps what is left over. That jumps
// around enough for pretend data. Never use it for a password or a key: anyone can repeat it.
function sameNumbersEveryTime() {
  const big = 2 ** 31 - 1;
  let last = START;

  return () => {
    last = (last * 48271) % big;
    return last / big;
  };
}

// Only when you run this file yourself. It shows the numbers, and saves nothing.
if (import.meta.main) {
  const posts = pretendPosts(new Date());
  const counts = posts.reduce((sum, post) => sum + post.views.length, 0);
  const best = posts
    .map((post, i) => ({ number: i + 1, views: post.views.at(-1) ?? 0 }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 5);

  console.log(`\n${posts.length} posts, ${counts} counts. The best five:\n`);
  for (const { number, views } of best) {
    console.log(
      `  post ${String(number).padStart(2)}   ${String(views).padStart(6)} views`,
    );
  }
  console.log();
}
