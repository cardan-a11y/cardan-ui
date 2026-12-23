/**
 * `pnpm look <project>`: the look of a project before and after a release, as
 * a report a human reads. It fails nothing: a size, a distance or a colour is
 * a design choice, and the report shows which of them changed so that someone
 * can say which changes were meant.
 *
 * Before is the last release: the project's `origin/main` on the layer's
 * `origin/main`, whatever version the project pins, exported beside each other
 * into a cache folder, installed, built and served there. After is the
 * project's checkout as it is, on this checkout. Both are captured by the
 * project's own `test/browser/look.spec.ts` (`captureLook()` of ./layout.ts on
 * each of its pages, with its API fake), so both show the same data.
 *
 *   pnpm look auditor                the report, before captured once per pair of commits
 *   pnpm look auditor --after-only   only the checkout again, against the stored before
 *   pnpm look auditor --base <ref>   before from another ref of the project
 *   pnpm look auditor --layer-base <ref>
 *   pnpm look auditor --tolerance 8  a difference below it is folded away (4px by default)
 *
 * The report is `node_modules/.cache/<name>-look/report.html` of the project.
 */
import { execFileSync, execSync, spawn, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Pairs the items of two captures: the longest common run of texts first, then what is left and unique on both sides */
export function pairItems(before, after) {
  const n = before.length;
  const m = after.length;
  const table = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      table[i][j] =
        before[i].text === after[j].text
          ? table[i + 1][j + 1] + 1
          : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const pairs = [];
  const loneBefore = [];
  const loneAfter = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (before[i].text === after[j].text) pairs.push([i++, j++]);
    else if (table[i + 1][j] >= table[i][j + 1]) loneBefore.push(i++);
    else loneAfter.push(j++);
  }
  while (i < n) loneBefore.push(i++);
  while (j < m) loneAfter.push(j++);

  const once = (indexes, items) => {
    const byText = new Map();
    for (const index of indexes) {
      const text = items[index].text;
      byText.set(text, byText.has(text) ? null : index);
    }
    return byText;
  };
  const leftBefore = once(loneBefore, before);
  const leftAfter = once(loneAfter, after);
  const moved = new Set();
  for (const [text, index] of leftBefore) {
    const other = leftAfter.get(text);
    if (index === null || other === null || other === undefined) continue;
    pairs.push([index, other]);
    moved.add(index);
  }
  const movedAfter = new Set(pairs.map(([, b]) => b));
  return {
    pairs: pairs.sort((a, b) => a[1] - b[1]),
    moved,
    removed: loneBefore.filter((index) => !moved.has(index)),
    added: loneAfter.filter((index) => !movedAfter.has(index)),
  };
}

const sameRow = (a, b) =>
  a.rect[1] < b.rect[1] + b.rect[3] && b.rect[1] < a.rect[1] + a.rect[3];

/** Where an item stands from the one before it: beside it on a row, or under it */
function step(previous, item) {
  return sameRow(previous, item)
    ? { beside: item.rect[0] - (previous.rect[0] + previous.rect[2]) }
    : {
        under: item.rect[1] - (previous.rect[1] + previous.rect[3]),
        indent: item.rect[0] - previous.rect[0],
      };
}

const fmt = (value) => `${Math.round(value * 10) / 10}`;

/**
 * What changed between two captures of a page. A change is `{ text, tag,
 * what, from, to, by, before, after }`: `by` is its size in px, absent for a
 * colour, a weight or a row that became a column; `large` holds those of
 * `tolerance` px or more and those without a size, `small` the rest.
 */
