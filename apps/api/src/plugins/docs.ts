import swagger from "@fastify/swagger";
import scalar from "@scalar/fastify-api-reference";
import type { FastifyInstance } from "fastify";
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
} from "fastify-type-provider-zod";

// The API describes itself. Each route says which Zod shapes it takes and gives back,
// and the page at /docs is made from them, so the page can never be out of date.
export async function addDocs(app: FastifyInstance) {
  // Fastify also uses those shapes to check what comes in and what goes out.
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  // Collects every route into one description, in a standard format called OpenAPI.
  // It only sees routes added after it has loaded, so we wait for it.
  await app.register(swagger, {
    openapi: {
      openapi: "3.1.0",
      info: {
        title: "Resoloop API",
        description: "What the website asks for, and what it gets back.",
        version: "0.0.0",
      },
    },
    transform: jsonSchemaTransform,
  });

  // Turns that description into a page you can read and try.
  await app.register(scalar, {
    routePrefix: "/docs",
    configuration: {
      pageTitle: "Resoloop API",
      // Send nothing about us to Scalar, and load nothing from its servers.
      telemetry: false,
      withDefaultFonts: false,
    },
  });
}
