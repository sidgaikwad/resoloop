#!/usr/bin/env node
// Starts Resoloop, uses it like a person would, and saves proof.
// From the top of the project:
//
//   mise exec -- node .claude/skills/verify-resoloop/verify.mjs start
//   mise exec -- node .claude/skills/verify-resoloop/verify.mjs doctor
//   mise exec -- node .claude/skills/verify-resoloop/verify.mjs drive workspaces
//   mise exec -- node .claude/skills/verify-resoloop/verify.mjs stop
//
// It uses only what is already here: Node, Docker and, for pictures, Google Chrome.
import { execFileSync, spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const REPO = join(HERE, "../../..");
const WEB = join(REPO, "apps/web");
// What "start" started, so "stop" stops that and nothing else.
const RUNNING = join(HERE, ".running.json");
const POSTGRES = "postgres:18.7"; // the same as in infra/compose.yaml
const CHROME = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((path) => existsSync(path));

// ---------- small helpers ----------

const run = (command, args, options = {}) =>
  execFileSync(command, args, {
    cwd: REPO,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 64 * 1024 * 1024,
    ...options,
  }).trim();

// The same, but "" when the command fails.
function tryRun(command, args) {
  try {
    return run(command, args);
  } catch {
    return "";
  }
}

const save = (state) => writeFileSync(RUNNING, JSON.stringify(state, null, 2));

function load() {
  if (existsSync(RUNNING)) return JSON.parse(readFileSync(RUNNING, "utf8"));
  throw new Error("Nothing is running. Start it first: verify.mjs start");
}

// A process number can be given to another program later. With its start time, we are sure.
const startedAt = (pid) => tryRun("ps", ["-o", "lstart=", "-p", String(pid)]);
const isOurs = (p) => Boolean(p) && startedAt(p.pid) === p.startedAt;

const listensOn = (pid, port) =>
  tryRun("lsof", [
    ...["-a", "-nP", "-t", "-p", String(pid)],
    ...[`-iTCP:${port}`, "-sTCP:LISTEN"],
  ]) === String(pid);

// Port 0 means "any free one". We look which one we got, and give it back.
async function freePort() {
  const server = createServer();
  await new Promise((done) => server.listen(0, "localhost", done));
  const { port } = server.address();
  await new Promise((done) => server.close(done));
  return port;
}

async function until(what, seconds, check) {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    if (await check()) return;
    await wait(300);
  }
  throw new Error(
    `Waited ${seconds} seconds, but this did not happen: ${what}`,
  );
}

const answers = async (url) => {
  try {
    return (await fetch(url, { signal: AbortSignal.timeout(20_000) })).ok;
  } catch {
    return false;
  }
};

const textOf = async (url) => {
  try {
    return await (await fetch(url)).text();
  } catch {
    return "";
  }
};

// One number for all the code we run. It changes when any file changes.
function codeNow() {
  const files = run("git", [
    ...["ls-files", "-co", "--exclude-standard", "-z", "--"],
    ...["apps", "packages", "infra", "mise.toml", "pnpm-lock.yaml"],
  ]).split("\0");
  const hash = createHash("sha256");
  for (const file of files.filter(Boolean).sort()) {
    const path = join(REPO, file);
    if (existsSync(path)) hash.update(file).update(readFileSync(path));
  }
  return hash.digest("hex").slice(0, 12);
}

// The program goes on when this script ends, and writes what it says into a file.
function startProgram(args, { cwd, env, log }) {
  const out = openSync(log, "a");
  const child = spawn(process.execPath, args, {
    cwd,
    env: { ...process.env, ...env },
    detached: true,
    stdio: ["ignore", out, out],
  });
  child.unref();
  return { pid: child.pid, startedAt: startedAt(child.pid) };
}

// The owner's own website, when it runs from this same folder. Next.js allows only one
// "next dev" per folder, so then we look at theirs. It restarts on every saved file,
// so it always shows the code of now.
function websiteOfTheOwner() {
  const lock = join(WEB, ".next/dev/lock");
  if (!existsSync(lock)) return null;
  try {
    const { pid, port } = JSON.parse(readFileSync(lock, "utf8"));
    return listensOn(pid, port)
      ? { pid, startedAt: startedAt(pid), port }
      : null;
  } catch {
    return null;
  }
}

// ---------- start ----------

