/**
 * Playwright checks happy-dom cannot do, for the projects too:
 * `import { focusWalk, runAxe, checkContrast } from '../cardan-ui/test/browser/helpers'`
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { Locator, Page } from '@playwright/test';
import type { AxeResults } from 'axe-core';

/** Goes to a page of a Nuxt app and waits until it is hydrated and the network idle. */
export async function gotoHydrated(page: Page, url: string) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(
    () =>
      !!(document.querySelector('#__nuxt') as { __vue_app__?: unknown } | null)
        ?.__vue_app__,
  );
}

/** Waits for the page's finite animations, such as a popup's fade, so axe does not measure colours mid-fade. */
export async function settled(page: Page) {
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished),
    ),
  );
}

/** After a resize: its observers ran, and an exit animation they started ended, so a menu that should stay open is seen once it could have closed. */
export async function resizeSettled(page: Page) {
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      ),
  );
  await settled(page);
}

/** Where the skip link put focus, and what it should have passed */
export interface SkipLinkLanding {
  /** Focus is on the one element with `id="main"` */
  landed: boolean;
  /** The repeated navigation inside that target: its name, or its tag */
  notSkipped: string[];
}

/**
 * Follows the page's first skip link (the first link to `#main`) with Enter
 * and tells where it lands. `notSkipped` lists what repeats at the top of the
 * pages and is still inside the target: the layer's Breadcrumbs, Tabs with
 * `page-navigation` and whatever a project marks with `useSkipPast()`
 * (`data-skip-past`), plus the project's own `repeated` selector. Both empty
 * and `landed` is what a page has to answer (WCAG 2.4.1).
 */
export async function skipLinkLanding(
  page: Page,
  { repeated = '' }: { repeated?: string } = {},
): Promise<SkipLinkLanding> {
  await page.locator('a[href="#main"]').first().focus();
  await page.keyboard.press('Enter');

  return page.evaluate((selector) => {
    const targets = document.querySelectorAll('[id="main"]');
    const target = targets[0];
    const landed = targets.length === 1 && document.activeElement === target;
    const inside = target
      ? [...target.querySelectorAll(selector)].filter(
          (element) => (element as HTMLElement).checkVisibility?.() !== false,
        )
      : [];

    return {
      landed,
      notSkipped: inside.map(
        (element) =>
          element.getAttribute('aria-label') ?? element.tagName.toLowerCase(),
      ),
    };
  }, ['[data-skip-past]', repeated].filter(Boolean).join(', '));
}

/** Where focus is after one key press of a walk */
export interface FocusStop {
  /** `tag[role] "name"`, for messages */
  label: string;
  /** The same for the same element during a page's life, '' on the body */
  key: string;
  /** Whether focus is inside the `within` element of the walk */
  inside: boolean;
  /** Whether the focused element is inside something `inert` */
  inert: boolean;
  /** Whether focus is on the body: nothing focused */
  onBody: boolean;
}

/** The element that has focus, described, and where it is. */
export async function focusStop(
  page: Page,
  within?: Locator,
): Promise<FocusStop> {
  const container = within ? await within.elementHandle() : null;

  return page.evaluate((container) => {
    let el = document.activeElement;
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;

    const text = (value?: string | null) =>
      (value ?? '').replace(/\s+/g, ' ').trim().slice(0, 50);
    const labelledBy = el?.getAttribute('aria-labelledby');
    const name = text(
      el?.getAttribute('aria-label') ||
        (labelledBy &&
          labelledBy
            .split(' ')
            .map((id) => document.getElementById(id)?.textContent)
            .join(' ')) ||
        (el as HTMLInputElement | null)?.labels?.[0]?.textContent ||
        el?.textContent,
    );
    const role = el?.getAttribute('role');
    const onBody = !el || el === document.body;

    const w = window as unknown as { focusWalkKeys?: WeakMap<Element, string> };
    w.focusWalkKeys ??= new WeakMap();
    if (el && !onBody && !w.focusWalkKeys.has(el)) {
      w.focusWalkKeys.set(el, String(Math.random()));
    }

    return {
      label: onBody
        ? 'body'
        : `${el!.tagName.toLowerCase()}${role ? `[${role}]` : ''}${name ? ` "${name}"` : ''}`,
      key: (!onBody && el && w.focusWalkKeys.get(el)) || '',
      inside: !!container && !!el && container.contains(el),
      inert: !!el?.closest('[inert]'),
      onBody,
    };
  }, container);
}