export function compareLook(before, after, tolerance = 4) {
  const { pairs, moved, removed, added } = pairItems(before.items, after.items);
  const changes = [];
  const change = (b, a, what, from, to, by) =>
    changes.push({
      text: a.text,
      tag: a.tag,
      what,
      from,
      to,
      ...(by === undefined ? {} : { by: Math.abs(by) }),
      before: b.rect,
      after: a.rect,
    });
  const number = (b, a, what, from, to) => {
    if (from === undefined || to === undefined) return;
    if (Math.abs(to - from) >= 0.75)
      change(b, a, what, `${fmt(from)}px`, `${fmt(to)}px`, to - from);
  };
  const afterOf = new Map(pairs.map(([b, a]) => [b, a]));

  for (const [bi, ai] of pairs) {
    const b = before.items[bi];
    const a = after.items[ai];
    number(b, a, 'width', b.rect[2], a.rect[2]);
    number(b, a, 'height', b.rect[3], a.rect[3]);
    number(b, a, 'font size', b.fontSize, a.fontSize);
    if (b.fontWeight !== a.fontWeight)
      change(b, a, 'font weight', b.fontWeight, a.fontWeight);
    if (b.color !== a.color) change(b, a, 'colour', b.color, a.color);
    // A control that is no more than its text has no size of its own
    const hugs = (item) =>
      Math.abs(item.control.width - item.rect[2]) < 2 &&
      Math.abs(item.control.height - item.rect[3]) < 2;
    if (b.control && a.control && !(hugs(b) && hugs(a))) {
      number(b, a, `${a.control.tag} width`, b.control.width, a.control.width);
      number(
        b,
        a,
        `${a.control.tag} height`,
        b.control.height,
        a.control.height,
      );
    }
    if (b.surface && a.surface) {
      if (b.surface.background !== a.surface.background)
        change(b, a, 'background', b.surface.background, a.surface.background);
      // The first text of a surface shows its padding; the rest follow from the step
      if (b.surface.first && a.surface.first) {
        number(b, a, 'space left of it', b.surface.left, a.surface.left);
        number(b, a, 'space above it', b.surface.top, a.surface.top);
      }
    }
    if (moved.has(bi)) {
      change(b, a, 'place', 'elsewhere in the page', 'here');
      continue;
    }
    // Against the item before it, when that is the same one on both sides
    if (bi === 0 || ai === 0 || afterOf.get(bi - 1) !== ai - 1) continue;
    const from = step(before.items[bi - 1], b);
    const to = step(after.items[ai - 1], a);
    if ('beside' in from !== 'beside' in to) {
      change(
        b,
        a,
        'place',
        'beside' in from
          ? 'beside the text before it'
          : 'under the text before it',
        'beside' in to
          ? 'beside the text before it'
          : 'under the text before it',
      );
    } else if ('beside' in from) {
      number(b, a, 'gap beside', from.beside, to.beside);
    } else if (from.under > -4 && to.under > -4) {
      // Not from the foot of one column to the head of the next
      number(b, a, 'gap above', from.under, to.under);
      number(b, a, 'indent', from.indent, to.indent);
    }
  }

  const isLarge = (c) => c.by === undefined || c.by >= tolerance;
  return {
    large: changes.filter(isLarge),
    small: changes.filter((c) => !isLarge(c)),
    removed: removed.map((index) => before.items[index]),
    added: added.map((index) => after.items[index]),
    faults: {
      new: after.faults.filter((fault) => !before.faults.includes(fault)),
      gone: before.faults.filter((fault) => !after.faults.includes(fault)),
      kept: after.faults.filter((fault) => before.faults.includes(fault)),
    },
    height: [before.height, after.height],
  };
}

/** Changes of one kind and size as one row: `{ ...first, count, texts }` */
export function grouped(changes) {
  const groups = new Map();
  for (const c of changes) {
    const key = `${c.what}|${c.from}|${c.to}`;
    const group = groups.get(key);
    if (group) {
      group.count++;
      if (group.texts.length < 3 && !group.texts.includes(c.text))
        group.texts.push(c.text);
      group.rects.push([c.before, c.after]);
    } else {
      groups.set(key, {
        ...c,
        count: 1,
        texts: [c.text],
        rects: [[c.before, c.after]],
      });
    }
  }
  return [...groups.values()].sort(
    (a, b) => (b.by ?? Infinity) - (a.by ?? Infinity) || b.count - a.count,
  );
}

const escape = (text) =>
  String(text).replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
  );

