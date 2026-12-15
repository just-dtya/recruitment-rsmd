<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { useSiteStore } from '@/stores/site'

defineProps<{ compact?: boolean }>()

const site = useSiteStore()
</script>

<template>
  <RouterLink
    to="/"
    class="inline-flex min-w-0 items-center gap-2.5"
    :aria-label="`${site.siteName}, beranda`"
  >
    <img
      src="/Logorsmd.png"
      alt=""
      class="h-9 w-auto max-w-36 shrink-0 object-contain"
      aria-hidden="true"
    />
    <span v-if="!compact" class="flex min-w-0 flex-col leading-tight">
      <span class="truncate text-sm font-semibold tracking-tight">{{ site.siteName }}</span>
      <span class="truncate text-[11px] text-muted-foreground">{{ site.institutionName }}</span>
    </span>
  </RouterLink>
</template>
