<script setup lang="ts">
/**
 * A decorative placeholder for loading content, hidden from assistive
 * technology: the element it stands in for carries `aria-busy="true"`.
 *
 * - `size`: its height, a dimension with names of its own, not a step of the
 *   space scale: `xxxs` 0.25rem, `xxs` 0.5rem, `xs` 0.75rem, `sm` 1rem, `md`
 *   1.25rem, `lg` 1.5rem, `xl` 2.5rem, `xxl` 4rem, `xxxl` 8rem, `xxxxl` 12rem.
 */
const {
  size = 'md',
  width = '100%',
  radius = 'sm',
  animation = 'shimmer',
  variant = undefined,
} = defineProps<{
  size?: SkeletonSize;
  width?: string;
  radius?: string;
  variant?: 'default' | 'circle';
  animation?: string;
}>();

const HEIGHT: Record<SkeletonSize, string> = {
  xxxs: '0.25rem',
  xxs: '0.5rem',
  xs: '0.75rem',
  sm: '1rem',
  md: '1.25rem',
  lg: '1.5rem',
  xl: '2.5rem',
  xxl: '4rem',
  xxxl: '8rem',
  xxxxl: '12rem',
};

const computedStyle = computed(() => ({
  '--skeleton-size': HEIGHT[size],
  '--skeleton-width': width,
  '--skeleton-radius': radius && `var(--radius-${radius})`,
}));
</script>

<template>
  <div
    :class="[
      'skeleton',
      `skeleton-animation--${animation}`,
      variant && `skeleton-variant--${variant}`,
    ]"
    :style="computedStyle"
    aria-hidden="true"
  />
</template>

<style>
@import '../assets/css/keyframes/shimmer.css';

.skeleton {
  width: var(--skeleton-width, 100%);
  height: var(--skeleton-size);
  border-radius: var(--skeleton-radius, var(--radius-sm));
  background-color: var(--color-grey-bg);
}

.skeleton-variant--circle {
  border-radius: var(--radius-full);
  width: var(--skeleton-size);
}

.skeleton-animation--pulse {
  animation: cardan-pulse var(--duration-xl) cubic-bezier(0.4, 0, 0.6, 1)
    infinite;
}

.skeleton-animation--shimmer {
  --skeleton-color-1: var(--color-grey-bg);
  --skeleton-color-2: var(--color-grey-light);
  animation: cardan-shimmer var(--duration-xl) linear infinite;
  background: linear-gradient(
    -45deg,
    var(--skeleton-color-1) 30%,
    var(--skeleton-color-2) 45%,
    var(--skeleton-color-2) 55%,
    var(--skeleton-color-1) 70%
  );
  background-size: 400% 400%;
}

@keyframes cardan-pulse {
  50% {
    opacity: 0.5;
  }
}
</style>
