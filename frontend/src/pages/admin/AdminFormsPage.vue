<script setup lang="ts">
import { ChevronDown, ChevronUp, FileText, GripVertical, Plus, Rocket, Save, Trash2 } from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import { toast } from 'vue-sonner'
import EmptyState from '@/components/app/EmptyState.vue'
import { Dialog } from '@/components/ui/dialog'
import PageHeader from '@/components/app/PageHeader.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { AlertDialog } from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError, apiFetch } from '@/lib/api'
import type { DocumentType, FormFieldType, FormTemplate, FormVersion } from '@/types/recruitment'

interface BuilderField {
  key: string
  label: string
  type: FormFieldType
  required: boolean
  optionsText: string
  documentTypeId: string
}

const templates = ref<FormTemplate[]>([])
const documentTypes = ref<DocumentType[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const selectedTemplateId = ref<number | null>(null)
const editingVersionId = ref<number | null>(null)
const selectedVersionId = ref<number | null>(null)
const saving = ref(false)
const publishing = ref(false)

const newTemplateName = ref('')
const templateOpen = ref(false)
const confirmingTemplateId = ref<number | null>(null)
const confirmingVersionId = ref<number | null>(null)
const deleting = ref(false)
const deleteTemplateOpen = computed({
  get: () => confirmingTemplateId.value !== null,
  set: (value) => {
    if (!value) confirmingTemplateId.value = null
  },
})
const deleteVersionOpen = computed({
  get: () => confirmingVersionId.value !== null,
  set: (value) => {
    if (!value) confirmingVersionId.value = null
  },
})
const deleteTemplateTarget = computed(
  () => templates.value.find((template) => template.id === confirmingTemplateId.value) ?? null,
)
const deleteVersionTarget = computed(
  () =>
    templates.value
      .find((template) => template.id === selectedTemplateId.value)
      ?.versions.find((version) => version.id === confirmingVersionId.value) ?? null,
)
const sectionTitle = ref('Data Pribadi')
const fields = ref<BuilderField[]>([])

const fieldTypes: { value: FormFieldType; label: string }[] = [
  { value: 'text', label: 'Teks singkat' },
  { value: 'textarea', label: 'Teks panjang' },
  { value: 'number', label: 'Angka' },
  { value: 'currency', label: 'Uang (Rupiah)' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Nomor telepon' },
  { value: 'url', label: 'URL / tautan' },
  { value: 'date', label: 'Tanggal' },
  { value: 'datetime', label: 'Tanggal dan waktu' },
  { value: 'select', label: 'Pilihan dropdown' },
  { value: 'radio', label: 'Pilihan tunggal (radio)' },
  { value: 'multi_select', label: 'Pilihan ganda (centang banyak)' },
  { value: 'checkbox', label: 'Centang (ya/tidak)' },
  { value: 'file', label: 'Unggah berkas' },
]

const selectedTemplate = computed(
  () => templates.value.find((item) => item.id === selectedTemplateId.value) ?? null,
)

const selectedVersion = computed(
  () =>
    selectedTemplate.value?.versions.find((version) => version.id === selectedVersionId.value) ??
    null,
)

const versionPlaceholder = computed(() => {
  if (!selectedTemplate.value) return 'Pilih template dulu'
  return selectedTemplate.value.versions.length > 0 ? 'Pilih versi' : 'Belum ada versi'
})

function onTemplateSelect(value: unknown) {
  const template = templates.value.find((item) => String(item.id) === String(value))
  if (template) selectTemplate(template)
}

function onVersionSelect(value: unknown) {
  const version = selectedTemplate.value?.versions.find(
    (item) => String(item.id) === String(value),
  )
  if (version) loadVersionIntoBuilder(version)
}

function blankField(): BuilderField {
  return { key: '', label: '', type: 'text', required: false, optionsText: '', documentTypeId: '' }
}

function loadVersionIntoBuilder(version: FormVersion) {
  selectedVersionId.value = version.id
  editingVersionId.value = version.status === 'DRAFT' ? version.id : null
  const section = version.schema.sections[0]
  sectionTitle.value = section?.title ?? 'Data Pribadi'
  fields.value = (section?.fields ?? []).map((field) => ({
    key: field.key,
    label: field.label,
    type: field.type,
    required: field.required,
    optionsText: (field.options ?? []).join(', '),
    documentTypeId: field.documentTypeId ? String(field.documentTypeId) : '',
  }))
  if (fields.value.length === 0) fields.value = [blankField()]
}

function selectTemplate(template: FormTemplate) {
  selectedTemplateId.value = template.id
  const latest = template.versions[0]
  if (latest) {
    loadVersionIntoBuilder(latest)
  } else {
    editingVersionId.value = null
    selectedVersionId.value = null
    sectionTitle.value = 'Data Pribadi'
    fields.value = [blankField()]
  }
}

function startNewVersion() {
  editingVersionId.value = null
  selectedVersionId.value = null
  sectionTitle.value = 'Data Pribadi'
  fields.value = [blankField()]
}

async function loadAll() {
  loading.value = true
  error.value = null
  try {
    const [templateData, docTypes] = await Promise.all([
      apiFetch<FormTemplate[]>('/admin/form-templates'),
      apiFetch<DocumentType[]>('/admin/master-data/document-types'),
    ])
    templates.value = templateData
    documentTypes.value = docTypes
    if (selectedTemplateId.value) {
      const current = templateData.find((item) => item.id === selectedTemplateId.value)
      if (current) selectTemplate(current)
    } else if (templateData.length > 0) {
      selectTemplate(templateData[0]!)
    }
  } catch (caught) {
    error.value =
      caught instanceof ApiError ? caught.message : 'Formulir tidak dapat dimuat.'
  } finally {
    loading.value = false
  }
}

async function createTemplate() {
  try {
    const created = await apiFetch<FormTemplate>('/admin/form-templates', {
      method: 'POST',
      body: JSON.stringify({ name: newTemplateName.value }),
    })
    toast.success('Template formulir dibuat.')
    templateOpen.value = false
    newTemplateName.value = ''
    await loadAll()
    selectedTemplateId.value = created.id
    startNewVersion()
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Template gagal dibuat.')
  }
}

function buildSchema() {
  return {
    sections: [
      {
        key: 'data_pribadi',
        title: sectionTitle.value,
        fields: fields.value
          .filter((field) => field.key.trim() !== '')
          .map((field) => ({
            key: field.key.trim(),
            label: field.label.trim(),
            type: field.type,
            required: field.required,
            ...(['select', 'radio', 'multi_select'].includes(field.type)
              ? {
                  options: field.optionsText
                    .split(',')
                    .map((option) => option.trim())
                    .filter(Boolean),
                }
              : {}),
            ...(field.type === 'file' && field.documentTypeId
              ? { documentTypeId: Number(field.documentTypeId) }
              : {}),
          })),
      },
    ],
  }
}

async function saveVersion() {
  if (!selectedTemplateId.value) return
  saving.value = true
  try {
    const body = JSON.stringify({ schema: buildSchema() })
    let saved: FormVersion
    if (editingVersionId.value) {
      saved = await apiFetch<FormVersion>(`/admin/form-template-versions/${editingVersionId.value}`, {
        method: 'PUT',
        body,
      })
    } else {
      saved = await apiFetch<FormVersion>(
        `/admin/form-templates/${selectedTemplateId.value}/versions`,
        { method: 'POST', body },
      )
      editingVersionId.value = saved.id
      selectedVersionId.value = saved.id
    }
    toast.success(`Versi ${saved.version} tersimpan sebagai draft.`)
    await loadAll()
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Versi gagal disimpan.')
  } finally {
    saving.value = false
  }
}

async function publishVersion() {
  if (!editingVersionId.value) return
  publishing.value = true
  try {
    await apiFetch<FormVersion>(`/admin/form-template-versions/${editingVersionId.value}/publish`, {
      method: 'POST',
    })
    toast.success('Versi formulir diterbitkan dan tidak dapat diubah lagi.')
    await loadAll()
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Versi gagal diterbitkan.')
  } finally {
    publishing.value = false
  }
}

function addField() {
  fields.value.push(blankField())
}

function removeField(index: number) {
  fields.value.splice(index, 1)
  if (fields.value.length === 0) fields.value = [blankField()]
}

function moveField(from: number, to: number) {
  if (
    from === to ||
    from < 0 ||
    to < 0 ||
    from >= fields.value.length ||
    to >= fields.value.length
  ) {
    return
  }
  const [field] = fields.value.splice(from, 1)
  fields.value.splice(to, 0, field!)
}

function typeLabel(type: FormFieldType): string {
  return fieldTypes.find((item) => item.value === type)?.label ?? type
}

const draggedFieldIndex = ref<number | null>(null)

function onFieldDragStart(index: number, event: DragEvent) {
  draggedFieldIndex.value = index
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', String(index))
  }
}

function onFieldDragEnd() {
  draggedFieldIndex.value = null
}

function onFieldDragOver(index: number, event: DragEvent) {
  const from = draggedFieldIndex.value
  if (from === null) return
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
  if (from === index) return
  const target = event.currentTarget as HTMLElement
  const rect = target.getBoundingClientRect()
  const after = event.clientY >= rect.top + rect.height / 2
  const rawTo = after ? index + 1 : index
  const to = rawTo > from ? rawTo - 1 : rawTo
  if (to !== from) {
    moveField(from, to)
    draggedFieldIndex.value = to
  }
}

async function handleDeleteTemplate(id: number) {
  deleting.value = true
  try {
    await apiFetch<void>(`/admin/form-templates/${id}`, { method: 'DELETE' })
    toast.success('Template formulir dihapus.')
    confirmingTemplateId.value = null
    if (selectedTemplateId.value === id) {
      selectedTemplateId.value = null
      editingVersionId.value = null
      selectedVersionId.value = null
      fields.value = [blankField()]
    }
    await loadAll()
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Template gagal dihapus.')
  } finally {
    deleting.value = false
  }
}

async function handleDeleteVersion(id: number) {
  deleting.value = true
  try {
    await apiFetch<void>(`/admin/form-template-versions/${id}`, { method: 'DELETE' })
    toast.success('Versi draft dihapus.')
    confirmingVersionId.value = null
    if (editingVersionId.value === id) {
      editingVersionId.value = null
    }
    await loadAll()
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Versi gagal dihapus.')
  } finally {
    deleting.value = false
  }
}

onMounted(loadAll)
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Formulir"
      description="Susun field lamaran. Versi yang diterbitkan tidak dapat diubah; perubahan membuat versi baru."
    >
      <template #actions>
        <Button class="min-h-11" @click="templateOpen = true">
          <Plus class="size-4" />
          Template baru
        </Button>
      </template>
    </PageHeader>

    <Alert v-if="error" variant="destructive">
      <AlertTitle>Formulir tidak dapat dimuat</AlertTitle>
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
      aria-label="Memuat formulir"
    >
      <span class="sr-only">Memuat formulir…</span>
      <Skeleton class="h-20 w-full" />
      <Skeleton class="h-96 w-full" />
    </div>

    <div v-else class="space-y-5">
      <div class="flex flex-wrap items-end gap-2">
        <div class="w-full space-y-1.5 sm:w-64">
          <Label for="form-template">Template</Label>
          <Select
            id="form-template"
            :model-value="selectedTemplateId ? String(selectedTemplateId) : undefined"
            :disabled="templates.length === 0"
            @update:model-value="onTemplateSelect"
          >
            <SelectTrigger>
              <SelectValue
                :placeholder="templates.length ? 'Pilih template' : 'Belum ada template'"
              />
            </SelectTrigger>
            <SelectContent>
              <SelectItem
                v-for="template in templates"
                :key="template.id"
                :value="String(template.id)"
              >
                {{ template.name }}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button
          v-if="selectedTemplate"
          variant="ghost"
          size="icon"
          class="size-11 text-destructive hover:text-destructive"
          :aria-label="'Hapus template ' + selectedTemplate.name"
          @click="confirmingTemplateId = selectedTemplate.id"
        >
          <Trash2 class="size-4" />
        </Button>

        <div class="w-full space-y-1.5 sm:w-64">
          <Label for="form-version">Versi</Label>
          <Select
            id="form-version"
            :model-value="selectedVersionId ? String(selectedVersionId) : undefined"
            :disabled="!selectedTemplate || selectedTemplate.versions.length === 0"
            @update:model-value="onVersionSelect"
          >
            <SelectTrigger>
              <SelectValue :placeholder="versionPlaceholder" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem
                v-for="version in selectedTemplate?.versions ?? []"
                :key="version.id"
                :value="String(version.id)"
              >
                Versi {{ version.version }} — {{ version.status === 'PUBLISHED' ? 'Terbit' : 'Draft' }}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button
          v-if="selectedVersion?.status === 'DRAFT'"
          variant="ghost"
          size="icon"
          class="size-11 text-destructive hover:text-destructive"
          :aria-label="'Hapus versi ' + selectedVersion.version"
          @click="confirmingVersionId = selectedVersion.id"
        >
          <Trash2 class="size-4" />
        </Button>
        <Button
          variant="outline"
          class="min-h-11"
          :disabled="!selectedTemplate"
          @click="startNewVersion"
        >
          <Plus class="size-4" />
          Versi baru
        </Button>
        <p v-if="templates.length === 0" class="basis-full text-xs text-muted-foreground">
          Belum ada template. Buat melalui tombol Template baru.
        </p>
      </div>

      <Card v-if="selectedTemplate">
        <CardHeader>
          <CardTitle>
            {{ selectedTemplate.name }} — {{ editingVersionId ? 'ubah draft' : 'versi baru' }}
          </CardTitle>
          <CardDescription>
            Satu bagian untuk saat ini. Urutan field dari atas ke bawah adalah urutan tampilannya
            ke pelamar — seret gagang di kiri field untuk mengubah urutan. Field berkas terhubung
            ke jenis dokumen.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form class="space-y-5" @submit.prevent="saveVersion">
            <div class="max-w-sm space-y-1.5">
              <Label for="section-title">Judul bagian</Label>
              <Input id="section-title" v-model="sectionTitle" required />
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="text-sm font-medium">
                Field formulir
                <span class="font-normal text-muted-foreground">({{ fields.length }})</span>
              </p>
              <p class="text-xs text-muted-foreground">
                Seret gagang di kiri field, atau gunakan tombol naik/turun.
              </p>
            </div>

            <div class="space-y-3">
              <div
                v-for="(field, index) in fields"
                :key="index"
                class="space-y-3 rounded-md border border-border bg-background p-3 transition-opacity"
                :class="{ 'opacity-50': draggedFieldIndex === index }"
                @dragover="onFieldDragOver(index, $event)"
              >
                <div class="flex items-center gap-1">
                  <span
                    draggable="true"
                    title="Seret untuk mengubah urutan"
                    aria-hidden="true"
                    class="inline-flex min-h-11 min-w-11 shrink-0 cursor-grab items-center justify-center text-muted-foreground transition-colors hover:text-foreground active:cursor-grabbing"
                    @dragstart="onFieldDragStart(index, $event)"
                    @dragend="onFieldDragEnd"
                  >
                    <GripVertical class="size-5" />
                  </span>
                  <Badge variant="outline" class="shrink-0 tabular-nums">#{{ index + 1 }}</Badge>
                  <span class="min-w-0 flex-1 truncate text-sm font-medium">
                    {{ field.label || typeLabel(field.type) }}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    class="size-11 shrink-0"
                    :disabled="index === 0"
                    :aria-label="`Pindah field ${index + 1} ke atas`"
                    @click="moveField(index, index - 1)"
                  >
                    <ChevronUp class="size-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    class="size-11 shrink-0"
                    :disabled="index === fields.length - 1"
                    :aria-label="`Pindah field ${index + 1} ke bawah`"
                    @click="moveField(index, index + 1)"
                  >
                    <ChevronDown class="size-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    class="size-11 shrink-0 text-destructive hover:text-destructive"
                    :aria-label="`Hapus field ${index + 1}`"
                    @click="removeField(index)"
                  >
                    <Trash2 class="size-4" />
                  </Button>
                </div>
                <div class="grid gap-3 sm:grid-cols-2">
                  <div class="space-y-1.5">
                    <Label :for="`field-key-${index}`">Kunci field</Label>
                    <Input
                      :id="`field-key-${index}`"
                      v-model="field.key"
                      placeholder="nama_lengkap"
                    />
                  </div>
                  <div class="space-y-1.5">
                    <Label :for="`field-label-${index}`">Label</Label>
                    <Input
                      :id="`field-label-${index}`"
                      v-model="field.label"
                      placeholder="Nama lengkap"
                    />
                  </div>
                </div>
                <div class="grid gap-3 sm:grid-cols-2">
                  <div class="space-y-1.5">
                    <Label :for="`field-type-${index}`">Jenis field</Label>
                    <Select :id="`field-type-${index}`" v-model="field.type">
                      <SelectTrigger>
                        <SelectValue placeholder="Pilih jenis" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem v-for="type in fieldTypes" :key="type.value" :value="type.value">
                          {{ type.label }}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div
                    v-if="field.type === 'file'"
                    class="space-y-1.5"
                  >
                    <Label :for="`field-doc-${index}`">Jenis dokumen</Label>
                    <Select :id="`field-doc-${index}`" v-model="field.documentTypeId">
                      <SelectTrigger>
                        <SelectValue placeholder="Pilih jenis dokumen" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem
                          v-for="docType in documentTypes"
                          :key="docType.id"
                          :value="String(docType.id)"
                        >
                          {{ docType.name }}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div v-else-if="['select', 'radio', 'multi_select'].includes(field.type)" class="space-y-1.5">
                    <Label :for="`field-options-${index}`">Opsi (pisahkan koma)</Label>
                    <Input
                      :id="`field-options-${index}`"
                      v-model="field.optionsText"
                      placeholder="S1, S2, S3"
                    />
                  </div>
                </div>
                <div class="flex items-center gap-3">
                  <div
                    class="flex min-h-11 cursor-pointer items-center gap-3"
                    @click="field.required = !field.required"
                  >
                    <Checkbox :model-value="field.required" />
                    <span class="text-sm">Wajib diisi</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="flex flex-wrap gap-2">
              <Button type="button" variant="outline" class="min-h-11" @click="addField">
                <Plus class="size-4" />
                Tambah field
              </Button>
              <Button type="submit" class="min-h-11" :disabled="saving">
                <Save class="size-4" />
                {{ saving ? 'Menyimpan…' : 'Simpan versi' }}
              </Button>
              <Button
                type="button"
                variant="secondary"
                class="min-h-11"
                :disabled="!editingVersionId || publishing"
                @click="publishVersion"
              >
                <Rocket class="size-4" />
                {{ publishing ? 'Menerbitkan…' : 'Terbitkan versi' }}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card v-else>
        <CardContent class="pt-6">
          <EmptyState
            title="Pilih template"
            description="Pilih template di samping untuk menyusun field-nya."
          >
            <template #icon>
              <FileText class="size-5" />
            </template>
          </EmptyState>
        </CardContent>
      </Card>
    </div>

    <Dialog
      v-model:open="templateOpen"
      title="Template baru"
      class="w-[min(28rem,calc(100vw-1rem))]"
    >
      <form class="space-y-3.5" @submit.prevent="createTemplate">
        <div class="space-y-1.5">
          <Label for="new-template-name">Nama template</Label>
          <Input
            id="new-template-name"
            v-model="newTemplateName"
            required
            placeholder="Formulir Analis Data"
          />
        </div>
        <div class="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" class="min-h-11" @click="templateOpen = false">
            Batal
          </Button>
          <Button type="submit" class="min-h-11">
            <Plus class="size-4" />
            Buat template
          </Button>
        </div>
      </form>
    </Dialog>

    <AlertDialog
      v-model:open="deleteTemplateOpen"
      title="Hapus template?"
      :description="
        deleteTemplateTarget
          ? `Template “${deleteTemplateTarget.name}” beserta seluruh versinya akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`
          : undefined
      "
      :loading="deleting"
      @confirm="confirmingTemplateId && handleDeleteTemplate(confirmingTemplateId)"
    />
    <AlertDialog
      v-model:open="deleteVersionOpen"
      title="Hapus versi draft?"
      :description="
        deleteVersionTarget
          ? `Versi ${deleteVersionTarget.version} akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`
          : undefined
      "
      :loading="deleting"
      @confirm="confirmingVersionId && handleDeleteVersion(confirmingVersionId)"
    />
  </div>
</template>
