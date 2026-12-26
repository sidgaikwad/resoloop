import { spawnSync } from "node:child_process";
import { expect, test } from "vitest";

// It starts a whole program, which takes long when the computer is busy.
const options = { timeout: 30_000 };

test("says why it did not start, in the last lines", options, () => {
  // A wrong setting is the quickest way to stop it. It never gets as far as a port.
  const { status, stderr } = spawnSync(process.execPath, ["src/server.ts"], {
    env: { API_PORT: "not a port" },
    encoding: "utf8",
  });

  expect(status).toBe(1);
  const lastLines = stderr.split("The API did not start.").at(-1);
  expect(lastLines).toContain("API_PORT");
  // The long list of files and lines comes before it, not after.
  expect(lastLines).not.toContain("    at ");
});
