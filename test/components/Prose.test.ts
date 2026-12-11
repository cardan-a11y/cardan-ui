import { describe, it, expect } from 'vitest';
import { defineComponent, h } from 'vue';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { Prose } from '#components';
import { roleOf } from '../a11y';

describe('Prose', () => {
  it('renders as the element `as` names, with its text', async () => {
    const wrapper = await mountSuspended(Prose, {
      props: { as: 'article' },
      attachTo: document.body,
      slots: { default: () => h('p', 'Running text') },
    });

    expect(roleOf(wrapper.element)).toBe('article');
    expect(wrapper.text()).toBe('Running text');
  });

  it('makes the root of an `as` component its own, so the rules see its children', async () => {
    const Renderer = defineComponent({
      props: { value: { type: String, required: true } },
      setup: (props) => () => h('main', [h('h2', props.value), h('p', 'Text')]),
    });

    const wrapper = await mountSuspended(Prose, {
      props: { as: Renderer },
      attrs: { value: 'Heading' },
      attachTo: document.body,
    });

    expect(roleOf(wrapper.element)).toBe('main');
    expect(wrapper.element.children).toHaveLength(2);
    expect(wrapper.find('h2').text()).toBe('Heading');
  });

  it('renders a `trustedHtml` string as its own children', async () => {
    const wrapper = await mountSuspended(Prose, {
      props: { trustedHtml: '<h2>Heading</h2><p>Text</p>' },
      attachTo: document.body,
    });

    expect(wrapper.element.children).toHaveLength(2);
    expect(wrapper.find('h2').text()).toBe('Heading');
  });
});
