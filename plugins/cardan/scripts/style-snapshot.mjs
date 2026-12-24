#!/usr/bin/env node
/**
 * Whether a change to the CSS moved a pixel: saves the box and the computed styles of every element on a
 * list of pages, in Chrome, at 320px and 1280px in light and dark mode, and after the change prints the
 * elements that differ. No difference proves that nothing changed on those pages as they load.
 *
 *   node style-snapshot.mjs save <file.json> <base url> [--routes </,/about,…>] [--pages <Nuxt pages folder>]
 *                           [--login <email>:<password>] [--login-url <url>]
 *   node style-snapshot.mjs compare <file.json> [<base url>] [--login <email>:<password>] [--login-url <url>]
 *
 * `--pages` takes the folder's routes without a parameter and names the ones it skips. Classes are not
 * compared, only shown: a sweep adds them. Not seen: hover, focus and what opens after the page loaded, the
 * inside of an iframe, and the text itself.
 */

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { loadPlaywright, session } from './playwright.mjs';

const playwright = loadPlaywright();

const sides = (name) =>
  ['top', 'right', 'bottom', 'left'].map((side) => name.replaceAll('*', side));

const PROPERTIES = [
  ...['display', 'position', 'float', 'visibility', 'opacity', 'z-index'],
  ...['box-sizing', 'overflow-x', 'overflow-y', 'aspect-ratio', 'object-fit'],
  ...['min-width', 'min-height', 'max-width', 'max-height'],
  ...sides('margin-*'),
  ...sides('padding-*'),
  ...sides('border-*-width'),
  ...sides('border-*-style'),
  ...sides('border-*-color'),
  ...['border-top-left-radius', 'border-top-right-radius'],
  ...['border-bottom-left-radius', 'border-bottom-right-radius'],
  ...['outline-width', 'outline-style', 'outline-color', 'outline-offset'],
  ...['color', 'background-color', 'background-image', 'background-size'],
  ...['background-position', 'background-repeat', 'background-clip'],
  ...['box-shadow', 'filter', 'backdrop-filter', 'clip-path', 'mask-image'],
  ...['transform', 'translate', 'rotate', 'scale', 'fill', 'stroke'],
  ...['font-family', 'font-size', 'font-weight', 'font-style', 'line-height'],
  ...['letter-spacing', 'text-align', 'text-transform', 'text-indent'],
  ...['text-decoration-line', 'text-decoration-color', 'text-underline-offset'],
  ...['text-decoration-thickness', 'text-overflow', 'text-shadow'],
  ...['font-variant-numeric', 'white-space-collapse', 'text-wrap-mode'],
  ...['text-wrap-style', 'overflow-wrap', 'word-break', 'hyphens'],
  ...['vertical-align', '-webkit-line-clamp', 'list-style-type'],
  ...['flex-direction', 'flex-wrap', 'flex-grow', 'flex-shrink', 'flex-basis'],
  ...['order', 'row-gap', 'column-gap', 'justify-content', 'justify-items'],
  ...['justify-self', 'align-content', 'align-items', 'align-self'],
  ...['grid-template-columns', 'grid-template-rows', 'grid-auto-flow'],
  ...['grid-row-start', 'grid-row-end', 'grid-column-start', 'grid-column-end'],
  ...['border-collapse', 'border-spacing', 'cursor', 'pointer-events'],
  ...['transition-property', 'transition-duration', 'animation-name'],
  ...['animation-duration', 'scroll-margin-top', 'content', 'color-scheme'],
];
const WIDTHS = [320, 1280];
const MODES = ['light', 'dark'];
const LANES = 6;

