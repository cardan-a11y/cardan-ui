#!/usr/bin/env node
// Fails when the Semgrep image or rules commit in ci.yml differs from
// versions.env of cardan-a11y/ci, which CI cannot read (the repository is private).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const PINS = {
  SEMGREP_IMAGE: /^\s*SEMGREP_IMAGE[=:]\s*(\S+)/m,
  SEMGREP_RULES_SHA: /^\s*SEMGREP_RULES_SHA[=:]\s*(\S+)/m,
};

const ciYml = readFileSync(
  new URL('../workflows/ci.yml', import.meta.url),
  'utf8',
);
let versionsEnv;
try {
  versionsEnv = execFileSync(
    'gh',
    [
      'api',
      'repos/cardan-a11y/ci/contents/versions.env',
      '-H',
      'Accept: application/vnd.github.raw',
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
} catch (error) {
  console.error(
    `Could not read versions.env of cardan-a11y/ci through gh: ${error.stderr || error.message}`,
  );
  process.exit(2);
}

let differs = false;
for (const [key, pattern] of Object.entries(PINS)) {
  const ours = ciYml.match(pattern)?.[1];
  const central = versionsEnv.match(pattern)?.[1];
  if (!ours || !central || ours !== central) {
    differs = true;
    console.error(
      `${key} differs:\n  ci.yml:        ${ours ?? '(missing)'}\n  versions.env:  ${central ?? '(missing)'}`,
    );
  }
}
if (differs) {
  console.error(
    'Copy the values of versions.env into the static job of .github/workflows/ci.yml.',
  );
  process.exit(1);
}
console.log('Semgrep pins match cardan-a11y/ci.');
