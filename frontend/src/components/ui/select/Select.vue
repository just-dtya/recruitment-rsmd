<script setup lang="ts">
import { SelectRoot, type SelectRootProps } from 'reka-ui'
import { computed, ref } from 'vue'

const model = defineModel<string>()

const props = defineProps<SelectRootProps>()

// Jangan teruskan prop `open` dari props: spread berisi undefined membuat
// state open reka terkunci. Kelola open secara internal di wrapper ini.
const rootProps = computed(() => {
  const { open: _open, ...rest } = props
  return rest
})

const open = ref(false)
</script>

<template>
  <SelectRoot v-bind="rootProps" v-model="model" v-model:open="open">
    <slot />
  </SelectRoot>
</template>
