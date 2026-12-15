<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@/lib/utils'
import { alertVariants, type AlertVariant } from './variants'

const props = withDefaults(
  defineProps<{
    variant?: AlertVariant
    class?: HTMLAttributes['class']
  }>(),
  {
    variant: 'default',
  },
)
</script>

<template>
  <div role="alert" :class="cn(alertVariants({ variant: props.variant }), props.class)">
    <slot />
  </div>
</template>
