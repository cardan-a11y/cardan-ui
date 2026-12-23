#!/usr/bin/env node
// Fails when .github/semgrep differs from cardan-a11y/ci at v1, the version the
// projects run and CI cannot read (the repository is private). --write updates it.
import { execFile } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { promisify } from 'node:util';

const FILES = [
  'versions.env',
  'semgrep-central-excludes.txt',
  'scripts/fetch-at-sha.sh',
  'scripts/run-semgrep.sh',
  'scripts/sast_filter.py',
];
const write = process.argv.includes('--write');
const run = promisify(execFile);
const copyOf = (file) => new URL(`../semgrep/${file}`, import.meta.url);

let central;
try {
  central = await Promise.all(
    FILES.map(async (file) => {
      const { stdout } = await run('gh', [
        'api',
        `repos/cardan-a11y/ci/contents/${file}?ref=v1`,
        '-H',
        'Accept: application/vnd.github.raw',
      ]);
      return stdout;
    }),
  );
} catch (error) {
  console.error(
    `Could not read cardan-a11y/ci through gh: ${error.stderr || error.message}`,
  );
  process.exit(2);
}

const changed = FILES.filter(
  (file, index) => readFileSync(copyOf(file), 'utf8') !== central[index],
);
if (write) {
  for (const file of changed) {
    writeFileSync(copyOf(file), central[FILES.indexOf(file)]);
    console.log(`Updated .github/semgrep/${file}`);
  }
} else if (changed.length) {
  console.error(
    `Differs from cardan-a11y/ci at v1: ${changed.join(', ')}\n` +
      'Run node .github/scripts/semgrep-pins.mjs --write and review the diff.',
  );
  process.exit(1);
}
console.log('.github/semgrep matches cardan-a11y/ci at v1.');
