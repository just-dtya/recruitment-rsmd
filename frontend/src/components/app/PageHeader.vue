<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@/lib/utils'

const props = defineProps<{
  title: string
  description?: string
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <div :class="cn('flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', props.class)">
    <div class="max-w-2xl">
      <h1 class="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">{{ title }}</h1>
      <p v-if="description" class="mt-1.5 text-sm leading-relaxed text-muted-foreground">
        {{ description }}
      </p>
    </div>
    <div v-if="$slots.actions" class="flex flex-wrap items-center gap-2">
      <slot name="actions" />
    </div>
  </div>
</template>