/**
 * The key that moves focus on: Option+Tab in WebKit, whose Tab skips links and
 * buttons unless Safari's "Press Tab to highlight each item" is on.
 */
export function tabKey(page: Page, { reverse = false } = {}): string {
  const webkit = page.context().browser()?.browserType().name() === 'webkit';
  return `${reverse ? 'Shift+' : ''}${webkit ? 'Alt+' : ''}Tab`;
}

/**
 * Presses `tabKey` `steps` times and returns where focus went after each
 * press; with `until`, a stop's key, it ends at that stop.
 */
export async function focusWalk(
  page: Page,
  steps: number,
  {
    reverse = false,
    within,
    until,
  }: { reverse?: boolean; within?: Locator; until?: string } = {},
): Promise<FocusStop[]> {
  const stops: FocusStop[] = [];

  for (let i = 0; i < steps; i++) {
    await page.keyboard.press(tabKey(page, { reverse }));
    const stop = await focusStop(page, within);
    stops.push(stop);
    if (until && stop.key === until) break;
  }

  return stops;
}

/** Every stop of `tabKey` from where focus is until it returns there (or `max` presses). */
export async function tabOrder(page: Page, max = 400): Promise<FocusStop[]> {
  const stops: FocusStop[] = [];

  for (let i = 0; i < max; i++) {
    await page.keyboard.press(tabKey(page));
    const stop = await focusStop(page);
    if (stops.length && stop.key && stop.key === stops[0]!.key) break;
    stops.push(stop);
  }

  return stops;
}

/** Elements on the page with an `inert` attribute, described */
export function inertElements(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll('[inert]')].map(
      (el) => `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}`,
    ),
  );
}

/** A node of Chromium's own accessibility tree */
export interface AxNode {
  role: string;
  name: string;
  ignored: boolean;
  /** Its properties: `expanded`, `focusable`, `live`, … */
  properties: Record<string, unknown>;
}

/**
 * Chromium's accessibility node of an element, with state the DOM does not
 * carry (`expanded` of a `popovertarget` button). Chromium only.
 */
export async function axNode(locator: Locator): Promise<AxNode> {
  const page = locator.page();
  const marker = `ax-${Math.random().toString(36).slice(2)}`;
  await locator.evaluate(
    (el, marker) => el.setAttribute('data-ax', marker),
    marker,
  );

  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send('Accessibility.enable');
    const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
    const { nodeId } = await cdp.send('DOM.querySelector', {
      nodeId: root.nodeId,
      selector: `[data-ax="${marker}"]`,
    });
    const { nodes } = await cdp.send('Accessibility.getPartialAXTree', {
      nodeId,
      fetchRelatives: false,
    });
    const node = nodes[0]!;

    return {
      role: String(node.role?.value ?? ''),
      name: String(node.name?.value ?? ''),
      ignored: node.ignored,
      properties: Object.fromEntries(
        (node.properties ?? []).map((p) => [p.name, p.value.value]),
      ),
    };
  } finally {
    await cdp.detach();
    await locator.evaluate((el) => el.removeAttribute('data-ax'));
  }
}

/** One element that breaks one axe rule */
export interface AxeViolation {
  rule: string;
  /** The CSS path axe gives the element */
  target: string;
  impact: string;
  /** What is wrong, with the measured values for color-contrast */
  summary: string;
}

const axeSource = () =>
  readFileSync(
    createRequire(import.meta.url).resolve('axe-core/axe.min.js'),
    'utf8',
  );

/**
 * Runs axe-core with its default rules, color-contrast included, and
 * `target-size` (WCAG 2.5.8), which axe leaves off: one entry per element and
 * rule. A target under 24px passes when a 24px circle on its centre touches
 * no other target.
 */
