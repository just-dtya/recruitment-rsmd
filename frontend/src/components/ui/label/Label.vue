<script setup lang="ts">
import { Label } from 'reka-ui'
import type { HTMLAttributes } from 'vue'
import { cn } from '@/lib/utils'

const props = defineProps<{
  for?: string
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <Label
    :for="props.for"
    v-bind="$attrs"
    :class="cn('text-sm font-medium leading-none text-foreground', props.class)"
  >
    <slot />
  </Label>
</template>
