import createClient from "openapi-fetch";
import type { paths } from "./routes.d.ts";

// How long we wait for the API before we give up, in milliseconds.
const GIVE_UP_AFTER = 5000;

// The client for our API.
//
// Its types are made from the API's own description, so it only accepts paths,
// fields and headers that the API really has. A mistake shows while you type,
// not when the page runs.
//
//   const api = createApiClient("http://localhost:4000");
//   const { data, error } = await api.GET("/health");
//
// You get "data" when the API says yes, and "error" when it says no.
export function createApiClient(baseUrl: string) {
  return createClient<paths>({
    baseUrl,
    fetch: async (request) => {
      // Stop when the caller says stop, or after 5 seconds, so nobody waits for ever.
      const stop = AbortSignal.any([
        request.signal,
        AbortSignal.timeout(GIVE_UP_AFTER),
      ]);

      try {
        return await fetch(request, { signal: stop });
      } catch (error) {
        // The error underneath only says "fetch failed". This says which call it was.
        // It leaves out what comes after a "?", because that can hold what a person typed.
        const { origin, pathname } = new URL(request.url);
        throw new Error(
          `${request.method} ${origin}${pathname} got no answer.`,
          { cause: error },
        );
      }
    },
  });
}