export async function runAxe(
  page: Page,
  { exclude = [] as string[] } = {},
): Promise<AxeViolation[]> {
  await page.addScriptTag({ content: axeSource() });

  return page.evaluate(async (exclude) => {
    const { axe } = window as unknown as {
      axe: { run: (context: unknown, options: unknown) => Promise<AxeResults> };
    };
    const results = await axe.run(
      { exclude: exclude.map((selector) => [selector]) },
      {
        resultTypes: ['violations'],
        rules: { 'target-size': { enabled: true } },
      },
    );

    return results.violations.flatMap((violation) =>
      violation.nodes.map((node) => ({
        rule: violation.id,
        target: node.target.join(' '),
        impact: violation.impact ?? '',
        summary: node.any[0]?.message ?? node.failureSummary ?? '',
      })),
    );
  }, exclude);
}

/** How far the page scrolls sideways, in px: 0 when it fits its viewport. */
export function sideScroll(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
}

/**
 * What covers the focused element, or null while any part of it shows
 * (WCAG 2.4.11): no point of its box, or of its label's, is the top element
 * there. It needs no list of sticky parts: a header, a sidebar, a toast and a
 * dialog's own footer are found alike, but not a cover with
 * `pointer-events: none`, which `elementFromPoint()` passes over. Null too
 * when nothing has focus, or when the cover is gone within a second (a popup
 * closing as focus leaves it).
 */
export function focusObscuredBy(page: Page): Promise<string | null> {
  return page.evaluate(async () => {
    let el = document.activeElement;
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
    if (!el || el === document.body) return null;

    const topAt = (x: number, y: number) => {
      let hit = document.elementFromPoint(x, y);
      for (;;) {
        const inner = hit?.shadowRoot?.elementFromPoint(x, y);
        if (!inner || inner === hit) return hit;
        hit = inner;
      }
    };
    const boxes = [el, ...((el as HTMLInputElement).labels ?? [])] as (
      HTMLElement | SVGElement
    )[];

    const cover = () => {
      let found = 'outside the viewport';

      for (const box of boxes) {
        // elementFromPoint() passes over an element without pointer events
        const untouchable = getComputedStyle(box).pointerEvents === 'none';
        const inline = box.style.getPropertyValue('pointer-events');
        const priority = box.style.getPropertyPriority('pointer-events');
        if (untouchable) {
          box.style.setProperty('pointer-events', 'auto', 'important');
        }

        try {
          const lineRects = box.getClientRects();
          for (const rect of lineRects) {
            const left = Math.max(rect.left, 0);
            const right = Math.min(rect.right, window.innerWidth);
            const top = Math.max(rect.top, 0);
            const bottom = Math.min(rect.bottom, window.innerHeight);
            if (right <= left || bottom <= top) continue;

            for (const fx of [0.1, 0.5, 0.9]) {
              for (const fy of [0.1, 0.5, 0.9]) {
                const hit = topAt(
                  left + (right - left) * fx,
                  top + (bottom - top) * fy,
                );
                if (!hit) continue;
                if (box.contains(hit)) return null;
                found = `${hit.tagName.toLowerCase()}${hit.id ? `#${hit.id}` : ''}`;
              }
            }
          }
        } finally {
          if (untouchable) {
            box.style.setProperty('pointer-events', inline, priority);
          }
        }
      }

      return found;
    };

    if (!cover()) return null;
    // A skip link or a popup sliding in or out (a leave starts a frame later) is
    // measured where it ends; a paused animation (a toast's timer under focus) never ends
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    await Promise.race([
      Promise.allSettled(
        document
          .getAnimations()
          .filter(
            (a) =>
              a.playState === 'running' &&
              a.effect?.getComputedTiming().endTime !== Infinity,
          )
          .map((a) => a.finished),
      ),
      new Promise((resolve) => setTimeout(resolve, 1000)),
    ]);

    // A popup that closes as focus leaves it can go later than that on a busy
    // machine (DatePicker's calendar); only a cover that stays for 1s counts
    const deadline = performance.now() + 1000;
    let found = cover();
    while (found && performance.now() < deadline) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      found = cover();
    }
    return found;
  });
}

/**
 * Sets the four text spacing values of WCAG 1.4.12 on every element, as a
 * user's stylesheet would; `false` takes them off again.
 */
