<script setup lang="ts">
import { Briefcase, Building2, GraduationCap, Hash, Pencil, Plus, Trash2, Users } from 'lucide-vue-next'
import { computed, onMounted, reactive, ref } from 'vue'
import { toast } from 'vue-sonner'
import EmptyState from '@/components/app/EmptyState.vue'
import PageHeader from '@/components/app/PageHeader.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { AlertDialog } from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ApiError, apiFetch } from '@/lib/api'
import type {
  EducationLevel,
  EmploymentType,
  FormationCodeSetting,
  Position,
  WorkUnit,
} from '@/types/recruitment'

type MasterKind = 'work-units' | 'positions' | 'employment-types' | 'education-levels' | 'formation-code'

const kindOptions: { value: MasterKind; label: string; singular: string }[] = [
  { value: 'work-units', label: 'Unit kerja', singular: 'unit kerja' },
  { value: 'positions', label: 'Jabatan', singular: 'jabatan' },
  { value: 'employment-types', label: 'Jenis kepegawaian', singular: 'jenis kepegawaian' },
  { value: 'education-levels', label: 'Jenjang pendidikan', singular: 'jenjang pendidikan' },
  { value: 'formation-code', label: 'Kode RSUD & nomor urut', singular: 'kode RSUD' },
]

const kind = ref<MasterKind>('work-units')
const workUnits = ref<WorkUnit[]>([])
const positions = ref<Position[]>([])
const employmentTypes = ref<EmploymentType[]>([])
const educationLevels = ref<EducationLevel[]>([])
const formationSetting = ref<FormationCodeSetting | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const savingUnit = ref(false)
const savingPosition = ref(false)
const savingEmploymentType = ref(false)
const savingEducationLevel = ref(false)
const savingFormation = ref(false)
const unitOpen = ref(false)
const positionOpen = ref(false)
const employmentTypeOpen = ref(false)
const educationLevelOpen = ref(false)
const formationOpen = ref(false)
const editingUnitId = ref<number | null>(null)
const editingPositionId = ref<number | null>(null)
const editingEmploymentTypeId = ref<number | null>(null)
const editingEducationLevelId = ref<number | null>(null)

const unitForm = reactive({ code: '', name: '' })
const positionForm = reactive({ code: '', positionCode: '', name: '', workUnitId: '' })
const employmentTypeForm = reactive({ code: '', name: '', sortOrder: '' })
const educationLevelForm = reactive({ code: '', participantCode: '', name: '', sortOrder: '' })
const formationForm = reactive({ hospitalCode: '', nextSequence: '' })

const activeKind = computed(
  () => kindOptions.find((item) => item.value === kind.value) ?? kindOptions[0]!,
)
const addLabel = computed(() => `Tambah ${activeKind.value.singular}`)
const displayRows = computed(() => {
  if (kind.value === 'work-units') {
    return workUnits.value.map((item) => ({
      id: item.id,
      name: item.name,
      code: item.code,
      note: '—',
    }))
  }
  if (kind.value === 'positions') {
    return positions.value.map((item) => ({
      id: item.id,
      name: item.name,
      code: `${item.code} - Jabatan ${item.positionCode ?? '—'}`,
      note: item.workUnit?.name ?? '—',
    }))
  }
  if (kind.value === 'education-levels') {
    return educationLevels.value.map((item) => ({
      id: item.id,
      name: item.name,
      code: `${item.code}${item.participantCode ? ` • Kode angka ${item.participantCode}` : ''}`,
      note: `Urutan ${item.sortOrder}`,
    }))
  }
  if (kind.value === 'formation-code') {
    return formationSetting.value
      ? [
          {
            id: formationSetting.value.id,
            name: 'Kode RSUD & nomor urut formasi',
            code: formationSetting.value.hospitalCode,
            note: `Nomor urut berikutnya: ${String(formationSetting.value.nextSequence).padStart(3, '0')}`,
          },
        ]
      : []
  }
  return employmentTypes.value.map((item) => ({
    id: item.id,
    name: item.name,
    code: item.code,
    note: `Urutan ${item.sortOrder}`,
  }))
})
const canCreateKind = computed(() => kind.value !== 'formation-code')

