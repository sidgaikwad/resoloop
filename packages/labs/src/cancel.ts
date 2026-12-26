// Lab 4: we are sending a customer's 300 MB video to YouTube. At 100 MB the customer closes
// the tab. How much of the video does YouTube still get?
//
//   pnpm lab:cancel
//
// YouTube is a pretend one on your own computer, and so is the customer.
import { once } from "node:events";
import {
  createServer,
  get,
  type IncomingMessage,
  request,
  type RequestListener,
  type ServerResponse,
} from "node:http";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { setTimeout } from "node:timers/promises";

const MB = 1_000_000;
const VIDEO = 300 * MB;
const CUSTOMER_LEAVES_AT = 100 * MB;
const YOUTUBE_PER_SECOND = 100 * MB;

type Send = (youtube: string, customer: ServerResponse) => Promise<void>;

const WAYS: Record<string, Send> = {
  // Node does tell us that the customer left. Here nobody asks.
  "nobody listens": async (youtube) => {
    await pipeline(video(), request(youtube, { method: "POST" }));
  },

  // The controller is the button, and the signal is the wire from the button to the work.
  // Whoever holds the button can stop everything that got the signal.
  "the work gets a signal": async (youtube, customer) => {
    const button = new AbortController();
    customer.once("close", () => button.abort());
    await pipeline(video(), request(youtube, { method: "POST" }), {
      signal: button.signal,
    });
  },
};

console.log(
  `\nA video of ${VIDEO / MB} MB. The customer leaves at ${CUSTOMER_LEAVES_AT / MB} MB:\n`,
);
for (const [way, send] of Object.entries(WAYS)) {
  const received = await sendAndLeave(send);
  console.log(
    `  ${way.padEnd(26)}YouTube got ${String(Math.round(received / MB)).padStart(3)} MB`,
  );
}
console.log();

// Plays the whole story once, and says how many bytes YouTube got in the end.
async function sendAndLeave(send: Send) {
  let received = 0;
  const uploadIsOver = Promise.withResolvers<void>();
  const customerCanLeave = Promise.withResolvers<void>();

  // Takes a piece, and then waits until it is time for the next one.
  async function youtube(upload: IncomingMessage) {
    const start = performance.now();
    for await (const piece of upload) {
      received += (piece as Buffer).length;
      if (received >= CUSTOMER_LEAVES_AT) customerCanLeave.resolve();
      const due = start + (received / YOUTUBE_PER_SECOND) * 1000;
      await setTimeout(Math.max(0, due - performance.now()));
    }
  }

  const youtubeServer = await listen((upload, answer) => {
    // An upload that is cut off ends with an error. Here that is what we came to see.
    void youtube(upload)
      .catch(() => {})
      .finally(() => {
        answer.end();
        uploadIsOver.resolve();
      });
  });
  const ourServer = await listen((_asked, customer) => {
    void send(youtubeServer.address, customer)
      .catch(() => {})
      .finally(() => customer.end());
  });

  const tab = get(ourServer.address);
  // Closing the tab makes its own request fail, and nobody is there to mind.
  tab.on("error", () => {});
  await customerCanLeave.promise;
  tab.destroy();

  await uploadIsOver.promise;
  youtubeServer.close();
  ourServer.close();
  return received;
}

function video() {
  const piece = Buffer.alloc(100_000);
  function* pieces() {
    for (let sent = 0; sent < VIDEO; sent += piece.length) yield piece;
  }
  return Readable.from(pieces());
}

async function listen(whenAsked: RequestListener) {
  const server = createServer(whenAsked).listen(0, "127.0.0.1");
  await once(server, "listening");
  const place = server.address();
  const port = place && typeof place === "object" ? place.port : 0;
  return { address: `http://127.0.0.1:${port}`, close: () => server.close() };
}
