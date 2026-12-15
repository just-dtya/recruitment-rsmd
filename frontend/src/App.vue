<script setup lang="ts">
import { RouterView } from 'vue-router'
import { Toaster } from 'vue-sonner'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuthStore } from '@/stores/auth'
import { useSiteStore } from '@/stores/site'

const auth = useAuthStore()
const site = useSiteStore()
void site.load()
</script>

<template>
  <div
    v-if="!auth.initialized"
    class="page-shell py-10"
    role="status"
    aria-busy="true"
    aria-label="Memuat aplikasi"
  >
    <span class="sr-only">Memuat aplikasi…</span>
    <div class="flex items-center justify-between gap-4">
      <Skeleton class="h-8 w-40" />
      <Skeleton class="h-9 w-24" />
    </div>
    <div class="mt-10 space-y-3">
      <Skeleton class="h-4 w-32" />
      <Skeleton class="h-10 w-full max-w-xl" />
      <Skeleton class="h-4 w-full max-w-md" />
    </div>
    <div class="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Skeleton v-for="index in 3" :key="index" class="h-40 w-full" />
    </div>
  </div>
  <RouterView v-else />
  <Toaster position="top-right" :duration="4000" close-button />
</template>
