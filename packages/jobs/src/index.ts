import type { JobId } from "@resoloop/core/ids";
import type { Database } from "@resoloop/db/client";
import { jobs } from "@resoloop/db/schema/jobs";
import { and, asc, eq, inArray, sql } from "drizzle-orm";

// Some work is too long to wait for. So we write it down, answer at once with the id
// of what we wrote, and do the work afterwards. The caller asks how far it is.
//
//   const job = await jobsOn(db).start("import-workspaces", [{ name: "Acme" }]);
//   await jobsOn(db).doNextStep(work);   // again and again, until it gives null
//   await jobsOn(db).find(job.id);       // { status: "working", done: 12, total: 200 }
//   await jobsOn(db).cancel(job.id);     // { status: "cancelled", done: 12, total: 200 }
//
// A job is a list of items, and one step does one item. A step and our note that it is
// done are saved together, or not at all. So when the app dies in the middle, the job
// goes on behind the last item that was done, and no item is done twice.
//
// That holds while a step only touches our own database, and is short: a step keeps a
// connection for as long as it takes. Making a video or publishing a post needs more.
// So does cancelling one: a job stops between two items, and never inside one. An item
// that takes minutes has to be told to stop, with a signal. Lab 4 shows how.

// For each kind of job: what to do with one item.
// Save everything through the db it is handed, because that one is the transaction.
export type Work = Record<
  string,
  (item: unknown, db: Database) => Promise<unknown>
>;

// What one step did. The error is for our log, and the caller never sees it.
type Step =
  { id: JobId; failed: false } | { id: JobId; failed: true; error: unknown };

// What anyone may see of a job. The items stay inside.
const VISIBLE = {
  id: jobs.id,
  status: jobs.status,
  done: jobs.done,
  total: jobs.total,
};

// A job in one of these still has work to do, so it can still be cancelled.
const UNFINISHED = ["waiting", "working"] as const;

export function jobsOn(db: Database) {
  // Gives undefined when there is no such job.
  async function find(id: JobId) {
    const [job] = await db.select(VISIBLE).from(jobs).where(eq(jobs.id, id));
    return job;
  }

  return {
    find,

    async start(kind: string, items: object[]) {
      const [job] = await db
        .insert(jobs)
        .values({
          kind,
          items,
          total: items.length,
          // Nothing to do is the same as done.
          status: items.length > 0 ? "waiting" : "finished",
        })
        .returning(VISIBLE);

      if (!job) throw new Error("The new job did not come back.");
      return job;
    },

    // Stops a job, and keeps what was done before. Gives the job as it is now, so the
    // caller sees when it was too late: then the status is still "finished" or "failed".
    // Gives undefined when there is no such job.
    async cancel(id: JobId) {
      // A step that is busy holds this row. Then Postgres waits here until the step is
      // saved, and looks at the status again. So we never stop halfway through an item.
      const [cancelled] = await db
        .update(jobs)
        .set({ status: "cancelled" })
        .where(and(eq(jobs.id, id), inArray(jobs.status, UNFINISHED)))
        .returning(VISIBLE);

      return cancelled ?? find(id);
    },

    // Does one item of the oldest job that is not finished.
    // Gives null when there is nothing left to do.
    async doNextStep(work: Work): Promise<Step | null> {
      return db.transaction(async (tx) => {
        const [job] = await tx
          .select({
            id: jobs.id,
            kind: jobs.kind,
            done: jobs.done,
            total: jobs.total,
            // Only the item behind the bookmark, and not the whole list.
            item: sql<unknown>`${jobs.items} -> ${jobs.done}`,
          })
          .from(jobs)
          .where(inArray(jobs.status, UNFINISHED))
          .orderBy(asc(jobs.id))
          .limit(1)
          // Hold this row until the step is saved. If a second copy of the app looks
          // for work at this moment, it skips the row, so no item is done twice.
          .for("update", { skipLocked: true });

        if (!job) return null;

        try {
          const doItem = work[job.kind];
          if (!doItem) throw new Error(`Nobody knows how to do "${job.kind}".`);
          // A transaction inside the other one. If the item fails, only what the item
          // saved is undone, and we can still write down that the job failed.
          await tx.transaction((inner) => doItem(job.item, inner));
        } catch (error) {
          await tx
            .update(jobs)
            .set({ status: "failed" })
            .where(eq(jobs.id, job.id));
          return { id: job.id, failed: true, error };
        }

        const done = job.done + 1;
        await tx
          .update(jobs)
          .set({ done, status: done < job.total ? "working" : "finished" })
          .where(eq(jobs.id, job.id));
        return { id: job.id, failed: false };
      });
    },
  };
}
