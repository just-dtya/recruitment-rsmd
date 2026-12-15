<script setup lang="ts">
import { ArrowLeft, CalendarClock, Check, X } from 'lucide-vue-next'
import { computed, onMounted, reactive, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { toast } from 'vue-sonner'
import EmptyState from '@/components/app/EmptyState.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { ApiError, apiFetch } from '@/lib/api'
import { formatDateID } from '@/lib/format'
import { useAuthStore } from '@/stores/auth'
import {
  interviewModeLabel,
  interviewStatusLabel,
  type Interview,
} from '@/types/recruitment'

const route = useRoute()
const auth = useAuthStore()
const interviewId = Number(route.params.id)

const interview = ref<Interview | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)
const scoring = ref(false)
const acting = ref(false)

const scoreForm = reactive({ totalScore: 0, recommendation: '', notes: '' })

const canScore = computed(() => {
  if (!interview.value) return false
  return auth.hasRole('admin', 'hrd', 'interviewer')
})

async function load() {
  loading.value = true
  loadError.value = null
  try {
    interview.value = await apiFetch<Interview>(`/admin/interviews/${interviewId}`)
  } catch (caught) {
    loadError.value =
      caught instanceof ApiError ? caught.message : 'Wawancara tidak dapat dimuat.'
    interview.value = null
  } finally {
    loading.value = false
  }
}

async function handleScore() {
  scoring.value = true
  try {
    await apiFetch(`/admin/interviews/${interviewId}/scores`, {
      method: 'POST',
      body: JSON.stringify({
        totalScore: Number(scoreForm.totalScore),
        recommendation: scoreForm.recommendation || undefined,
        notes: scoreForm.notes || undefined,
      }),
    })
    toast.success('Penilaian tersimpan.')
    await load()
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Penilaian gagal disimpan.')
  } finally {
    scoring.value = false
  }
}