async function start() {
  if (existsSync(RUNNING)) {
    throw new Error(
      "A run is already open. If it is yours, stop it first: verify.mjs stop",
    );
  }
  const wanted = readFileSync(join(REPO, "mise.toml"), "utf8");
  if (!wanted.includes(`"${process.versions.node}"`)) {
    throw new Error("Wrong Node.js. Put this in front: mise exec -- node ...");
  }
  if (!existsSync(join(REPO, "node_modules"))) {
    throw new Error("Nothing is installed yet. Run: pnpm install");
  }

  const id = new Date().toISOString().slice(0, 19).replaceAll(":", "-");
  const evidence = join(HERE, "evidence", id);
  mkdirSync(evidence, { recursive: true });
  // Write each thing down before the next one starts, so "stop" also works halfway.
  const state = { id, evidence, code: codeNow() };
  save(state);

  try {
    await startAll(state);
  } catch (error) {
    await stop();
    throw error;
  }
  console.log(`API       ${state.api.url}/docs`);
  console.log(
    `Website   ${state.web.url}  (${state.web.owners ? "the owner's own: only look" : "started by us"})`,
  );
  console.log(`Evidence  ${evidence}`);
}

async function startAll(state) {
  // A database of our own. It lives in memory and disappears when we stop.
  state.container = `resoloop-verify-${state.id}`;
  save(state);
  run("docker", [
    ...["run", "--detach", "--rm", "--name", state.container],
    ...["-e", "POSTGRES_USER=resoloop", "-e", "POSTGRES_PASSWORD=resoloop"],
    ...["-e", "POSTGRES_DB=resoloop", "-p", "127.0.0.1::5432"],
    ...["--tmpfs", "/var/lib/postgresql", POSTGRES],
  ]);
  // -h matters. While Postgres sets itself up, it answers inside the container only,
  // and a check without -h would say "ready" too early.
  await until("the database is ready", 60, () =>
    tryRun("docker", [
      ...["exec", state.container],
      ...["pg_isready", "-h", "127.0.0.1", "-U", "resoloop"],
    ]).includes("accepting"),
  );
  const dbPort = run("docker", ["port", state.container, "5432"])
    .split("\n")[0]
    .split(":")
    .pop();

  // We give every setting ourselves. A value that is already set wins over .env, so
  // nothing here can reach the owner's database.
  const database = `postgres://resoloop:resoloop@localhost:${dbPort}/resoloop`;
  const apiPort = await freePort();
  const env = {
    DATABASE_URL: database,
    DATABASE_DIRECT_URL: database,
    API_PORT: String(apiPort),
  };
  for (const file of ["migrate.ts", "seed.ts"]) {
    const output = run(process.execPath, [join("packages/db/src", file)], {
      env: { ...process.env, ...env },
    });
    appendFileSync(join(state.evidence, "database.log"), `${output}\n`);
  }

  state.api = {
    ...startProgram(["src/server.ts"], {
      cwd: join(REPO, "apps/api"),
      env,
      log: join(state.evidence, "api.log"),
    }),
    port: apiPort,
    url: `http://localhost:${apiPort}`,
  };
  save(state);
  await until("the API is ready", 30, () => answers(`${state.api.url}/ready`));

  const owners = websiteOfTheOwner();
  if (owners) {
    state.web = { ...owners, owners: true };
  } else {
    const port = await freePort();
    state.web = {
      ...startProgram(
        ["node_modules/next/dist/bin/next", "dev", "--port", String(port)],
        {
          cwd: WEB,
          env: { API_URL: state.api.url, NEXT_TELEMETRY_DISABLED: "1" },
          log: join(state.evidence, "web.log"),
        },
      ),
      port,
      owners: false,
    };
  }
  state.web.url = `http://localhost:${state.web.port}`;
  save(state);
  await until("the website is ready", 90, () => answers(state.web.url));
}

// ---------- doctor ----------

// Only looks. It answers one question: is this worth driving?
async function doctor() {
  const state = load();
  const proof = openProof(state, "doctor");
  const { api, web, code } = state;

  proof.check("Our API is running", isOurs(api));
  proof.check(`Our API owns port ${api?.port}`, listensOn(api?.pid, api?.port));
  proof.check(
    "The API can reach its database (/ready)",
    api && (await answers(`${api.url}/ready`)),
  );
  proof.check("The code did not change since we started", codeNow() === code);
  proof.check(
    "Our database has the pretend data",
    countRows(state, "name = 'Demo Studio'") === 1,
  );
  proof.check(
    `The website owns port ${web?.port} (${web?.owners ? "the owner's" : "ours"})`,
    isOurs(web) && (await answers(web.url)),
  );
  proof.check(
    "The website says it is Resoloop",
    web && (await textOf(web.url)).includes("<title>Resoloop</title>"),
  );
  proof.end();
}

// ---------- evidence ----------

