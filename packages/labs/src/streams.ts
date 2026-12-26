// Lab 3: move a 300 MB video from storage to Instagram in a few ways, and see how much
// memory each one needs.
//
//   pnpm lab:streams
//
// Both ends are pretend ones on your own computer. Storage is fast, Instagram is slow.
import { fork } from "node:child_process";
import { once } from "node:events";
import {
  createServer,
  get,
  type IncomingMessage,
  request,
  type ServerResponse,
} from "node:http";
import { Readable } from "node:stream";
import { json } from "node:stream/consumers";
import { pipeline } from "node:stream/promises";
import { setTimeout } from "node:timers/promises";

const MB = 1_000_000;
const VIDEO = 300 * MB;
const INSTAGRAM_PER_SECOND = 150 * MB;

type Received = { bytes: number };
type Move = (storage: string, instagram: string) => Promise<Received>;

const WAYS: Record<string, Move> = {
  // Nothing leaves before everything is here.
  "the whole video first": async (storage, instagram) => {
    const video = await (await fetch(storage)).arrayBuffer();
    const answer = await fetch(instagram, { method: "POST", body: video });
    return (await answer.json()) as Received;
  },

  // This looks right, and is not. fetch keeps a copy of all it sent, in case the other
  // side says "send it to this address instead".
  "a stream, sent by fetch": async (storage, instagram) => {
    const { body } = await fetch(storage);
    const answer = await fetch(instagram, {
      method: "POST",
      body,
      duplex: "half",
    });
    return (await answer.json()) as Received;
  },

  // write() answers "I am full" by giving back false. Here nobody listens.
  "a stream, and nobody waits": async (storage, instagram) => {
    const video = await download(storage);
    const upload = request(instagram, { method: "POST" });
    const answer = answerTo(upload);
    video.on("data", (piece) => upload.write(piece));
    video.on("end", () => upload.end());
    return answer;
  },

  "a stream, with pipeline": moveWithPipeline,

  "the same, ten people at once": async (storage, instagram) => {
    const everyone = Array.from({ length: 10 }, () =>
      moveWithPipeline(storage, instagram),
    );
    const all = await Promise.all(everyone);
    return { bytes: Math.min(...all.map((received) => received.bytes)) };
  },
};

// pipeline listens. When the upload is full, it stops reading until there is room.
// It also closes both ends when one of them breaks.
async function moveWithPipeline(storage: string, instagram: string) {
  const upload = request(instagram, { method: "POST" });
  const answer = answerTo(upload);
  await pipeline(await download(storage), upload);
  return answer;
}

async function download(address: string) {
  const [video] = (await once(get(address), "response")) as [IncomingMessage];
  return video;
}

async function answerTo(upload: ReturnType<typeof request>) {
  const [answer] = (await once(upload, "response")) as [IncomingMessage];
  return (await json(answer)) as Received;
}

// The program starts itself again for each part. Memory that was used once is rarely given
// back, so every way needs a fresh program, or it would spoil the number of the next one.
const [part, address] = process.argv.slice(2);
if (!part) await compareAll();
else if (part === "both ends") startBothEnds();
else await measure(part, address ?? "");

async function compareAll() {
  const bothEnds = fork(import.meta.filename, ["both ends"]);
  const [port] = (await once(bothEnds, "message")) as [number];

  console.log(`\nA video of ${VIDEO / MB} MB, from storage to Instagram:\n`);
  for (const way of Object.keys(WAYS)) {
    const mover = fork(import.meta.filename, [way, `http://127.0.0.1:${port}`]);
    const [memory] = (await once(mover, "message")) as [number];
    console.log(
      `  ${way.padEnd(30)}${String(memory).padStart(5)} MB of memory`,
    );
  }
  console.log();
  bothEnds.kill();
}

async function measure(way: string, address: string) {
  const memory = () => process.memoryUsage().rss;
  const atRest = memory();
  let most = atRest;
  const look = setInterval(() => (most = Math.max(most, memory())), 10);

  const received = await WAYS[way]?.(
    `${address}/video`,
    `${address}/instagram`,
  );
  clearInterval(look);

  if (received?.bytes !== VIDEO) throw new Error("The video did not arrive.");
  process.send?.(Math.round((most - atRest) / MB));
  process.disconnect();
}

function startBothEnds() {
  const server = createServer((asked, answer) => {
    void (asked.url === "/video" ? storage(answer) : instagram(asked, answer));
  });

  server.listen(0, "127.0.0.1", () => {
    const place = server.address();
    if (place && typeof place === "object") process.send?.(place.port);
  });
}

// Gives the video as fast as we can take it.
async function storage(answer: ServerResponse) {
  const piece = Buffer.alloc(100_000);
  function* video() {
    for (let sent = 0; sent < VIDEO; sent += piece.length) yield piece;
  }
  await pipeline(Readable.from(video()), answer);
}

// Takes a piece, and then waits until it is time for the next one.
async function instagram(video: IncomingMessage, answer: ServerResponse) {
  const start = performance.now();
  let bytes = 0;
  for await (const piece of video) {
    bytes += (piece as Buffer).length;
    const due = start + (bytes / INSTAGRAM_PER_SECOND) * 1000;
    await setTimeout(Math.max(0, due - performance.now()));
  }
  answer.end(JSON.stringify({ bytes }));
}
