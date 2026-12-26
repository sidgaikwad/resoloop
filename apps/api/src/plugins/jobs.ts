import { jobsOn } from "@resoloop/jobs";
import type { FastifyInstance } from "fastify";
import { WORK } from "../work.ts";

// Fastify does not know we add this to the app, so we tell TypeScript here.
declare module "fastify" {
  interface FastifyInstance {
    // Call it when you have written a job down, so it starts right away.
    lookForJobs(): void;
  }
}

// Does the jobs that the routes wrote down, step by step, while the API goes on
// answering. It looks for work at three moments:
//   1. When a route has just written a job down.
//   2. When the API starts, because it may have stopped in the middle of a job.
//   3. Every few seconds. Another copy of the API may have left a job behind, or the
//      database was away for a moment.
export function addJobs(app: FastifyInstance, { pause = 5000 } = {}) {
  let working: Promise<void> | null = null;
  let lookAgain = false;
  let stopping = false;

  async function workUntilNothingIsLeft() {
    try {
      while (!stopping) {
        lookAgain = false;
        const step = await jobsOn(app.db).doNextStep(WORK);

        if (step?.failed) {
          app.log.error({ err: step.error, job: step.id }, "A job failed.");
        }
        // Nothing left, unless someone wrote a job down while we were looking.
        if (!step && !lookAgain) break;
      }
    } catch (error) {
      // The database does not answer. Nothing is lost, because a step that was not
      // saved did not happen. The next look tries it again.
      app.log.error(error);
    } finally {
      working = null;
    }
  }

  // Only one at a time, however often someone asks.
  function lookForJobs() {
    lookAgain = true;
    if (!stopping) working ??= workUntilNothingIsLeft();
  }
  app.decorate("lookForJobs", lookForJobs);

  // Only when the API really runs. A test without a port has no clock ticking behind it.
  let timer: NodeJS.Timeout | undefined;
  app.addHook("onListen", async () => {
    lookForJobs();
    timer = setInterval(lookForJobs, pause);
  });

  // Finish the step we are in, and leave the rest for the next start.
  app.addHook("preClose", async () => {
    stopping = true;
    clearInterval(timer);
    await working;
  });
}
