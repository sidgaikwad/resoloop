import type { FastifyInstance } from "fastify";

// Both in milliseconds. A person notices a wait of about 200.
const EVERY = 50;
const TOO_LONG = 200;

// Node runs all our code on one thread, and everyone who asks us something shares it.
// Waiting for the database is free, because the thread helps someone else meanwhile.
// Computing is not. While one request computes, all the others stand still, and nothing
// fails, so nobody tells us.
//
// So we set an alarm that should ring every 50 milliseconds. It rings on the same
// thread, so when something keeps the thread busy, it rings late. How late it is, is how
// long everyone had to wait.
//
// The warning cannot say who did it. Look near it in the log for a request whose
// responseTime is about as long. A laptop that was asleep can look the same.
//
// Node has a ready-made clock for this, monitorEventLoopDelay. It forgets its last tick
// each time you start a new count, so now and then it missed one. This one cannot.
export function addBlockedWarning(app: FastifyInstance) {
  let timer: NodeJS.Timeout | undefined;

  // Not before we listen. Starting is busy work too, but nobody is waiting yet.
  app.addHook("onListen", async () => {
    let lastRing = performance.now();

    timer = setInterval(() => {
      const now = performance.now();
      const blockedFor = Math.round(now - lastRing - EVERY);
      lastRing = now;

      if (blockedFor < TOO_LONG) return;
      app.log.warn({ blockedFor }, "One piece of work kept everyone waiting.");
    }, EVERY);
  });

  app.addHook("preClose", async () => clearInterval(timer));
}
