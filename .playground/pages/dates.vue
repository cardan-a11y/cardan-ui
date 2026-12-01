<script setup lang="ts">
useHead({ title: 'Dates & Times' });

const { locale } = useI18n();

// 10 November 2026, 23:30 UTC: already 11 November in Amsterdam and Tokyo
const moment = '2026-11-10T23:30:00Z';
const day = '2026-11-10';

const newYork: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/New_York',
};

const examples: {
  call: string;
  format: (locale: string) => string | undefined;
}[] = [
  {
    call: `formatDateTime('${moment}', 'long', locale)`,
    format: (l) => formatDateTime(moment, 'long', l),
  },
  {
    call: `formatDateTime('${moment}', 'short', locale)`,
    format: (l) => formatDateTime(moment, 'short', l),
  },
  {
    call: `formatDateTime('${moment}', 'numeric', locale)`,
    format: (l) => formatDateTime(moment, 'numeric', l),
  },
  {
    call: `formatDateTime('${moment}', 'datetime', locale)`,
    format: (l) => formatDateTime(moment, 'datetime', l),
  },
  {
    call: `formatDateTime('${moment}', 'datetimeLong', locale)`,
    format: (l) => formatDateTime(moment, 'datetimeLong', l),
  },
  {
    call: `formatDateTime('${day}', 'long', locale)`,
    format: (l) => formatDateTime(day, 'long', l),
  },
  {
    call: `formatDateTime('${moment}', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'America/New_York' }, locale)`,
    format: (l) => formatDateTime(moment, newYork, l),
  },
];

const elements: {
  tag: string;
  datetime: string;
  format: string | Intl.DateTimeFormatOptions;
}[] = [
  {
    tag: `<DateTime datetime="${moment}" />`,
    datetime: moment,
    format: 'long',
  },
  {
    tag: `<DateTime datetime="${moment}" format="datetime" />`,
    datetime: moment,
    format: 'datetime',
  },
  {
    tag: `<DateTime datetime="${day}" />`,
    datetime: day,
    format: 'long',
  },
  {
    tag: `<DateTime datetime="${moment}" :format="{ hour: '2-digit', minute: '2-digit', timeZone: 'America/New_York' }" />`,
    datetime: moment,
    format: {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'America/New_York',
    },
  },
];

const rules = [
  {
    title: 'The reader’s time zone',
    text: 'A moment in time, such as when a finding was saved, shows in the time zone of the reader’s browser. Two colleagues in Amsterdam and in New York read the same moment as their own local time.',
  },
  {
    title: 'A day stays a day',
    text: 'A date without a time, such as "2026-11-10" for a due date, is a calendar day and not a moment. It shows as that day in every time zone, and never moves to the day before.',
  },
  {
    title: 'The app’s language',
    text: 'The words and the order follow the language of the app, as numbers do: en formats as British English (day first), nl as Dutch.',
  },
  {
    title: 'A zone of your own',
    text: 'With a timeZone in the Intl options a date shows in that zone for every reader, for a time that belongs to a place, such as the start of a classroom session.',
  },
];
</script>

