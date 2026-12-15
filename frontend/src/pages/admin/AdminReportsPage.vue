<script setup lang="ts">
import { BarChart3, Download, FileSpreadsheet } from 'lucide-vue-next'
import { computed, onMounted, reactive, ref } from 'vue'
import { toast } from 'vue-sonner'
import EmptyState from '@/components/app/EmptyState.vue'
import PageHeader from '@/components/app/PageHeader.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ApiError, apiFetch } from '@/lib/api'
import { formatDateID } from '@/lib/format'
import {
  applicationStatusLabel,
  exportTypeLabel,
  vacancyStatusLabel,
  type FunnelRow,
  type ReportExport,
  type ReportSummary,
  type Vacancy,
  type VacancyRecap,
} from '@/types/recruitment'

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api/v1'

const summary = ref<ReportSummary | null>(null)
const funnel = ref<FunnelRow[]>([])
const vacancies = ref<Vacancy[]>([])
const exportsList = ref<ReportExport[]>([])
const recap = ref<VacancyRecap | null>(null)
const loading = ref(true)
const recapLoading = ref(false)
const error = ref<string | null>(null)

const exportForm = reactive({ type: 'APPLICATIONS' as 'APPLICATIONS' | 'VACANCY_SUMMARY', vacancyId: '' })
const recapVacancyId = ref('')
const creatingExport = ref(false)

const summaryCards = computed(() => {
  if (!summary.value) return []
  return [
    { label: 'Lowongan terpublikasi', value: summary.value.vacanciesPublished, note: `dari ${summary.value.vacanciesTotal} lowongan` },
    { label: 'Lamaran terkirim', value: summary.value.applicationsSubmitted, note: `dari ${summary.value.applicationsTotal} lamaran` },
    { label: 'Berkas menunggu', value: summary.value.documentsPending, note: `${summary.value.documentsVerified} terverifikasi` },
    { label: 'Sanggah menunggu', value: summary.value.objectionsPending, note: 'Perlu ditindaklanjuti' },
  ]
})

const maxFunnelCount = computed(() => Math.max(1, ...funnel.value.map((row) => row.count)))

async function loadAll() {
  loading.value = true
  error.value = null
  try {
    const [summaryData, funnelData, vacancyData, exportData] = await Promise.all([
      apiFetch<ReportSummary>('/admin/reports/summary'),
      apiFetch<FunnelRow[]>('/admin/reports/funnel'),
      apiFetch<Vacancy[]>('/admin/vacancies').catch(() => []),
      apiFetch<ReportExport[]>('/admin/exports').catch(() => []),
    ])
    summary.value = summaryData
    funnel.value = funnelData
    vacancies.value = vacancyData.filter((item) => item.status !== 'ARCHIVED')
    exportsList.value = exportData
  } catch (caught) {
    error.value =
      caught instanceof ApiError ? caught.message : 'Laporan tidak dapat dimuat.'
  } finally {
    loading.value = false
  }
}

async function loadRecap() {
  if (!recapVacancyId.value) {
    recap.value = null
    return
  }
  recapLoading.value = true
  try {
    recap.value = await apiFetch<VacancyRecap>(`/admin/reports/vacancies/${recapVacancyId.value}`)
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Rekap tidak dapat dimuat.')
    recap.value = null
  } finally {
    recapLoading.value = false
  }
}

async function handleCreateExport() {
  creatingExport.value = true
  try {
    await apiFetch<ReportExport>('/admin/exports', {
      method: 'POST',
      body: JSON.stringify({
        type: exportForm.type,
        ...(exportForm.vacancyId ? { vacancyId: Number(exportForm.vacancyId) } : {}),
      }),
    })
    toast.success('Ekspor dibuat. Unduh dari daftar di bawah.')
    exportsList.value = await apiFetch<ReportExport[]>('/admin/exports')
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Ekspor gagal dibuat.')
  } finally {
    creatingExport.value = false
  }
}

function exportDownloadUrl(id: number): string {
  return `${API_BASE}/admin/exports/${id}/download`
}

