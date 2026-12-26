# What is new since the last tour

One thing: every address now starts with `/v1`. It takes about 5 minutes to see it.

This page is written again after each round of building. [The tour](tour.md) keeps every stop.

## In one minute

| Question                                  | Before                                   | Now                                             |
| ----------------------------------------- | ---------------------------------------- | ----------------------------------------------- |
| Where are the workspaces?                 | `/workspaces`                            | `/v1/workspaces`. The old address answers `404` |
| Where is a job?                           | `/jobs/{id}`                             | `/v1/jobs/{id}`                                 |
| What if we have to rename a field?        | Other people's apps show the wrong thing | It goes into `/v2`, and `/v1` stays as it is    |
| How does an app hear that a version ends? | It does not                              | Every answer says so, six months before         |

**Added:** `versions.ts` in the API, its tests, and
[decision 11](decisions/0011-a-version-in-every-address.md).

**Changed:** one line in `app.ts`, the address a job is found at, and the first text at `/docs`,
which now holds the promise.

**Not changed:** what the routes do, the tables, and `/health` and `/ready`.

**Commands you saved** from an earlier tour need `/v1` in front of `workspaces` and `jobs`.

## See it

With `make` running, ask the old address and the new one. Guess both numbers first.

```bash
for address in workspaces v1/workspaces; do curl -s -o /dev/null -w "$address: %{http_code}\n" http://localhost:4000/$address; done
```

<details>
<summary>What you should see</summary>

```
workspaces: 404
v1/workspaces: 200
```

</details>

Then do [stop 10 of the tour](tour.md#stop-10-change-it-without-breaking-anyone). You say that
`/v1` ends, and watch every answer pass it on. Then you try to give people only three months.
