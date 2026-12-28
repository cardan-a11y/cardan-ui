<script setup lang="ts">
useHead({ title: 'Form inputs' });

const inputVariant = ref<InputVariant>('default');
const singleSelection = ref('');
const rangeValue = ref(0);
const quantity = ref<number | undefined>(1);
const min = ref(0);
const max = ref(10);
const step = ref(1);
const showTicks = ref(true);
const showOutput = ref(false);
const date = ref();
const selectedCheckboxes = ref<string[]>([]);
const selectedRadio = ref<string>();
const raw = ref();
const disabled = ref(false);
const readonly = ref(false);
const switchMd = ref(false);
const switchHelp = ref(false);
const required = ref(false);
const checked = ref(false);
const avatar = ref<File>();

const serverError = ref<string>();

// The values a profile form would post; the language field leaves the interface's language alone
const profileLocale = ref('en');
const profileTheme = ref('system');
const refusedLocale = ref('nl');

// A ConfirmDialog inside the Form, whose action leaves the form as it is
const draftDialog = useTemplateRef<ConfirmDialogComponent>('draftDialog');
const draftStatus = ref('');

async function deleteDraft() {
  await draftDialog.value?.closeDialog();
  draftStatus.value = 'The saved draft was deleted.';
}

const rules = [
  {
    title: 'Instruction and error',
    text: 'A field points its control at its instruction with aria-describedby, and at its error only while the error shows: after a failed submit of its Form, or with show-invalid.',
  },
  {
    title: 'error-message',
    text: 'The text for a constraint the browser checks. Input adds to its pattern what the Laravel APIs refuse: a required value of only spaces and an e-mail domain without a dot.',
  },
  {
    title: 'custom-error',
    text: 'An error the browser cannot find, such as one from the server. It describes the field until its value changes and does not hold the form back. At the next valid submit of its Form it shows again while the prop still holds a text, so a page sets or clears the error in its submit handler.',
  },
  {
    title: 'A whole number',
    text: 'SpinButton is the alternative to Input type="number" for a whole number of zero or more, such as a quantity.',
  },
];

const inputSize = ref<InputSize>('md');

const choiceVariant = computed(() =>
  inputVariant.value === 'minimal' ? 'default' : inputVariant.value,
);

const selectOptions = [
  {
    id: 'option-1',
    name: 'Long option 1',
  },
  {
    id: 'option-2',
    name: 'Longer text option 2',
  },
  {
    id: 'option-3',
    name: 'The longest text option 3',
  },
  {
    id: 'option-4',
    name: 'Disabled option',
    disabled: true,
  },
];

const checkboxOptions = [
  {
    value: 'checkbox-a',
    label: 'Checkbox A',
  },
  {
    value: 'checkbox-b',
    label: 'Checkbox B',
  },
  {
    value: 'checkbox-c',
    label: 'Checkbox C',
    disabled: true,
  },
];

const radioOptions = [
  {
    value: 'radio-a',
    label: 'Radio A',
  },
  {
    value: 'radio-b',
    label: 'Radio B',
  },
  {
    value: 'radio-c',
    label: 'Radio C',
    disabled: true,
  },
];

const productTypes = [
  {
    value: 'website',
    label: 'Website',
    description: 'Public pages, such as www.example.com',
  },
  {
    value: 'cloud',
    label: 'Cloud application',
    description:
      'Intranet, extranet or web application, often behind a sign-in',
  },
  {
    value: 'app',
    label: 'Mobile app',
    description: 'An app for iOS or Android',
  },
  {
    value: 'document',
    label: 'Document',
    description: 'A PDF or other document',
  },
  {
    value: 'other',
    label: 'Other',
    description: 'Such as a kiosk, a payment terminal or software',
  },
];
const productType = ref('website');

const inputSizes = [
  {
    value: 'sm',
    label: 'sm',
  },
  {
    value: 'md',
    label: 'md',
  },
  {
    value: 'lg',
    label: 'lg',
  },
];

const inputVariants = [
  {
    value: 'default',
    label: 'default',
  },
  {
    value: '3d',
    label: '3d',
  },
  {
    value: 'minimal',
    label: 'minimal',
  },
];

