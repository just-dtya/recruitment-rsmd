<script setup lang="ts">
import { ArrowDown, ArrowUp, ArrowUpDown, IdCard, Inbox, Printer, Search } from 'lucide-vue-next'
import { computed, onMounted, reactive, ref } from 'vue'
import { toast } from 'vue-sonner'
import AdminApplicationDetailPanel from '@/components/app/AdminApplicationDetailPanel.vue'
import ApplicantPdfPreviewDialog from '@/components/app/ApplicantPdfPreviewDialog.vue'
import EmptyState from '@/components/app/EmptyState.vue'
import PageHeader from '@/components/app/PageHeader.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Sheet } from '@/components/ui/sheet'
import { ApiError, apiFetch } from '@/lib/api'
import { formatDateID } from '@/lib/format'
import { isParticipantCardReady } from '@/lib/participant-card'
import {
  APPLICATION_STATUS_LABEL,
  NEXT_STATUSES,
  applicationStatusLabel,
  type AdminApplicationSummary,
  type PaginatedApplications,
  type Vacancy,
} from '@/types/recruitment'

const PER_PAGE = 20

const items = ref<AdminApplicationSummary[]>([])
const vacancies = ref<Vacancy[]>([])
const total = ref(0)
const page = ref(1)
const loading = ref(true)
const error = ref<string | null>(null)
const selectedId = ref<number | null>(null)
const detailOpen = ref(false)
const panelKey = ref(0)
const transitioningId = ref<number | null>(null)
const previewOpen = ref(false)
const previewApplicationId = ref<number | null>(null)

type SortField = 'createdAt' | 'submittedAt' | 'status' | 'code' | 'applicantName' | 'vacancyTitle'
const sortBy = ref<SortField>('createdAt')
const sortDir = ref<'asc' | 'desc'>('desc')

const filters = reactive({ status: '', vacancyId: '', search: '' })

const statusOptions = Object.entries(APPLICATION_STATUS_LABEL)
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / PER_PAGE)))

async function load() {
  loading.value = true
  error.value = null
  try {
    const params = new URLSearchParams()
    if (filters.status) params.set('status', filters.status)
    if (filters.vacancyId) params.set('vacancyId', filters.vacancyId)
    if (filters.search.trim()) params.set('search', filters.search.trim())
    params.set('page', String(page.value))
    params.set('perPage', String(PER_PAGE))
    params.set('sortBy', sortBy.value)
    params.set('sortDir', sortDir.value)
    const data = await apiFetch<PaginatedApplications>(`/admin/applications?${params.toString()}`)
    items.value = data.items
    total.value = data.total
    if (!items.value.some((item) => item.id === selectedId.value)) {
      selectedId.value = items.value[0]?.id ?? null
    }
  } catch (caught) {
    error.value =
      caught instanceof ApiError ? caught.message : 'Lamaran tidak dapat dimuat.'
    items.value = []
    total.value = 0
    selectedId.value = null
  } finally {
    loading.value = false
  }
}

async function loadVacancies() {
  try {
    vacancies.value = (await apiFetch<Vacancy[]>('/admin/vacancies')).filter(
      (item) => item.status !== 'ARCHIVED',
    )
  } catch {
    vacancies.value = []
  }
}

function applyFilters() {
  page.value = 1
  void load()
}

function changePage(nextPage: number) {
  page.value = Math.min(Math.max(1, nextPage), totalPages.value)
  void load()
}

function selectApplication(id: number) {
  selectedId.value = id
  detailOpen.value = true
}

function sortIconFor(field: SortField) {
  if (sortBy.value !== field) return ArrowUpDown
  return sortDir.value === 'asc' ? ArrowUp : ArrowDown
}

function ariaSortFor(field: SortField): 'ascending' | 'descending' | undefined {
  if (sortBy.value !== field) return undefined
  return sortDir.value === 'asc' ? 'ascending' : 'descending'
}

function toggleSort(field: SortField) {
  if (sortBy.value === field) {
    sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
  } else {
    sortBy.value = field
    sortDir.value = field === 'createdAt' || field === 'submittedAt' ? 'desc' : 'asc'
  }
  page.value = 1
  void load()
}

function onPanelDeleted() {
  detailOpen.value = false
  void load()
}

function nextStatusesFor(status: string): string[] {
  return NEXT_STATUSES[status] ?? []
}