export async function setTextSpacing(page: Page, on = true) {
  await page.evaluate((on) => {
    const id = 'wcag-text-spacing';
    document.getElementById(id)?.remove();
    if (!on) return;
    const style = document.createElement('style');
    style.id = id;
    style.textContent =
      '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-block-end: 2em !important; }';
    document.head.append(style);
  }, on);
}

/**
 * The text a change cuts off (WCAG 1.4.12 with `setTextSpacing`, 1.4.4 with a
 * viewport of half the size): each element that clips its content
 * (`overflow` `hidden` or `clip`, as in the ACT rule "Zoomed text node is not
 * clipped with CSS overflow"; one that scrolls loses nothing) and whose text
 * does not fit after `change`. What was cut off before it, by design, such as
 * an ellipsis, is left out.
 */
export async function cutOffAfter(
  page: Page,
  change: () => Promise<unknown>,
): Promise<string[]> {
  const measure = (before: boolean) =>
    page.evaluate(async (before) => {
      // A layout that follows the viewport in script has two frames to do so
      for (let frame = 0; frame < 2; frame++) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }

      const w = window as unknown as { cutOffBefore?: WeakSet<Element> };
      if (before) w.cutOffBefore = new WeakSet();
      const cutOffBefore = w.cutOffBefore!;
      const clips = (value: string) => value === 'hidden' || value === 'clip';
      const found: string[] = [];

      for (const el of document.body.querySelectorAll<HTMLElement>('*')) {
        if (!(el instanceof HTMLElement)) continue;
        const style = getComputedStyle(el);
        const cutOff =
          (clips(style.overflowX) && el.scrollWidth > el.clientWidth + 1) ||
          (clips(style.overflowY) && el.scrollHeight > el.clientHeight + 1);
        if (!cutOff) continue;
        // Text for a screen reader only is 1px on purpose
        if (el.clientWidth <= 1 || el.clientHeight <= 1) continue;
        if (!el.checkVisibility({ visibilityProperty: true })) continue;
        if (el.closest('[aria-hidden="true"]')) continue;
        const text = el.innerText?.replace(/\s+/g, ' ').trim();
        if (!text) continue;

        if (before) cutOffBefore.add(el);
        else if (!cutOffBefore.has(el)) {
          found.push(`${el.tagName.toLowerCase()} "${text.slice(0, 50)}"`);
        }
      }

      return found;
    }, before);

  await measure(true);
  await change();
  return measure(false);
}

/** Two tokens and the ratio they must reach */
export interface ContrastPair {
  fg: string;
  bg: string;
  min: 4.5 | 3;
}

export interface ContrastResult extends ContrastPair {
  mode: string;
  /** Rounded down to two decimals; 0 when a token is not declared */
  ratio: number;
  /** A token that the file does not declare in this mode */
  missing?: string;
}

