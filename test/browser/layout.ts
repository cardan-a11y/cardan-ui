/**
 * The look of a page, for the projects too:
 * `import { layoutFaults, captureLook } from '../cardan-ui/test/browser/layout'`
 *
 * `layoutFaults()` finds what a user would call broken, whatever the design:
 * a test fails on it. `captureLook()` stores a screenshot and what was
 * measured, which look.mjs compares before and after a release in a report a
 * human reads: a size, a distance or a colour is a design choice and fails
 * nothing.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Page } from '@playwright/test';

export interface LayoutOptions {
  /** A selector: the text and boxes inside what it matches are left out */
  ignore?: string;
}

/**
 * The layout faults of the page as it is now, each as a line of text, empty
 * when there are none:
 *
 * - `overlap`: two texts lie over each other with nothing painted between
 *   them (a layer with a background of its own, such as a sticky header or a
 *   popup, covers on purpose).
 * - `cut off`: text runs past a box that clips it, without an ellipsis or a
 *   line clamp; one that scrolls loses nothing.
 * - `no space`: text touches an edge of the surface it stands on (a
 *   background or a border), as a card whose padding is gone.
 * - `touching`: two rounded boxes beside or under each other with no gap, as
 *   two cards or buttons whose gap is gone; a joined group has square
 *   corners where its parts meet.
 */
