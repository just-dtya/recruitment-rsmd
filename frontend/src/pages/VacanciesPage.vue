<script setup lang="ts">
import { ArrowRight, Briefcase, CalendarRange, MapPin, Search, Users } from 'lucide-vue-next'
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
import { employmentTypeLabel, type Vacancy } from '@/types/recruitment'

const vacancies = ref<Vacancy[]>([])
const loading = ref(true)
const error = ref<string | null>(null)

async function load() {
  loading.value = true
  error.value = null
  try {
    vacancies.value = await apiFetch<Vacancy[]>('/public/vacancies')
  } catch (caught) {
    error.value =
      caught instanceof ApiError ? caught.message : 'Lowongan tidak dapat dimuat saat ini.'
    vacancies.value = []
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="page-shell py-12 lg:py-16">
    <div class="max-w-2xl">
      <p class="eyebrow">Lowongan</p>
      <h1 class="mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
        Posisi yang sedang dibuka
      </h1>
      <p class="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
        Lowongan yang telah dipublikasikan HRD akan tampil di halaman ini beserta persyaratan dan
        jadwalnya.
      </p>
    </div>

    <div
      v-if="loading"
      class="mt-10 grid gap-4 md:grid-cols-2"
      role="status"
      aria-busy="true"
      aria-label="Memuat lowongan"
    >
      <span class="sr-only">Memuat lowongan…</span>
      <Card v-for="index in 4" :key="index" aria-hidden="true">
        <CardHeader class="space-y-3">
          <Skeleton class="h-5 w-24" />
          <Skeleton class="h-6 w-full max-w-xs" />
          <Skeleton class="h-4 w-full" />
          <Skeleton class="h-4 w-2/3" />
        </CardHeader>
        <CardContent class="space-y-2">
          <Skeleton class="h-4 w-1/2" />
          <Skeleton class="h-4 w-1/3" />
          <Skeleton class="mt-3 h-11 w-36" />
        </CardContent>
      </Card>
    </div>

    <Alert v-else-if="error" variant="destructive" class="mt-10">
      <AlertTitle>Lowongan belum dapat dimuat</AlertTitle>
      <AlertDescription>
        {{ error }}
        <span class="mt-3 block">
          <Button variant="outline" size="sm" class="min-h-11" @click="load">Coba lagi</Button>
        </span>
      </AlertDescription>
    </Alert>

    <div v-else-if="vacancies.length > 0" class="mt-10 grid gap-4 md:grid-cols-2">
      <Card v-for="vacancy in vacancies" :key="vacancy.id" class="flex flex-col">
        <CardHeader>
          <div class="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{{ employmentTypeLabel(vacancy.employmentType) }}</Badge>
            <Badge variant="outline">{{ vacancy.workUnit.name }}</Badge>
          </div>
          <CardTitle class="mt-2">{{ vacancy.title }}</CardTitle>
          <CardDescription class="line-clamp-3">{{ vacancy.description }}</CardDescription>
        </CardHeader>
        <CardContent class="mt-auto space-y-2 text-sm text-muted-foreground">
          <p v-if="vacancy.location" class="flex items-center gap-2">
            <MapPin class="size-4 shrink-0" />
            {{ vacancy.location }}
          </p>
          <p class="flex items-center gap-2">
            <Users class="size-4 shrink-0" />
            Kuota {{ vacancy.quota }} orang
          </p>
          <p class="flex items-center gap-2">
            <CalendarRange class="size-4 shrink-0" />
            {{ formatDateID(vacancy.openedAt) }} – {{ formatDateID(vacancy.closedAt) }}
          </p>
          <Button as-child class="mt-3 min-h-11">
            <RouterLink :to="`/lowongan/${vacancy.slug}`">
              Lihat detail
              <ArrowRight class="size-4" />
            </RouterLink>
          </Button>
        </CardContent>
      </Card>
    </div>

    <EmptyState
      v-else
      class="mt-10"
      title="Belum ada lowongan yang dipublikasikan"
      description="Saat ini belum ada posisi yang dibuka. Pantau halaman ini atau masuk ke akun Anda untuk melihat pembaruan."
    >
      <template #icon>
        <Briefcase class="size-5" />
      </template>
    </EmptyState>

    <div class="mt-6 grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader>
          <span class="flex size-10 items-center justify-center rounded-md bg-accent text-accent-foreground">
            <Search class="size-5" />
          </span>
          <CardTitle class="mt-2">Cara memantau lowongan</CardTitle>
          <CardDescription>
            Buat akun agar Anda dapat melamar dan menerima pembaruan status lamaran.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button as-child variant="outline" size="sm" class="min-h-11">
            <RouterLink to="/daftar">Buat akun</RouterLink>
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Persyaratan umum</CardTitle>
          <CardDescription>
            Setiap lowongan memiliki persyaratan khusus. Siapkan identitas, ijazah, transkrip, dan
            dokumen pendukung agar proses lamaran berjalan lancar.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  </div>
</template>