const args = process.argv.slice(2);
const option = (name) => {
  const index = args.indexOf(name);
  return index === -1 ? undefined : args.splice(index, 2)[1];
};
const routeList = option('--routes');
const pagesFolder = option('--pages');
const login = option('--login');
const loginUrl = option('--login-url');
const [command, file, givenUrl, ...unknown] = args;
if (
  !['save', 'compare'].includes(command) ||
  !file ||
  unknown.length ||
  (command === 'save' && (!givenUrl || !(routeList || pagesFolder))) ||
  (command === 'compare' && (routeList || pagesFolder))
) {
  console.error(
    'Usage: node style-snapshot.mjs save <file.json> <base url> [--routes </,/about,…>] [--pages <Nuxt pages folder>] [--login <email>:<password>] [--login-url <url>]\n' +
      '       node style-snapshot.mjs compare <file.json> [<base url>] [--login <email>:<password>] [--login-url <url>]',
  );
  process.exit(1);
}

function routesOf(folder) {
  const routes = readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter((page) => page.endsWith('.vue'))
    .map((page) => `/${page.replace(/\.vue$/, '').replace(/(^|\/)index$/, '')}`)
    .sort();
  const skipped = routes.filter((route) => route.includes('['));
  if (skipped.length)
    console.log(`Skipped, give an address with --routes: ${skipped.join(' ')}`);
  return routes.filter((route) => !route.includes('['));
}

/** In the page: ends what moves, and resolves once fonts and images are in */
async function settle() {
  for (const image of document.querySelectorAll('img[loading="lazy"]'))
    image.loading = 'eager';
  const loaded = [...document.images]
    .filter((image) => !image.complete)
    .map(
      (image) =>
        new Promise((done) => {
          image.addEventListener('load', done);
          image.addEventListener('error', done);
        }),
    );
  await Promise.race([
    Promise.all([document.fonts.ready, ...loaded]),
    new Promise((done) => setTimeout(done, 10_000)),
  ]);
  for (const animation of document.getAnimations()) {
    if (animation.effect?.getComputedTiming().endTime === Infinity) {
      animation.pause();
      animation.currentTime = 0;
    } else animation.finish();
  }
  await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
}

/** In the page: every element with its parent, tag, place among its siblings of that tag, classes, box and styles */
function capture(properties) {
  const styles = [];
  const indexes = new Map();
  const styleOf = (element, pseudo) => {
    const computed = getComputedStyle(element, pseudo);
    if (pseudo && computed.content === 'none') return -1;
    const values = properties.map((name) => computed.getPropertyValue(name));
    const key = values.join('\n');
    if (!indexes.has(key)) indexes.set(key, styles.push(values) - 1);
    return indexes.get(key);
  };
  const round = (value) => Math.round(value * 100) / 100;
  const ignored =
    'script, style, template, link, noscript, vite-error-overlay, nuxt-devtools-frame, #nuxt-devtools-container';

  const elements = [];
  const walk = (element, parent, place) => {
    const box = element.getBoundingClientRect();
    const index = elements.push([
      parent,
      element.localName,
      place,
      element.getAttribute('class') ?? '',
      [box.x + scrollX, box.y + scrollY, box.width, box.height].map(round),
      styleOf(element),
      styleOf(element, '::before'),
      styleOf(element, '::after'),
      'placeholder' in element ? styleOf(element, '::placeholder') : -1,
    ]);
    const places = {};
    for (const child of element.children) {
      if (child.matches(ignored)) continue;
      places[child.localName] = (places[child.localName] ?? 0) + 1;
      walk(child, index - 1, places[child.localName]);
    }
  };
  walk(document.documentElement, -1, 1);
  return { styles, elements };
}

