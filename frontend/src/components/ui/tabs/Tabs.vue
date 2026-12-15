<script setup lang="ts">
import { TabsRoot, type TabsRootProps } from 'reka-ui'

const model = defineModel<string>({ default: 'aktif' })

const props = defineProps<TabsRootProps>()
</script>

<template>
  <TabsRoot v-bind="props" v-model="model">
    <slot />
  </TabsRoot>
</template>
