// Lab 6: we publish 1,000 videos, and make a small preview picture for each one. Is the memory
// of those pictures given back?
//
//   pnpm lab:leak
//
// JavaScript gives memory back by itself, but only when nothing in the code can use the value
// any more. A value we forgot in a list can still be used, so it stays. That is a memory leak.
import { queryObjects, writeHeapSnapshot } from "node:v8";

const MB = 1_000_000;
const VIDEOS = 1000;

// A real one is about 2 MB. This one is ten times smaller, to be kind to your computer.
class Picture {
  pixels = new Uint8Array(0.2 * MB);
}

// These two live as long as the program does, because they are at the top of the file.
const finished: Picture[] = [];
let howManyFinished = 0;

const WAYS: Record<string, (picture: Picture) => void> = {
  // We only wanted to know how many are done. The list keeps every picture for that.
  "keeps every picture": (picture) => {
    finished.push(picture);
  },

  // The same answer, from one number.
  "keeps only a number": () => {
    howManyFinished += 1;
  },
};

console.log(`\n${VIDEOS} videos, and a picture of 0.2 MB for each:\n`);
for (const [way, remember] of Object.entries(WAYS)) {
  const before = lookAtMemory();

  console.log(`  ${way}`);
  for (let video = 1; video <= VIDEOS; video++) {
    handleVideo(remember);

    if (video % 250 === 0) {
      const now = lookAtMemory();
      const pictures = now.pictures - before.pictures;
      const memory = Math.round((now.bytes - before.bytes) / MB);
      console.log(
        `    after ${String(video).padStart(4)} videos: ${String(pictures).padStart(4)} pictures still here, ${String(memory).padStart(3)} MB`,
      );
    }
  }
  console.log();
}
console.log(
  `  Both know the answer: ${finished.length} and ${howManyFinished}.\n`,
);

// Everything that is in memory right now, in a file. Chrome can open it, and shows who holds what.
const file = writeHeapSnapshot("leak.heapsnapshot");
console.log(`  Saved what is in memory: packages/labs/${file}\n`);

// The picture is made in here. When this is done, nobody can use it any more, unless
// "remember" put it somewhere.
function handleVideo(remember: (picture: Picture) => void) {
  const picture = new Picture();
  remember(picture);
}

function lookAtMemory() {
  // This cleans up first. So what it counts is what really cannot be given back.
  const pictures = queryObjects(Picture, { format: "count" });
  const { heapUsed, external } = process.memoryUsage();
  return { pictures, bytes: heapUsed + external };
}