onMounted(loadAll)
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Laporan"
      description="Ringkasan penerimaan, funnel tahapan, rekap per lowongan, dan ekspor data."
    />

    <Alert v-if="error" variant="destructive">
      <AlertTitle>Laporan tidak dapat dimuat</AlertTitle>
      <AlertDescription>
        {{ error }}
        <span class="mt-3 block">
          <Button variant="outline" size="sm" class="min-h-11" @click="loadAll">Coba lagi</Button>
        </span>
      </AlertDescription>
    </Alert>

    <div
      v-if="loading"
      class="space-y-5"
      role="status"
      aria-busy="true"
      aria-label="Memuat laporan"
    >
      <span class="sr-only">Memuat laporan…</span>
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Skeleton v-for="index in 4" :key="index" class="h-28 w-full" />
      </div>
      <Skeleton class="h-72 w-full" />
    </div>

    <template v-else-if="summary">
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card v-for="card in summaryCards" :key="card.label">
          <CardHeader class="space-y-1.5">
            <p class="text-xs text-muted-foreground">{{ card.label }}</p>
            <p class="text-2xl font-semibold tracking-tight">{{ card.value }}</p>
            <p class="text-xs text-muted-foreground">{{ card.note }}</p>
          </CardHeader>
        </Card>
      </div>

      <div class="grid items-start gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Funnel tahapan</CardTitle>
            <CardDescription>Jumlah lamaran pada setiap tahapan seleksi.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tahapan</TableHead>
                  <TableHead class="text-right">Jumlah</TableHead>
                  <TableHead class="w-40">Proporsi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-for="row in funnel" :key="row.status">
                  <TableCell>{{ applicationStatusLabel(row.status) }}</TableCell>
                  <TableCell class="text-right tabular-nums">
                    {{ row.count }}
                    <span class="text-muted-foreground">({{ row.percentOfTotal }}%)</span>
                  </TableCell>
                  <TableCell>
                    <Progress :model-value="(row.count / maxFunnelCount) * 100" />
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Rekap per lowongan</CardTitle>
            <CardDescription>Pilih lowongan untuk melihat ringkasan tahapannya.</CardDescription>
          </CardHeader>
          <CardContent class="space-y-4">
            <div class="space-y-1.5">
              <Label for="recap-vacancy">Lowongan</Label>
              <Select id="recap-vacancy" v-model="recapVacancyId" @update:model-value="loadRecap">
                <SelectTrigger>
                  <SelectValue placeholder="Pilih lowongan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem v-for="vacancy in vacancies" :key="vacancy.id" :value="String(vacancy.id)">
                    {{ vacancy.title }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div
              v-if="recapLoading"
              role="status"
              aria-busy="true"
              aria-label="Memuat rekap lowongan"
            >
              <span class="sr-only">Memuat rekap lowongan…</span>
              <Skeleton class="h-40 w-full" />
            </div>

            <EmptyState
              v-else-if="!recap"
              title="Pilih lowongan"
              description="Rekap tahapan, wawancara, dan sanggah akan tampil di sini."
            >
              <template #icon>
                <BarChart3 class="size-5" />
              </template>
            </EmptyState>

            <div v-else class="space-y-3 text-sm">
              <p>
                <span class="font-medium">{{ recap.vacancy.code }}</span> •
                {{ vacancyStatusLabel(recap.vacancy.status) }} • Kuota
                {{ recap.vacancy.quota }} orang
              </p>
              <dl class="grid grid-cols-2 gap-3">
                <div class="rounded-md border border-border px-3 py-2">
                  <dt class="text-xs text-muted-foreground">Wawancara selesai</dt>
                  <dd class="mt-0.5 font-semibold tabular-nums">
                    {{ recap.interviewsCompleted }} / {{ recap.interviewsTotal }}
                  </dd>
                </div>
                <div class="rounded-md border border-border px-3 py-2">
                  <dt class="text-xs text-muted-foreground">Rata-rata skor wawancara</dt>
                  <dd class="mt-0.5 font-semibold tabular-nums">
                    {{ recap.averageInterviewScore ?? '—' }}
                  </dd>
                </div>
                <div class="rounded-md border border-border px-3 py-2">
                  <dt class="text-xs text-muted-foreground">Sanggahan</dt>
                  <dd class="mt-0.5 font-semibold tabular-nums">{{ recap.objectionsCount }}</dd>
                </div>
                <div class="rounded-md border border-border px-3 py-2">
                  <dt class="text-xs text-muted-foreground">Diterima</dt>
                  <dd class="mt-0.5 font-semibold tabular-nums">
                    {{ recap.funnel.find((row) => row.status === 'ACCEPTED')?.count ?? 0 }}
                  </dd>
                </div>
              </dl>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Ekspor data</CardTitle>
          <CardDescription>Unduh data lamaran atau rekap lowongan dalam format CSV.</CardDescription>
        </CardHeader>
        <CardContent class="space-y-5">
          <form class="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]" @submit.prevent="handleCreateExport">
            <div class="space-y-1.5">
              <Label for="export-type">Jenis ekspor</Label>
              <Select id="export-type" v-model="exportForm.type">
                <SelectTrigger>
                  <SelectValue placeholder="Pilih jenis" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="APPLICATIONS">Data lamaran</SelectItem>
                  <SelectItem value="VACANCY_SUMMARY">Rekap lowongan</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div class="space-y-1.5">
              <Label for="export-vacancy">Lowongan (opsional)</Label>
              <Select id="export-vacancy" v-model="exportForm.vacancyId">
                <SelectTrigger>
                  <SelectValue placeholder="Semua lowongan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem v-for="vacancy in vacancies" :key="vacancy.id" :value="String(vacancy.id)">
                    {{ vacancy.title }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" class="min-h-11 self-end" :disabled="creatingExport">
              <FileSpreadsheet class="size-4" />
              {{ creatingExport ? 'Membuat…' : 'Buat ekspor' }}
            </Button>
          </form>

          <div class="border-t border-border pt-4">
            <p class="text-sm font-medium">Ekspor terakhir</p>
            <p v-if="exportsList.length === 0" class="mt-2 text-sm text-muted-foreground">
              Belum ada ekspor yang dibuat.
            </p>
            <Table v-else class="mt-2">
              <TableHeader>
                <TableRow>
                  <TableHead>Jenis ekspor</TableHead>
                  <TableHead>Dibuat</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead class="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-for="item in exportsList" :key="item.id">
                  <TableCell class="font-medium">{{ exportTypeLabel(item.type) }}</TableCell>
                  <TableCell class="whitespace-nowrap text-muted-foreground">
                    {{ formatDateID(item.createdAt) }}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {{ item.status === 'DONE' ? 'Siap unduh' : item.status === 'FAILED' ? 'Gagal' : 'Diproses' }}
                    </Badge>
                  </TableCell>
                  <TableCell class="text-right">
                    <Button
                      v-if="item.status === 'DONE'"
                      as-child
                      variant="outline"
                      size="sm"
                      class="min-h-11"
                    >
                      <a :href="exportDownloadUrl(item.id)">
                        <Download class="size-4" />
                        Unduh CSV
                      </a>
                    </Button>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </template>
  </div>
</template>
