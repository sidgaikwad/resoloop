import { readSettings } from "@resoloop/env";
import { buildApp } from "./app.ts";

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

try {
  await app.listen({ port: settings.API_PORT });
} catch (error) {
  // For example, another program is already using the port.
  app.log.error(error);
  process.exit(1);
}
