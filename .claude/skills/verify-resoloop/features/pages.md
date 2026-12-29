# The two pages

What a person sees in a browser: the home page of the website, and the page that explains the API.

## Sub-features

- `home`: the name, and one sentence about what Resoloop does
- `docs`: every route of the API, made from the code itself

## How to get to it (user POV)

- Open the website, http://localhost:3000 when the owner runs it.
- Open `/docs` on the API, http://localhost:4000/docs when the owner runs it.

## Driving it with verify.mjs

Preconditions: Google Chrome is installed. It opens hidden, with an empty profile.

- **Open both pages.** Run `verify.mjs drive pages`. Each answers 200 with its own title.
- **Read them.** After its scripts ran, home shows the heading `Resoloop` and its sentence. Docs
  shows `Make a workspace` and `See how far a job is`.
- **Look.** Open `home.png` and `docs.png` in the evidence folder. Home is black text on white, in
  the middle. Docs has the list of routes on the left.

## Gotchas

- `/docs` is empty until its script has run. `curl` finds only the title there, so use Chrome.
- Chrome's `--virtual-time-budget` gives a white picture of `/docs`. The script waits for real.
- The round `N` in the corner of home belongs to Next.js. Visitors never see it.
- When the owner's website runs, `home` shows theirs. It has the code of this folder, saved or not.
- "Test Request" on `/docs` is a second way to use the API. No drive presses it.
