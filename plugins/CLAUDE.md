# Cardan Claude Code plugins

To try a change to the plugin here, run `/reload-plugins` in a session that reads it from this checkout (`claude plugin list` shows where it reads from), or start one with `claude --plugin-dir ./plugins/cardan`. `claude plugin validate ./plugins/cardan` checks it.

The guidelines (`cardan/skills/guidelines/SKILL.md`) are printed into every session of every project and stay under 6,500 characters, so a new rule replaces one or goes elsewhere: they hold only what a session needs before a skill would load and what no hook, test or skill covers. `test/claude-plugin/cardan-review.test.ts` pins the limit. The hard one is Claude Code's: from 10,000 characters on, a session gets only the first 2 KB of a hook's output.
