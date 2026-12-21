<script setup lang="ts">
import { Briefcase, Database, Plus, Trash2 } from 'lucide-vue-next'
import { computed, onMounted, reactive, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { toast } from 'vue-sonner'
import EmptyState from '@/components/app/EmptyState.vue'
import PageHeader from '@/components/app/PageHeader.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { AlertDialog } from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { ApiError, apiFetch } from '@/lib/api'
import { formatDateID } from '@/lib/format'
import {
  employmentTypeLabel,
  vacancyStatusLabel,
  type EducationLevel,
  type EmploymentType,
  type FormVersion,
  type Position,
  type Vacancy,
} from '@/types/recruitment'

const vacancies = ref<Vacancy[]>([])
const positions = ref<Position[]>([])
const formVersions = ref<FormVersion[]>([])
const employmentTypeOptions = ref<EmploymentType[]>([])
const educationLevelOptions = ref<EducationLevel[]>([])
const loading = ref(true)
const submitting = ref(false)
const actingId = ref<number | null>(null)
const confirmingDeleteId = ref<number | null>(null)
const deleteDialogOpen = computed({
  get: () => confirmingDeleteId.value !== null,
  set: (value) => {
    if (!value) confirmingDeleteId.value = null
  },
})
const deleteTarget = computed(
  () => vacancies.value.find((vacancy) => vacancy.id === confirmingDeleteId.value) ?? null,
)
const error = ref<string | null>(null)
const createOpen = ref(false)

const form = reactive({
  title: '',
  positionId: '',
  educationLevelId: '',
  formVersionId: '',
  employmentType: '',
  quota: 1,
  location: '',
  openedAt: '',
  closedAt: '',
  description: '',
})

function employmentTypeName(code: string): string {
  return employmentTypeOptions.value.find((item) => item.code === code)?.name ?? employmentTypeLabel(code)
}

function educationLevelName(vacancy: Vacancy): string {
  if (vacancy.educationLevel?.name) return vacancy.educationLevel.name
  const found = educationLevelOptions.value.find((item) => item.id === vacancy.educationLevelId)
  return found ? `${found.code} - ${found.name}` : '—'
}

const hasPositions = computed(() => positions.value.length > 0)
const archiveTab = ref<'aktif' | 'arsip'>('aktif')
const showArchived = computed(() => archiveTab.value === 'arsip')
const archivedCount = computed(
  () => vacancies.value.filter((item) => item.status === 'ARCHIVED').length,
)
const visibleVacancies = computed(() =>
  vacancies.value.filter((item) =>
    showArchived.value ? item.status === 'ARCHIVED' : item.status !== 'ARCHIVED',
  ),
)

async function loadAll() {
  loading.value = true
  error.value = null
  try {
    const [vacancyData, positionData, formVersionData, employmentTypeData, educationLevelData] =
      await Promise.all([
        apiFetch<Vacancy[]>('/admin/vacancies'),
        apiFetch<Position[]>('/admin/master-data/positions'),
        apiFetch<FormVersion[]>('/admin/form-template-versions?status=PUBLISHED'),
        apiFetch<EmploymentType[]>('/admin/master-data/employment-types'),
        apiFetch<EducationLevel[]>('/admin/master-data/education-levels'),
      ])
    vacancies.value = vacancyData
    positions.value = positionData
    formVersions.value = formVersionData
    employmentTypeOptions.value = employmentTypeData
    educationLevelOptions.value = educationLevelData
    if (!employmentTypeData.some((item) => item.code === form.employmentType)) {
      form.employmentType =
        employmentTypeData.find((item) => item.code === 'tetap')?.code ??
        employmentTypeData[0]?.code ??
        ''
    }
  } catch (caught) {
    error.value =
      caught instanceof ApiError ? caught.message : 'Data lowongan tidak dapat dimuat.'
  } finally {
    loading.value = false
  }
}

function toIso(value: string): string {
  return new Date(value).toISOString()
}

function serverFieldMessages(error: unknown): string | null {
  if (!(error instanceof ApiError)) return null
  const details = error.details as { fields?: { message?: string }[] } | undefined
  const messages = (details?.fields ?? []).map((field) => field.message).filter(Boolean)
  return messages.length > 0 ? messages.join(' ') : null
}

async function handleSubmit() {
  if (form.title.trim().length < 3) {
    toast.error('Judul minimal 3 karakter.')
    return
  }
  if (!form.positionId) {
    toast.error('Pilih jabatan terlebih dahulu.')
    return
  }
  if (!form.employmentType) {
    toast.error('Pilih jenis kepegawaian terlebih dahulu.')
    return
  }
  if (!form.educationLevelId) {
    toast.error('Pilih kualifikasi pendidikan terlebih dahulu.')
    return
  }
  if (!Number.isInteger(Number(form.quota)) || Number(form.quota) < 1) {
    toast.error('Kuota minimal 1 orang.')
    return
  }
  if (!form.openedAt || !form.closedAt) {
    toast.error('Lengkapi periode pendaftaran.')
    return
  }
  if (new Date(form.closedAt) <= new Date(form.openedAt)) {
    toast.error('Tanggal tutup harus setelah tanggal buka.')
    return
  }
  if (form.description.trim().length < 10) {
    toast.error('Deskripsi minimal 10 karakter.')
    return
  }
  submitting.value = true
  try {
    await apiFetch<Vacancy>('/admin/vacancies', {
      method: 'POST',
      body: JSON.stringify({
        title: form.title,
        positionId: Number(form.positionId),
        description: form.description,
        employmentType: form.employmentType,
        educationLevelId: Number(form.educationLevelId),
        quota: Number(form.quota),
        location: form.location || undefined,
        openedAt: toIso(form.openedAt),
        closedAt: toIso(form.closedAt),
        ...(form.formVersionId
          ? { formTemplateVersionId: Number(form.formVersionId) }
          : {}),
      }),
    })
    toast.success('Lowongan draft dibuat.')
    createOpen.value = false
    form.title = ''
    form.description = ''
    form.location = ''
    form.openedAt = ''
    form.closedAt = ''
    form.quota = 1
    await loadAll()
  } catch (caught) {
    const fieldMessages = serverFieldMessages(caught)
    toast.error(
      fieldMessages
        ? `Lowongan gagal dibuat: ${fieldMessages}`
        : caught instanceof ApiError
          ? caught.message
          : 'Lowongan gagal dibuat.',
    )
  } finally {
    submitting.value = false
  }
}

async function handleAction(id: number, action: 'publish' | 'close' | 'archive') {
  actingId.value = id
  try {
    await apiFetch<Vacancy>(`/admin/vacancies/${id}/${action}`, { method: 'POST' })
    toast.success(
      action === 'publish' ? 'Lowongan diterbitkan.' : action === 'close' ? 'Lowongan ditutup.' : 'Lowongan diarsipkan.',
    )
    await loadAll()
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Aksi gagal dijalankan.')
  } finally {
    actingId.value = null
  }
}

async function handleDelete(id: number) {
  actingId.value = id
  try {
    await apiFetch<void>(`/admin/vacancies/${id}`, { method: 'DELETE' })
    toast.success('Lowongan dihapus.')
    confirmingDeleteId.value = null
    await loadAll()
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Lowongan gagal dihapus.')
  } finally {
    actingId.value = null
  }
}

onMounted(loadAll)
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Lowongan"
      description="Buat lowongan baru, lalu terbitkan agar dapat dilihat pelamar."
    >
      <template #actions>
        <Button as-child variant="outline" class="min-h-11">
          <RouterLink to="/admin/master-data">
            <Database class="size-4" />
            Master data
          </RouterLink>
        </Button>
        <Button class="min-h-11" @click="createOpen = true">
          <Plus class="size-4" />
          Tambah lowongan
        </Button>
      </template>
    </PageHeader>

    <Alert v-if="error" variant="destructive">
      <AlertTitle>Data tidak dapat dimuat</AlertTitle>
      <AlertDescription>
        {{ error }}
        <span class="mt-3 block">
          <Button variant="outline" size="sm" class="min-h-11" @click="loadAll">Coba lagi</Button>
        </span>
      </AlertDescription>
    </Alert>

    <Dialog
      v-model:open="createOpen"
      title="Tambah lowongan baru"
      description="Lowongan tersimpan sebagai draft sampai diterbitkan."
      class="w-[min(42rem,calc(100vw-1rem))]"
    >
      <form class="space-y-3.5" @submit.prevent="handleSubmit">
            <div class="space-y-1.5">
              <Label for="vacancy-title">Judul lowongan</Label>
              <Input id="vacancy-title" v-model="form.title" required placeholder="Analis Data" />
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="space-y-1.5">
              <Label for="vacancy-position">Jabatan</Label>
              <Select id="vacancy-position" v-model="form.positionId" :disabled="!hasPositions">
                <SelectTrigger>
                  <SelectValue
                    :placeholder="hasPositions ? 'Pilih jabatan' : 'Belum ada jabatan'"
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem
                    v-for="position in positions"
                    :key="position.id"
                    :value="String(position.id)"
                  >
                    {{ position.name }}
                  </SelectItem>
                </SelectContent>
              </Select>
              <p v-if="!hasPositions && !loading" class="text-xs text-muted-foreground">
                Tambahkan jabatan di halaman Master data terlebih dahulu.
              </p>
            </div>
            <div class="space-y-1.5">
              <Label for="vacancy-form">Formulir lamaran</Label>
              <Select
                id="vacancy-form"
                v-model="form.formVersionId"
                :disabled="formVersions.length === 0"
              >
                <SelectTrigger>
                  <SelectValue
                    :placeholder="
                      formVersions.length ? 'Pilih formulir terbit' : 'Belum ada formulir terbit'
                    "
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem
                    v-for="version in formVersions"
                    :key="version.id"
                    :value="String(version.id)"
                  >
                    {{ version.formTemplate?.name ?? 'Formulir' }} — Versi {{ version.version }}
                  </SelectItem>
                </SelectContent>
              </Select>
              <p v-if="formVersions.length === 0 && !loading" class="text-xs text-muted-foreground">
                Terbitkan formulir di menu Formulir agar lowongan dapat diterbitkan.
              </p>
              </div>
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="space-y-1.5">
                <Label for="vacancy-type">Jenis kepegawaian</Label>
                <Select
                  id="vacancy-type"
                  v-model="form.employmentType"
                  :disabled="employmentTypeOptions.length === 0"
                >
                  <SelectTrigger>
                    <SelectValue
                      :placeholder="
                        employmentTypeOptions.length ? 'Pilih jenis' : 'Belum ada jenis kepegawaian'
                      "
                    />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem
                      v-for="type in employmentTypeOptions"
                      :key="type.id"
                      :value="type.code"
                    >
                      {{ type.name }}
                    </SelectItem>
                  </SelectContent>
                </Select>
                <p
                  v-if="employmentTypeOptions.length === 0 && !loading"
                  class="text-xs text-muted-foreground"
                >
                  Tambahkan jenis kepegawaian di halaman Master data terlebih dahulu.
                </p>
              </div>
              <div class="space-y-1.5">
                <Label for="vacancy-quota">Kuota (orang)</Label>
                <Input id="vacancy-quota" v-model="form.quota" type="number" min="1" required />
              </div>
            </div>
            <div class="space-y-1.5">
              <Label for="vacancy-education">Kualifikasi pendidikan</Label>
              <Select
                id="vacancy-education"
                v-model="form.educationLevelId"
                :disabled="educationLevelOptions.length === 0"
              >
                <SelectTrigger>
                  <SelectValue
                    :placeholder="
                      educationLevelOptions.length
                        ? 'Pilih jenjang pendidikan'
                        : 'Belum ada jenjang pendidikan'
                    "
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem
                    v-for="level in educationLevelOptions"
                    :key="level.id"
                    :value="String(level.id)"
                  >
                    {{ level.code }} - {{ level.name }}
                  </SelectItem>
                </SelectContent>
              </Select>
              <p
                v-if="educationLevelOptions.length === 0 && !loading"
                class="text-xs text-muted-foreground"
              >
                Tambahkan jenjang pendidikan di halaman Master data terlebih dahulu.
              </p>
            </div>
            <div class="space-y-1.5">
              <Label for="vacancy-location">Lokasi penempatan</Label>
              <Input id="vacancy-location" v-model="form.location" placeholder="Jakarta" />
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="space-y-1.5">
                <Label for="vacancy-opened">Pendaftaran dibuka</Label>
                <Input id="vacancy-opened" v-model="form.openedAt" type="datetime-local" required />
              </div>
              <div class="space-y-1.5">
                <Label for="vacancy-closed">Pendaftaran ditutup</Label>
                <Input id="vacancy-closed" v-model="form.closedAt" type="datetime-local" required />
              </div>
              <p class="text-xs text-muted-foreground sm:col-span-2">
                Tanggal tutup harus setelah tanggal buka.
              </p>
            </div>
            <div class="space-y-1.5">
              <Label for="vacancy-description">Deskripsi pekerjaan</Label>
              <Textarea
                id="vacancy-description"
                v-model="form.description"
                required
                placeholder="Uraikan tugas utama dan tanggung jawab posisi ini."
              />
              <p class="text-xs text-muted-foreground">Minimal 10 karakter.</p>
            </div>
            <div class="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" class="min-h-11" @click="createOpen = false">
                Batal
              </Button>
              <Button type="submit" class="min-h-11" :disabled="submitting || !hasPositions">
                <Plus class="size-4" />
                {{ submitting ? 'Menyimpan…' : 'Simpan sebagai draft' }}
              </Button>
            </div>
          </form>
        </Dialog>

      <Card>
        <CardHeader class="flex flex-row flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>Semua lowongan</CardTitle>
            <CardDescription>{{ visibleVacancies.length }} lowongan</CardDescription>
          </div>
          <Tabs v-model="archiveTab" aria-label="Filter arsip lowongan">
            <TabsList>
              <TabsTrigger value="aktif">Aktif</TabsTrigger>
              <TabsTrigger value="arsip">Arsip ({{ archivedCount }})</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent>
          <div
            v-if="loading"
            class="space-y-3"
            role="status"
            aria-busy="true"
            aria-label="Memuat lowongan"
          >
            <span class="sr-only">Memuat lowongan…</span>
            <Skeleton v-for="index in 4" :key="index" class="h-24 w-full" />
          </div>

          <EmptyState
            v-else-if="visibleVacancies.length === 0"
            :title="showArchived ? 'Tidak ada lowongan terarsip' : 'Belum ada lowongan'"
            :description="
              showArchived
                ? 'Lowongan yang diarsipkan akan tampil di sini.'
                : 'Buat lowongan pertama Anda melalui tombol Tambah lowongan di atas.'
            "
          >
            <template #icon>
              <Briefcase class="size-5" />
            </template>
          </EmptyState>

          <Table v-else>
            <TableHeader>
              <TableRow>
                <TableHead>Lowongan</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Periode</TableHead>
                <TableHead class="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow v-for="vacancy in visibleVacancies" :key="vacancy.id">
                <TableCell>
                  <span class="block max-w-64 truncate font-medium">{{ vacancy.title }}</span>
                  <span class="block max-w-64 truncate text-xs text-muted-foreground">
                    {{ vacancy.formationCode ? `Kode formasi: ${vacancy.formationCode} • ` : '' }}{{ vacancy.code }} • {{ vacancy.position.name }} • {{ vacancy.workUnit.name }} • Pendidikan: {{ educationLevelName(vacancy) }}
                  </span>
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{{ vacancyStatusLabel(vacancy.status) }}</Badge>
                </TableCell>
                <TableCell>
                  <span class="block whitespace-nowrap text-xs text-muted-foreground">
                    {{ employmentTypeName(vacancy.employmentType) }} • Kuota {{ vacancy.quota }} orang
                    <template v-if="vacancy.location"> • {{ vacancy.location }}</template>
                  </span>
                  <span class="block whitespace-nowrap text-xs text-muted-foreground">
                    {{ formatDateID(vacancy.openedAt) }} – {{ formatDateID(vacancy.closedAt) }}
                  </span>
                </TableCell>
                <TableCell>
                  <div class="flex flex-wrap justify-end gap-1.5">
                    <Button
                      v-if="vacancy.status === 'DRAFT'"
                      size="sm"
                      class="min-h-11"
                      :disabled="actingId === vacancy.id"
                      @click="handleAction(vacancy.id, 'publish')"
                    >
                      Terbitkan
                    </Button>
                    <Button
                      v-if="vacancy.status === 'PUBLISHED'"
                      variant="outline"
                      size="sm"
                      class="min-h-11"
                      :disabled="actingId === vacancy.id"
                      @click="handleAction(vacancy.id, 'close')"
                    >
                      Tutup pendaftaran
                    </Button>
                    <Button
                      v-if="vacancy.status === 'DRAFT' || vacancy.status === 'CLOSED'"
                      variant="ghost"
                      size="sm"
                      class="min-h-11"
                      :disabled="actingId === vacancy.id"
                      @click="handleAction(vacancy.id, 'archive')"
                    >
                      Arsipkan
                    </Button>
                    <Button
                      v-if="(vacancy.applicationsCount ?? 0) === 0 || vacancy.status === 'ARCHIVED'"
                      variant="ghost"
                      size="sm"
                      class="min-h-11 text-destructive hover:text-destructive"
                      @click="confirmingDeleteId = vacancy.id"
                    >
                      <Trash2 class="size-4" />
                      Hapus
                    </Button>
                    <span
                      v-if="actingId === vacancy.id"
                      class="self-center text-xs text-muted-foreground"
                      aria-live="polite"
                    >
                      Memproses…
                    </span>
                  </div>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

    <AlertDialog
      v-model:open="deleteDialogOpen"
      title="Hapus lowongan?"
      :description="
        deleteTarget
          ? (deleteTarget.applicationsCount ?? 0) > 0
            ? `Lowongan “${deleteTarget.title}” beserta ${deleteTarget.applicationsCount} lamaran dan seluruh berkasnya akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`
            : `Lowongan “${deleteTarget.title}” akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`
          : undefined
      "
      :loading="actingId !== null"
      @confirm="confirmingDeleteId && handleDelete(confirmingDeleteId)"
    />
  </div>
</template>