const swatch = (value) =>
  /^(rgb|oklch|color|#)/.test(value)
    ? `<span class="swatch" style="background:${escape(value)}"></span>${escape(value)}`
    : escape(value);

function rows(groups) {
  return groups
    .map(
      (g, index) => `<tr>
  <td class="n">${index + 1}</td>
  <td>${g.texts.map((t) => `<q>${escape(t)}</q>`).join(', ')}${g.count > g.texts.length ? ` and ${g.count - g.texts.length} more` : ''} <code>${escape(g.tag)}</code></td>
  <td>${escape(g.what)}</td>
  <td>${swatch(g.from)} → ${swatch(g.to)}</td>
</tr>`,
    )
    .join('\n');
}

function marks(groups, side, look) {
  return groups
    .flatMap((g, index) =>
      g.rects.slice(0, 12).map((pair) => {
        const [left, top, width, height] = pair[side];
        return `<span class="mark" style="left:${(left / look.width) * 100}%;top:${(top / look.height) * 100}%;width:${(width / look.width) * 100}%;height:${(height / look.height) * 100}%"><b>${index + 1}</b></span>`;
      }),
    )
    .join('');
}

/** The report page; `captures` is `[{ name, before, after, result }]`, a side that was not captured undefined */
export function reportHtml({ title, tolerance, captures, stamp }) {
  const sorted = [...captures].sort(
    (a, b) =>
      (b.result?.faults.new.length ?? 0) - (a.result?.faults.new.length ?? 0) ||
      (b.result?.large.length ?? -1) - (a.result?.large.length ?? -1),
  );
  const list = (label, items) =>
    items.length
      ? `<details><summary>${label}: ${items.length}</summary><ul>${items.map((item) => `<li>${escape(typeof item === 'string' ? item : item.text)}</li>`).join('')}</ul></details>`
      : '';

  const sections = sorted
    .map(({ name, before, after, result }) => {
      if (!result)
        return `<section><h2>${escape(name)}</h2><p class="fault">Not captured ${before ? 'after' : after ? 'before' : 'on either side'}: see the run's output.</p></section>`;
      const large = grouped(result.large);
      const small = grouped(result.small);
      return `<section>
<details${result.faults.new.length ? ' open' : ''}>
<summary><h2>${escape(name)}</h2> <span class="count${large.length ? '' : ' none'}">${large.length} to look at</span>${result.faults.new.length ? ` <span class="fault">${result.faults.new.length} new fault${result.faults.new.length > 1 ? 's' : ''}</span>` : ''} <span class="meta">page height ${result.height[0]} → ${result.height[1]}px</span></summary>
${result.faults.new.length ? `<ul class="fault">${result.faults.new.map((f) => `<li>${escape(f)}</li>`).join('')}</ul>` : ''}
<div class="shots" data-view="side">
  <figure><figcaption>Before</figcaption><div class="shot"><img loading="lazy" src="before/${escape(name)}.png" alt="">${marks(large, 0, before)}</div></figure>
  <figure><figcaption>After</figcaption><div class="shot"><img loading="lazy" src="after/${escape(name)}.png" alt="">${marks(large, 1, after)}</div></figure>
</div>
<p><button type="button" class="toggle">Lay after over before</button> <label><input type="checkbox" class="marks" checked> Numbered boxes</label></p>
${large.length ? `<table><thead><tr><th>#</th><th>Text</th><th>What</th><th>Before → after</th></tr></thead><tbody>${rows(large)}</tbody></table>` : '<p>Nothing of ' + tolerance + 'px or more changed.</p>'}
${small.length ? `<details><summary>Below ${tolerance}px: ${result.small.length}</summary><table><tbody>${rows(small)}</tbody></table></details>` : ''}
${list('Faults that were there before too', result.faults.kept)}
${list('Faults that are gone', result.faults.gone)}
${list('Only before', result.removed)}
${list('Only after', result.added)}
</details>
</section>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>${escape(title)}</title>
<style>
  body { font: 15px/1.5 system-ui, sans-serif; margin: 2rem auto; max-width: 90rem; padding: 0 1rem; color: #1c1917; background: #fafaf9; }
  h1 { font-size: 1.5rem; } h2 { display: inline; font-size: 1.1rem; }
  section { background: #fff; border: 1px solid #d6d3d1; border-radius: 8px; padding: 0.75rem 1rem; margin-block: 0.75rem; }
  summary { cursor: pointer; }
  .count { background: #fde68a; border-radius: 1rem; padding: 0 0.6rem; } .count.none { background: #e7e5e4; }
  .fault { color: #b91c1c; font-weight: 600; } .meta { color: #57534e; }
  .shots { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-block: 1rem; }
  .shots[data-view='over'] { grid-template-columns: minmax(0, 45rem); }
  .shots[data-view='over'] figure { grid-area: 1 / 1; }
  .shots[data-view='over'] figure + figure { mix-blend-mode: difference; }
  .shots[data-view='over'] figcaption, .shots[data-view='over'] .mark, .shots.plain .mark { display: none; }
  figure { margin: 0; } .shot { position: relative; border: 1px solid #a8a29e; }
  .shot img { display: block; width: 100%; height: auto; }
  .mark { position: absolute; outline: 2px solid #dc2626; outline-offset: 2px; pointer-events: none; }
  .mark b { position: absolute; right: 100%; top: -2px; margin-right: 4px; background: #dc2626; color: #fff; font-size: 11px; line-height: 1.3; padding: 0 4px; border-radius: 3px; }
  table { border-collapse: collapse; width: 100%; margin-block: 0.5rem; } th, td { text-align: left; vertical-align: top; padding: 0.25rem 0.75rem 0.25rem 0; border-bottom: 1px solid #e7e5e4; }
  .n { color: #dc2626; font-weight: 600; } code { color: #57534e; }
  .swatch { display: inline-block; width: 0.9em; height: 0.9em; border: 1px solid #78716c; margin-right: 0.3em; vertical-align: -0.1em; }
</style>
<h1>${escape(title)}</h1>
<p>${escape(stamp)}. Each page at each width and mode: what a reader sees differently, largest first. Nothing here fails a test; a red line is a layout fault the page did not have before, which the browser suite fails on. Differences below ${tolerance}px are folded away.</p>
${sections}
<script>
  for (const button of document.querySelectorAll('.toggle')) {
    button.addEventListener('click', () => {
      const shots = button.closest('details').querySelector('.shots');
      const over = shots.dataset.view !== 'over';
      shots.dataset.view = over ? 'over' : 'side';
      button.textContent = over ? 'Show side by side' : 'Lay after over before';
    });
  }
  for (const box of document.querySelectorAll('.marks')) {
    box.addEventListener('change', () =>
      box.closest('details').querySelector('.shots').classList.toggle('plain', !box.checked));
  }
</script>
</html>
`;
}

/** Reads the captures of both sides in `out` and writes `report.html` there; returns the captures */
export function writeReport(out, { title, tolerance = 4, stamp = '' }) {
  const read = (side) => {
    const dir = join(out, side);
    const looks = new Map();
    if (!existsSync(dir)) return looks;
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.json')))
      looks.set(
        file.replace(/\.json$/, ''),
        JSON.parse(readFileSync(join(dir, file), 'utf8')),
      );
    return looks;
  };
  const before = read('before');
  const after = read('after');
  const captures = [...new Set([...before.keys(), ...after.keys()])]
    .sort()
    .map((name) => {
      const [b, a] = [before.get(name), after.get(name)];
      return {
        name,
        before: b,
        after: a,
        result: b && a ? compareLook(b, a, tolerance) : undefined,
      };
    });
  writeFileSync(
    join(out, 'report.html'),
    reportHtml({ title, tolerance, captures, stamp }),
  );
  return captures;
}

function main() {
  const args = process.argv.slice(2);
  const option = (name) => {
    const at = args.indexOf(name);
    return at === -1 ? undefined : args.splice(at, 2)[1];
  };
  const flag = (name) => {
    const at = args.indexOf(name);
    if (at !== -1) args.splice(at, 1);
    return at !== -1;
  };
  const base = option('--base') ?? 'origin/main';
  const layerBase = option('--layer-base') ?? 'origin/main';
  const tolerance = Number(option('--tolerance') ?? 4);
  const afterOnly = flag('--after-only');
  const [wanted] = args;

  const layer = resolve(import.meta.dirname, '../..');
  const folders = JSON.parse(
    readFileSync(join(layer, 'test/projects.json'), 'utf8'),
  ).map((project) => project.folder);
  const folder = folders.find(
    (name) => name === wanted || name === `cardan-${wanted}-nuxt`,
  );
  if (!folder) {
    console.error(
      `pnpm look <project>: one of ${folders.map((name) => name.replace(/^cardan-|-nuxt$/g, '')).join(', ')}`,
    );
    process.exit(1);
  }
  const project = resolve(layer, '..', folder);
  const spec = join(project, 'test/browser/look.spec.ts');
  if (!existsSync(spec)) {
    console.error(
      `${folder} has no test/browser/look.spec.ts: it captures the project's pages with captureLook() of test/browser/layout.ts`,
    );
    process.exit(1);
  }
  const name = folder.replace(/^cardan-|-nuxt$/g, '');
  const out = join(project, `node_modules/.cache/${name}-look`);
  const git = (dir, ...gitArgs) =>
    execFileSync('git', ['-C', dir, ...gitArgs], { encoding: 'utf8' }).trim();
  const run = (command, commandArgs, options) =>
    spawnSync(command, commandArgs, { stdio: 'inherit', ...options }).status;
  /** The project's own look spec against a side; a page that fails is missing from the report, not fatal */
  const capture = (side, env = {}) => {
    rmSync(join(out, side), { recursive: true, force: true });
    const status = run(
      'pnpm',
      ['exec', 'playwright', 'test', '-c', 'test/browser', 'look.spec.ts'],
      {
        cwd: project,
        env: {
          ...process.env,
          ...env,
          LOOK_DIR: join(out, side),
          LOOK_SIDE: side,
        },
      },
    );
    if (status !== 0)
      console.error(`\nThe ${side} capture did not pass for every page.`);
  };

  for (const dir of [layer, project]) git(dir, 'fetch', '--quiet', 'origin');
  const commits = {
    layer: git(layer, 'rev-parse', layerBase),
    project: git(project, 'rev-parse', base),
  };
  const stampFile = join(out, 'before.json');
  const stored = existsSync(stampFile)
    ? JSON.parse(readFileSync(stampFile, 'utf8'))
    : undefined;
  const same =
    stored?.layer === commits.layer && stored?.project === commits.project;
  mkdirSync(out, { recursive: true });

  const done = () => {
    capture('after');
    const captures = writeReport(out, {
      title: `The look of ${name}: ${base} on the layer's ${layerBase}, against the checkouts`,
      tolerance,
      stamp: `Before: ${folder} ${commits.project.slice(0, 8)} on cardan-ui ${commits.layer.slice(0, 8)}. After: ${git(project, 'rev-parse', '--abbrev-ref', 'HEAD')} on ${git(layer, 'rev-parse', '--abbrev-ref', 'HEAD')}, uncommitted changes included`,
    });
    console.log('');
    for (const { name: capture, result } of captures)
      console.log(
        result
          ? `${String(result.large.length).padStart(4)} to look at, ${result.faults.new.length} new faults  ${capture}`
          : `   - not captured on both sides        ${capture}`,
      );
    console.log(`\n${pathToFileURL(join(out, 'report.html')).href}`);
  };

  if (same || afterOnly) {
    if (!stored) {
      console.error('No stored before capture: run without --after-only once.');
      process.exit(1);
    }
    if (!same)
      console.error(
        `The stored before capture is of ${stored.project.slice(0, 8)} on ${stored.layer.slice(0, 8)}, not of ${base} now.`,
      );
    return done();
  }

  // Outside node_modules and outside both checkouts, side by side as the checkouts are
  const exports = join(
    process.env.XDG_CACHE_HOME ?? join(homedir(), '.cache'),
    'cardan-look',
    name,
  );
  // An export a run left behind when it failed is used again
  const exported = join(exports, 'commits.json');
  if (
    !existsSync(exported) ||
    readFileSync(exported, 'utf8') !== JSON.stringify(commits)
  ) {
    rmSync(exports, { recursive: true, force: true });
    for (const [dir, commit, to] of [
      [layer, commits.layer, 'cardan-ui'],
      [project, commits.project, folder],
    ]) {
      mkdirSync(join(exports, to), { recursive: true });
      execSync(
        `git -C "${dir}" archive ${commit} | tar -x -C "${join(exports, to)}"`,
      );
      if (
        run('pnpm', ['install', '--frozen-lockfile', '--prefer-offline'], {
          cwd: join(exports, to),
        }) !== 0
      )
        process.exit(1);
    }
    writeFileSync(exported, JSON.stringify(commits));
  }

  // 100 above the suite's own port, so a suite that runs meanwhile keeps its server
  const own = readFileSync(
    join(project, 'test/browser/playwright.config.ts'),
    'utf8',
  ).match(/\bport:\s*(\d+)/);
  if (!own) {
    console.error(`No port in ${folder}'s test/browser/playwright.config.ts`);
    process.exit(1);
  }
  const port = String(Number(own[1]) + 100);
  const origin = `http://localhost:${port}`;
  const server = spawn('node', ['test/browser/serve.mjs'], {
    cwd: join(exports, folder),
    env: { ...process.env, PORT: port },
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  let exited = false;
  server.on('exit', () => (exited = true));
  const stop = () => {
    if (!exited) server.kill('SIGTERM');
    rmSync(exports, { recursive: true, force: true });
  };
  process.on('SIGINT', () => {
    stop();
    process.exit(130);
  });

  (async () => {
    console.log(`Building ${base} on the layer's ${layerBase} for ${origin}…`);
    const until = Date.now() + 15 * 60_000;
    for (;;) {
      if (exited || Date.now() > until) {
        stop();
        console.error('The before build did not come up.');
        process.exit(1);
      }
      const up = await fetch(origin).then(
        () => true,
        () => false,
      );
      if (up) break;
      await new Promise((r) => setTimeout(r, 2000));
    }
    capture('before', { PORT: port, REUSE_SERVER: '1' });
    stop();
    writeFileSync(stampFile, JSON.stringify(commits));
    done();
  })();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main();
