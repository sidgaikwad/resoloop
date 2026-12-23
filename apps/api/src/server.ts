import { buildApp } from "./app.ts";

const PORT = 4000;

const app = buildApp();

// Ctrl+C sends SIGINT. A real server sends SIGTERM when it wants us to stop.
// Either way, finish the requests we already have, then exit.
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, async () => {
    await app.close();
    process.exit(0);
  });
}

try {
  await app.listen({ port: PORT });
} catch (error) {
  // For example, another program is already using the port.
  app.log.error(error);
  process.exit(1);
}
