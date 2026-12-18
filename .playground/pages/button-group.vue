<script setup lang="ts">
useHead({ title: 'Button group' });

const rules = [
  {
    title: 'A component, not a class',
    text: 'ButtonGroup brings its own CSS, so it looks the same in every project. The .button-group class of the main.css template is left for the projects until they move over.',
  },
  {
    title: 'A group only with a name',
    text: 'With aria-label or aria-labelledby it is a group of that name. Without one it is a plain box, since an unnamed group tells a screen reader nothing.',
  },
  {
    title: 'No outer margin',
    text: 'The page sets the space around it, with a margin on a class of its own on the component: --flow-xxl under text.',
  },
  {
    title: 'The order is the reading order',
    text: 'The buttons keep the order of the markup, also when they wrap or stack. Put the main action where it is read first.',
  },
];

const aligns = ['start', 'end', 'between'] as const;
</script>

<template>
  <div class="demo-page button-group-page">
    <p class="demo-eyebrow">Actions</p>
    <h1>Button group</h1>
    <p class="demo-lead">
      ButtonGroup puts buttons in a row that wraps when there is no room, such
      as the actions of a form, a card or a dialog.
    </p>

    <ul role="list" class="demo-grid demo-tips">
      <li v-for="rule in rules" :key="rule.title" class="demo-tile">
        <strong>{{ rule.title }}</strong>
        <span>{{ rule.text }}</span>
      </li>
    </ul>

    <section class="demo-section" aria-labelledby="button-group-align">
      <h2 id="button-group-align">align</h2>
      <p class="demo-hint">
        <code>start</code> (the default) puts the buttons at the start of the
        row, <code>end</code> at its end, <code>between</code> the first and the
        last at the edges.
      </p>

      <Card>
        <div v-for="align in aligns" :key="align" class="demo-box">
          <ButtonGroup :align>
            <Button variant="primary" :label="`Save (${align})`" />
            <Button variant="outline" label="Cancel" />
          </ButtonGroup>
        </div>

        <code
          >{{ `<ButtonGroup align="end"><Button … /><Button … /></ButtonGroup>`
          }}</code
        >
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="button-group-grow">
      <h2 id="button-group-grow">grow</h2>
      <p class="demo-hint">
        With <code>grow</code> the buttons share the width of the row, as at the
        bottom of a dialog.
      </p>

      <Card>
        <div class="demo-box">
          <ButtonGroup grow>
            <Button variant="primary" label="Accept" />
            <Button variant="outline" label="Deny" />
          </ButtonGroup>
        </div>

        <code>{{ `<ButtonGroup grow>…</ButtonGroup>` }}</code>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="button-group-stack">
      <h2 id="button-group-stack">stack</h2>
      <p class="demo-hint">
        With <code>stack</code> the buttons go full width, one under the other,
        in a container narrower than 30rem, and stay in a row where there is
        room. The group measures its container, not the screen: the narrow box
        below stacks at every screen width. A stacked group takes the full width
        of its container.
      </p>

      <Card>
        <div class="demo-box button-group-narrow">
          <ButtonGroup stack aria-label="Narrow box">
            <Button variant="primary" label="Start the audit" />
            <Button variant="outline" label="Plan it later" />
          </ButtonGroup>
        </div>

        <div class="demo-box">
          <ButtonGroup stack aria-label="Wide box">
            <Button variant="primary" label="Start the audit" />
            <Button variant="outline" label="Plan it later" />
          </ButtonGroup>
        </div>

        <code>{{ `<ButtonGroup stack>…</ButtonGroup>` }}</code>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="button-group-name">
      <h2 id="button-group-name">A named group</h2>
      <p class="demo-hint">
        <code>aria-labelledby</code> or <code>aria-label</code> makes the row a
        <code>group</code> of that name, which a screen reader reads when focus
        enters it. Name a group when its buttons need the context, such as one
        group of actions per row of a list.
      </p>

      <Card>
        <h3 id="button-group-report">Report of 12 March</h3>
        <ButtonGroup aria-labelledby="button-group-report">
          <Button
            variant="outline"
            icon="material-symbols:download-rounded"
            label="Download"
          />
          <Button
            variant="outline"
            icon="material-symbols:share-outline-rounded"
            label="Share"
          />
        </ButtonGroup>

        <code
          >{{ `<ButtonGroup aria-labelledby="report-title">…</ButtonGroup>`
          }}</code
        >
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="button-group-look">
      <h2 id="button-group-look">Changing the look</h2>
      <p class="demo-hint">
        A project sets the gap between the buttons with
        <code>--button-group-gap</code> in its <code>main.css</code>, or on a
        class of its own on one group. It is <code>0.75rem</code>
        (0.75rem) by default.
      </p>

      <Card>
        <pre><code>{{ `:root {
  --button-group-gap: 1rem;
}` }}</code></pre>
      </Card>
    </section>
  </div>
</template>

<style>
.demo-page.button-group-page {
  .card {
    display: grid;
    align-content: start;
    gap: var(--space-md);
    margin-block-end: 0;
  }

  .demo-box {
    border: 1px dashed var(--color-grey-light);
    border-radius: var(--radius-md);
    padding: var(--space-md);
  }

  .button-group-narrow {
    max-inline-size: 20rem;
  }

  h3 {
    margin-block: 0;
  }

  code {
    overflow-wrap: anywhere;
  }

  pre {
    margin: 0;
    white-space: pre-wrap;
  }
}
</style>
