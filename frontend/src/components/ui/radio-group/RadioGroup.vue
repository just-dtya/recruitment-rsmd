<script setup lang="ts">
import { RadioGroupRoot } from 'reka-ui'

const model = defineModel<string>({ default: '' })
</script>

<template>
  <RadioGroupRoot v-model="model" v-bind="$attrs" class="flex flex-col gap-1">
    <slot />
  </RadioGroupRoot>
</template>
