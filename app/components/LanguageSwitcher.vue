<script setup lang="ts">
const { locale, locales, setLocale } = useI18n();
</script>

<template>
  <section class="language-switcher" :aria-label="$t('aria.choose-language')">
    <ul role="list">
      <li
        v-for="option in locales"
        :key="option.code"
        :class="`list-item--${option.code}`"
      >
        <NuxtLinkLocale
          :to="{ path: '/' }"
          :locale="option.code"
          :lang="option.language ?? option.code"
          :aria-current="locale === option.code ? 'true' : undefined"
          :class="locale === option.code ? 'active' : ''"
          @click="setLocale(option.code)"
        >
          <span>{{ option.code.toUpperCase() }}</span>
          <span class="visuallyhidden">
            ({{ option.name ?? option.code }})</span
          >
        </NuxtLinkLocale>
      </li>
    </ul>
  </section>
</template>

<style>
.language-switcher {
  font-size: var(--font-size-xs);

  ul {
    display: flex;
  }

  a {
    background-color: transparent;
    padding-inline: var(--space-xxs);
    text-decoration: none;

    &.active {
      font-weight: var(--font-weight-semibold);
    }

    &:hover {
      text-decoration: underline;
    }

    &:focus-visible {
      border-radius: var(--radius-xs);
    }
  }

  li:not(:last-child)::after {
    content: '|' / '';
    color: var(--color-grey-graphic);
  }
}
</style>
