import Fastify from "fastify";
import { expect, test } from "vitest";
import { z } from "zod";
import { addAllowLists } from "./allow-lists.ts";
import { addDocs } from "./docs.ts";

// A whole row, the way a careless route would hand it over.
const ROW = {
  id: "1",
  name: "Acme",
  accessToken: "pretend-key",
  owner: { name: "Ana", passwordHash: "pretend-hash" },
};

// An API with one route, which sends the whole row and takes whatever "body" says.
async function apiWith(shapes: { answer: z.ZodType; body?: z.ZodType }) {
  const app = Fastify();
  await addDocs(app);
  addAllowLists(app);
  app.post(
    "/accounts",
    {
      schema: {
        response: { 200: shapes.answer },
        ...(shapes.body && { body: shapes.body }),
      },
    },
    () => ROW,
  );
  return app;
}

const closed = z.object({ id: z.string() });

test("sends only the fields the shape names, also inside another field", async () => {
  const app = await apiWith({
    answer: z.object({ id: z.string(), owner: z.object({ name: z.string() }) }),
  });

  const response = await app.inject({ method: "POST", url: "/accounts" });

  expect(response.json()).toEqual({ id: "1", owner: { name: "Ana" } });
});

test.each([
  ["anything", z.any(), "the whole body"],
  ["something unknown", z.unknown(), "the whole body"],
  ["fields it does not name", z.looseObject({}), "(any other field)"],
  [
    "a list of anything",
    z.object({ items: z.array(z.unknown()) }),
    "items.(each item)",
  ],
  [
    "an open field deep inside",
    z.object({ owner: z.looseObject({ name: z.string() }) }),
    "owner.(any other field)",
  ],
  ["anything or nothing", z.object({ extra: z.unknown().nullable() }), "extra"],
])("does not start when a route sends %s", async (_, answer, place) => {
  const app = await apiWith({ answer });

  await expect(app.ready()).rejects.toThrow(
    `POST /accounts sends anything as ${place}`,
  );
});

test.each(["accessToken", "password_hash", "clientSecret"])(
  "does not start when a route sends %s",
  async (field) => {
    const app = await apiWith({ answer: z.object({ [field]: z.string() }) });

    await expect(app.ready()).rejects.toThrow(
      `POST /accounts sends ${field}, which sounds like a secret`,
    );
  },
);

test("does not start when a route takes fields it does not name", async () => {
  const app = await apiWith({
    answer: closed,
    body: z.looseObject({ name: z.string() }),
  });

  await expect(app.ready()).rejects.toThrow(
    "POST /accounts takes anything as (any other field)",
  );
});

test("lets a route take a password, and a map of plain numbers go out", async () => {
  const app = await apiWith({
    answer: z.object({ likes: z.record(z.string(), z.number()) }),
    body: z.object({ password: z.string() }),
  });

  await expect(app.ready()).resolves.toBeDefined();
});
