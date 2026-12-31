<script setup lang="ts">
import { ArrowRight, Megaphone } from 'lucide-vue-next'
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import EmptyState from '@/components/app/EmptyState.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError, apiFetch } from '@/lib/api'
import { formatDateID } from '@/lib/format'
import { announcementTypeLabel, type Announcement } from '@/types/recruitment'

const announcements = ref<Announcement[]>([])
const loading = ref(true)
const error = ref<string | null>(null)

async function load() {
  loading.value = true
  error.value = null
  try {
    announcements.value = await apiFetch<Announcement[]>('/public/announcements')
  } catch (caught) {
    error.value =
      caught instanceof ApiError ? caught.message : 'Pengumuman tidak dapat dimuat.'
    announcements.value = []
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="page-shell py-12 lg:py-16">
    <div class="max-w-2xl">
      <p class="eyebrow">Pengumuman</p>
      <h1 class="mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
        Informasi resmi penerimaan
      </h1>
      <p class="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
        Pengumuman seleksi, jadwal wawancara, dan hasil akhir akan dipublikasikan di halaman ini.
      </p>
    </div>

    <div
      v-if="loading"
      class="mt-10 grid gap-4 md:grid-cols-2"
      role="status"
      aria-busy="true"
      aria-label="Memuat pengumuman"
    >
      <span class="sr-only">Memuat pengumuman…</span>
      <Card v-for="index in 4" :key="index" aria-hidden="true">
        <CardHeader class="space-y-3">
          <Skeleton class="h-5 w-24" />
          <Skeleton class="h-6 w-full max-w-xs" />
          <Skeleton class="h-4 w-full" />
          <Skeleton class="h-4 w-2/3" />
        </CardHeader>
        <CardContent>
          <Skeleton class="h-11 w-36" />
        </CardContent>
      </Card>
    </div>

    <Alert v-else-if="error" variant="destructive" class="mt-10">
      <AlertTitle>Pengumuman belum dapat dimuat</AlertTitle>
      <AlertDescription>
        {{ error }}
        <span class="mt-3 block">
          <Button variant="outline" size="sm" class="min-h-11" @click="load">Coba lagi</Button>
        </span>
      </AlertDescription>
    </Alert>

    <div v-else-if="announcements.length > 0" class="mt-10 grid gap-4 md:grid-cols-2">
      <Card v-for="item in announcements" :key="item.id" class="flex flex-col">
        <CardHeader>
          <div class="flex flex-wrap gap-2">
            <Badge variant="outline">{{ announcementTypeLabel(item.type) }}</Badge>
            <Badge variant="outline">{{ item.vacancyTitle }}</Badge>
            <Badge v-if="item.hasAttachment" variant="outline">Lampiran PDF</Badge>
          </div>
          <CardTitle class="mt-2">{{ item.title }}</CardTitle>
          <CardDescription class="line-clamp-3">{{ item.body }}</CardDescription>
        </CardHeader>
        <CardContent class="mt-auto">
          <p v-if="item.publishedAt" class="mb-3 text-xs text-muted-foreground">
            {{ formatDateID(item.publishedAt) }}
          </p>
          <Button as-child class="min-h-11">
            <RouterLink :to="`/pengumuman/${item.slug}`">
              Baca pengumuman
              <ArrowRight class="size-4" />
            </RouterLink>
          </Button>
        </CardContent>
      </Card>
    </div>

    <EmptyState
      v-else
      class="mt-10"
      title="Belum ada pengumuman"
      description="Pengumuman resmi akan tampil di sini setelah dipublikasikan oleh HRD."
    >
      <template #icon>
        <Megaphone class="size-5" />
      </template>
      <template #action>
        <Button as-child variant="outline" class="min-h-11">
          <RouterLink to="/">
            Kembali ke beranda
          </RouterLink>
        </Button>
      </template>
    </EmptyState>
  </div>
</template>
