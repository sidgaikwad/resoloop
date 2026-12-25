import type { FastifyInstance } from "fastify";

// An allow-list names what may pass, and everything else stays behind.
// The opposite is a list of what is forbidden, and that one fails on the day
// somebody forgets to add a new secret to it.
//
// Every shape of a route is an allow-list. A field it does not name is dropped, on
// the way in and on the way out. So when a table gets a column with someone's
// Instagram key in it, no answer changes.
//
// That holds only while a shape names its fields. One that says "anything" lets
// everything through, and nobody would notice. So we look at every shape once, when
// the API starts, and it does not start if one of them is open.
//
// A route that says "hide: true" is not in the description, so it is not looked at.
export function addAllowLists(app: FastifyInstance) {
  app.addHook("onReady", async () => {
    // The same description that /docs shows. By now every route is in it.
    const { paths = {} } = app.swagger() as Description;

    const problems = Object.entries(paths).flatMap(([path, methods]) =>
      Object.entries(methods).flatMap(([method, route]) =>
        checkRoute(route).map(
          (problem) => `${method.toUpperCase()} ${path} ${problem}`,
        ),
      ),
    );
    if (problems.length > 0) {
      throw new Error(`A route lets too much through:\n${problems.join("\n")}`);
    }
  });
}

function checkRoute({ requestBody, responses = {} }: Route): string[] {
  const takes = shapesOf(requestBody).flatMap((shape) => fieldsOf(shape));
  const sends = Object.values(responses)
    .flatMap(shapesOf)
    .flatMap((shape) => fieldsOf(shape));

  return [
    ...takes.filter(isOpen).map(({ name }) => `takes anything as ${name}`),
    ...sends.filter(isOpen).map(({ name }) => `sends anything as ${name}`),
    // Only on the way out. A login form has to take a password.
    ...sends
      .filter(({ name }) => SECRET.test(name))
      .map(({ name }) => `sends ${name}, which sounds like a secret`),
  ];
}

const SECRET = /token|password|secret/i;

// Every shape says something about what it holds. One that says none of these is
// how the description writes "anything".
const SAYS_WHAT = ["type", "enum", "const", "anyOf", "oneOf", "allOf", "$ref"];
const isOpen = ({ shape }: Field) => !SAYS_WHAT.some((word) => word in shape);

// The shape itself, and every field inside it, however deep.
function fieldsOf(shape: Shape, name = "the whole body"): Field[] {
  const inside = (field: string) =>
    name === "the whole body" ? field : `${name}.${field}`;

  return [
    { name, shape },
    ...Object.entries(shape.properties ?? {}).flatMap(([field, value]) =>
      fieldsOf(value, inside(field)),
    ),
    // What it says about the fields it does not name. "false" means: drop them.
    ...(shape.additionalProperties
      ? fieldsOf(shape.additionalProperties, inside("(any other field)"))
      : []),
    ...(shape.items ? fieldsOf(shape.items, inside("(each item)")) : []),
    // "One of these", such as a text or nothing.
    ...[shape.anyOf, shape.oneOf, shape.allOf]
      .flatMap((choices) => choices ?? [])
      .flatMap((choice) => fieldsOf(choice, name)),
  ];
}

function shapesOf(body: Body | undefined): Shape[] {
  return Object.values(body?.content ?? {}).flatMap(
    ({ schema }) => schema ?? [],
  );
}

// The parts of the description that we read. There is much more in it.
type Description = { paths?: Record<string, Record<string, Route>> };
type Route = { requestBody?: Body; responses?: Record<string, Body> };
type Body = { content?: Record<string, { schema?: Shape }> };
type Field = { name: string; shape: Shape };
type Shape = {
  properties?: Record<string, Shape>;
  additionalProperties?: Shape | false;
  items?: Shape;
  anyOf?: Shape[];
  oneOf?: Shape[];
  allOf?: Shape[];
};