export function layoutFaults(
  page: Page,
  { ignore }: LayoutOptions = {},
): Promise<string[]> {
  return page.evaluate(async (ignore) => {
    for (let frame = 0; frame < 2; frame++) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }

    interface Line {
      el: HTMLElement;
      node: Text;
      left: number;
      top: number;
      right: number;
      bottom: number;
    }

    const styles = new WeakMap<Element, CSSStyleDeclaration>();
    const styleOf = (el: Element) => {
      let style = styles.get(el);
      if (!style) styles.set(el, (style = getComputedStyle(el)));
      return style;
    };
    const px = (value: string) => Number.parseFloat(value) || 0;
    const alpha = (color: string) => {
      if (color === 'transparent') return 0;
      const slash = color.match(/\/\s*([\d.]+)(%?)\s*\)$/);
      if (slash) return Number(slash[1]) / (slash[2] ? 100 : 1);
      const rgba = color.match(/^rgba\(.+,\s*([\d.]+)\)$/);
      return rgba ? Number(rgba[1]) : 1;
    };
    const painted = (el: Element) => {
      const style = styleOf(el);
      return (
        alpha(style.backgroundColor) > 0 || style.backgroundImage !== 'none'
      );
    };
    const clips = (value: string) => value === 'hidden' || value === 'clip';
    const scrolls = (value: string) => value === 'auto' || value === 'scroll';
    const name = (el: Element) => {
      const first = el.classList[0];
      return `${el.tagName.toLowerCase()}${first ? `.${first}` : ''}`;
    };
    const quote = (text: string) => {
      const short = text.replace(/\s+/g, ' ').trim();
      return `"${short.length > 40 ? `${short.slice(0, 40)}…` : short}"`;
    };

    /** Shown to a screen reader only: inside a box of 1px that clips */
    const clippedAway = new WeakMap<Element, boolean>();
    const isClippedAway = (el: Element): boolean => {
      const known = clippedAway.get(el);
      if (known !== undefined) return known;
      const style = styleOf(el);
      const box = el.getBoundingClientRect();
      const away =
        ((box.width <= 1 || box.height <= 1) &&
          (style.overflowX !== 'visible' || style.clipPath !== 'none')) ||
        (el.parentElement ? isClippedAway(el.parentElement) : false);
      clippedAway.set(el, away);
      return away;
    };

    const skipped = (el: HTMLElement) =>
      !!el.closest('script, style, noscript, template, select, textarea') ||
      (!!ignore && !!el.closest(ignore)) ||
      !el.checkVisibility({
        visibilityProperty: true,
        opacityProperty: true,
      }) ||
      isClippedAway(el);

    const lines: Line[] = [];
    const range = document.createRange();
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
    );
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node as Text;
      const el = text.parentElement;
      if (!text.data.trim() || !el || skipped(el)) continue;
      range.selectNodeContents(text);
      for (const rect of range.getClientRects()) {
        if (rect.width <= 1 || rect.height <= 1) continue;
        lines.push({
          el,
          node: text,
          left: rect.left + scrollX,
          top: rect.top + scrollY,
          right: rect.right + scrollX,
          bottom: rect.bottom + scrollY,
        });
      }
    }

    const found = new Set<string>();

    // Cut off; a line outside its clip is not on the page for the checks after this one
    const clipped = new Set<Line>();
    for (const line of lines) {
      let checkX = true;
      let checkY = true;
      let el: HTMLElement | null = line.el;
      let ellipsis = false;
      while (el && el !== document.documentElement && (checkX || checkY)) {
        const style = styleOf(el);
        if (style.textOverflow === 'ellipsis') ellipsis = true;
        if (el !== line.el || style.display !== 'inline') {
          const clamp = style.getPropertyValue('-webkit-line-clamp');
          const box = el.getBoundingClientRect();
          const left = box.left + scrollX + px(style.borderLeftWidth);
          const right = box.right + scrollX - px(style.borderRightWidth);
          const top = box.top + scrollY + px(style.borderTopWidth);
          const bottom = box.bottom + scrollY - px(style.borderBottomWidth);
          const outX =
            checkX &&
            clips(style.overflowX) &&
            (line.left < left - 2 || line.right > right + 2);
          const outY =
            checkY &&
            clips(style.overflowY) &&
            (line.top < top - 2 || line.bottom > bottom + 2);
          if (outX || outY) clipped.add(line);
          const cutX = outX && !ellipsis;
          const cutY = outY && (!clamp || clamp === 'none');
          if (cutX || cutY) {
            found.add(
              `cut off: ${name(line.el)} ${quote(line.node.data)} by ${name(el)}`,
            );
            break;
          }
          if (scrolls(style.overflowX)) checkX = false;
          if (scrolls(style.overflowY)) checkY = false;
        }
        if (style.position === 'fixed') break;
        if (style.position === 'absolute') {
          // Clipped only from its containing block up
          let block: HTMLElement | null = el.parentElement;
          while (
            block &&
            styleOf(block).position === 'static' &&
            styleOf(block).transform === 'none'
          )
            block = block.parentElement;
          el = block;
          continue;
        }
        el = el.parentElement;
      }
    }

    const shown = lines.filter((line) => !clipped.has(line));

    // Overlap: at least half a line high and 4px wide, so the content areas of
    // two tight lines, which share a few pixels, are not one
    const chainTo = (el: Element, stop: Element | null) => {
      const chain: Element[] = [];
      for (
        let at: Element | null = el;
        at && at !== stop;
        at = at.parentElement
      )
        chain.push(at);
      return chain;
    };
    const commonAncestor = (a: Element, b: Element) => {
      let at: Element | null = a;
      while (at && !at.contains(b)) at = at.parentElement;
      return at;
    };
    const sorted = [...shown].sort((a, b) => a.top - b.top);
    const seenPairs = new Set<string>();
    const ids = new WeakMap<Element, number>();
    let nextId = 0;
    const idOf = (el: Element) => {
      if (!ids.has(el)) ids.set(el, nextId++);
      return ids.get(el)!;
    };
    for (let i = 0; i < sorted.length; i++) {
      const a = sorted[i]!;
      for (let j = i + 1; j < sorted.length; j++) {
        const b = sorted[j]!;
        if (b.top >= a.bottom) break;
        if (a.node === b.node) continue;
        if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el))
          continue;
        const width = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const height = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        const lineHeight = Math.min(a.bottom - a.top, b.bottom - b.top);
        if (width < 4 || height < lineHeight / 2) continue;
        const pair = [idOf(a.el), idOf(b.el)].sort().join('-');
        if (seenPairs.has(pair)) continue;
        seenPairs.add(pair);

        const x = Math.max(a.left, b.left) + width / 2;
        const y = Math.max(a.top, b.top) + height / 2;
        scrollTo(0, Math.max(0, y - innerHeight / 2));
        const hit = document.elementFromPoint(x - scrollX, y - scrollY);
        const top =
          hit && a.el.contains(hit) ? a : hit && b.el.contains(hit) ? b : null;
        // Something else lies over both
        if (!top) continue;
        const chain = chainTo(top.el, commonAncestor(a.el, b.el));
        const layered = chain.some((el) =>
          ['absolute', 'fixed', 'sticky'].includes(styleOf(el).position),
        );
        if (layered && chain.some(painted)) continue;
        found.add(
          `overlap: ${name(a.el)} ${quote(a.node.data)} and ${name(b.el)} ${quote(b.node.data)}`,
        );
      }
    }
    scrollTo(0, 0);

    // No space: the nearest block that paints a background or a border
    const behind = (el: Element) => {
      for (let at = el.parentElement; at; at = at.parentElement)
        if (alpha(styleOf(at).backgroundColor) > 0)
          return styleOf(at).backgroundColor;
      return 'none';
    };
    const noSpace = new Set<Element>();
    for (const line of shown) {
      let surface: HTMLElement | null = line.el;
      let edges = { left: false, right: false, top: false, bottom: false };
      let boxedX = false;
      let boxedY = false;
      for (
        ;
        surface && surface !== document.body;
        surface = surface.parentElement
      ) {
        const style = styleOf(surface);
        if (style.display === 'inline' || style.display === 'contents')
          continue;
        // A colour only: a background image may be the line under a link
        const filled =
          alpha(style.backgroundColor) > 0 &&
          style.backgroundColor !== behind(surface);
        const border = (side: 'Left' | 'Right' | 'Top' | 'Bottom') =>
          px(style[`border${side}Width`]) > 0 &&
          alpha(style[`border${side}Color`]) > 0;
        edges = {
          left: filled || border('Left'),
          right: filled || border('Right'),
          top: filled || border('Top'),
          bottom: filled || border('Bottom'),
        };
        if (Object.values(edges).some(Boolean)) break;
        // Text in a box that scrolls or clips inside the surface is that box's to place
        if (style.overflowX !== 'visible') boxedX = true;
        if (style.overflowY !== 'visible') boxedY = true;
      }
      if (!surface || surface === document.body || noSpace.has(surface))
        continue;
      if (
        surface.matches(
          'input, button, select, textarea, td, th, mark, code, kbd',
        )
      )
        continue;

      const style = styleOf(surface);
      const box = surface.getBoundingClientRect();
      const inset = {
        left: line.left - (box.left + scrollX + px(style.borderLeftWidth)),
        right: box.right + scrollX - px(style.borderRightWidth) - line.right,
        top: line.top - (box.top + scrollY + px(style.borderTopWidth)),
        bottom:
          box.bottom + scrollY - px(style.borderBottomWidth) - line.bottom,
      };
      // A surface that scrolls shows its text edge to edge while it does
      const wide = !scrolls(style.overflowX);
      // A chip is as high as its line: only a box of several lines has room above and below
      const tall =
        !scrolls(style.overflowY) &&
        box.height > (line.bottom - line.top) * 2.5;
      const sides = (['left', 'right', 'top', 'bottom'] as const).filter(
        (side) =>
          edges[side] &&
          inset[side] < 1 &&
          (side === 'left' || side === 'right'
            ? wide && !boxedX
            : tall && !boxedY),
      );
      if (!sides.length) continue;
      noSpace.add(surface);
      found.add(
        `no space: ${quote(line.node.data)} touches the ${sides.join(' and ')} edge of ${name(surface)}`,
      );
    }

    // Touching: neighbours in one parent, both a box of their own, rounded where they meet
    const radius = (el: Element, corner: string) =>
      px(styleOf(el).getPropertyValue(`border-${corner}-radius`));
    const isBox = (el: Element) => {
      const style = styleOf(el);
      if (style.display === 'inline' || style.display === 'contents')
        return false;
      return (
        style.backgroundImage !== 'none' ||
        (alpha(style.backgroundColor) > 0 &&
          style.backgroundColor !== behind(el)) ||
        (['Left', 'Right', 'Top', 'Bottom'] as const).every(
          (side) =>
            px(style[`border${side}Width`]) > 0 &&
            alpha(style[`border${side}Color`]) > 0,
        )
      );
    };
    for (const parent of [
      document.body,
      ...document.body.querySelectorAll<HTMLElement>('*'),
    ]) {
      if (parent.children.length < 2) continue;
      const boxes = [...parent.children].filter(
        (el): el is HTMLElement =>
          el instanceof HTMLElement &&
          !skipped(el) &&
          !['absolute', 'fixed'].includes(styleOf(el).position) &&
          isBox(el),
      );
      for (let i = 0; i + 1 < boxes.length; i++) {
        const [a, b] = [boxes[i]!, boxes[i + 1]!];
        const [ra, rb] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
        if (ra.width < 8 || ra.height < 8 || rb.width < 8 || rb.height < 8)
          continue;
        const shared = (from: number, to: number, from2: number, to2: number) =>
          Math.min(to, to2) - Math.max(from, from2) >
          Math.min(to - from, to2 - from2) / 2;
        const meets = (gap: number) => gap > -0.5 && gap < 1;
        const beside =
          shared(ra.top, ra.bottom, rb.top, rb.bottom) &&
          meets(rb.left - ra.right) &&
          radius(a, 'top-right') > 0 &&
          radius(a, 'bottom-right') > 0 &&
          radius(b, 'top-left') > 0 &&
          radius(b, 'bottom-left') > 0;
        const under =
          shared(ra.left, ra.right, rb.left, rb.right) &&
          meets(rb.top - ra.bottom) &&
          radius(a, 'bottom-left') > 0 &&
          radius(a, 'bottom-right') > 0 &&
          radius(b, 'top-left') > 0 &&
          radius(b, 'top-right') > 0;
        if (beside || under)
          found.add(
            `touching: ${name(a)} ${quote(a.innerText ?? '')} and ${name(b)} ${quote(b.innerText ?? '')}, ${beside ? 'side by side' : 'one under the other'}`,
          );
      }
    }

    return [...found].sort();
  }, ignore);
}