async function handleRowTransition(application: AdminApplicationSummary, toStatus: string) {
  transitioningId.value = application.id
  try {
    await apiFetch(`/admin/applications/${application.id}/transition`, {
      method: 'POST',
      body: JSON.stringify({ toStatus }),
    })
    toast.success(`Status diubah ke ${applicationStatusLabel(toStatus)}.`)
    await load()
    if (application.id === selectedId.value) panelKey.value++
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Status gagal diubah.')
  } finally {
    transitioningId.value = null
  }
}

const previewInitialTab = ref<'pdf' | 'card'>('pdf')

function openRowPreview(application: AdminApplicationSummary, tab: 'pdf' | 'card' = 'pdf') {
  previewApplicationId.value = application.id
  previewInitialTab.value = tab
  previewOpen.value = true
}

onMounted(() => {
  void loadVacancies()
  void load()
})
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Lamaran"
      description="Pantau lamaran masuk, periksa berkas, dan lanjutkan ke tahapan seleksi berikutnya."
    />

    <Alert v-if="error" variant="destructive">
      <AlertTitle>Lamaran tidak dapat dimuat</AlertTitle>
      <AlertDescription>
        {{ error }}
        <span class="mt-3 block">
          <Button variant="outline" size="sm" class="min-h-11" @click="load">Coba lagi</Button>
        </span>
      </AlertDescription>
    </Alert>

    <form
      v-if="!error"
      class="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end"
      @submit.prevent="applyFilters"
    >
      <div class="space-y-1 sm:w-44">
        <Label for="filter-status" class="text-xs">Status</Label>
        <Select id="filter-status" v-model="filters.status" @update:model-value="applyFilters">
          <SelectTrigger>
            <SelectValue placeholder="Semua status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="[value, label] in statusOptions" :key="value" :value="value">
              {{ label }}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div class="space-y-1 sm:w-52">
        <Label for="filter-vacancy" class="text-xs">Lowongan</Label>
        <Select id="filter-vacancy" v-model="filters.vacancyId" @update:model-value="applyFilters">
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
      <div class="min-w-40 flex-1 space-y-1">
        <Label for="filter-search" class="text-xs">Cari</Label>
        <Input id="filter-search" v-model="filters.search" placeholder="Kode, nama, atau email" />
      </div>
      <Button type="submit" class="min-h-11">
        <Search class="size-4" />
        Cari
      </Button>
    </form>

    <div v-if="!error">
      <div class="min-w-0 space-y-5">
        <Card>
          <CardHeader>
            <CardTitle>{{ total }} lamaran</CardTitle>
            <CardDescription>
              Klik lamaran untuk melihat detail pelamar di kanan, atau lanjutkan tahapan langsung
              dari tombol aksi.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div
              v-if="loading"
              class="space-y-3"
              role="status"
              aria-busy="true"
              aria-label="Memuat lamaran"
            >
              <span class="sr-only">Memuat lamaran…</span>
              <Skeleton v-for="index in 5" :key="index" class="h-16 w-full" />
            </div>

            <EmptyState
              v-else-if="items.length === 0"
              title="Tidak ada lamaran"
              description="Belum ada lamaran yang cocok dengan filter yang dipilih."
            >
              <template #icon>
                <Inbox class="size-5" />
              </template>
            </EmptyState>

            <Table v-else>
              <TableHeader>
                <TableRow>
                  <TableHead :aria-sort="ariaSortFor('applicantName')">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      class="-ml-2 min-h-11 gap-1 px-2"
                      @click="toggleSort('applicantName')"
                    >
                      Pelamar
                      <component :is="sortIconFor('applicantName')" class="size-3.5 opacity-70" />
                    </Button>
                  </TableHead>
                  <TableHead :aria-sort="ariaSortFor('vacancyTitle')">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      class="-ml-2 min-h-11 gap-1 px-2"
                      @click="toggleSort('vacancyTitle')"
                    >
                      Lowongan
                      <component :is="sortIconFor('vacancyTitle')" class="size-3.5 opacity-70" />
                    </Button>
                  </TableHead>
                  <TableHead :aria-sort="ariaSortFor('status')">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      class="-ml-2 min-h-11 gap-1 px-2"
                      @click="toggleSort('status')"
                    >
                      Status
                      <component :is="sortIconFor('status')" class="size-3.5 opacity-70" />
                    </Button>
                  </TableHead>
                  <TableHead :aria-sort="ariaSortFor('submittedAt')">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      class="-ml-2 min-h-11 gap-1 px-2"
                      @click="toggleSort('submittedAt')"
                    >
                      Tanggal
                      <component :is="sortIconFor('submittedAt')" class="size-3.5 opacity-70" />
                    </Button>
                  </TableHead>
                  <TableHead class="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow
                  v-for="application in items"
                  :key="application.id"
                  tabindex="0"
                  class="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  :class="{
                    'bg-accent hover:bg-accent': application.id === selectedId,
                  }"
                  :aria-current="application.id === selectedId ? 'true' : undefined"
                  @click="selectApplication(application.id)"
                  @keydown.enter="selectApplication(application.id)"
                  @keydown.space.prevent="selectApplication(application.id)"
                >
                  <TableCell>
                    <span class="block max-w-56 truncate font-medium">
                      {{ application.applicant.name }}
                    </span>
                    <span class="block max-w-56 truncate text-xs text-muted-foreground">
                      {{ application.applicant.email }} • {{ application.code }}
                    </span>
                  </TableCell>
                  <TableCell class="max-w-44">
                    <span class="block truncate">{{ application.vacancy.title }}</span>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {{ applicationStatusLabel(application.status) }}
                    </Badge>
                  </TableCell>
                  <TableCell class="whitespace-nowrap text-muted-foreground">
                    {{
                      application.submittedAt
                        ? formatDateID(application.submittedAt)
                        : formatDateID(application.createdAt)
                    }}
                  </TableCell>
                  <TableCell>
                    <div class="flex flex-wrap justify-end gap-1.5" @click.stop @keydown.stop>
                      <Button
                        variant="outline"
                        size="icon"
                        class="size-11 shrink-0"
                        :aria-label="`Preview PDF ${application.applicant.name}`"
                        title="Preview PDF"
                        @click="openRowPreview(application)"
                      >
                        <Printer class="size-4" />
                      </Button>
                      <Button
                        v-if="isParticipantCardReady(application.status)"
                        variant="outline"
                        size="icon"
                        class="size-11 shrink-0"
                        :aria-label="`Kartu Tanda Peserta ${application.applicant.name}`"
                        title="Kartu Tanda Peserta"
                        @click="openRowPreview(application, 'card')"
                      >
                        <IdCard class="size-4" />
                      </Button>
                      <template v-if="nextStatusesFor(application.status).length > 0">
                        <Button
                          v-for="(status, index) in nextStatusesFor(application.status)"
                          :key="status"
                          size="sm"
                          :variant="index === 0 ? 'default' : 'outline'"
                          class="min-h-11 px-2 text-xs"
                          :disabled="transitioningId !== null"
                          :aria-label="`Ubah status ${application.applicant.name} ke ${applicationStatusLabel(status)}`"
                          @click="handleRowTransition(application, status)"
                        >
                          {{
                            transitioningId === application.id
                              ? 'Memproses…'
                              : applicationStatusLabel(status)
                          }}
                        </Button>
                      </template>
                      <span v-else class="text-xs text-muted-foreground">—</span>
                    </div>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>

            <div v-if="totalPages > 1" class="mt-5 flex items-center justify-between gap-3">
              <p class="text-sm text-muted-foreground">
                Halaman {{ page }} dari {{ totalPages }}
              </p>
              <div class="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  class="min-h-11"
                  :disabled="page <= 1 || loading"
                  @click="changePage(page - 1)"
                >
                  Sebelumnya
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  class="min-h-11"
                  :disabled="page >= totalPages || loading"
                  @click="changePage(page + 1)"
                >
                  Berikutnya
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Sheet
        v-model:open="detailOpen"
        side="right"
        title="Detail pelamar"
        class="w-[min(44rem,100vw)]"
      >
        <div class="min-h-0 flex-1 overflow-y-auto pr-1">
          <AdminApplicationDetailPanel
            v-if="selectedId"
            :key="`${selectedId}-${panelKey}`"
            :application-id="selectedId"
            @deleted="onPanelDeleted"
          />
        </div>
      </Sheet>

      <ApplicantPdfPreviewDialog
        v-model:open="previewOpen"
        :application-id="previewApplicationId"
        :initial-tab="previewInitialTab"
      />
    </div>
  </div>
</template>
