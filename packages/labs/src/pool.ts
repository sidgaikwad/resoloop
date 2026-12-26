// Lab 7: 1,000 people open their results page at the same moment. Do they get it sooner when
// we open more connections to the database?
//
//   pnpm lab:pool
//
// It needs the database, so type "make" first. It only computes, and saves nothing.
import { availableParallelism } from "node:os";
import { readSettings } from "@resoloop/env";
import { Pool } from "pg";

const PEOPLE = 1000;

// We stop at 50. Postgres allows 100, and this must leave enough for the others. PgBouncer alone
// keeps up to 20. With 80 here, Postgres said "sorry, too many clients already".
const SIZES = [1, 2, 5, 10, 20, 50];

// Adds up 20,000 made-up numbers for 200 messages, and gives the best five.
const RESULTS_PAGE = `
  select i % 200 as message, sum(i % 1000) as views
  from generate_series(1, 20000) as i
  group by message order by views desc limit 5`;

const url = readSettings().DATABASE_DIRECT_URL;
if (new URL(url).hostname !== "localhost") {
  throw new Error("This lab keeps a database very busy. Only use your own.");
}

console.log(
  `\n${PEOPLE} people open their results page. This computer has ${availableParallelism()} processor cores:\n`,
);
for (const connections of SIZES) {
  const { everybody, oneQuestion } = await openThePage(connections);
  console.log(
    `  ${String(connections).padStart(2)} connections   ` +
      `everybody has it after ${(everybody / 1000).toFixed(1)} s   ` +
      `one question takes ${String(Math.round(oneQuestion)).padStart(3)} ms`,
  );
}
console.log();

// All the people come at once. Who finds no free connection waits in line for one.
async function openThePage(connections: number) {
  const pool = new Pool({ connectionString: url, max: connections });

  // Open them all before we start the clock, so we only measure the questions.
  const opened = Array.from({ length: connections }, () => pool.connect());
  for (const connection of await Promise.all(opened)) connection.release();

  let working = 0;
  const start = performance.now();
  await Promise.all(
    Array.from({ length: PEOPLE }, async () => {
      const connection = await pool.connect();
      const asked = performance.now();
      await connection.query(RESULTS_PAGE);
      working += performance.now() - asked;
      connection.release();
    }),
  );
  const everybody = performance.now() - start;

  await pool.end();
  return { everybody, oneQuestion: working / PEOPLE };
}