/** The token pairs every Cardan palette must meet (WCAG 2.2 AA), from the tokens `mainCss` declares. */
export function contrastPairs(mainCss: string): ContrastPair[] {
  const declared = (pattern: RegExp) => [
    ...new Set([...mainCss.matchAll(pattern)].map((match) => match[1]!)),
  ];
  const tintedColors = declared(/--color-([a-z]+)-text\s*:/g).filter(
    (x) => x !== 'grey',
  );
  const graphics = declared(/--color-([a-z]+)-graphic\s*:/g);
  const surfaces = ['--color-bg', '--color-card-bg', '--color-white'];
  const pairs: ContrastPair[] = [];

  for (const x of tintedColors) {
    const text = `--color-${x}-text`;
    if (mainCss.includes(`--color-${x}-bg:`)) {
      pairs.push({ fg: text, bg: `--color-${x}-bg`, min: 4.5 });
      pairs.push({ fg: '--color-text', bg: `--color-${x}-bg`, min: 4.5 });
    }
    for (const bg of surfaces) pairs.push({ fg: text, bg, min: 4.5 });
    pairs.push({ fg: '--color-white', bg: text, min: 4.5 });
  }

  for (const fg of ['--color-text', '--color-grey-text']) {
    for (const bg of [
      '--color-bg',
      '--color-card-bg',
      '--color-dialog-bg',
      '--color-input-bg',
      '--color-grey-bg',
      '--color-grey-light',
    ]) {
      pairs.push({ fg, bg, min: 4.5 });
    }
  }

  for (const bg of ['--color-accent', '--color-accent-hover']) {
    pairs.push({ fg: '--color-on-accent', bg, min: 4.5 });
  }

  for (const x of graphics) {
    const graphic = `--color-${x}-graphic`;
    for (const bg of surfaces) pairs.push({ fg: graphic, bg, min: 3 });
    if (['accent', 'green', 'orange', 'red'].includes(x)) {
      pairs.push({ fg: graphic, bg: '--color-grey-light', min: 3 });
    }
  }

  for (const bg of ['--color-bg', '--color-card-bg']) {
    pairs.push({ fg: '--focus-color', bg, min: 3 });
    pairs.push({ fg: '--color-accent-text-hover', bg, min: 4.5 });
    pairs.push({ fg: '--color-green', bg, min: 3 });
    pairs.push({ fg: '--color-black', bg, min: 3 });
  }

  pairs.push({ fg: '--color-text', bg: '--color-ghost-hover-bg', min: 4.5 });
  pairs.push({ fg: '--color-text', bg: '--color-secondary', min: 4.5 });
  pairs.push({ fg: '--color-white', bg: '--color-green', min: 4.5 });
  pairs.push({ fg: '--color-red', bg: '--color-input-bg', min: 3 });

  return pairs;
}

/**
 * The `--color-*` tokens that are in no pair of `contrastPairs()` on purpose:
 * no text or meaningful graphic sits on them, or they are no color.
 */
export const contrastExceptions = [
  // Translucent overlays, measured only against what they cover
  '--color-backdrop',
  '--color-semi-transparent',
  '--color-transparent',
  // Categorical solids; the layer paints only Toast's timer bar with them
  '--color-blue',
  '--color-orange',
  '--color-pink',
  '--color-purple',
  '--color-yellow',
  // A keyword for `color-scheme`, no color
  '--color-scheme',
];

/** The `--color-*` tokens `mainCss` declares that are in no pair and not in `exceptions`. */
export function unpairedTokens(
  mainCss: string,
  {
    pairs = contrastPairs(mainCss),
    exceptions = contrastExceptions,
  }: { pairs?: ContrastPair[]; exceptions?: string[] } = {},
): string[] {
  const paired = new Set([
    ...pairs.flatMap(({ fg, bg }) => [fg, bg]),
    ...exceptions,
  ]);
  const declared = [...mainCss.matchAll(/(--color-[a-z0-9-]+)\s*:/g)].map(
    (match) => match[1]!,
  );
  return [...new Set(declared)].filter((token) => !paired.has(token)).sort();
}

function srgbToLinear(channel: number) {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance([r, g, b]: number[]) {
  return (
    0.2126 * srgbToLinear(r!) +
    0.7152 * srgbToLinear(g!) +
    0.0722 * srgbToLinear(b!)
  );
}

export function contrastRatio(a: number[], b: number[]) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
}

/**
 * The contrast of the first drawn line of `lines` (an `hr`) with the first
 * opaque background behind it: its top border, or its background without one.
 * Under `emulateMedia({ forcedColors: 'active' })` it shows whether forced
 * colors still draw the line.
 */
export function lineContrast(lines: Locator): Promise<number> {
  return lines
    .evaluateAll((all) => {
      const line = all.find((el) => el.getBoundingClientRect().height > 0);
      if (!line) throw new Error('lineContrast: no drawn line');
      const rgb = (color: string) =>
        color
          .match(/[\d.]+/g)!
          .slice(0, 3)
          .map(Number);
      const opaque = (color: string) =>
        !/rgba\(.*,\s*0\)$|transparent/.test(color);
      const style = getComputedStyle(line);
      const color =
        parseFloat(style.borderTopWidth) > 0
          ? style.borderTopColor
          : style.backgroundColor;
      let background = 'rgb(255, 255, 255)';
      for (let n = line.parentElement; n; n = n.parentElement) {
        const own = getComputedStyle(n).backgroundColor;
        if (opaque(own)) {
          background = own;
          break;
        }
      }
      return [rgb(color), rgb(background)];
    })
    .then(([line, background]) => contrastRatio(line!, background!));
}