const deleteTarget = ref<{ kind: MasterKind; id: number; name: string } | null>(null)
const deleting = ref(false)
const deleteDialogOpen = computed({
  get: () => deleteTarget.value !== null,
  set: (value) => {
    if (!value) deleteTarget.value = null
  },
})
const deleteTitle = computed(() => {
  const option = kindOptions.find((item) => item.value === deleteTarget.value?.kind)
  return option ? `Hapus ${option.singular}?` : 'Hapus data?'
})

async function loadAll() {
  loading.value = true
  error.value = null
  try {
    const [units, pos, types, levels, formation] = await Promise.all([
      apiFetch<WorkUnit[]>('/admin/master-data/work-units'),
      apiFetch<Position[]>('/admin/master-data/positions'),
      apiFetch<EmploymentType[]>('/admin/master-data/employment-types'),
      apiFetch<EducationLevel[]>('/admin/master-data/education-levels'),
      apiFetch<FormationCodeSetting | null>('/admin/master-data/formation-code-setting'),
    ])
    workUnits.value = units
    positions.value = pos
    employmentTypes.value = types
    educationLevels.value = levels
    formationSetting.value = formation
  } catch (caught) {
    error.value = caught instanceof ApiError ? caught.message : 'Master data tidak dapat dimuat.'
  } finally {
    loading.value = false
  }
}

function openCreate() {
  if (kind.value === 'work-units') {
    editingUnitId.value = null
    unitForm.code = ''
    unitForm.name = ''
    unitOpen.value = true
  } else if (kind.value === 'positions') {
    editingPositionId.value = null
    positionForm.code = ''
    positionForm.positionCode = ''
    positionForm.name = ''
    positionForm.workUnitId = ''
    positionOpen.value = true
  } else if (kind.value === 'education-levels') {
    editingEducationLevelId.value = null
    educationLevelForm.code = ''
    educationLevelForm.participantCode = ''
    educationLevelForm.name = ''
    educationLevelForm.sortOrder = ''
    educationLevelOpen.value = true
  } else {
    editingEmploymentTypeId.value = null
    employmentTypeForm.code = ''
    employmentTypeForm.name = ''
    employmentTypeForm.sortOrder = ''
    employmentTypeOpen.value = true
  }
}

function startEdit(id: number) {
  if (kind.value === 'work-units') {
    const item = workUnits.value.find((entry) => entry.id === id)
    if (!item) return
    editingUnitId.value = item.id
    unitForm.code = item.code
    unitForm.name = item.name
    unitOpen.value = true
  } else if (kind.value === 'positions') {
    const item = positions.value.find((entry) => entry.id === id)
    if (!item) return
    editingPositionId.value = item.id
    positionForm.code = item.code
    positionForm.positionCode = item.positionCode ?? ''
    positionForm.name = item.name
    positionForm.workUnitId = String(item.workUnitId)
    positionOpen.value = true
  } else if (kind.value === 'education-levels') {
    const item = educationLevels.value.find((entry) => entry.id === id)
    if (!item) return
    editingEducationLevelId.value = item.id
    educationLevelForm.code = item.code
    educationLevelForm.participantCode = item.participantCode ?? ''
    educationLevelForm.name = item.name
    educationLevelForm.sortOrder = String(item.sortOrder)
    educationLevelOpen.value = true
  } else if (kind.value === 'formation-code') {
    formationForm.hospitalCode = formationSetting.value?.hospitalCode ?? 'RSUD'
    formationForm.nextSequence = String(formationSetting.value?.nextSequence ?? 1)
    formationOpen.value = true
  } else {
    const item = employmentTypes.value.find((entry) => entry.id === id)
    if (!item) return
    editingEmploymentTypeId.value = item.id
    employmentTypeForm.code = item.code
    employmentTypeForm.name = item.name
    employmentTypeForm.sortOrder = String(item.sortOrder)
    employmentTypeOpen.value = true
  }
}

async function submitUnit() {
  savingUnit.value = true
  try {
    const body = JSON.stringify({ code: unitForm.code, name: unitForm.name })
    if (editingUnitId.value !== null) {
      await apiFetch<WorkUnit>(`/admin/master-data/work-units/${editingUnitId.value}`, {
        method: 'PATCH',
        body,
      })
      toast.success('Unit kerja disimpan.')
    } else {
      await apiFetch<WorkUnit>('/admin/master-data/work-units', { method: 'POST', body })
      toast.success('Unit kerja ditambahkan.')
    }
    unitOpen.value = false
    await loadAll()
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Unit kerja gagal disimpan.')
  } finally {
    savingUnit.value = false
  }
}

