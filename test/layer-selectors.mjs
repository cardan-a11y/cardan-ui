// Writes a project's `layer-selectors.json`, the baseline of `checkLayerSelectors()`: in a project,
// `node ../cardan-ui/test/layer-selectors.mjs test/layer/layer-selectors.json`. It only shrinks: what is
// gone goes out, a new selector or declaration is refused. `--init` writes a first baseline.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkLayerSelectors, describeLayerSelectors } from './tokens.ts';

const args = process.argv.slice(2);
const init = args.includes('--init');
const [target, ...rest] = args.filter((arg) => arg !== '--init');
const root = process.cwd();
const mainCss = join(root, 'app/assets/css/main.css');
if (!target?.endsWith('.json') || rest.length || !existsSync(mainCss)) {
  console.error(
    "Usage, in the project's folder: node ../cardan-ui/test/layer-selectors.mjs [--init] <path of layer-selectors.json>",
  );
  process.exit(1);
}

const baseline = resolve(target);
const checkout = resolve(dirname(fileURLToPath(import.meta.url)), '..');
if (existsSync(baseline) === init) {
  console.error(
    init
      ? `${target} exists: --init only writes a first baseline`
      : `${target} is missing: restore it from git, or write a first baseline with --init`,
  );
  process.exit(1);
}

const check = () =>
  checkLayerSelectors({
    root,
    sources: [join(root, 'app')],
    mainCss,
    layers: [join(checkout, 'app'), join(checkout, 'auth')],
    baseline,
  });

const result = check();
const before = init ? {} : JSON.parse(readFileSync(baseline, 'utf8'));
const after = {};
for (const { file, selector, declarations } of result.found) {
  const entry = before[file]?.[selector];
  if (!init && !entry) continue;
  (after[file] ??= {})[selector] = {
    ...entry,
    declarations: init
      ? declarations
      : Math.min(declarations, entry.declarations ?? 0),
  };
}
writeFileSync(baseline, `${JSON.stringify(after, null, 2)}\n`);

const kept = Object.values(after).flatMap(Object.keys).length;
console.log(
  `${kept} selectors in ${target}, ${result.stale.length} taken out, ${result.shrunk.length} with fewer declarations`,
);
const left = describeLayerSelectors(check());
if (left) {
  console.error(`\nNot changed:\n${left}`);
  process.exitCode = 1;
}