async function handleSubmit(formData: FormData) {
  console.log(formData);
  raw.value = Object.fromEntries(formData);

  serverError.value =
    formData.get('input') === 'Ada'
      ? 'This name is taken. Choose another one.'
      : undefined;
}
</script>

<template>
  <div class="demo-page form-page">
    <PageHeader title="Form inputs">
      <template #before>
        <p class="demo-eyebrow">Forms</p>
      </template>

      <template #actions>
        <Popover
          icon="material-symbols:settings-rounded"
          :max-width="480"
          class="range-input-props"
        >
          <div class="popover-settings-content">
            <div class="props-wrapper">
              <Select
                v-model="inputVariant"
                :options="inputVariants"
                label="variant"
                size="sm"
              />
            </div>

            <h2>RangeInput Props</h2>

            <div class="props-wrapper">
              <Input v-model.number="min" type="number" label="min" size="sm" />
              <Input v-model.number="max" type="number" label="max" size="sm" />
              <Input
                v-model.number="step"
                type="number"
                label="step"
                size="sm"
              />

              <Switch v-model="showTicks" label="showTicks" />

              <Switch v-model="showOutput" label="showOutput" />

              <Select
                v-model="inputSize"
                :options="inputSizes"
                label="size"
                size="sm"
              />

              <code
                >{{`<RangeInput
                  :min="${min}"
                  :max="${max}"
                  :step="${step}"
                  :show-ticks="${showTicks}"
                  :show-output="${showOutput}"
                />`}}</code
              >
            </div>
          </div>
        </Popover>
      </template>
    </PageHeader>
    <p class="demo-lead">
      The field components share one frame, FormField: a label with its required
      chip, the control, the error text and the instruction. The settings button
      next to the heading sets the variant and the size of the fields below, and
      the props of the RangeInput.
    </p>

    <ul role="list" class="demo-grid demo-tips">
      <li v-for="rule in rules" :key="rule.title" class="demo-tile">
        <strong>{{ rule.title }}</strong>
        <span>{{ rule.text }}</span>
      </li>
    </ul>

    <section class="demo-section" aria-labelledby="form-search-heading">
      <h2 id="form-search-heading">Search</h2>
      <p class="demo-hint">
        A Form with <code>role="search"</code> that emits
        <code>submit</code> with the term and <code>reset</code> when it is
        cleared. Its label is hidden by default (<code>hide-label</code>) and
        stays the accessible name.
      </p>

      <Card>
        <Search :size="inputSize" />
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="form-fields-heading">
      <h2 id="form-fields-heading">Form fields</h2>
      <p class="demo-hint">
        A Form checks its fields on submit and moves focus to the first one that
        fails. The switches in the form make every field required, read-only or
        disabled. An error names the check that failed: try one letter in the
        first field, which needs at least two.
      </p>
      <p class="demo-hint">
        Reset empties the fields that have no <code>v-model</code> and hides the
        errors of a failed submit; <code>resetValidity()</code> on the Form
        hides only the errors, for a form that stays mounted, such as one in a
        dialog that opens again for the next item. Delete the saved draft asks
        first, in a ConfirmDialog inside the Form. Its field for the digit is a
        small form of its own, and the outer Form leaves a submit or reset of a
        nested form alone: it neither checks its own fields nor submits.
      </p>

      <Card>
        <Form
          aria-labelledby="form-fields-heading"
          @submit="handleSubmit"
          @reset="raw = ''"
        >
          <Input
            :required="required"
            name="input"
            label="Input"
            :minlength="2"
            instruction="At least 2 characters. Submit the name Ada for an error from the server"
            :custom-error="serverError"
            :variant="inputVariant"
            :disabled="disabled"
            :readonly="readonly"
            :size="inputSize"
            style="--form-col-width: var(--form-col-width-60)"
          />

          <Select
            v-model="singleSelection"
            :required="required"
            name="select"
            label="Select"
            placeholder="Choose an option"
            :variant="inputVariant"
            :options="selectOptions"
            :disabled="disabled"
            label-key="name"
            value-key="id"
            :size="inputSize"
            style="--form-col-width: var(--form-col-width-40)"
          />

          <Input
            :required="required"
            type="email"
            name="email"
            label="Email address"
            autocomplete="email"
            instruction="The browser accepts an address without a dot in its domain, such as a@b, but the Laravel APIs refuse it, so this field does too."
            :variant="inputVariant"
            :disabled="disabled"
            :readonly="readonly"
            :size="inputSize"
          />

          <SpinButton
            v-model="quantity"
            :required="required"
            :min="1"
            :max="20"
            name="spin-button"
            label="Spin button"
            instruction="A whole number from 1 to 20: type it, or count with the buttons or the arrow keys"
            :disabled="disabled"
            :size="inputSize"
          />

          <Textarea
            :required="required"
            name="textarea"
            label="Textarea"
            instruction="Example of an instruction text, programmatically connected to the input with aria-describedby."
            :variant="inputVariant"
            :disabled="disabled"
            :readonly="readonly"
          />

          <Checkbox
            v-model="checked"
            :disabled="disabled"
            :required="required"
            name="single-checkbox"
            label="Checkbox"
            instruction="Example of an instruction text under a checkbox, connected to the box with aria-describedby."
          />

          <div class="card-cols">
            <section>
              <CheckboxGroup
                v-model="selectedCheckboxes"
                :inline="false"
                :required="required"
                :options="checkboxOptions"
                :variant="choiceVariant"
                :disabled="disabled"
                label="Checkbox group"
                name="checkbox-group[]"
                style="--form-col-width: var(--form-col-width-auto)"
              />
            </section>
            <section>
              <RadioGroup
                v-model="selectedRadio"
                :inline="false"
                :required="required"
                :options="radioOptions"
                :variant="choiceVariant"
                :disabled="disabled"
                label="Radio buttons group"
                name="radio-group"
                style="--form-col-width: var(--form-col-width-50)"
              />
            </section>
          </div>

          <RangeInput
            v-model.number="rangeValue"
            :required="required"
            :min="min"
            :max="max"
            :step="step"
            label="Range Input"
            name="range"
            class="demo-range-input"
            :show-ticks="showTicks"
            :show-output="showOutput"
            :disabled="disabled"
          />

          <section>
            <h3>Switch</h3>
            <p>
              What the user must know before using the switch goes in
              <code>instruction</code>, which stays in view and describes the
              switch to a screen reader. Optional help goes in a Tooltip in the
              <code>end</code> slot, which is a button of its own after the
              switch. A switch can have both.
            </p>
            <ul role="list" class="switches-list">
              <li>
                <Switch
                  v-model="required"
                  name="switch-required"
                  label="Require form inputs"
                  variant="outline"
                  class="demo-switch"
                />
              </li>
              <li>
                <Switch
                  v-model="readonly"
                  label="Readonly form inputs"
                  variant="outline"
                  class="demo-switch"
                />
              </li>
              <li>
                <Switch
                  v-model="disabled"
                  label="Disable form inputs"
                  variant="outline"
                  class="demo-switch"
                />
              </li>
              <li>
                <Switch
                  v-model="disabled"
                  label="Disable form inputs (default variant)"
                  class="demo-switch"
                  variant="outline"
                  disabled
                />
              </li>
              <li>
                <Switch
                  v-model="switchMd"
                  label="A setting in a form on a page (font-size md)"
                  instruction="The label is 16px and the instruction 14px."
                  font-size="md"
                  class="demo-switch"
                />
              </li>
              <li>
                <Switch
                  v-model="switchHelp"
                  label="Anonymous report"
                  instruction="Changing this generates the report again."
                  variant="outline"
                  class="demo-switch"
                >
                  <template #end>
                    <Tooltip label="Anonymous report" icon-size="lg">
                      An anonymous report leaves out the addresses of the pages.
                    </Tooltip>
                  </template>
                </Switch>
              </li>
            </ul>
          </section>

          <div class="card-cols">
            <section>
              <SectionHeader :level="3" title="DatePicker" />

              <p>
                Cardan UI uses
                <Button
                  to="https://vue3datepicker.com"
                  label="@vuepic/vue-datepicker"
                  variant="link"
                  target="_blank"
                />
              </p>

              <DatePicker
                v-model="date"
                :required="required"
                name="date"
                label="DatePicker"
                placeholder="Pick a date"
                class="demo-datepicker"
                :disabled="disabled"
                :size="inputSize"
              />
            </section>
          </div>

          <div class="form-bottom-row">
            <ButtonGroup grow>
              <Button
                type="submit"
                icon="material-symbols:check-rounded"
                :loading="disabled"
                variant="primary"
                label="Submit"
              />

              <Button type="reset" label="Reset" :disabled="disabled" />

              <Button
                label="Delete the saved draft"
                :disabled="disabled"
                @click="draftDialog?.openDialog()"
              />
            </ButtonGroup>
          </div>

          <p role="status">{{ draftStatus }}</p>

          <ConfirmDialog
            ref="draftDialog"
            label="Delete the saved draft?"
            description="The draft saved on the server goes; what is in the form stays."
            challenge
            autofocus
            @confirm="deleteDraft"
          />
        </Form>

        <template v-if="raw">
          <Divider size="xxl" />
          <pre><code>{{ raw }}</code></pre>
        </template>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="form-file-heading">
      <h2 id="form-file-heading">File Input</h2>
      <p class="demo-hint">
        FileInput previews and compresses an image and keeps it as its value.
        With <code>mode="document"</code> it checks a file against the
        extensions in <code>accept</code> and hands it to the parent to upload
        (<code>select</code>), uncompressed.
      </p>

      <ul class="form-notes">
        <li>
          Compression uses compressorjs, which a project that uses FileInput
          installs itself.
        </li>
        <li><code>shape="circle"</code> is the avatar upload.</li>
        <li>
          In document mode with a <code>name</code>, the file also stays in the
          input a form post reads, so <code>required</code> holds a submit back.
        </li>
      </ul>

      <div class="card-cols">
        <Card>
          <h3>File Input in a form</h3>
          <DemoFileForm :disabled="disabled" :required="required" />
        </Card>

        <Card>
          <h3>File Input with a circle</h3>
          <FileInput
            v-model="avatar"
            shape="circle"
            name="avatar"
            accept="image/*"
            :label="$t('general.avatar')"
            :disabled="disabled"
            :required="required"
            class="demo-avatar-input"
          />
        </Card>
      </div>
    </section>

    <div class="card-cols form-documents">
      <Card>
        <DemoDocumentUpload :disabled="disabled" />
      </Card>

      <Card>
        <DemoDocumentForm :disabled="disabled" />
      </Card>
    </div>

    <section class="demo-section" aria-labelledby="form-radio-cards-heading">
      <h2 id="form-radio-cards-heading">RadioGroup with cards</h2>
      <p class="demo-hint">
        <code>variant="card"</code> shows each option as a card with its radio,
        a bold label and an instruction from the field that
        <code>instruction-key</code> names, which also describes the radio for a
        screen reader, as a Checkbox's <code>instruction</code> does. The other
        variants show it under the label. The whole card is clickable and shows
        focus; the cards fill a grid of as many columns as fit.
      </p>

      <RadioGroup
        v-model="productType"
        :options="productTypes"
        :disabled="disabled"
        :required="required"
        variant="card"
        instruction-key="description"
        label="What do you want to have tested?"
        name="product-type"
      />
    </section>

    <section class="demo-section" aria-labelledby="form-language-theme-heading">
      <h2 id="form-language-theme-heading">LanguageSelect and ThemeSelect</h2>
      <p class="demo-hint">
        The default <code>variant="menu"</code> is the compact group of a user
        menu: LanguageSelect switches the interface at once, ThemeSelect the
        color mode. <code>variant="field"</code> is a form field on RadioGroup's
        <code>tile</code> variant, with a legend (<code>label</code>),
        <code>name</code>, <code>required</code> and <code>custom-error</code>:
        it writes <code>v-model</code> for the form to save. The language field
        shows a flag before each name and leaves the interface's language alone
        until the profile holds the new one; the theme field applies the color
        mode at once. Both variants emit <code>change</code> with the choice.
      </p>

      <div class="card-cols">
        <Card>
          <h3>In a menu</h3>
          <ThemeSelect />
          <Divider size="xxl" />
          <LanguageSelect />
        </Card>

        <Card>
          <h3>In a form</h3>
          <div class="form-language-theme">
            <LanguageSelect
              v-model="profileLocale"
              variant="field"
              name="preferred_locale"
              required
            />
            <ThemeSelect
              v-model="profileTheme"
              variant="field"
              name="settings[theme]"
            />
            <p class="form-language-theme-values">
              Posts <code>preferred_locale={{ profileLocale }}</code> and
              <code>settings[theme]={{ profileTheme }}</code>
            </p>
          </div>
        </Card>

        <Card>
          <h3>With an error from the server</h3>
          <LanguageSelect
            v-model="refusedLocale"
            variant="field"
            name="refused_locale"
            label="Preferred language"
            custom-error="This language is not available for your organisation."
          />
        </Card>
      </div>
    </section>

    <section class="demo-section" aria-labelledby="form-save-heading">
      <h2 id="form-save-heading">Saving with useApiAction()</h2>
      <p class="demo-hint">
        <code>useApiAction()</code> takes the steps around a save:
        <code>loading</code> while it runs, <code>errorData</code> for the
        form's ErrorMessage, cleared when the next run starts, and a toast after
        a success. <code>run()</code> answers <code>{ ok, data }</code>, so a
        page that navigates after a save checks <code>ok</code>. A second run of
        the same action while the first runs is refused, so a double submit
        sends one request; each action has its own <code>useApiAction()</code>.
        With <code>errorToast</code> a failure shows in a red toast too, never
        from an open modal dialog, and <code>onError</code> rolls back a change
        shown before the answer.
      </p>

      <Card>
        <DemoApiActionForm />
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="form-error-heading">
      <h2 id="form-error-heading">ErrorMessage</h2>
      <p class="demo-hint">
        The error box of a form or a page. It shows what a failed request
        answered, in either shape the Laravel APIs answer in; without a usable
        answer it says that the browser was offline or that something went
        wrong. <code>text</code> is the page's own text, shown before the API's
        messages.
      </p>
      <p class="demo-hint">
        <code>extractApiError()</code> turns what a failed request threw into
        the box's <code>data</code>. When the API answers in the JSON:API shape,
        it also keeps the first error's <code>code</code> and
        <code>meta</code> exactly as the API sent them, such as
        <code>code: 'slot_unavailable'</code> or
        <code>meta: { audit: 'aud_01' }</code>. A page reads them to act on why
        the API refused, for instance to reload the free times or to link to the
        audit that already runs. ErrorMessage never shows them: the user reads
        the message, and an answer with a code but no message shows that
        something went wrong. Both are absent when the first error has none, and
        in Laravel's shape, which has no code.
      </p>

      <Card class="demo-error-messages">
        <h3>Laravel validation (422)</h3>
        <ErrorMessage
          :data="{
            message: 'The name field is required. (and 1 more error)',
            errors: {
              name: ['The name field is required.'],
              email: ['The email field must be a valid email address.'],
            },
            language: 'en',
          }"
        />

        <h3>CSRF mismatch (419) or a 500</h3>
        <ErrorMessage
          :data="{ message: 'CSRF token mismatch.', language: 'en' }"
        />

        <h3>JSON:API, with a summary of the page's own</h3>
        <ErrorMessage
          text="Check your order."
          :data="{ message: 'De offerte is niet meer geldig.', language: 'nl' }"
        />

        <h3>An HTML error page, or a server that did not answer</h3>
        <ErrorMessage :data="{}" />

        <h3>No answer: the browser was offline</h3>
        <ErrorMessage :data="{ offline: true }" />
      </Card>
    </section>
  </div>
</template>

<style>
.demo-page.form-page {
  .button[type='submit'] {
    flex-basis: auto;
  }

  .card {
    margin-block-end: 0;

    > h3:first-child {
      margin-block-start: 0;
    }

    section {
      padding-block: var(--space-md);
    }
  }

  .demo-error-messages [role='alert'] + h3 {
    margin-block-start: var(--space-xl);
  }

  .form-notes {
    max-inline-size: 44rem;
    margin-block: 0 var(--space-xl);
    color: var(--color-grey-text);
  }

  .form-documents {
    margin-block-start: var(--space-xl);
  }

  .form-language-theme {
    display: grid;
    gap: var(--space-xl);
  }

  .form-language-theme-values {
    margin: 0;
  }

  .form-bottom-row {
    display: flex;
    justify-content: space-between;
  }
}

.demo-avatar-input {
  max-width: 400px;
}

.demo-datepicker {
  max-width: 240px;
}

.switches-list {
  display: flex;
  flex-wrap: wrap;
  row-gap: var(--space-xs);
  column-gap: var(--space-md);
}
</style>