async function snapshotOf(browser, { route, width, mode }, { url, time }) {
  const context = await browser.newContext({
    viewport: { width, height: 800 },
    colorScheme: mode,
    storageState,
  });
  try {
    // The same clock and the same "random" numbers in both runs
    await context.clock.setFixedTime(new Date(time));
    await context.addInitScript(() => {
      let seed = 1;
      Math.random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    });
    const page = await context.newPage();
    const target = new URL(route, url);
    let failure;
    // A dev server may reload the page while it compiles
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await page.goto(target.href, { timeout: 60_000 });
        await page
          .waitForLoadState('networkidle', { timeout: 10_000 })
          .catch(() => {});
        await page.waitForFunction(
          () =>
            !document.querySelector('#__nuxt') ||
            document.querySelector('#__nuxt').__vue_app__,
        );
        let last;
        for (let look = 0; look < 15; look++) {
          await page.evaluate(settle);
          const taken = await page.evaluate(capture, PROPERTIES);
          const text = JSON.stringify(taken);
          const settled = text === last;
          last = text;
          if (settled || look === 14) {
            const { pathname } = new URL(page.url());
            return {
              ...taken,
              route,
              width,
              mode,
              notes: [
                !settled && 'never stood still',
                response?.status() >= 400 && `answers ${response.status()}`,
                pathname !== target.pathname && `went on to ${pathname}`,
              ].filter(Boolean),
            };
          }
          await page.waitForTimeout(250);
        }
      } catch (error) {
        failure = error;
      }
    }
    throw new Error(`${route}: ${failure.message.split('\n')[0]}`);
  } finally {
    await context.close();
  }
}

async function takeAll({ url, time, routes }) {
  const queue = routes.flatMap((route) =>
    WIDTHS.flatMap((width) => MODES.map((mode) => ({ route, width, mode }))),
  );
  const pages = new Array(queue.length);
  const browser = await launch();
  let next = 0;
  try {
    await Promise.all(
      Array.from({ length: LANES }, async () => {
        while (next < queue.length) {
          const index = next++;
          pages[index] = await snapshotOf(browser, queue[index], { url, time });
        }
      }),
    );
  } finally {
    await browser.close();
  }
  return pages;
}

const COLOR_USERS = /^(border-.*|outline|text-decoration)-color$/;

/** The properties that differ between two styles; a colour that only follows `color` is left out */
function changesOf(before, after, name) {
  const changes = PROPERTIES.flatMap((property, index) => {
    const from = before?.[index] ?? 'no such element';
    const to = after?.[index] ?? 'no such element';
    return from === to ? [] : [{ property, from, to }];
  });
  if (!before || !after)
    return [
      {
        property: name.trim(),
        from: before ? 'there' : 'none',
        to: after ? 'there' : 'none',
      },
    ];
  const color = changes.find(({ property }) => property === 'color');
  return changes
    .filter(
      ({ property, from, to }) =>
        !color ||
        !COLOR_USERS.test(property) ||
        from !== color.from ||
        to !== color.to,
    )
    .map((change) => ({ ...change, property: name + change.property }));
}

function comparePage(before, after) {
  const paths = ({ elements }) => {
    const all = [];
    for (const [parent, tag, place] of elements)
      all.push(`${parent < 0 ? '' : all[parent]}>${tag}:${place}`);
    return all;
  };
  const label = (elements, index) => {
    const [, tag, , classes] = elements[index];
    return [tag, ...classes.split(/\s+/).filter(Boolean)].join('.');
  };
  const beforePaths = paths(before);
  const afterIndex = new Map(paths(after).map((path, index) => [path, index]));

  const styled = [];
  const moved = [];
  const gone = [];
  const own = [];
  beforePaths.forEach((path, index) => {
    const other = afterIndex.get(path);
    afterIndex.delete(path);
    const parent = before.elements[index][0];
    const name =
      (parent < 0 ? '' : `${label(before.elements, parent)} > `) +
      label(before.elements, index);
    if (other === undefined) {
      gone.push(name);
      return;
    }
    const a = before.elements[index];
    const b = after.elements[other];
    const changes = ['', '::before ', '::after ', '::placeholder '].flatMap(
      (pseudo, part) =>
        a[5 + part] < 0 && b[5 + part] < 0
          ? []
          : changesOf(
              before.styles[a[5 + part]],
              after.styles[b[5 + part]],
              pseudo,
            ),
    );
    own[index] = changes;
    // What the parent changed in the same way is told once, at the parent
    const inherited = own[parent] ?? [];
    const told = changes.filter(
      (change) =>
        !inherited.some(
          ({ property, from, to }) =>
            property === change.property &&
            from === change.from &&
            to === change.to,
        ),
    );
    const boxes = a[4].join() === b[4].join() ? [] : [a[4], b[4]];
    if (told.length) styled.push({ name, changes: told, boxes });
    else if (boxes.length || changes.length) moved.push({ name, boxes });
  });
  return {
    styled,
    moved,
    gone,
    added: [...afterIndex.values()].map((index) =>
      label(after.elements, index),
    ),
  };
}

