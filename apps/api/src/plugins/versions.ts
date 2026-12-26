import type { FastifyInstance } from "fastify";

// The number at the start of an address, such as /v1/workspaces.
//
// Other people's apps read our answers. If we renamed a field, those apps would break in
// the same minute, and we cannot repair them. So a version stays as it is, and a change
// that could break someone goes into a new version next to it.
//
//   addVersion(app, "v1", [workspaceRoutes, jobRoutes]);
//
// A version that has to go gets two days, and from then on every answer carries them:
//
//   addVersion(app, "v1", [workspaceRoutes, jobRoutes], {
//     announced: "2027-03-01",
//     ends: "2027-09-01",
//   });
export function addVersion(
  app: FastifyInstance,
  name: `v${number}`,
  groups: RouteGroup[],
  ending?: Ending,
) {
  const notice = ending && noticeOf(name, ending);

  app.register(
    async (version) => {
      if (notice) giveNotice(version, notice);
      for (const routes of groups) version.register(routes);
    },
    { prefix: `/${name}` },
  );
}

// How long a version keeps working after we say that it ends. This is a promise to
// people we do not know. Making it longer is always fine. Making it shorter is not.
export const MONTHS_OF_NOTICE = 6;

type RouteGroup = (app: FastifyInstance) => Promise<void>;
type Ending = { announced: string; ends: string };

// Two headers with standard names, so that tools know them without reading our docs.
// Deprecation (RFC 9745) counts the seconds since 1970. Sunset (RFC 8594) is a date in words.
function noticeOf(name: string, { announced, ends }: Ending) {
  const from = new Date(announced);
  const until = new Date(ends);

  const earliest = new Date(from);
  earliest.setUTCMonth(earliest.getUTCMonth() + MONTHS_OF_NOTICE);

  // Asked this way around, a date that is not a date is refused too.
  const longEnough = until >= earliest;
  if (!longEnough) {
    throw new Error(
      `${name} cannot end on ${ends}. We promised ${MONTHS_OF_NOTICE} months of notice, counted from ${announced}.`,
    );
  }

  return {
    deprecation: `@${from.getTime() / 1000}`,
    sunset: until.toUTCString(),
  };
}

function giveNotice(
  version: FastifyInstance,
  notice: ReturnType<typeof noticeOf>,
) {
  // Before anything else happens, so that a "no" carries the notice as well.
  version.addHook("onRequest", async (_request, reply) => {
    reply.headers(notice);
  });

  // The page at /docs crosses these routes out.
  version.addHook("onRoute", (route) => {
    route.schema = { ...route.schema, deprecated: true };
  });
}
