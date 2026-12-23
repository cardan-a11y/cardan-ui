// Writes a project's `layer-selectors.json`, the baseline of `checkLayerSelectors()`: in a project,
// `node ../cardan-ui/test/layer-selectors.mjs test/layer/layer-selectors.json`. A baseline that exists
// only shrinks: what is gone goes out, a new selector is refused.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkLayerSelectors, describeLayerSelectors } from './tokens.ts';

const [target, ...rest] = process.argv.slice(2);
const root = process.cwd();
const mainCss = join(root, 'app/assets/css/main.css');
if (!target?.endsWith('.json') || rest.length || !existsSync(mainCss)) {
  console.error(
    "Usage, in the project's folder: node ../cardan-ui/test/layer-selectors.mjs <path of layer-selectors.json>",
  );
  process.exit(1);
}

const baseline = resolve(target);
const checkout = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const result = checkLayerSelectors({
  root,
  sources: [join(root, 'app')],
  mainCss,
  layers: [join(checkout, 'app'), join(checkout, 'auth')],
  baseline,
});

const exists = existsSync(baseline);
const before = exists ? JSON.parse(readFileSync(baseline, 'utf8')) : {};
const after = {};
for (const { file, selector } of result.found) {
  if (exists && !Object.hasOwn(before[file] ?? {}, selector)) continue;
  (after[file] ??= {})[selector] = before[file]?.[selector] ?? {};
}
writeFileSync(baseline, `${JSON.stringify(after, null, 2)}\n`);

const kept = Object.values(after).flatMap(Object.keys).length;
console.log(`${kept} selectors in ${target}, ${result.stale.length} taken out`);
if (exists && result.unlisted.length) {
  console.error(
    `\nNot added:\n${describeLayerSelectors({ ...result, stale: [] })}`,
  );
  process.exitCode = 1;
}
