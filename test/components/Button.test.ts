import { afterEach, describe, it, expect, vi } from 'vitest';
import { computed, h, nextTick } from 'vue';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { Button, Card, NuxtLink } from '#components';
import {
  accessibleName,
  description,
  expectFocused,
  expectNoViolations,
  roleOf,
} from '../a11y';
import { mountInForm } from '../form';
import { addRoutes, fakePopover } from '../dom';
import { expectConsole } from '../console';

addRoutes('/section', '/section/page', '/sect');

describe('Button', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('is a button named by its label, which does not submit a form', async () => {
    const wrapper = await mountSuspended(Button, {
      props: { label: 'Save' },
      attachTo: document.body,
    });

    const button = wrapper.get('button');
    expect(roleOf(button)).toBe('button');
    expect(accessibleName(button)).toBe('Save');
    expect(button.attributes('type')).toBe('button');

    await button.trigger('click');
    expect(wrapper.emitted('click')).toHaveLength(1);
    await expectNoViolations();
  });

  it('keeps its label as the name when it shows only its icon', async () => {
    const wrapper = await mountSuspended(Button, {
      props: {
        label: 'Close',
        icon: 'material-symbols:close-rounded',
        hideLabel: true,
      },
      attachTo: document.body,
    });

    expect(accessibleName(wrapper.get('button'))).toBe('Close');
    await expectNoViolations();
  });

  it('takes an aria-label as its name instead of the label', async () => {
    const wrapper = await mountSuspended(Button, {
      props: { label: 'Edit', ariaLabel: 'Edit the audit' },
      attachTo: document.body,
    });

    expect(accessibleName(wrapper.get('button'))).toBe('Edit the audit');
  });

  it('is disabled for real, without its title', async () => {
    const wrapper = await mountSuspended(Button, {
      props: { label: 'Save', title: 'Saves the draft', disabled: true },
      attachTo: document.body,
    });

    const button = wrapper.get('button');
    expect((button.element as HTMLButtonElement).disabled).toBe(true);
    expect(button.attributes('title')).toBeUndefined();

    await wrapper.setProps({ disabled: false });
    expect(button.attributes('title')).toBe('Saves the draft');
  });

  it('stays focusable while loading, but says so and ignores its click', async () => {
    const wrapper = await mountSuspended(Button, {
      props: { label: 'Save', loading: true, type: 'submit' },
      attachTo: document.body,
    });

    const button = wrapper.get('button');
    expect((button.element as HTMLButtonElement).disabled).toBe(false);
    expect(button.attributes('aria-disabled')).toBe('true');
    expect(button.attributes('aria-busy')).toBe('true');
    expect(accessibleName(button)).toContain('Save');

    // No event, and no submit of its form
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    button.element.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(wrapper.emitted('click')).toBeUndefined();

    await wrapper.setProps({ loading: false });
    expect(button.attributes('aria-disabled')).toBeUndefined();
    expect(button.attributes('aria-busy')).toBeUndefined();
    await button.trigger('click');
    expect(wrapper.emitted('click')).toHaveLength(1);
  });

  it('with aria-disabled is read as unavailable and stays focusable, and its click does nothing but tell the parent', async () => {
    const wrapper = await mountSuspended(Button, {
      props: { label: 'Send', ariaDisabled: true },
      attachTo: document.body,
    });

    const button = wrapper.get('button');
    expect((button.element as HTMLButtonElement).disabled).toBe(false);
    expect(button.attributes('aria-disabled')).toBe('true');
    expect(button.attributes('aria-busy')).toBeUndefined();
    expect(accessibleName(button)).toBe('Send');

    // Enter and Space reach a button as this click; test/browser/button.spec.ts
    // presses them. The click still emits, so a press can say why
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    button.element.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(wrapper.emitted('click')).toHaveLength(1);

    await wrapper.setProps({ ariaDisabled: false });
    expect(button.attributes('aria-disabled')).toBeUndefined();
    const enabledClick = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
    });
    button.element.dispatchEvent(enabledClick);
    expect(enabledClick.defaultPrevented).toBe(false);
    expect(wrapper.emitted('click')).toHaveLength(2);
    await expectNoViolations();
  });

  it('with disabled-tooltip-text stays focusable and describes itself with the text, which is not in its name', async () => {
    const wrapper = await mountSuspended(Button, {
      props: {
        label: 'Check now',
        disabled: true,
        disabledTooltipText: 'You can start one check a month.',
        ariaDescribedby: 'hint',
      },
      slots: { default: '<span id="hint" class="visuallyhidden">Hint.</span>' },
      attachTo: document.body,
    });

    const button = wrapper.get('button');
    expect((button.element as HTMLButtonElement).disabled).toBe(false);
    expect(button.attributes('aria-disabled')).toBe('true');
    expect(accessibleName(button)).toBe('Check now Hint.');
    expect(description(button)).toBe('Hint. You can start one check a month.');
    button.element.focus();
    expectFocused(button);

    // A disabled button stays silent on a press, also now that it takes one
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    button.element.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(wrapper.emitted('click')).toBeUndefined();
    await expectNoViolations();

    await wrapper.setProps({ disabled: false });
    expect(button.attributes('aria-disabled')).toBeUndefined();
    expect(description(button)).toBe('Hint.');
    await button.trigger('click');
    expect(wrapper.emitted('click')).toHaveLength(1);
  });

  it('with tooltip-text stays available, is described by the text and shows it on hover and on focus', async () => {
    const wrapper = await mountSuspended(Button, {
      props: { label: 'Bold', tooltipText: 'Ctrl+B' },
      attachTo: document.body,
    });
    const button = wrapper.get('button');
    const tooltip = fakePopover(
      wrapper.get('.button-tooltip').element as HTMLElement,
    );

    expect(accessibleName(button)).toBe('Bold');
    expect(description(button)).toBe('Ctrl+B');
    expect(button.attributes('aria-disabled')).toBeUndefined();
    expect((button.element as HTMLButtonElement).disabled).toBe(false);

    await button.trigger('mouseenter');
    expect(tooltip.isOpen()).toBe(true);
    await button.trigger('mouseleave');
    expect(tooltip.isOpen()).toBe(false);
    await button.trigger('focus');
    expect(tooltip.isOpen()).toBe(true);

    await button.trigger('click');
    expect(wrapper.emitted('click')).toHaveLength(1);

    await wrapper.setProps({ tooltipText: undefined });
    expect(description(button)).toBe('');
  });

  it('with tooltip-is-name shows the tooltip without reading it as the description', async () => {
    const wrapper = await mountSuspended(Button, {
      props: {
        label: 'Bold',
        hideLabel: true,
        tooltipText: 'Bold (Ctrl+B)',
        tooltipIsName: true,
      },
      attrs: { 'aria-keyshortcuts': 'Control+B' },
      attachTo: document.body,
    });
    const button = wrapper.get('button');
    const tooltip = fakePopover(
      wrapper.get('.button-tooltip').element as HTMLElement,
    );

    expect(accessibleName(button)).toBe('Bold');
    expect(description(button)).toBe('');
    expect(button.attributes('aria-keyshortcuts')).toBe('Control+B');

    await button.trigger('focus');
    expect(tooltip.isOpen()).toBe(true);
  });

  it('shows its tooltip on hover, on focus and on a press, and closes it on Escape, a blur, a press elsewhere and when the pointer leaves', async () => {
    const wrapper = await mountSuspended(Button, {
      props: {
        label: 'Check now',
        ariaDisabled: true,
        disabledTooltipText: 'You can start one check a month.',
      },
      attachTo: document.body,
    });
    const button = wrapper.get('button');
    const tooltip = fakePopover(
      wrapper.get('.button-tooltip').element as HTMLElement,
    );

    await button.trigger('mouseenter');
    expect(tooltip.isOpen()).toBe(true);
    await button.trigger('mouseleave');
    expect(tooltip.isOpen()).toBe(false);

    // Opened by hover, with the focus elsewhere: Escape still closes it
    await button.trigger('mouseenter');
    const elsewhere = new KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    });
    document.body.dispatchEvent(elsewhere);
    expect(tooltip.isOpen()).toBe(false);
    expect(elsewhere.defaultPrevented).toBe(true);

    await button.trigger('focus');
    expect(tooltip.isOpen()).toBe(true);
    // Escape closes the tooltip and stays with it; the next one is the page's
    const escape = new KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    });
    button.element.dispatchEvent(escape);
    expect(tooltip.isOpen()).toBe(false);
    expect(escape.defaultPrevented).toBe(true);
    const second = new KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    });
    button.element.dispatchEvent(second);
    expect(second.defaultPrevented).toBe(false);

    // With aria-disabled the press still emits, and shows the reason
    await button.trigger('click');
    expect(tooltip.isOpen()).toBe(true);
    expect(wrapper.emitted('click')).toHaveLength(1);
    await button.trigger('blur');
    expect(tooltip.isOpen()).toBe(false);

    await button.trigger('click');
    button.element.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(tooltip.isOpen()).toBe(true);
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(tooltip.isOpen()).toBe(false);
  });

  it('is a focusable link without href when disabled with a tooltip', async () => {
    const wrapper = await mountSuspended(Button, {
      props: {
        label: 'Results',
        to: '/buttons',
        disabled: true,
        disabledTooltipText: 'No check has finished yet.',
      },
      attachTo: document.body,
    });

    const link = wrapper.get('a');
    expect(link.attributes('href')).toBeUndefined();
    expect(link.attributes('tabindex')).toBe('0');
    expect(link.attributes('aria-disabled')).toBe('true');
    expect(accessibleName(link)).toBe('Results');
    expect(description(link)).toBe('No check has finished yet.');
    await expectNoViolations();
  });

  it('with aria-disabled does not submit its Form', async () => {
    const submitted: FormData[] = [];
    const wrapper = await mountInForm(
      () => [h(Button, { label: 'Send', type: 'submit', ariaDisabled: true })],
      { onSubmit: (data: FormData) => submitted.push(data) },
    );

    wrapper.get('button').element.click();
    await nextTick();
    expect(submitted).toHaveLength(0);
  });

  it('submits its Form without aria-disabled', async () => {
    const submitted: FormData[] = [];
    const wrapper = await mountInForm(
      () => [h(Button, { label: 'Send', type: 'submit' })],
      { onSubmit: (data: FormData) => submitted.push(data) },
    );

    wrapper.get('button').element.click();
    await nextTick();
    expect(submitted).toHaveLength(1);
  });

  it('is a link with to or href', async () => {
    const wrapper = await mountSuspended(Button, {
      props: { label: 'Buttons', to: '/buttons' },
      attachTo: document.body,
    });

    const link = wrapper.get('a');
    expect(roleOf(link)).toBe('link');
    expect(accessibleName(link)).toBe('Buttons');
    expect(link.attributes('href')).toBe('/buttons');
  });

  it('is a download link only with download set, not with download false', async () => {
    const file = await mountSuspended(Button, {
      props: { label: 'Report', to: '/report.pdf', download: true },
    });
    expect(file.get('a').attributes('download')).toBe('');

    const page = await mountSuspended(Button, {
      props: { label: 'Buttons', to: '/buttons', download: false },
    });
    expect(page.get('a').attributes()).not.toHaveProperty('download');
  });

  it('says in its name that a link opens in a new window', async () => {
    const wrapper = await mountSuspended(Button, {
      props: {
        label: 'Documentation',
        to: 'https://example.com/docs',
        target: '_blank',
      },
      attachTo: document.body,
    });

    const link = wrapper.get('a');
    expect(link.attributes('target')).toBe('_blank');
    expect(accessibleName(link)).toBe('Documentation (open in new window)');
    await expectNoViolations();

    // Also when an aria-label replaces the content
    await wrapper.setProps({ ariaLabel: 'The documentation' });
    expect(accessibleName(wrapper.get('a'))).toBe(
      'The documentation (open in new window)',
    );

    // A download opens no window
    await wrapper.setProps({ ariaLabel: undefined, download: true });
    expect(accessibleName(wrapper.get('a'))).toBe('Documentation');
  });

  it('opens a link to another origin in a new window by itself, unless its target says otherwise', async () => {
    const cases: [Record<string, unknown>, string | undefined][] = [
      [{ href: 'https://example.com/docs' }, '_blank'],
      [{ to: '//example.com/docs' }, '_blank'],
      [{ href: `${window.location.origin}/buttons` }, undefined],
      [{ to: '/buttons' }, undefined],
      [{ href: 'mailto:info@example.com' }, undefined],
      [{ href: 'https://example.com/docs', target: '_self' }, '_self'],
      [{ href: 'https://example.com/file.pdf', download: true }, undefined],
    ];

    for (const [props, target] of cases) {
      const wrapper = await mountSuspended(Button, {
        props: { label: 'Documentation', ...props },
        attachTo: document.body,
      });

      const link = wrapper.get('a');
      expect(link.attributes('target'), JSON.stringify(props)).toBe(target);
      expect(accessibleName(link)).toBe(
        target === '_blank'
          ? 'Documentation (open in new window)'
          : 'Documentation',
      );
      wrapper.unmount();
    }
  });

  // Does not prove the link is not followed: a NuxtLink in this environment
  // does not navigate on a click, loading or not. test/browser/button.spec.ts
  // does
  it('says a loading link is busy and ignores its click', async () => {
    const wrapper = await mountSuspended(Button, {
      props: { label: 'Buttons', to: '/buttons', loading: true },
      attachTo: document.body,
    });

    const link = wrapper.get('a');
    expect(roleOf(link)).toBe('link');
    expect(link.attributes('aria-disabled')).toBe('true');
    expect(link.attributes('aria-busy')).toBe('true');

    await link.trigger('click');
    expect(wrapper.emitted('click')).toBeUndefined();

    await wrapper.setProps({ loading: false });
    await wrapper.get('a').trigger('click');
    expect(wrapper.emitted('click')).toHaveLength(1);
  });

  // The link is not followed: test/browser/button.spec.ts
  it('keeps the href of an aria-disabled link, which says so and tells the parent of its click', async () => {
    const wrapper = await mountSuspended(Button, {
      props: { label: 'Buttons', to: '/buttons', ariaDisabled: true },
      attachTo: document.body,
    });

    const link = wrapper.get('a');
    expect(roleOf(link)).toBe('link');
    expect(link.attributes('href')).toBe('/buttons');
    expect(link.attributes('aria-disabled')).toBe('true');
    expect(link.attributes('aria-busy')).toBeUndefined();

    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.element.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(wrapper.emitted('click')).toHaveLength(1);

    // A middle-click opens no new tab
    const middle = new MouseEvent('auxclick', {
      button: 1,
      bubbles: true,
      cancelable: true,
    });
    link.element.dispatchEvent(middle);
    expect(middle.defaultPrevented).toBe(true);
  });

  it('is the current link on the pages under its path only with exact off', async () => {
    const wrapper = await mountSuspended(Button, {
      props: { label: 'Section', to: '/section' },
      route: '/section/page',
      attachTo: document.body,
    });
    expect(wrapper.get('a').attributes('aria-current')).toBeUndefined();

    await wrapper.setProps({ exact: false });
    expect(wrapper.get('a').attributes('aria-current')).toBe('true');
    await expectNoViolations();

    // Not a path that only starts with the same letters
    await wrapper.setProps({ to: '/sect' });
    expect(wrapper.get('a').attributes('aria-current')).toBeUndefined();
  });

  it('is styled as current under its parent route only with exact off', async () => {
    // The link state NuxtLink has on a child page of the link's route
    vi.spyOn(NuxtLink, 'useLink').mockReturnValue({
      isActive: computed(() => true),
      isExactActive: computed(() => false),
      route: computed(() => ({ path: '/section' })),
    } as unknown as ReturnType<typeof NuxtLink.useLink>);

    const wrapper = await mountSuspended(Button, {
      props: { label: 'Section', to: '/section', variant: 'link' },
      route: '/section/page',
    });
    expect(wrapper.get('a').classes()).not.toContain('button--current');

    await wrapper.setProps({ exact: false });
    expect(wrapper.get('a').classes()).toContain('button--current');
  });

  it('keeps the current page on a disabled link, which has no href', async () => {
    // The link state NuxtLink would have for the current page
    vi.spyOn(NuxtLink, 'useLink').mockReturnValue({
      isActive: computed(() => true),
      isExactActive: computed(() => true),
    } as unknown as ReturnType<typeof NuxtLink.useLink>);

    const wrapper = await mountSuspended(Button, {
      props: { label: 'Buttons', to: '/buttons', disabled: true },
      attachTo: document.body,
    });

    // Disabled: no href, so it cannot be followed or reached with Tab; still
    // a link, said to be disabled
    const link = wrapper.get('a');
    expect(link.attributes('href')).toBeUndefined();
    expect(roleOf(link)).toBe('link');
    expect(accessibleName(link)).toBe('Buttons');
    expect(link.attributes('aria-disabled')).toBe('true');

    // Still the current page, as NuxtLink says it of an enabled one
    expect(link.attributes('aria-current')).toBe('page');
    await expectNoViolations();

    // Enabled, NuxtLink says it itself: Button adds nothing
    await wrapper.setProps({ disabled: false });
    const enabled = wrapper.get('a');
    expect(enabled.attributes('href')).toBe('/buttons');
    expect(enabled.attributes('aria-disabled')).toBeUndefined();
    expect(enabled.attributes('role')).toBeUndefined();
  });

  it('shows only the spinner while loading, not its slotted icon', async () => {
    for (const link of [{}, { to: '/buttons' }]) {
      const wrapper = await mountSuspended(Button, {
        props: { label: 'Save', loading: true, ...link },
        slots: { icon: '<svg role="img" aria-label="Floppy disk"></svg>' },
        attachTo: document.body,
      });

      expect(wrapper.find('[aria-label="Floppy disk"]').exists()).toBe(false);

      await wrapper.setProps({ loading: false });
      expect(wrapper.find('[aria-label="Floppy disk"]').exists()).toBe(true);
      wrapper.unmount();
    }
  });

  it('takes the focus from focusElement(), as a button and as a link', async () => {
    for (const props of [
      { label: 'Save' },
      { label: 'Buttons', to: '/buttons' },
    ]) {
      const wrapper = await mountSuspended(Button, {
        props,
        attachTo: document.body,
      });

      (wrapper.vm as unknown as { focusElement: () => void }).focusElement();
      expectFocused(wrapper.get(props.to ? 'a' : 'button'));
      wrapper.unmount();
    }
  });

  it('separates its label from the slot in its name', async () => {
    for (const props of [
      { label: 'Download PDF' },
      { label: 'Download PDF', to: '/buttons' },
    ]) {
      const wrapper = await mountSuspended(Button, {
        props,
        slots: { default: '<span class="visuallyhidden">Certificate</span>' },
        attachTo: document.body,
      });

      expect(accessibleName(wrapper.get(props.to ? 'a' : 'button'))).toBe(
        'Download PDF Certificate',
      );
      wrapper.unmount();
    }

    // A slot that starts with its own separator keeps a single one
    const wrapper = await mountSuspended(Button, {
      props: { label: 'Download PDF' },
      slots: { default: '<span class="visuallyhidden"> Certificate</span>' },
      attachTo: document.body,
    });
    expect(accessibleName(wrapper.get('button'))).toBe(
      'Download PDF Certificate',
    );
  });

  it('with stretched is still one link named by its label, and is ignored on a button', async () => {
    const wrapper = await mountSuspended(
      {
        render: () =>
          h(Card, null, () => [
            h('h3', [
              h(Button, { to: '/buttons', label: 'Buttons', stretched: true }),
            ]),
            h(Button, { label: 'Save', stretched: true }),
          ]),
      },
      { attachTo: document.body },
    );

    const links = wrapper.findAll('a');
    expect(links).toHaveLength(1);
    expect(accessibleName(links[0]!)).toBe('Buttons');
    expect(roleOf(wrapper.get('button'))).toBe('button');
    await expectNoViolations();
  });

  it('warns in development when a stretched link covers neither a Card nor a table cell', async () => {
    const stretched = () =>
      h(Button, { to: '/buttons', label: 'Buttons', stretched: true });

    expectConsole('warn', /a stretched link covers the page, not a Card/);
    const loose = await mountSuspended(
      { render: () => h('div', [h('h3', [stretched()])]) },
      { attachTo: document.body },
    );
    loose.unmount();

    expectConsole('warn', /a stretched link covers <div>, not a Card/);
    const wrapped = await mountSuspended(
      {
        render: () =>
          h(Card, null, () => [
            h('div', { style: 'position: relative' }, [stretched()]),
          ]),
      },
      { attachTo: document.body },
    );
    wrapped.unmount();

    for (const render of [
      () => h(Card, null, () => [h('h3', [stretched()])]),
      () =>
        h('table', [
          h('tbody', [h('tr', [h('th', { scope: 'row' }, [stretched()])])]),
        ]),
    ]) {
      const wrapper = await mountSuspended(
        { render },
        { attachTo: document.body },
      );
      wrapper.unmount();
    }
  });
});
