import swagger from "@fastify/swagger";
import scalar from "@scalar/fastify-api-reference";
import type { FastifyInstance } from "fastify";
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
} from "fastify-type-provider-zod";
import { letBrowsersKeep } from "./cache.ts";
import { MONTHS_OF_NOTICE } from "./versions.ts";

// The API describes itself. Each route says which Zod shapes it takes and gives back,
// and the page at /docs is made from them, so the page can never be out of date.
export async function addDocs(app: FastifyInstance) {
  // Fastify also uses those shapes to check what comes in and what goes out.
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  // Every route must say what it sends back. If one forgets, the app does not start.
  // A route that should stay off the page, on purpose, says "hide: true".
  app.addHook("onRoute", ({ method, url, schema }) => {
    if (schema?.hide || schema?.response) return;
    throw new Error(
      `${String(method)} ${url} does not say what it sends back. Add a response shape to its schema.`,
    );
  });

  // Collects every route into one description, in a standard format called OpenAPI.
  // It only sees routes added after it has loaded, so we wait for it.
  await app.register(swagger, {
    openapi: {
      openapi: "3.1.0",
      info: {
        title: "Resoloop API",
        description: ABOUT,
        version: "0.0.0",
      },
    },
    transform: jsonSchemaTransform,
  });

  // Turns that description into a page you can read and try.
  // The page is a group of its own, so "browsers may keep this" holds for it and
  // for nothing else. Its program is 5 MB, and without this a browser would
  // download all of it again on every visit.
  await app.register(async (pages) => {
    letBrowsersKeep(pages);
    await pages.register(scalar, {
      routePrefix: "/docs",
      configuration: {
        pageTitle: "Resoloop API",
        // Send nothing about us to Scalar, and load nothing from its servers.
        telemetry: false,
        withDefaultFonts: false,
      },
    });
  });
}

// The first thing people read at /docs. The promise about versions is written here,
// because this is where the people it is for will look.
const ABOUT = `What the website asks for, and what it gets back.

## Versions

The start of an address, such as \`/v1\`, is its version. Inside a version we only add.
We do not rename or remove anything that your app may be reading, so ignore a field that
you do not know. A change that could break your app goes into a new version.

When a version has to go, we say so at least ${MONTHS_OF_NOTICE} months before. From that day on:

- every answer has a \`Deprecation\` header, with the day we said so
- every answer has a \`Sunset\` header, with the day it stops
- this page crosses its addresses out`;