const boxText = ([x, y, width, height]) => `${width}×${height} at ${x},${y}`;

function report(before, after) {
  const groups = new Map();
  let moved = 0;
  before.forEach((page, index) => {
    const where = `${page.route} ${page.width} ${page.mode}`;
    const result = comparePage(page, after[index]);
    const add = (line) => {
      if (!groups.has(line)) groups.set(line, []);
      if (!groups.get(line).includes(where)) groups.get(line).push(where);
    };
    for (const { name, changes } of result.styled)
      add(
        `${name}\n${changes.map(({ property, from, to }) => `    ${property}: ${from} → ${to}`).join('\n')}`,
      );
    for (const name of result.gone) add(`${name}\n    only before`);
    for (const name of result.added) add(`${name}\n    only after`);
    moved += result.moved.length;
    // Without a cause in the styles, what moved is the finding
    if (!result.styled.length && !result.gone.length && !result.added.length)
      for (const { name, boxes } of result.moved.slice(0, 3))
        add(`${name}\n    box: ${boxText(boxes[0])} → ${boxText(boxes[1])}`);
  });

  if (!groups.size) {
    const elements = after.reduce((sum, page) => sum + page.elements.length, 0);
    console.log(
      `No difference: ${elements} elements in ${after.length} captures.`,
    );
    return;
  }
  // A grid's tracks also follow what is in it, so they come after the likely causes
  const follows = ([line]) =>
    line
      .split('\n')
      .slice(1)
      .every((change) => /^ *grid-template-/.test(change));
  const lines = [...groups].sort(
    (a, b) => follows(a) - follows(b) || b[1].length - a[1].length,
  );
  for (const [line, places] of lines.slice(0, 40)) {
    const more = places.length > 4 ? ` and ${places.length - 4} more` : '';
    console.log(`${line}\n    on ${places.slice(0, 4).join(', ')}${more}\n`);
  }
  if (lines.length > 40) console.log(`… and ${lines.length - 40} more\n`);
  console.log(
    `${lines.length} differences; ${moved} elements only moved, resized or inherited with them.`,
  );
}

const fail = (error) => {
  console.error(error.message.split('\n')[0]);
  process.exit(1);
};
const launch = () => playwright.chromium.launch({ channel: 'chrome' });
const saved =
  command === 'compare' ? JSON.parse(readFileSync(file, 'utf8')) : undefined;
const subject = {
  url: givenUrl ?? saved.url,
  time: saved?.time ?? new Date().toISOString(),
  routes: saved?.routes ?? [
    ...new Set([
      ...(routeList?.split(',').filter(Boolean) ?? []),
      ...(pagesFolder ? routesOf(pagesFolder) : []),
    ]),
  ],
};
const storageState = login
  ? await session(launch, { url: subject.url, login, loginUrl }).catch(fail)
  : undefined;

const pages = await takeAll(subject).catch(fail);
const notes = new Set(
  pages.flatMap(({ route, notes }) => notes.map((note) => `${route} ${note}`)),
);
for (const note of notes) console.log(`Note: ${note}`);

if (saved) {
  if (saved.properties.join() !== PROPERTIES.join()) {
    console.error(
      `${file} is from another version of this script: save it again.`,
    );
    process.exit(1);
  }
  report(saved.pages, pages);
} else {
  writeFileSync(
    file,
    JSON.stringify({ ...subject, properties: PROPERTIES, pages }),
  );
  console.log(
    `${subject.routes.length} pages in ${pages.length} captures saved to ${file}`,
  );
}