/**
 * The contrast of a focused element's outline with the first opaque background
 * behind it, as painted: the outline's alpha and every ancestor's opacity count
 */
export function focusRingContrast(locator: Locator): Promise<number> {
  return locator
    .evaluate((el) => {
      const ctx = document
        .createElement('canvas')
        .getContext('2d', { willReadFrequently: true })!;
      const composite = (...layers: [string, number][]) => {
        ctx.clearRect(0, 0, 1, 1);
        for (const [color, alpha] of layers) {
          ctx.globalAlpha = alpha;
          ctx.fillStyle = color;
          ctx.fillRect(0, 0, 1, 1);
        }
        return [...ctx.getImageData(0, 0, 1, 1).data];
      };

      let opacity = 1;
      for (let n: Element | null = el; n; n = n.parentElement) {
        opacity *= Number(getComputedStyle(n).opacity);
      }
      let background = '#fff';
      for (let n = el.parentElement; n; n = n.parentElement) {
        const color = getComputedStyle(n).backgroundColor;
        if (composite([color, 1])[3] === 255) {
          background = color;
          break;
        }
      }
      const ring = composite(
        [background, 1],
        [getComputedStyle(el).outlineColor, opacity],
      );
      return [ring.slice(0, 3), composite([background, 1]).slice(0, 3)];
    })
    .then(([ring, background]) => contrastRatio(ring!, background!));
}

/**
 * The contrast of each pair of the `mainCss` text per mode class, as the browser
 * paints it (`color-mix()`, transparency over its background). Filter on `ratio < min`.
 */
export async function checkContrast(
  page: Page,
  {
    mainCss,
    modes = ['light-mode', 'dark-mode'],
    pairs = contrastPairs(mainCss),
  }: { mainCss: string; modes?: string[]; pairs?: ContrastPair[] },
): Promise<ContrastResult[]> {
  await page.setContent(
    '<!doctype html><html><head></head><body></body></html>',
  );
  await page.addStyleTag({ content: mainCss });

  const results: ContrastResult[] = [];

  for (const mode of modes) {
    const painted = await page.evaluate(
      ({ mode, pairs }) => {
        document.documentElement.className = mode;
        const probe = document.createElement('div');
        document.body.append(probe);
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1;
        const ctx = canvas.getContext('2d', { willReadFrequently: true })!;

        function resolve(token: string) {
          if (!getComputedStyle(probe).getPropertyValue(token).trim()) {
            return null;
          }
          probe.style.setProperty('color', `var(${token})`);
          return getComputedStyle(probe).color;
        }

        function paint(...colors: string[]) {
          ctx.clearRect(0, 0, 1, 1);
          for (const color of ['#fff', ...colors]) {
            ctx.fillStyle = color;
            ctx.fillRect(0, 0, 1, 1);
          }
          return [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)];
        }

        const out = pairs.map(({ fg, bg }) => {
          const fgColor = resolve(fg);
          const bgColor = resolve(bg);
          if (!fgColor || !bgColor) {
            return { missing: !fgColor ? fg : bg };
          }
          return { fg: paint(bgColor, fgColor), bg: paint(bgColor) };
        });
        probe.remove();
        return out;
      },
      { mode, pairs },
    );

    pairs.forEach((pair, i) => {
      const colors = painted[i]!;
      results.push({
        ...pair,
        mode,
        ...('missing' in colors
          ? { ratio: 0, missing: colors.missing }
          : {
              ratio:
                Math.floor(contrastRatio(colors.fg!, colors.bg!) * 100) / 100,
            }),
      });
    });
  }

  return results;
}

/** `mode fg on bg` of a result, for known-failure lists */
export const contrastKey = (r: ContrastResult) =>
  `${r.mode} ${r.fg} on ${r.bg}`;

/** The login page that leads back to `redirect`, in `locale`, however the query is encoded */
export const loginPage = (redirect: string, locale: string) => (url: URL) =>
  url.pathname === '/login' &&
  url.searchParams.get('redirect') === redirect &&
  url.searchParams.get('locale') === locale &&
  url.searchParams.size === 2;
