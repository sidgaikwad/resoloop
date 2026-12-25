import { writeFileSync } from "node:fs";
import { routesText } from "./routes-text.ts";

// Writes routes.d.ts again from the saved description. Run it with: pnpm api:client
writeFileSync(new URL("./routes.d.ts", import.meta.url), await routesText());
console.log("Made src/routes.d.ts again in packages/api-client.");
