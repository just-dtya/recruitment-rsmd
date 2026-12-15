<script setup lang="ts">
import { ProgressIndicator, ProgressRoot } from 'reka-ui'
import type { HTMLAttributes } from 'vue'
import { cn } from '@/lib/utils'

const model = defineModel<number>({ default: 0 })

const props = defineProps<{ class?: HTMLAttributes['class']; max?: number }>()

function clamp(value: number): number {
  const max = props.max ?? 100
  return Math.min(max, Math.max(0, value))
}
</script>

<template>
  <ProgressRoot
    :model-value="clamp(model)"
    :max="props.max ?? 100"
    :class="cn('relative h-2 w-full overflow-hidden rounded-full bg-primary/20', props.class)"
  >
    <ProgressIndicator
      class="h-full flex-1 bg-primary transition-transform duration-300"
      :style="{ transform: `translateX(-${100 - (clamp(model) / (props.max ?? 100)) * 100}%)` }"
    />
  </ProgressRoot>
</template>