<template>
  <div class="demo-page dates-page">
    <p class="demo-eyebrow">Data</p>
    <h1>Dates &amp; Times</h1>
    <p class="demo-lead">
      Every date a reader sees goes through <code>formatDateTime()</code>, or
      through <code>useDate()</code> for a relative one such as "3 hours ago".
      The language is the app's, the time zone is the reader's.
    </p>

    <ul role="list" class="demo-grid demo-tips">
      <li v-for="rule in rules" :key="rule.title" class="demo-tile">
        <strong>{{ rule.title }}</strong>
        <span>{{ rule.text }}</span>
      </li>
    </ul>

    <section class="demo-section" aria-labelledby="dates-zone">
      <h2 id="dates-zone">Where the time zone comes from</h2>
      <Card>
        <ul>
          <li>
            In the browser, <code>formatDateTime()</code> formats in the
            browser's own time zone. Nothing is stored and no project sets
            anything.
          </li>
          <li>
            A server cannot know where the reader is, so a server-rendered page
            is written in
            <code>Europe/Amsterdam</code> (<code>serverTimeZone</code>). The
            browser hydrates that HTML in the same zone, so the two agree, and
            the layer's plugin then lets go of it: a reader outside Amsterdam
            sees the times move to their own zone once the page has hydrated. A
            page the browser renders itself, such as an
            <code>ssr: false</code> route or any page after a navigation, is in
            the reader's zone from its first paint.
          </li>
          <li>
            <code>dateTimeZone</code> is the ref that holds this:
            <code>undefined</code> for the browser's zone. A template that
            formats a date renders again when it changes.
          </li>
          <li>
            A date-time string without an offset (<code
              >2026-11-10 23:30:00</code
            >) is read in the zone of whatever runs the code, so the reader's
            own time zone decides which moment it is. An API sends a moment with
            its offset, or with <code>Z</code>.
          </li>
        </ul>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="dates-both">
      <h2 id="dates-both">Both languages</h2>
      <p class="demo-hint">
        Each row is a call and what it returns in English and in Dutch, in your
        browser's time zone. The moment is 23:30 UTC on 10 November 2026; the
        last two rows are the same for every reader. The playground is now in
        <code>{{ locale }}</code>.
      </p>

      <Card>
        <Table aria-label="Formatted dates in English and Dutch">
          <thead>
            <tr>
              <th scope="col">Call</th>
              <th scope="col">English (<code>en</code>)</th>
              <th scope="col">Dutch (<code>nl</code>)</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="example in examples" :key="example.call">
              <th scope="row">
                <code>{{ example.call }}</code>
              </th>
              <td lang="en">{{ example.format('en') }}</td>
              <td lang="nl">{{ example.format('nl') }}</td>
            </tr>
          </tbody>
        </Table>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="dates-element">
      <h2 id="dates-element">In a template: DateTime</h2>
      <p class="demo-hint">
        <code>&lt;DateTime&gt;</code> shows the same text in a
        <code>&lt;time&gt;</code> element, in the language the playground is in,
        now <code>{{ locale }}</code>. It takes the same named formats, or Intl
        options.
      </p>

      <Card>
        <ul>
          <li>
            It is Nuxt's <code>&lt;NuxtTime&gt;</code> with the layer's formats,
            the layer's locales and the rule for a day without a time. On a
            server-rendered page a small inline script writes the reader's own
            time into the HTML before the page shows, so a reader outside
            Amsterdam never sees the time change, as they do with
            <code>formatDateTime()</code> in a template.
          </li>
          <li>
            The <code>datetime</code> attribute holds the moment for a machine,
            whatever the text says. For a day without a time it holds that day,
            as it was given, and the page needs no script for it.
          </li>
          <li>
            A project with a Content Security Policy lets that inline script run
            with a nonce or a hash, as nuxt-security adds to every script of a
            page. Without JavaScript the text is in the time zone of the server.
          </li>
          <li>
            A text that is built in script, goes into an attribute or is a
            parameter of a translation stays with
            <code>formatDateTime()</code>: a component cannot be part of a
            string. It renders nothing for no date.
          </li>
        </ul>

        <Table aria-label="DateTime elements" class="mbs-1">
          <thead>
            <tr>
              <th scope="col">Template</th>
              <th scope="col">Shows</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="element in elements" :key="element.tag">
              <th scope="row">
                <code>{{ element.tag }}</code>
              </th>
              <td>
                <DateTime
                  :datetime="element.datetime"
                  :format="element.format"
                />
              </td>
            </tr>
          </tbody>
        </Table>
      </Card>
    </section>
  </div>
</template>

<style>
.demo-page.dates-page {
  .card {
    margin-block-end: 0;

    ul {
      margin-block: 0;
    }
  }

  th code {
    overflow-wrap: anywhere;
  }

  td {
    font-variant-numeric: tabular-nums;
  }
}
</style>
