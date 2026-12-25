# Shortcuts we took

Each one is fine for now. The last column says when it stops being fine.

| Shortcut                                                              | What it costs                                                                               | Fix it when                                             |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Anyone who can reach the API can read `/docs`                         | On a real server, strangers could see every route                                           | Before the first real server                            |
| Anyone who can reach the API can make a workspace                     | On a real server, strangers could fill the database                                         | Login exists                                            |
| No form sends an `Idempotency-Key` yet                                | It only protects when the website makes one key for each form, not for each click           | The website has a form for it                           |
| The website uses `http://localhost:4000` when `API_URL` is not set    | On a real server, nobody notices a forgotten setting at the start                           | Before the first real server                            |
| Two TypeScript versions are installed, 6 and 7                        | A bigger install, and one more thing to explain                                             | typescript-eslint supports version 7                    |
| A problem's `type` is `/problems/...`, not a full web address         | The standard prefers a full one, with a page that explains it                               | Resoloop has its own web address                        |
| If you kill a test run, its test database stays behind                | Empty databases named `test_...` pile up                                                    | They get in the way                                     |
| `drizzle-kit` brings two old packages that nobody maintains           | A warning when you install                                                                  | Drizzle 1.0 is finished                                 |
| The pretend data is only one workspace                                | Screens would still look empty                                                              | The posts and numbers tables exist                      |
| The repository has no licence                                         | Others may read the code, but not use it                                                    | The owner decides whether they may                      |
| The website does not tell Next.js to ask the API again each time      | A page could show an answer from the day it was built                                       | The first page uses `askApi`                            |
| The docs program gets a new fingerprint on every request              | About 10 ms of work each time, for 5 MB                                                     | Many people read the docs                               |
| The API only listens for requests from the same computer              | In a container on a real server, nobody could reach it                                      | The API first runs in a container                       |
| The number of database connections, 10, is written in the code        | A bigger server cannot use more without a code change                                       | The API runs on a real server                           |
| A broken database connection is logged as a plain sentence            | A log tool that expects JSON gets a line it cannot read                                     | Logs go to a log tool                                   |
| Remembered keys are never deleted                                     | Their table grows for ever                                                                  | Something runs jobs for us                              |
| A key is not tied to the person who sent it                           | Someone who learns a key gets the answer stored for it                                      | Login exists                                            |
| A repeat waits for the first try, at most 5 seconds                   | When the first try is very slow, the repeat fails instead of hearing "still working"        | Some work takes longer than a second                    |
| The website believes an answer from the API without checking it again | If something between the two changes an answer, a page could read a field that is not there | The website and the API are released at different times |
| The tool that makes the client asks for TypeScript 5, and gets 6      | A warning when you install. A test fails if the tool ever makes different types             | openapi-typescript supports TypeScript 6                |
| Anyone who can reach the API can list every workspace                 | On a real server, strangers could read the name of every customer                           | Login exists                                            |
| A remembered key stores the answer before the shape trims it          | If the work ever gave back a token, it would sit readable in the `idempotency_keys` table   | The first account can be connected                      |
