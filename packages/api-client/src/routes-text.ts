import openapiTS, { astToString } from "openapi-typescript";

// The API's description of itself. `pnpm api:client` saves it here.
const DESCRIPTION = new URL("../openapi.json", import.meta.url);

const NOTE = `// Made by a tool from ../openapi.json. Do not change it by hand.
// After you change a route in the API, run: pnpm api:client

`;

// What routes.d.ts should say: one TypeScript type for every route in the description.
//
// The script that writes the file and the test that checks it both ask here,
// so the two can never disagree about what "up to date" means.
export async function routesText(): Promise<string> {
  return NOTE + astToString(await openapiTS(DESCRIPTION));
}