async function handleAction(action: 'cancel' | 'complete') {
  acting.value = true
  try {
    await apiFetch<Interview>(`/admin/interviews/${interviewId}/${action}`, { method: 'POST' })
    toast.success(action === 'complete' ? 'Wawancara ditandai selesai.' : 'Wawancara dibatalkan.')
    await load()
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Aksi gagal dijalankan.')
  } finally {
    acting.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-6">
    <Button as-child variant="ghost" class="min-h-11 px-2">
      <RouterLink to="/admin/wawancara">
        <ArrowLeft class="size-4" />
        Semua wawancara
      </RouterLink>
    </Button>

    <div
      v-if="loading"
      class="space-y-5"
      role="status"
      aria-busy="true"
      aria-label="Memuat detail wawancara"
    >
      <span class="sr-only">Memuat detail wawancara…</span>
      <Skeleton class="h-9 w-full max-w-md" />
      <div class="grid gap-5 lg:grid-cols-[1.3fr_0.7fr]">
        <Skeleton class="h-64 w-full" />
        <Skeleton class="h-64 w-full" />
      </div>
    </div>

    <EmptyState
      v-else-if="loadError || !interview"
      title="Wawancara tidak ditemukan"
      :description="loadError ?? 'Wawancara ini tidak tersedia.'"
    >
      <template #icon>
        <CalendarClock class="size-5" />
      </template>
      <template #action>
        <Button class="min-h-11" @click="load">Coba lagi</Button>
      </template>
    </EmptyState>

    <template v-else>
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {{ interview.applicationCode }}
          </p>
          <h1 class="mt-1 text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
            {{ interview.applicant.name }} — {{ interview.vacancy.title }}
          </h1>
          <p class="mt-1 text-sm text-muted-foreground">
            {{ formatDateID(interview.scheduledAt) }} • {{ interview.durationMinutes }} menit •
            {{ interviewModeLabel(interview.mode) }}
            <template v-if="interview.location"> • {{ interview.location }}</template>
          </p>
        </div>
        <Badge variant="outline" class="shrink-0">
          {{ interviewStatusLabel(interview.status) }}
        </Badge>
      </div>

      <a
        v-if="interview.meetingUrl"
        :href="interview.meetingUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4"
      >
        Buka ruang pertemuan
      </a>

      <div class="grid items-start gap-5 lg:grid-cols-[1.3fr_0.7fr]">
        <div class="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Panelis</CardTitle>
            </CardHeader>
            <CardContent>
              <p v-if="interview.panelists.length === 0" class="text-sm text-muted-foreground">
                Belum ada panelis yang ditetapkan.
              </p>
              <Table v-else>
                <TableHeader>
                  <TableRow>
                    <TableHead>Panelis</TableHead>
                    <TableHead>Email</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow v-for="panelist in interview.panelists" :key="panelist.id">
                    <TableCell class="font-medium">{{ panelist.user.name }}</TableCell>
                    <TableCell class="text-muted-foreground">{{ panelist.user.email }}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div class="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>Penilaian panelis</CardTitle>
                <Badge v-if="interview.averageScore !== null" variant="outline">
                  Rata-rata {{ interview.averageScore }}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <p v-if="interview.scores.length === 0" class="text-sm text-muted-foreground">
                Belum ada penilaian masuk.
              </p>
              <Table v-else>
                <TableHeader>
                  <TableRow>
                    <TableHead>Panelis</TableHead>
                    <TableHead>Skor</TableHead>
                    <TableHead>Rekomendasi</TableHead>
                    <TableHead>Catatan</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow v-for="score in interview.scores" :key="score.id">
                    <TableCell class="font-medium">{{ score.panelistName }}</TableCell>
                    <TableCell class="tabular-nums">{{ score.totalScore }}</TableCell>
                    <TableCell>{{ score.recommendation ?? '—' }}</TableCell>
                    <TableCell>
                      <span class="block max-w-64 whitespace-pre-line text-muted-foreground">
                        {{ score.notes ?? '—' }}
                      </span>
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>

        <div class="space-y-5">
          <Card v-if="interview.status === 'SCHEDULED' && auth.hasRole('admin', 'hrd')">
            <CardHeader>
              <CardTitle>Status wawancara</CardTitle>
            </CardHeader>
            <CardContent class="flex flex-col gap-2 sm:flex-row lg:flex-col">
              <Button class="min-h-11 flex-1" :disabled="acting" @click="handleAction('complete')">
                <Check class="size-4" />
                Tandai selesai
              </Button>
              <Button variant="outline" class="min-h-11 flex-1" :disabled="acting" @click="handleAction('cancel')">
                <X class="size-4" />
                Batalkan
              </Button>
            </CardContent>
          </Card>

          <Card v-if="canScore && interview.status !== 'CANCELLED'">
            <CardHeader>
              <CardTitle>Penilaian saya</CardTitle>
              <CardDescription>Skor skala 0–100. Menyimpan ulang menimpa skor Anda sebelumnya.</CardDescription>
            </CardHeader>
            <CardContent>
              <form class="space-y-4" @submit.prevent="handleScore">
                <div class="space-y-1.5">
                  <Label for="score-total">Skor total (0–100)</Label>
                  <Input id="score-total" v-model="scoreForm.totalScore" type="number" min="0" max="100" step="0.01" required />
                </div>
                <div class="space-y-1.5">
                  <Label for="score-recommendation">Rekomendasi</Label>
                  <Input id="score-recommendation" v-model="scoreForm.recommendation" placeholder="mis. Lanjut / Tidak lanjut" />
                </div>
                <div class="space-y-1.5">
                  <Label for="score-notes">Catatan</Label>
                  <Textarea id="score-notes" v-model="scoreForm.notes" :rows="3" />
                </div>
                <Button type="submit" class="min-h-11 w-full" :disabled="scoring">
                  {{ scoring ? 'Menyimpan…' : 'Simpan penilaian' }}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </template>
  </div>
</template>
