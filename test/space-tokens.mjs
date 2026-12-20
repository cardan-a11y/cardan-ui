// Rewrites the plain rem spaces that equal a step of the space scale to their
// `--space-*` token: `node ../cardan-ui/test/space-tokens.mjs app app/assets/css/main.css` in a project.
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { sourceFiles, spaceTokensIn } from './tokens.ts';

const targets = process.argv.slice(2).map((target) => resolve(target));
if (!targets.length || !targets.every(existsSync)) {
  console.error('Usage: node space-tokens.mjs <folder or file>…');
  process.exit(1);
}

let files = 0;
let declarations = 0;
for (const target of targets) {
  const list = statSync(target).isDirectory()
    ? sourceFiles([target])
    : [target];
  for (const file of list) {
    const before = readFileSync(file, 'utf8');
    const { text, plain } = spaceTokensIn(file, before);
    if (text === before) continue;
    writeFileSync(file, text);
    files++;
    declarations += plain.length;
  }
}
console.log(
  `${declarations} declarations in ${files} files now read --space-*`,
);