/** A text, field, image or icon of the page and where it is, in px from the page's top left */
export interface LookItem {
  /** What a user reads there: the text, `[field] <label>`, `[image] <alt>` or `[icon]` */
  text: string;
  tag: string;
  rect: [left: number, top: number, width: number, height: number];
  fontSize?: number;
  fontWeight?: string;
  color?: string;
  /** The link, button or label it is in */
  control?: { tag: string; width: number; height: number };
  /** The background it stands on and how far it is from that surface's left and top edge; `first` on the surface's first item */
  surface?: { background: string; left: number; top: number; first?: true };
}

export interface Look {
  width: number;
  height: number;
  items: LookItem[];
  faults: string[];
}

/** What look.mjs compares: every text, field, image and icon of the page, in document order */
export async function lookOf(
  page: Page,
  options: LayoutOptions = {},
): Promise<Look> {
  const faults = await layoutFaults(page, options);
  const measured = await page.evaluate((ignore) => {
    const px = (value: string) => Number.parseFloat(value) || 0;
    const round = (value: number) => Math.round(value * 10) / 10;
    const transparent = (color: string) =>
      color === 'transparent' || /,\s*0\)$|\/\s*0%?\)$/.test(color);
    const skipped = (el: Element) =>
      !!el.closest('script, style, noscript, template, option') ||
      (!!ignore && !!el.closest(ignore)) ||
      !(el as HTMLElement).checkVisibility?.({
        visibilityProperty: true,
        opacityProperty: true,
      });

    const surfaces = new WeakSet<Element>();
    const describe = (el: Element, text: string, rect: DOMRect) => {
      const style = getComputedStyle(el);
      const control = el.closest('a, button, label, summary, [role="tab"]');
      let surface: Element | null = el;
      while (surface && transparent(getComputedStyle(surface).backgroundColor))
        surface = surface.parentElement;
      const controlBox = control?.getBoundingClientRect();
      const surfaceBox = surface?.getBoundingClientRect();
      const first = !!surface && !surfaces.has(surface);
      if (surface) surfaces.add(surface);
      return {
        text,
        tag: el.tagName.toLowerCase(),
        rect: [
          round(rect.left + scrollX),
          round(rect.top + scrollY),
          round(rect.width),
          round(rect.height),
        ] as [number, number, number, number],
        fontSize: round(px(style.fontSize)),
        fontWeight: style.fontWeight,
        color: style.color,
        ...(control && controlBox
          ? {
              control: {
                tag: control.tagName.toLowerCase(),
                width: round(controlBox.width),
                height: round(controlBox.height),
              },
            }
          : {}),
        ...(surface && surfaceBox
          ? {
              surface: {
                background: getComputedStyle(surface).backgroundColor,
                left: round(rect.left - surfaceBox.left),
                top: round(rect.top - surfaceBox.top),
                ...(first ? { first: true as const } : {}),
              },
            }
          : {}),
      };
    };

    const items: ReturnType<typeof describe>[] = [];
    const range = document.createRange();
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    );
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node instanceof Text) {
        const el = node.parentElement;
        const text = node.data.replace(/\s+/g, ' ').trim();
        if (!text || !el || el.closest('select, textarea, svg') || skipped(el))
          continue;
        range.selectNodeContents(node);
        const rect = range.getBoundingClientRect();
        // 1px: for a screen reader only
        if (rect.width <= 1 || rect.height <= 1) continue;
        items.push(describe(el, text.slice(0, 80), rect));
        continue;
      }
      const el = node as Element;
      const field = el.matches('input:not([type="hidden"]), select, textarea');
      const image = el.matches('img');
      const icon =
        el.matches('svg, .iconify') && !el.parentElement?.closest('svg');
      if ((!field && !image && !icon) || skipped(el)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 1 || rect.height <= 1) continue;
      const input = el as HTMLInputElement;
      const label = field
        ? `[field] ${(
            el.getAttribute('aria-label') ??
            input.labels?.[0]?.innerText ??
            input.placeholder ??
            input.name ??
            ''
          )
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 60)}`
        : image
          ? `[image] ${(el as HTMLImageElement).alt}`
          : '[icon]';
      items.push(describe(el, label, rect));
    }

    return {
      width: document.documentElement.clientWidth,
      height: document.documentElement.scrollHeight,
      items,
    };
  }, options.ignore);

  return { ...measured, faults };
}

/**
 * Stores the page as `<file>.png` (the whole page) and `<file>.json` (its
 * `lookOf()`), for look.mjs.
 */
export async function captureLook(
  page: Page,
  file: string,
  options: LayoutOptions = {},
) {
  mkdirSync(dirname(file), { recursive: true });
  await page.evaluate(() => {
    scrollTo(0, 0);
    return document.fonts.ready.then(() => undefined);
  });
  const look = await lookOf(page, options);
  await page.screenshot({
    path: `${file}.png`,
    fullPage: true,
    animations: 'disabled',
  });
  writeFileSync(`${file}.json`, JSON.stringify(look));
}
