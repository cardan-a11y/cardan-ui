<script setup lang="ts">
const {
  hTag = 'h3',
  buttonLabel = undefined,
  price = undefined,
  priceText = undefined,
  perText = undefined,
  recommended = false,
  buttonLink = undefined,
  featureList = [],
} = defineProps<{
  title: string;
  description: string;
  price?: number;
  priceText?: string;
  perText?: string;
  featureList?: { value: string | boolean; label: string }[];
  buttonLabel?: string;
  recommended?: boolean;
  hTag?: string;
  buttonLink?: string;
}>();

const emit = defineEmits<{
  click: [];
}>();

const { formatCurrency } = useNumber();

const formattedPrice = computed(() =>
  price === undefined ? undefined : formatCurrency(price, { decimals: 0 }),
);
</script>

<template>
  <Card
    border-radius="lg"
    :border-color="recommended ? 'transparent' : 'grey-bg'"
    :class="['pricing-card', recommended && 'pricing-card--recommended']"
  >
    <div class="pricing-card-content">
      <component :is="hTag" class="pricing-card-title">
        <span class="title">{{ title }}</span>

        <Chip
          v-if="recommended"
          :label="$t('general.recommended')"
          size="md"
          color="accent"
          class="recommended-chip"
        />
      </component>

      <p class="description">{{ description }}</p>

      <div class="price">
        <template v-if="price !== undefined || priceText">
          <span v-if="price !== undefined" class="price">{{
            formattedPrice
          }}</span>

          <span v-else-if="priceText" class="price-text">{{ priceText }}</span>

          <span v-if="perText" class="per">{{ perText }}</span>
        </template>

        <span v-else>{{ $t('pricing.price-on-request') }}</span>
      </div>

      <ul class="feature-list" role="list">
        <li v-for="feature in featureList" :key="feature.label">
          <div class="list-item">
            <span class="text">{{ feature.label }}</span>
            <span class="visuallyhidden">
              ({{ $t(`aria.${feature.value ? 'yes' : 'no'}`) }})
            </span>

            <Icon
              :name="
                feature.value
                  ? 'material-symbols:check-circle-outline-rounded'
                  : 'material-symbols:do-not-disturb-on-outline-rounded'
              "
              :class="feature.value && 'has-feature'"
            />
          </div>
        </li>
      </ul>
    </div>

    <Button
      :label="buttonLabel"
      :variant="recommended ? 'primary' : 'outline'"
      :to="buttonLink"
      @click="emit('click')"
    />
  </Card>
</template>

<style>
.pricing-card {
  display: grid;
  height: 100%;
  container-type: inline-size;

  &.pricing-card--recommended {
    box-shadow: 0 0 8px 0px var(--color-accent-graphic);
  }

  .chip {
    background-color: var(--color-accent-bg);
  }

  .pricing-card-title {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--flow-md);
    margin-block-end: var(--flow-lg);
  }

  .title {
    font-size: var(--font-size-lg);
  }

  .description {
    margin-block-start: 0;
    margin-block-end: var(--flow-xl);
    font-size: var(--font-size-md);

    @container (min-width: 249px) {
      font-size: var(--font-size-md);
    }
  }

  .price {
    display: grid;
    font-weight: var(--font-weight-medium);
    font-size: var(--font-size-xxxl);

    .per {
      font-weight: var(--font-weight-regular);
      font-size: var(--font-size-xs);
      color: var(--color-grey-text);
    }
  }

  .feature-list {
    color: var(--color-text);
    margin-block-start: var(--space-xxxl);
    font-size: var(--font-size-xs);

    .list-item {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: var(--space-md);
      margin-block-end: var(--space-sm);

      .iconify {
        font-size: var(--font-size-lg);
        color: var(--color-grey-graphic);

        &.has-feature {
          color: var(--color-green);
        }
      }

      &::marker {
        color: var(--color-green);
      }
    }
  }

  .button {
    width: 100%;
    margin-block-start: var(--space-xxxl);
    align-self: end;
  }
}
</style>
