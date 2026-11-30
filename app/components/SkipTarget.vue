<script setup lang="ts">
/**
 * A page's content after something that repeats at the top of the pages
 * inside AppMain (breadcrumbs, tabs): the skip link's target while `active`,
 * in place of AppMain (`useSkipTarget()`). One active SkipTarget per page; it
 * takes focus without a ring, as AppMain does. Where a wrapper would break
 * the layout (a grid), it is the first element after what repeats, with `as`.
 *
 * ```vue
 * <Breadcrumbs :items="trail" />
 *
 * <SkipTarget>…</SkipTarget>
 * ```
 */
// By path: a project's own composable of this name shadows the auto-import
import { useSkipTarget } from '../composables/useSkipTarget';

const { as = 'div', active = true } = defineProps<{
  /** The element it renders. */
  as?: string;
  /** False leaves the target with AppMain, such as for a panel that is not shown. */
  active?: boolean;
}>();

const skipTarget = useSkipTarget(() => active);
</script>

<template>
  <component :is="as" v-bind="skipTarget">
    <slot />
  </component>
</template>