// Everything a drive did, in one text file: each request, each answer, each check.
function openProof(state, name) {
  const file = join(state.evidence, `${name}.txt`);
  let failed = 0;
  const write = (text) => appendFileSync(file, `${text}\n`);
  write(`\n# ${name}, ${new Date().toISOString()}, code ${codeNow()}`);

  return {
    write,
    check(what, passed) {
      const line = `${passed ? "PASS" : "FAIL"}  ${what}`;
      if (!passed) failed++;
      write(line);
      console.log(line);
    },
    // Asks the API over HTTP, as any app would, and writes down both sides.
    async ask(method, path, { body, key } = {}) {
      const headers = {};
      if (body !== undefined) headers["content-type"] = "application/json";
      if (key) headers["idempotency-key"] = key;
      const response = await fetch(state.api.url + path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const text = await response.text();
      const short = (t) => (t.length > 600 ? `${t.slice(0, 600)}...` : t);
      write(`\n> ${method} ${path} ${JSON.stringify(headers)}`);
      if (body !== undefined) write(`> ${short(JSON.stringify(body))}`);
      write(`< ${response.status} ${short(text)}`);
      for (const h of ["location", "idempotent-replayed"]) {
        if (response.headers.has(h))
          write(`< ${h}: ${response.headers.get(h)}`);
      }
      return {
        status: response.status,
        headers: response.headers,
        body: text ? JSON.parse(text) : null,
      };
    },
    end() {
      console.log(`Saved in ${file}`);
      if (failed) throw new Error(`${failed} check(s) failed in "${name}".`);
    },
  };
}

// Looks in our own database, past the API, to see what was really saved.
function countRows(state, where) {
  const answer = tryRun("docker", [
    ...["exec", state.container, "psql", "-U", "resoloop", "-At", "-c"],
    `select count(*) from workspaces where ${where}`,
  ]);
  return answer === "" ? null : Number(answer);
}

// Opens a page in a Chrome of its own, with an empty profile, so it never touches the
// owner's Chrome. Returns the page as it is after its scripts ran.
async function look(url, picture) {
  if (!CHROME) return null;
  const profile = mkdtempSync(join(tmpdir(), "resoloop-verify-chrome-"));
  const chrome = (...args) =>
    run(
      CHROME,
      [
        ...["--headless", `--user-data-dir=${profile}`, "--no-first-run"],
        // Real waiting. With --virtual-time-budget, the picture of /docs stays white.
        ...["--window-size=1280,800", "--timeout=8000"],
        ...args,
        url,
      ],
      { timeout: 60_000 },
    );
  try {
    chrome(`--screenshot=${picture}`);
    return chrome("--dump-dom");
  } finally {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  }
}

// ---------- drive: one function per file in features/ ----------

const features = {
  // features/pages.md
  async pages(state, proof) {
    const pages = [
      {
        name: "home",
        url: `${state.web.url}/`,
        title: "<title>Resoloop</title>",
        words: [
          "Resoloop</h1>",
          "See which message your market responds to, and what to post next.",
        ],
      },
      {
        name: "docs",
        url: `${state.api.url}/docs/`,
        title: "<title>Resoloop API</title>",
        words: ["Make a workspace", "See how far a job is"],
      },
    ];
    proof.check("Google Chrome is here, to take pictures", Boolean(CHROME));
    for (const { name, url, title, words } of pages) {
      const response = await fetch(url);
      const html = await response.text();
      proof.write(`\n> GET ${url}\n< ${response.status}`);
      proof.check(`${name}: answers 200`, response.status === 200);
      proof.check(`${name}: has the right title`, html.includes(title));

      const picture = join(state.evidence, `${name}.png`);
      const seen = (await look(url, picture)) ?? "";
      for (const word of words) {
        proof.check(`${name}: shows "${word}"`, seen.includes(word));
      }
      proof.check(
        `${name}: picture saved in ${name}.png`,
        existsSync(picture) && statSync(picture).size > 5000,
      );
    }
  },

  // features/workspaces.md
  async workspaces(state, proof) {
    const name = `Check ${randomUUID().slice(0, 8)}`;
    const key = randomUUID();

    const made = await proof.ask("POST", "/v1/workspaces", {
      key,
      body: { name },
    });
    proof.check("Making a workspace answers 201", made.status === 201);
    proof.check("The answer has our name", made.body.name === name);

    const again = await proof.ask("POST", "/v1/workspaces", {
      key,
      body: { name },
    });
    proof.check(
      "The same click twice gives the same workspace",
      again.body.id === made.body.id &&
        again.headers.get("idempotent-replayed") === "true",
    );
    proof.check(
      "The database has it exactly once",
      countRows(state, `name = '${name}'`) === 1,
    );

    const other = await proof.ask("POST", "/v1/workspaces", {
      key,
      body: { name: `${name} other` },
    });
    proof.check("The same key for another name: 422", other.status === 422);

    const noName = await proof.ask("POST", "/v1/workspaces", {
      key: randomUUID(),
      body: { name: "  " },
    });
    proof.check(
      "An empty name: 400, and it says which field",
      noName.status === 400 && noName.body.fields?.[0]?.field === "name",
    );
    const noKey = await proof.ask("POST", "/v1/workspaces", { body: { name } });
    proof.check("No key: 400", noKey.status === 400);

    // Walk through all pages, two at a time.
    const seen = [];
    let cursor = null;
    do {
      const next = cursor ? `&cursor=${encodeURIComponent(cursor)}` : "";
      const page = await proof.ask("GET", `/v1/workspaces?limit=2${next}`);
      if (page.status !== 200) break;
      seen.push(...page.body.items);
      cursor = page.body.nextCursor;
    } while (cursor);
    proof.check(
      "The newest is first in the list",
      seen[0]?.id === made.body.id,
    );
    proof.check(
      "All pages together show every workspace once",
      new Set(seen.map((w) => w.id)).size === seen.length &&
        seen.length === countRows(state, "true"),
    );
    const bad = await proof.ask("GET", "/v1/workspaces?cursor=banana");
    proof.check("A bookmark we never gave: 400", bad.status === 400);
  },

  // features/import-job.md
  async "import-job"(state, proof) {
    const tag = randomUUID().slice(0, 8);
    const names = (label, count) =>
      Array.from({ length: count }, (_, i) => `${label} ${tag} ${i + 1}`);
    const over = ["finished", "failed", "cancelled"];

    const small = { key: randomUUID(), body: { names: names("Small", 3) } };
    const asked = await proof.ask("POST", "/v1/workspaces/imports", small);
    const address = asked.headers.get("location");
    proof.check(
      "An import answers 202, and says where to look",
      asked.status === 202 && address === `/v1/jobs/${asked.body.id}`,
    );
    let job = asked.body;
    await until("the small import is over", 30, async () => {
      job = (await proof.ask("GET", address)).body;
      return over.includes(job.status);
    });
    proof.check(
      "It finishes: 3 of 3",
      job.status === "finished" && job.done === 3 && job.total === 3,
    );
    const again = await proof.ask("POST", "/v1/workspaces/imports", small);
    proof.check("The same click twice: same job", again.body.id === job.id);
    proof.check(
      "The database has exactly those 3",
      countRows(state, `name like 'Small ${tag} %'`) === 3,
    );

    // 1,000 names take long enough to stop it on the way.
    const big = await proof.ask("POST", "/v1/workspaces/imports", {
      key: randomUUID(),
      body: { names: names("Big", 1000) },
    });
    await until("the big import has begun", 30, async () => {
      job = (await proof.ask("GET", `/v1/jobs/${big.body.id}`)).body;
      return job.done > 0;
    });
    const stopped = await proof.ask("POST", `/v1/jobs/${big.body.id}/cancel`);
    proof.check(
      "Stop works while it is busy",
      stopped.body.status === "cancelled" && stopped.body.done < 1000,
    );
    await wait(6000); // The API looks for work every 5 seconds. It must leave this one alone.
    proof.check(
      `After 6 seconds there are still ${stopped.body.done}, as it said`,
      countRows(state, `name like 'Big ${tag} %'`) === stopped.body.done,
    );

    const nobody = await proof.ask("GET", `/v1/jobs/${randomUUID()}`);
    proof.check("A job that does not exist: 404", nobody.status === 404);
  },
};

async function drive(name) {
  const feature = Object.hasOwn(features, name ?? "") && features[name];
  if (!feature) {
    throw new Error(`Choose one of: ${Object.keys(features).join(", ")}`);
  }
  const state = load();
  const proof = openProof(state, name);
  await feature(state, proof);
  proof.end();
}

// ---------- stop ----------

// Stops what we started, and nothing else. The evidence stays.
async function stop() {
  const state = load();
  const programs = [state.api, state.web?.owners ? null : state.web];
  for (const program of programs.filter(isOurs)) {
    // The minus sign means: and everything it started itself.
    process.kill(-program.pid, "SIGTERM");
    try {
      await until("it stopped", 10, () => !isOurs(program));
    } catch {
      process.kill(-program.pid, "SIGKILL");
    }
  }
  if (state.container) tryRun("docker", ["rm", "--force", state.container]);
  if (tryRun("docker", ["ps", "-aq", "--filter", `name=${state.container}`])) {
    throw new Error(`Docker did not remove ${state.container}. Look at it.`);
  }
  rmSync(RUNNING);
  console.log(`Stopped. The evidence is still in ${state.evidence}`);
}

const jobs = { start, doctor, drive, stop };
const [job, name] = process.argv.slice(2);
try {
  if (!Object.hasOwn(jobs, job ?? "")) {
    throw new Error(`Say one of: ${Object.keys(jobs).join(", ")}`);
  }
  await jobs[job](name);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