async function submitPosition() {
  if (!positionForm.workUnitId) {
    toast.error('Pilih unit kerja terlebih dahulu.')
    return
  }
  if (!/^\d{3}$/.test(positionForm.positionCode.trim())) {
    toast.error('Kode jabatan harus tepat 3 digit angka.')
    return
  }
  savingPosition.value = true
  try {
    const body = JSON.stringify({
      code: positionForm.code,
      positionCode: positionForm.positionCode.trim(),
      name: positionForm.name,
      workUnitId: Number(positionForm.workUnitId),
    })
    if (editingPositionId.value !== null) {
      await apiFetch<Position>(`/admin/master-data/positions/${editingPositionId.value}`, {
        method: 'PATCH',
        body,
      })
      toast.success('Jabatan disimpan.')
    } else {
      await apiFetch<Position>('/admin/master-data/positions', { method: 'POST', body })
      toast.success('Jabatan ditambahkan.')
    }
    positionOpen.value = false
    await loadAll()
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Jabatan gagal disimpan.')
  } finally {
    savingPosition.value = false
  }
}

async function submitEmploymentType() {
  savingEmploymentType.value = true
  try {
    const body = JSON.stringify({
      code: employmentTypeForm.code,
      name: employmentTypeForm.name,
      ...(employmentTypeForm.sortOrder === ''
        ? {}
        : { sortOrder: Number(employmentTypeForm.sortOrder) }),
    })
    if (editingEmploymentTypeId.value !== null) {
      await apiFetch<EmploymentType>(
        `/admin/master-data/employment-types/${editingEmploymentTypeId.value}`,
        { method: 'PATCH', body },
      )
      toast.success('Jenis kepegawaian disimpan.')
    } else {
      await apiFetch<EmploymentType>('/admin/master-data/employment-types', {
        method: 'POST',
        body,
      })
      toast.success('Jenis kepegawaian ditambahkan.')
    }
    employmentTypeOpen.value = false
    await loadAll()
  } catch (caught) {
    toast.error(
      caught instanceof ApiError ? caught.message : 'Jenis kepegawaian gagal disimpan.',
    )
  } finally {
    savingEmploymentType.value = false
  }
}

async function submitEducationLevel() {
  savingEducationLevel.value = true
  try {
    const body = JSON.stringify({
      code: educationLevelForm.code,
      participantCode: educationLevelForm.participantCode.trim() || null,
      name: educationLevelForm.name,
      ...(educationLevelForm.sortOrder === ''
        ? {}
        : { sortOrder: Number(educationLevelForm.sortOrder) }),
    })
    if (editingEducationLevelId.value !== null) {
      await apiFetch<EducationLevel>(
        `/admin/master-data/education-levels/${editingEducationLevelId.value}`,
        { method: 'PATCH', body },
      )
      toast.success('Jenjang pendidikan disimpan.')
    } else {
      await apiFetch<EducationLevel>('/admin/master-data/education-levels', {
        method: 'POST',
        body,
      })
      toast.success('Jenjang pendidikan ditambahkan.')
    }
    educationLevelOpen.value = false
    await loadAll()
  } catch (caught) {
    toast.error(
      caught instanceof ApiError ? caught.message : 'Jenjang pendidikan gagal disimpan.',
    )
  } finally {
    savingEducationLevel.value = false
  }
}

async function submitFormationSetting() {
  savingFormation.value = true
  try {
    await apiFetch<FormationCodeSetting>('/admin/master-data/formation-code-setting', {
      method: 'PUT',
      body: JSON.stringify({
        hospitalCode: formationForm.hospitalCode,
        nextSequence: Number(formationForm.nextSequence),
      }),
    })
    toast.success('Kode RSUD dan nomor urut disimpan.')
    formationOpen.value = false
    await loadAll()
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Pengaturan kode formasi gagal disimpan.')
  } finally {
    savingFormation.value = false
  }
}

