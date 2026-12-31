<script setup lang="ts">
import { ArrowLeft, FileText, Megaphone } from 'lucide-vue-next'
import { onMounted, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import EmptyState from '@/components/app/EmptyState.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError, apiFetch } from '@/lib/api'
import { formatDateID } from '@/lib/format'
import { announcementTypeLabel, type Announcement } from '@/types/recruitment'

const route = useRoute()
const announcement = ref<Announcement | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)

async function load() {
  loading.value = true
  error.value = null
  try {
    announcement.value = await apiFetch<Announcement>(
      `/public/announcements/${String(route.params.slug)}`,
    )
  } catch (caught) {
    error.value =
      caught instanceof ApiError ? caught.message : 'Pengumuman tidak dapat dimuat.'
    announcement.value = null
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="page-shell py-12 lg:py-16">
    <Button as-child variant="ghost" class="min-h-11 px-2">
      <RouterLink to="/pengumuman">
        <ArrowLeft class="size-4" />
        Semua pengumuman
      </RouterLink>
    </Button>

    <div
      v-if="loading"
      class="mt-8 max-w-3xl"
      role="status"
      aria-busy="true"
      aria-label="Memuat pengumuman"
    >
      <span class="sr-only">Memuat pengumuman…</span>
      <Skeleton class="h-5 w-40" />
      <Skeleton class="mt-4 h-10 w-full max-w-xl" />
      <Skeleton class="mt-6 h-64 w-full" />
    </div>

    <EmptyState
      v-else-if="error || !announcement"
      class="mt-10"
      title="Pengumuman tidak ditemukan"
      :description="error ?? 'Pengumuman ini belum diterbitkan.'"
    >
      <template #icon>
        <Megaphone class="size-5" />
      </template>
      <template #action>
        <Button as-child class="min-h-11">
          <RouterLink to="/pengumuman">Lihat pengumuman lain</RouterLink>
        </Button>
      </template>
    </EmptyState>

    <article v-else class="mt-8 max-w-3xl">
      <div class="flex flex-wrap gap-2">
        <Badge variant="outline">{{ announcementTypeLabel(announcement.type) }}</Badge>
        <Badge variant="outline">{{ announcement.vacancyTitle }}</Badge>
      </div>
      <h1 class="mt-4 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
        {{ announcement.title }}
      </h1>
      <p v-if="announcement.publishedAt" class="mt-2 text-sm text-muted-foreground">
        Diterbitkan {{ formatDateID(announcement.publishedAt) }}
      </p>
      <Card class="mt-6">
        <CardHeader>
          <CardTitle class="sr-only">Isi pengumuman</CardTitle>
        </CardHeader>
        <CardContent>
          <p class="whitespace-pre-line text-sm leading-relaxed">{{ announcement.body }}</p>
          <div v-if="announcement.hasAttachment" class="mt-4 border-t border-border pt-4">
            <Button as-child variant="outline" class="min-h-11">
              <a
                :href="`/api/v1/public/announcements/${announcement.slug}/attachment`"
                target="_blank"
                rel="noopener noreferrer"
              >
                <FileText class="size-4" />
                Lihat Lampiran PDF
              </a>
            </Button>
          </div>
        </CardContent>
      </Card>
    </article>
  </div>
</template>
