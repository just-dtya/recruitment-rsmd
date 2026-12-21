<script setup lang="ts">
import { ArrowLeft, Briefcase, Building2, CalendarRange, GraduationCap, MapPin, Users } from 'lucide-vue-next'
import { onMounted, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import EmptyState from '@/components/app/EmptyState.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError, apiFetch } from '@/lib/api'
import { formatDateID } from '@/lib/format'
import { useAuthStore } from '@/stores/auth'
import { employmentTypeLabel, type ApplicationDetail, type Vacancy } from '@/types/recruitment'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const vacancy = ref<Vacancy | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const applying = ref(false)

async function handleApply() {
  if (!vacancy.value) return
  if (!auth.user) {
    await router.push('/daftar')
    return
  }
  if (!auth.hasRole('applicant')) {
    toast.error('Akun staf tidak dapat melamar. Gunakan akun pelamar.')
    return
  }
  applying.value = true
  try {
    const created = await apiFetch<ApplicationDetail>('/applications', {
      method: 'POST',
      body: JSON.stringify({ vacancyId: vacancy.value.id }),
    })
    toast.success('Lamaran dibuat. Lengkapi formulirnya.')
    await router.push(`/lamaran/${created.code}/isi`)
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Lamaran gagal dibuat.')
  } finally {
    applying.value = false
  }
}

async function load() {
  loading.value = true
  error.value = null
  try {
    vacancy.value = await apiFetch<Vacancy>(`/public/vacancies/${String(route.params.slug)}`)
  } catch (caught) {
    error.value =
      caught instanceof ApiError ? caught.message : 'Detail lowongan tidak dapat dimuat.'
    vacancy.value = null
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="page-shell py-12 lg:py-16">
    <Button as-child variant="ghost" class="min-h-11 px-2">
      <RouterLink to="/lowongan">
        <ArrowLeft class="size-4" />
        Semua lowongan
      </RouterLink>
    </Button>

    <div
      v-if="loading"
      class="mt-8"
      role="status"
      aria-busy="true"
      aria-label="Memuat detail lowongan"
    >
      <span class="sr-only">Memuat detail lowongan…</span>
      <Skeleton class="h-5 w-40" />
      <Skeleton class="mt-4 h-10 w-full max-w-xl" />
      <Skeleton class="mt-3 h-5 w-full max-w-md" />
      <div class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Skeleton v-for="index in 4" :key="index" class="h-24 w-full" />
      </div>
      <Skeleton class="mt-6 h-48 w-full" />
    </div>

    <EmptyState
      v-else-if="error || !vacancy"
      class="mt-10"
      title="Lowongan tidak ditemukan"
      :description="error ?? 'Lowongan ini sudah tidak dibuka.'"
    >
      <template #icon>
        <Briefcase class="size-5" />
      </template>
      <template #action>
        <Button as-child variant="outline" class="min-h-11">
          <RouterLink to="/lowongan">Lihat lowongan lain</RouterLink>
        </Button>
      </template>
    </EmptyState>

    <template v-else>
      <div class="mt-8 max-w-3xl">
        <div class="flex flex-wrap gap-2">
          <Badge variant="outline">{{ employmentTypeLabel(vacancy.employmentType) }}</Badge>
          <Badge variant="outline">{{ vacancy.position.name }}</Badge>
        </div>
        <h1 class="mt-4 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          {{ vacancy.title }}
        </h1>
      </div>

      <div class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader class="space-y-1.5">
            <span class="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Building2 class="size-4" /> Unit kerja
            </span>
            <CardTitle class="text-base">{{ vacancy.workUnit.name }}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader class="space-y-1.5">
            <span class="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Users class="size-4" /> Kuota
            </span>
            <CardTitle class="text-base">{{ vacancy.quota }} orang</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader class="space-y-1.5">
            <span class="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <MapPin class="size-4" /> Lokasi
            </span>
            <CardTitle class="text-base">{{ vacancy.location ?? 'Menyesuaikan' }}</CardTitle>
          </CardHeader>
        </Card>
        <Card v-if="vacancy.educationLevel">
          <CardHeader class="space-y-1.5">
            <span class="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <GraduationCap class="size-4" /> Kualifikasi pendidikan
            </span>
            <CardTitle class="text-base">
              {{ vacancy.educationLevel.code }} - {{ vacancy.educationLevel.name }}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader class="space-y-1.5">
            <span class="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <CalendarRange class="size-4" /> Periode lamaran
            </span>
            <CardTitle class="text-base">
              {{ formatDateID(vacancy.openedAt) }} – {{ formatDateID(vacancy.closedAt) }}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card class="mt-6">
        <CardHeader>
          <CardTitle>Deskripsi pekerjaan</CardTitle>
        </CardHeader>
        <CardContent>
          <p class="whitespace-pre-line text-sm leading-relaxed">{{ vacancy.description }}</p>
          <p class="mt-6 text-sm text-muted-foreground">
            Pendaftaran dibuka {{ formatDateID(vacancy.openedAt) }} sampai
            {{ formatDateID(vacancy.closedAt) }}<template v-if="vacancy.announcementAt">
              . Pengumuman dijadwalkan {{ formatDateID(vacancy.announcementAt) }}</template
            >.
          </p>
          <Button class="mt-6 min-h-11" :disabled="applying" @click="handleApply">
            {{ applying ? 'Memproses…' : auth.user ? 'Mulai lamaran' : 'Buat akun untuk melamar' }}
          </Button>
        </CardContent>
      </Card>
    </template>
  </div>
</template>
