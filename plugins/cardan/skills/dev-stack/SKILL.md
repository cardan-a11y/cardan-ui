---
name: dev-stack
description: Start, reuse or stop a Cardan project's local dev server and its API on the project's fixed port pair, so an agent can check a change in the running app. Load it before you start a dev server, a Laravel API or `artisan serve`, or open a localhost URL of a Cardan project.
---

# Local dev stacks

Every Cardan project has a fixed port pair, so stacks can run side by side and an agent can start one itself:

| Project      | App                             | API                          |
| ------------ | ------------------------------- | ---------------------------- |
| `all-access` | 3000 (`cardan-all-access-nuxt`) | 8000 (`cardan-all-access`)   |
| `cms`        | 3001 (`cardan-cms-nuxt`)        | 8001 (`cardan-cms-statamic`) |
| `support`    | 3002 (`cardan-support-nuxt`)    | none                         |
| `playground` | 3003 (`cardan-ui`)              | none, mock routes            |
| `auditor`    | 3004 (`cardan-auditor-nuxt`)    | 8004 (`cardan-auditor-api`)  |
| `academy`    | 3005 (`cardan-academy-nuxt`)    | 8005 (`cardan-academy-api`)  |

Use the script, not `pnpm dev` or `artisan serve` by hand:

```
node "<plugin>/scripts/dev-stack.mjs" status
node "<plugin>/scripts/dev-stack.mjs" start <project>
node "<plugin>/scripts/dev-stack.mjs" stop [<project>]
```

`<plugin>` is the plugin's folder, two levels above this skill's base directory, which the line above this skill's text gives.

- `start` reuses a stack that already runs from the project's checkout, starts what is missing in the background, waits until the API answers `/up` and the app answers, and returns. On a failure it prints the end of the log and stops what it started. Run it in the foreground with a Bash timeout of 300000 ms: the first start of an app can take minutes.
- The API gets its ports, `FRONTEND_URL`, `SANCTUM_STATEFUL_DOMAINS`, CORS and its own XSRF cookie name as process env, which beats its `.env`; the app gets the matching `NUXT_PUBLIC_SANCTUM_*`. Localhost cookies ignore the port, so two APIs with the same `XSRF-TOKEN` would overwrite each other's token (419 on every POST). Each API runs on the PHP version it needs (Herd's `php82`…`php85`), not on `php` from PATH.
- `stop` stops only what the script started; a stack the user started by hand is left running. Stop your stack when your check is done, unless the user asks to keep it.
- **Memory, not a count**: the script refuses a start when less than 20% of memory is free. A Nuxt dev server takes about 0.5–0.8 GB, an API about 30 MB; a typecheck, vitest, a Nuxt build or Playwright takes several GB, so do not start a stack while such a command runs. Do not stop the user's own stack to make room; ask.
- **Not from a worktree**: the stack always serves the main checkouts in `~/Development`, so the script refuses to start from a worktree. Check worktree changes with the tests.
- The sign-in for a browser check and what each API needs (database, seed) are in the project's CLAUDE.md. A database server that is not running shows as an API that never answers `/up`: tell the user rather than starting services yourself.
