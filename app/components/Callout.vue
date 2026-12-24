<script setup lang="ts">
const { t } = useI18n();
const {
  color = 'accent',
  fontSize = 'sm',
  iconSize = 'md',
  icon = undefined,
  content = undefined,
  ariaLabel = undefined,
  radius = undefined,
  variant = 'solid',
} = defineProps<{
  /** `default` is another name for `blue`, the grey notice */
  color?: 'accent' | 'default' | 'blue' | 'green' | 'red' | 'orange';
  fontSize?: FontSize;
  iconSize?: FontSize;
  /** Decorative; replaces the color's own icon, `false` removes it */
  icon?: string | false;
  content?: string;
  ariaLabel?: string;
  radius?: BorderRadius;
  variant?: CalloutVariant;
}>();

const palette = computed(() => (color === 'default' ? 'blue' : color));

const computedStyle = computed(() => ({
  '--callout-font-size': `var(--font-size-${fontSize})`,
  '--callout-icon-size': `var(--font-size-${iconSize})`,
  '--callout-radius': radius && `var(--radius-${radius})`,
}));

const computedIcon = computed(() => {
  if (icon !== undefined) return icon;

  if (palette.value === 'blue') return 'material-symbols:info-outline-rounded';
  if (palette.value === 'green')
    return 'material-symbols:check-circle-outline-rounded';
  if (palette.value === 'red') return 'material-symbols:cancel-outline-rounded';
  if (palette.value === 'orange')
    return 'material-symbols:warning-outline-rounded';

  return 'material-symbols:lightbulb-outline-rounded';
});

const computedIconLabel = computed(() => {
  if (palette.value === 'blue') return t('aria.callout-info');
  if (palette.value === 'green') return t('aria.callout-success');
  if (palette.value === 'red') return t('aria.callout-error');
  if (palette.value === 'orange') return t('aria.callout-warning');

  return undefined;
});
</script>

<template>
  <section
    :aria-label="ariaLabel"
    :class="[
      'callout-wrapper',
      `callout-color--${palette}`,
      `callout-variant--${variant}`,
    ]"
    :style="computedStyle"
  >
    <div class="callout-content">
      <span v-if="computedIcon" class="callout-icon-box">
        <Icon :name="computedIcon" class="callout-icon" />
      </span>
      <strong v-if="computedIconLabel" class="visuallyhidden">
        {{ computedIconLabel }}
      </strong>

      <div v-if="content">{{ content }}</div>

      <div v-if="$slots.default" class="default-slot">
        <slot mdc-unwrap="p" />
      </div>
    </div>
  </section>
</template>

<style>
.callout-wrapper {
  display: inline-block;
  padding-inline: var(--space-sm);
  padding-block: var(--space-xs);
  border: 1px solid transparent;
  border-radius: var(--callout-radius, var(--radius-md));
  font-size: var(--callout-font-size);

  .callout-content {
    display: flex;
    align-items: flex-start;
    gap: var(--flow-lg);

    .callout-icon-box {
      display: flex;
      align-items: center;
      flex-shrink: 0;
      min-block-size: 1lh;
    }

    .callout-icon {
      font-size: var(--callout-icon-size);
    }
  }

  .default-slot {
    flex-grow: 1;
    min-inline-size: 0;
  }
}

.callout-color--accent {
  color: var(--color-accent-text);
  background-color: var(--color-accent-bg);
}

.callout-color--red {
  color: var(--color-red-text);
  background-color: var(--color-red-bg);
}

.callout-color--orange {
  color: var(--color-orange-text);
  background-color: var(--color-orange-bg);
}

.callout-color--green {
  color: var(--color-green-text);
  background-color: var(--color-green-bg);
}

.callout-color--blue {
  --color-ghost-hover-bg: var(--color-bg);
  color: var(--color-text);
  background-color: var(--color-grey-bg);
}

.callout-variant--outline {
  background-color: var(--color-white);

  &.callout-color--accent {
    border-color: var(--color-accent-bg);
    color: var(--color-accent-text);

    .callout-icon {
      color: var(--color-accent-graphic);
    }
  }

  &.callout-color--red {
    border-color: var(--color-red-bg);
    color: var(--color-red-text);

    .callout-icon {
      color: var(--color-red-graphic);
    }
  }

  &.callout-color--orange {
    border-color: var(--color-orange-bg);
    color: var(--color-orange-text);

    .callout-icon {
      color: var(--color-orange-graphic);
    }
  }

  &.callout-color--green {
    border-color: var(--color-green-bg);
    color: var(--color-green-text);

    .callout-icon {
      color: var(--color-green-graphic);
    }
  }

  &.callout-color--blue {
    --color-ghost-hover-bg: var(--color-grey-light);
    border-color: var(--color-grey-light);
    color: var(--color-text);

    .callout-icon {
      color: var(--color-grey-text);
    }
  }
}
</style>
