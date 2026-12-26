// Lab 5: heavy work can run in a worker thread or in a child process. What does each one cost,
// and what do our customers see when the work crashes?
//
//   pnpm lab:crash
//
// A process is a running program, with an id and memory of its own. A thread runs code inside
// a process. Our API is one process, and its JavaScript runs on one thread of it.
//   A worker thread is a second thread with JavaScript, inside the same process.
//   A child process is a second program, which the first one started.
import { fork } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { isMainThread, parentPort, Worker } from "node:worker_threads";

const MB = 1_000_000;
const DATA = 100 * MB;

type Message = Uint8Array<ArrayBuffer> | "crash";
type Helper = {
  send(message: Message): void;
  // The helper answers with the id of the process it runs in.
  answer(): Promise<number>;
};

const WAYS: Record<string, () => Helper> = {
  "worker thread": () => {
    const worker = new Worker(import.meta.filename);
    return {
      // The second list says: this memory is yours now. So nothing is copied.
      send: (message) =>
        worker.postMessage(
          message,
          message === "crash" ? [] : [message.buffer],
        ),
      answer: async () => ((await once(worker, "message")) as [number])[0],
    };
  },

  "child process": () => {
    const child = fork(import.meta.filename, ["helper"], {
      serialization: "advanced",
    });
    return {
      // Another process cannot reach our memory, so every byte is copied over to it.
      send: (message) => child.send(message),
      answer: async () => ((await once(child, "message")) as [number])[0],
    };
  },
};

type Report = {
  address: string;
  processes: string;
  start: number;
  handOver: number;
};

// This one file plays every part. How it was started says which part it plays now.
const [part, way] = process.argv.slice(2);
if (!isMainThread) helper((answer) => parentPort?.postMessage(answer));
else if (part === "helper") helper((answer) => process.send?.(answer));
else if (part === "api") await api(way ?? "");
else await compareBoth();

async function compareBoth() {
  console.log("\nHeavy work next to an API, in two ways:\n");
  for (const name of Object.keys(WAYS)) {
    // The API gets a process of its own here, because one of the two will not survive.
    const program = fork(import.meta.filename, ["api", name]);
    const [report] = (await once(program, "message")) as [Report];

    const before = await askTheApi(report.address);
    program.send("crash");
    // Long enough for the crash to happen.
    await new Promise((done) => setTimeout(done, 500));
    const after = await askTheApi(report.address);
    program.kill();

    console.log(`  ${name}`);
    console.log(`    process ids:         ${report.processes}`);
    console.log(`    ready after:         ${report.start} ms`);
    console.log(`    100 MB handed over:  ${report.handOver} ms`);
    console.log(`    before the crash:    ${before}`);
    console.log(`    after the crash:     ${after}\n`);
  }
}

async function askTheApi(address: string) {
  try {
    const text = await (await fetch(address)).text();
    return `the API says "${text}"`;
  } catch {
    return "no answer, the API is gone";
  }
}

// A tiny API with one helper. It says what the helper costs, and then waits for the crash.
async function api(name: string) {
  const server = createServer((_asked, answer) => answer.end("Hello!"));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const place = server.address();
  const port = place && typeof place === "object" ? place.port : 0;

  let from = performance.now();
  const newHelper = WAYS[name]?.();
  if (!newHelper) throw new Error(`There is no way called "${name}".`);
  const helperId = await newHelper.answer();
  const start = Math.round(performance.now() - from);

  const data = new Uint8Array(DATA);
  from = performance.now();
  newHelper.send(data);
  await newHelper.answer();
  const handOver = Math.round(performance.now() - from);

  process.once("message", () => newHelper.send("crash"));
  process.send?.({
    address: `http://127.0.0.1:${port}`,
    processes: `API ${process.pid}, helper ${helperId}`,
    start,
    handOver,
  });
}

// The same code in both. Only the place where it runs is different.
function helper(say: (processId: number) => void) {
  const work = (message: unknown) => {
    if (message !== "crash") return say(process.pid);
    // When a process takes too much memory, the system ends it at once, with SIGKILL. We do
    // the same here, without using up your memory first. The system only knows processes, not
    // threads. So in the worker thread, this is the end of the whole API.
    process.kill(process.pid, "SIGKILL");
  };

  if (parentPort) parentPort.on("message", work);
  else process.on("message", work);
  say(process.pid);
}
