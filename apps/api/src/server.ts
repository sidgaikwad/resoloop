import { readSettings } from "@resoloop/env";
import { buildApp } from "./app.ts";

try {
  await start();
} catch (error) {
  // First where it went wrong, which is many lines. Then why, in words, because the end
  // is what you see in a window that scrolls.
  console.error(error);
  const why = error instanceof Error ? error.message : String(error);
  console.error(`\nThe API did not start. ${why}\n`);
  process.exit(1);
}

async function start() {
  // First, so a wrong setting stops us before anything else starts.
  const settings = readSettings();

  const app = await buildApp({ databaseUrl: settings.DATABASE_URL });

  // Ctrl+C sends SIGINT. A real server sends SIGTERM when it wants us to stop.
  // Either way, finish the requests we already have, then exit.
  async function stop() {
    await app.close();
    process.exit(0);
  }
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => void stop());
  }

  // This can fail too, for example when another program is already using the port.
  await app.listen({ port: settings.API_PORT });
}