async function confirmDelete() {
  if (!deleteTarget.value) return
  const target = deleteTarget.value
  deleting.value = true
  try {
    await apiFetch<void>(`/admin/master-data/${target.kind}/${target.id}`, { method: 'DELETE' })
    toast.success(`${target.name} dihapus.`)
    deleteTarget.value = null
    await loadAll()
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Data gagal dihapus.')
  } finally {
    deleting.value = false
  }
}

onMounted(loadAll)
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Master data"
      description="Unit kerja, jabatan, dan jenis kepegawaian yang digunakan pada lowongan."
    />

    <Alert v-if="error" variant="destructive">
      <AlertTitle>Master data tidak dapat dimuat</AlertTitle>
      <AlertDescription>
        {{ error }}
        <span class="mt-3 block">
          <Button variant="outline" size="sm" class="min-h-11" @click="loadAll">Coba lagi</Button>
        </span>
      </AlertDescription>
    </Alert>

    <div class="flex flex-wrap items-end gap-2">
      <div class="w-full space-y-1.5 sm:w-56">
        <Label for="master-kind">Jenis master</Label>
        <Select id="master-kind" v-model="kind">
          <SelectTrigger>
            <SelectValue placeholder="Pilih master" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="option in kindOptions" :key="option.value" :value="option.value">
              {{ option.label }}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Button v-if="canCreateKind" class="min-h-11" @click="openCreate">
        <Plus class="size-4" />
        {{ addLabel }}
      </Button>
    </div>

    <div
      v-if="loading"
      role="status"
      aria-busy="true"
      aria-label="Memuat master data"
      class="space-y-3"
    >
      <span class="sr-only">Memuat master data…</span>
      <Skeleton class="h-64 w-full" />
    </div>

    <Card v-else>
      <CardHeader>
        <CardTitle class="flex items-center gap-2">
          <Building2 v-if="kind === 'work-units'" class="size-5" />
          <Briefcase v-else-if="kind === 'positions'" class="size-5" />
          <GraduationCap v-else-if="kind === 'education-levels'" class="size-5" />
          <Hash v-else-if="kind === 'formation-code'" class="size-5" />
          <Users v-else class="size-5" />
          {{ activeKind.label }}
        </CardTitle>
        <CardDescription>{{ displayRows.length }} data</CardDescription>
      </CardHeader>
      <CardContent>
        <EmptyState
          v-if="displayRows.length === 0"
          :title="`Belum ada ${activeKind.singular}`"
          description="Tambahkan melalui tombol tambah di atas."
        >
          <template #icon>
            <Building2 v-if="kind === 'work-units'" class="size-5" />
            <Briefcase v-else-if="kind === 'positions'" class="size-5" />
            <GraduationCap v-else-if="kind === 'education-levels'" class="size-5" />
            <Hash v-else-if="kind === 'formation-code'" class="size-5" />
            <Users v-else class="size-5" />
          </template>
        </EmptyState>
        <Table v-else>
          <TableHeader>
            <TableRow>
              <TableHead>{{ activeKind.label }}</TableHead>
              <TableHead>Kode</TableHead>
              <TableHead>Keterangan</TableHead>
              <TableHead class="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="row in displayRows" :key="row.id">
              <TableCell class="max-w-md">
                <span class="block truncate font-medium">{{ row.name }}</span>
              </TableCell>
              <TableCell class="text-muted-foreground">{{ row.code }}</TableCell>
              <TableCell class="text-muted-foreground">{{ row.note }}</TableCell>
              <TableCell>
                <div class="flex justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    class="size-11"
                    :aria-label="`Ubah ${row.name}`"
                    @click="startEdit(row.id)"
                  >
                    <Pencil class="size-4" />
                  </Button>
                  <Button
                    v-if="kind !== 'formation-code'"
                    variant="ghost"
                    size="icon"
                    class="size-11 text-destructive hover:text-destructive"
                    :aria-label="`Hapus ${row.name}`"
                    @click="deleteTarget = { kind, id: row.id, name: row.name }"
                  >
                    <Trash2 class="size-4" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </CardContent>
    </Card>

    <Dialog
      v-model:open="unitOpen"
      :title="editingUnitId ? 'Ubah unit kerja' : 'Tambah unit kerja'"
      class="w-[min(28rem,calc(100vw-1rem))]"
    >
      <form class="space-y-3.5" @submit.prevent="submitUnit">
        <div class="grid gap-3 sm:grid-cols-2">
          <div class="space-y-1.5">
            <Label for="unit-code">Kode</Label>
            <Input id="unit-code" v-model="unitForm.code" required placeholder="SEKRETARIAT" />
          </div>
          <div class="space-y-1.5">
            <Label for="unit-name">Nama unit</Label>
            <Input id="unit-name" v-model="unitForm.name" required placeholder="Sekretariat" />
          </div>
        </div>
        <div class="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" class="min-h-11" @click="unitOpen = false">
            Batal
          </Button>
          <Button type="submit" class="min-h-11" :disabled="savingUnit">
            <Plus class="size-4" />
            {{ savingUnit ? 'Menyimpan…' : editingUnitId ? 'Simpan perubahan' : 'Tambah unit kerja' }}
          </Button>
        </div>
      </form>
    </Dialog>

    <Dialog
      v-model:open="positionOpen"
      :title="editingPositionId ? 'Ubah jabatan' : 'Tambah jabatan'"
      class="w-[min(32rem,calc(100vw-1rem))]"
    >
      <form class="space-y-3.5" @submit.prevent="submitPosition">
        <div class="space-y-1.5">
          <Label for="position-work-unit">Unit kerja</Label>
          <Select id="position-work-unit" v-model="positionForm.workUnitId" :disabled="workUnits.length === 0">
            <SelectTrigger>
              <SelectValue
                :placeholder="workUnits.length ? 'Pilih unit kerja' : 'Belum ada unit kerja'"
              />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="unit in workUnits" :key="unit.id" :value="String(unit.id)">
                {{ unit.name }}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div class="grid gap-3 sm:grid-cols-3">
          <div class="space-y-1.5">
            <Label for="position-code">Kode</Label>
            <Input id="position-code" v-model="positionForm.code" required placeholder="ANADAT-01" />
          </div>
          <div class="space-y-1.5">
            <Label for="position-code-3">Kode jabatan (3 digit)</Label>
            <Input
              id="position-code-3"
              v-model="positionForm.positionCode"
              required
              inputmode="numeric"
              maxlength="3"
              placeholder="101"
            />
            <p class="text-xs text-muted-foreground">Tepat 3 digit angka, unik.</p>
          </div>
          <div class="space-y-1.5">
            <Label for="position-name">Nama jabatan</Label>
            <Input id="position-name" v-model="positionForm.name" required placeholder="Analis Data" />
          </div>
        </div>
        <div class="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" class="min-h-11" @click="positionOpen = false">
            Batal
          </Button>
          <Button type="submit" class="min-h-11" :disabled="savingPosition || workUnits.length === 0">
            <Plus class="size-4" />
            {{ savingPosition ? 'Menyimpan…' : editingPositionId ? 'Simpan perubahan' : 'Tambah jabatan' }}
          </Button>
        </div>
      </form>
    </Dialog>

    <Dialog
      v-model:open="employmentTypeOpen"
      :title="editingEmploymentTypeId ? 'Ubah jenis kepegawaian' : 'Tambah jenis kepegawaian'"
      description="Kode dipakai pada lowongan; nama tampil ke pelamar dan HRD."
      class="w-[min(28rem,calc(100vw-1rem))]"
    >
      <form class="space-y-3.5" @submit.prevent="submitEmploymentType">
        <div class="grid gap-3 sm:grid-cols-2">
          <div class="space-y-1.5">
            <Label for="employment-code">Kode</Label>
            <Input id="employment-code" v-model="employmentTypeForm.code" required placeholder="pppk" />
          </div>
          <div class="space-y-1.5">
            <Label for="employment-name">Nama</Label>
            <Input id="employment-name" v-model="employmentTypeForm.name" required placeholder="PPPK" />
          </div>
        </div>
        <div class="space-y-1.5">
          <Label for="employment-sort">Urutan tampil (opsional)</Label>
          <Input id="employment-sort" v-model="employmentTypeForm.sortOrder" type="number" min="0" placeholder="10" />
        </div>
        <div class="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" class="min-h-11" @click="employmentTypeOpen = false">
            Batal
          </Button>
          <Button type="submit" class="min-h-11" :disabled="savingEmploymentType">
            <Plus class="size-4" />
            {{ savingEmploymentType ? 'Menyimpan…' : editingEmploymentTypeId ? 'Simpan perubahan' : 'Tambah jenis kepegawaian' }}
          </Button>
        </div>
      </form>
    </Dialog>

    <Dialog
      v-model:open="educationLevelOpen"
      :title="editingEducationLevelId ? 'Ubah jenjang pendidikan' : 'Tambah jenjang pendidikan'"
      description="Kode jenjang dipakai pada kode formasi; kode angka dipakai pada nomor peserta."
      class="w-[min(30rem,calc(100vw-1rem))]"
    >
      <form class="space-y-3.5" @submit.prevent="submitEducationLevel">
        <div class="grid gap-3 sm:grid-cols-2">
          <div class="space-y-1.5">
            <Label for="education-code">Kode jenjang</Label>
            <Input id="education-code" v-model="educationLevelForm.code" required placeholder="S1" />
            <p class="text-xs text-muted-foreground">Tampil di kode formasi, mis. S1.</p>
          </div>
          <div class="space-y-1.5">
            <Label for="education-name">Nama</Label>
            <Input id="education-name" v-model="educationLevelForm.name" required placeholder="Sarjana" />
          </div>
        </div>
        <div class="space-y-1.5">
          <Label for="education-participant">Kode angka nomor peserta</Label>
          <Input
            id="education-participant"
            v-model="educationLevelForm.participantCode"
            inputmode="numeric"
            maxlength="3"
            placeholder="1"
          />
          <p class="text-xs text-muted-foreground">
            Boleh sama untuk beberapa jenjang, mis. 1 untuk SMA &amp; D1, 2 untuk D2 &amp; D3.
            Kosongkan untuk memakai digit dari kode jenjang.
          </p>
        </div>
        <div class="space-y-1.5">
          <Label for="education-sort">Urutan tampil (opsional)</Label>
          <Input id="education-sort" v-model="educationLevelForm.sortOrder" type="number" min="0" placeholder="10" />
        </div>
        <div class="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" class="min-h-11" @click="educationLevelOpen = false">
            Batal
          </Button>
          <Button type="submit" class="min-h-11" :disabled="savingEducationLevel">
            <Plus class="size-4" />
            {{ savingEducationLevel ? 'Menyimpan…' : editingEducationLevelId ? 'Simpan perubahan' : 'Tambah jenjang pendidikan' }}
          </Button>
        </div>
      </form>
    </Dialog>

    <Dialog
      v-model:open="formationOpen"
      title="Ubah kode RSUD & nomor urut"
      description="Awalan & nomor urut berikutnya untuk kode formasi lowongan baru."
      class="w-[min(28rem,calc(100vw-1rem))]"
    >
      <form class="space-y-3.5" @submit.prevent="submitFormationSetting">
        <div class="grid gap-3 sm:grid-cols-2">
          <div class="space-y-1.5">
            <Label for="formation-hospital">Kode RSUD</Label>
            <Input id="formation-hospital" v-model="formationForm.hospitalCode" required placeholder="RSUD" />
            <p class="text-xs text-muted-foreground">
              Hanya huruf/angka, tanpa spasi. Gunakan angka (mis. <code>1</code>) agar masuk nomor peserta.
            </p>
          </div>
          <div class="space-y-1.5">
            <Label for="formation-sequence">Nomor urut berikutnya</Label>
            <Input id="formation-sequence" v-model="formationForm.nextSequence" type="number" min="1" required />
          </div>
        </div>
        <div class="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" class="min-h-11" @click="formationOpen = false">
            Batal
          </Button>
          <Button type="submit" class="min-h-11" :disabled="savingFormation">
            {{ savingFormation ? 'Menyimpan…' : 'Simpan pengaturan' }}
          </Button>
        </div>
      </form>
    </Dialog>

    <AlertDialog
      v-model:open="deleteDialogOpen"
      :title="deleteTitle"
      :description="
        deleteTarget
          ? `“${deleteTarget.name}” akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`
          : undefined
      "
      :loading="deleting"
      @confirm="confirmDelete"
    />
  </div>
</template>
