<script setup lang="ts">
import { ArrowLeft, Paperclip, Send, Save, Trash2, Upload } from 'lucide-vue-next'
import { computed, onMounted, reactive, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import EmptyState from '@/components/app/EmptyState.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { AlertDialog } from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { ApiError, apiFetch } from '@/lib/api'
import type { ApplicationDetail, DocumentType, MasterData } from '@/types/recruitment'

interface FieldErrorItem {
  path: string
  message: string
}

const route = useRoute()
const router = useRouter()
const code = String(route.params.code)

const detail = ref<ApplicationDetail | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)
const savingDraft = ref(false)
const submitting = ref(false)
const uploadingKey = ref<string | null>(null)
const MAX_UPLOAD_BYTES = 1024 * 1024
const answers = reactive<Record<string, unknown>>({})
const fieldErrors = ref<Record<string, string>>({})
const documentTypes = ref<DocumentType[]>([])
const confirmingDeleteDocId = ref<number | null>(null)
const deletingDoc = ref(false)
const deleteDocDialogOpen = computed({
  get: () => confirmingDeleteDocId.value !== null,
  set: (value) => {
    if (!value) confirmingDeleteDocId.value = null
  },
})
const deleteDocTarget = computed(
  () => detail.value?.documents.find((doc) => doc.id === confirmingDeleteDocId.value) ?? null,
)

const isDraft = computed(() => detail.value?.status === 'DRAFT')

function textValue(key: string): string {
  const value = answers[key]
  return value === undefined || value === null ? '' : String(value)
}

function setAnswer(key: string, value: string | number | boolean | undefined) {
  answers[key] = value
}

function initAnswers(data: ApplicationDetail) {
  for (const section of data.formSchema.sections) {
    for (const field of section.fields) {
      const existing = data.answers[field.key]
      if (existing !== undefined) {
        answers[field.key] = existing
      } else if (field.type === 'checkbox') {
        answers[field.key] = false
      } else if (field.type === 'multi_select') {
        answers[field.key] = []
      } else if (field.type !== 'file') {
        answers[field.key] = ''
      }
    }
  }
}

function toggleMultiSelect(key: string, option: string) {
  const current = Array.isArray(answers[key]) ? (answers[key] as string[]) : []
  answers[key] = current.includes(option)
    ? current.filter((item) => item !== option)
    : [...current, option]
}

function isMultiSelected(key: string, option: string): boolean {
  return Array.isArray(answers[key]) && (answers[key] as string[]).includes(option)
}

function documentsForField(fieldKey: string) {
  return (detail.value?.documents ?? []).filter((doc) => doc.fieldKey === fieldKey)
}

function resolveDocumentTypeId(fieldDocumentTypeId?: number): number | null {
  if (fieldDocumentTypeId) return fieldDocumentTypeId
  return documentTypes.value[0]?.id ?? null
}

async function load() {
  loading.value = true
  loadError.value = null
  try {
    const [data, masterData] = await Promise.all([
      apiFetch<ApplicationDetail>(`/applications/${code}`),
      apiFetch<MasterData>('/public/master-data').catch(() => null),
    ])
    detail.value = data
    documentTypes.value = masterData?.documentTypes ?? []
    initAnswers(data)
  } catch (caught) {
    loadError.value =
      caught instanceof ApiError ? caught.message : 'Formulir tidak dapat dimuat.'
  } finally {
    loading.value = false
  }
}

function cleanAnswers(): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  if (!detail.value) return result
  for (const section of detail.value.formSchema.sections) {
    for (const field of section.fields) {
      if (field.type === 'file') continue
      result[field.key] = answers[field.key]
    }
  }
  return result
}

async function saveDraft() {
  savingDraft.value = true
  try {
    const updated = await apiFetch<ApplicationDetail>(`/applications/${code}/draft`, {
      method: 'PATCH',
      body: JSON.stringify({ answers: cleanAnswers() }),
    })
    detail.value = updated
    toast.success('Draft tersimpan.')
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Draft gagal disimpan.')
  } finally {
    savingDraft.value = false
  }
}

async function handleUpload(fieldKey: string, documentTypeId: number | undefined, event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  const resolvedTypeId = resolveDocumentTypeId(documentTypeId)
  if (!resolvedTypeId) {
    toast.error('Jenis dokumen belum tersedia. Hubungi HRD.')
    return
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    toast.error('Ukuran berkas melebihi batas maksimal 1 MB.')
    return
  }
  uploadingKey.value = fieldKey
  try {
    const formData = new FormData()
    formData.append('documentTypeId', String(resolvedTypeId))
    formData.append('fieldKey', fieldKey)
    formData.append('file', file)
    const document = await apiFetch<ApplicationDetail['documents'][number]>(
      `/applications/${code}/documents`,
      { method: 'POST', body: formData },
    )
    detail.value?.documents.push(document)
    toast.success('Berkas terunggah.')
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Berkas gagal diunggah.')
  } finally {
    uploadingKey.value = null
  }
}

async function handleDeleteDocument(documentId: number) {
  deletingDoc.value = true
  try {
    await apiFetch<void>(`/applications/${code}/documents/${documentId}`, { method: 'DELETE' })
    if (detail.value) {
      detail.value.documents = detail.value.documents.filter((doc) => doc.id !== documentId)
    }
    toast.success('Berkas dihapus.')
    confirmingDeleteDocId.value = null
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Berkas gagal dihapus.')
  } finally {
    deletingDoc.value = false
  }
}

async function handleSubmit() {
  submitting.value = true
  fieldErrors.value = {}
  try {
    await apiFetch<ApplicationDetail>(`/applications/${code}/draft`, {
      method: 'PATCH',
      body: JSON.stringify({ answers: cleanAnswers() }),
    })
    await apiFetch<ApplicationDetail>(`/applications/${code}/submit`, {
      method: 'POST',
      body: JSON.stringify({ confirm: true }),
    })
    toast.success('Lamaran berhasil dikirim.')
    await router.push(`/lamaran/${code}?card=1`)
  } catch (caught) {
    if (caught instanceof ApiError) {
      const details = caught.details as { fields?: FieldErrorItem[] } | undefined
      const mapped: Record<string, string> = {}
      for (const item of details?.fields ?? []) {
        mapped[item.path.replace(/^answers\./, '')] = item.message
      }
      fieldErrors.value = mapped
      toast.error(caught.message)
    } else {
      toast.error('Lamaran gagal dikirim.')
    }
  } finally {
    submitting.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="page-shell py-10 lg:py-14">
    <Button as-child variant="ghost" class="min-h-11 px-2">
      <RouterLink :to="`/lamaran/${code}`">
        <ArrowLeft class="size-4" />
        Detail lamaran
      </RouterLink>
    </Button>

    <div
      v-if="loading"
      class="mt-6 space-y-5"
      role="status"
      aria-busy="true"
      aria-label="Memuat formulir lamaran"
    >
      <span class="sr-only">Memuat formulir lamaran…</span>
      <Skeleton class="h-9 w-full max-w-md" />
      <Skeleton class="h-4 w-full max-w-sm" />
      <div class="space-y-4 rounded-md border border-border p-5">
        <Skeleton class="h-5 w-40" />
        <Skeleton class="h-11 w-full" />
        <Skeleton class="h-11 w-full" />
        <Skeleton class="h-24 w-full" />
      </div>
    </div>

    <EmptyState
      v-else-if="loadError || !detail"
      class="mt-10"
      title="Formulir tidak dapat dimuat"
      :description="loadError ?? 'Lamaran tidak ditemukan.'"
    >
      <template #action>
        <Button class="min-h-11" @click="load">Coba lagi</Button>
      </template>
    </EmptyState>

    <template v-else>
      <div class="mt-6 max-w-2xl">
        <p class="eyebrow">{{ detail.code }}</p>
        <h1 class="mt-3 text-3xl font-semibold tracking-tight text-balance">{{ detail.vacancy.title }}</h1>
        <p class="mt-2 text-sm text-muted-foreground">
          Lengkapi semua field wajib, lalu kirim lamaran. Draft dapat disimpan dan dilanjutkan
          kapan saja.
        </p>
      </div>

      <Alert v-if="!isDraft" class="mt-6">
        <AlertTitle>Lamaran tidak lagi dalam draft</AlertTitle>
        <AlertDescription>
          Formulir ini hanya dapat dilihat. Status saat ini:
          {{ detail.status }}.
        </AlertDescription>
      </Alert>

      <form class="mt-8 space-y-5" @submit.prevent="handleSubmit">
        <Card v-for="section in detail.formSchema.sections" :key="section.key">
          <CardHeader>
            <CardTitle>{{ section.title }}</CardTitle>
            <CardDescription v-if="section.description">{{ section.description }}</CardDescription>
          </CardHeader>
          <CardContent class="space-y-5">
            <div v-for="field in section.fields" :key="field.key" class="space-y-1.5">
              <Label :for="`field-${field.key}`">
                {{ field.label }}
                <span v-if="field.required" aria-hidden="true" class="text-destructive">*</span>
              </Label>
              <p v-if="field.help" class="text-xs text-muted-foreground">{{ field.help }}</p>

              <Input
                v-if="field.type === 'text'"
                :id="`field-${field.key}`"
                :model-value="textValue(field.key)"
                :disabled="!isDraft"
                :aria-invalid="Boolean(fieldErrors[field.key])"
                @update:model-value="(v) => setAnswer(field.key, v)"
              />
              <Textarea
                v-else-if="field.type === 'textarea'"
                :id="`field-${field.key}`"
                :model-value="textValue(field.key)"
                :disabled="!isDraft"
                :aria-invalid="Boolean(fieldErrors[field.key])"
                @update:model-value="(v) => setAnswer(field.key, v)"
              />
              <Input
                v-else-if="field.type === 'number'"
                :id="`field-${field.key}`"
                type="number"
                :model-value="textValue(field.key)"
                :disabled="!isDraft"
                :aria-invalid="Boolean(fieldErrors[field.key])"
                @update:model-value="(v) => setAnswer(field.key, v)"
              />
              <Input
                v-else-if="field.type === 'date'"
                :id="`field-${field.key}`"
                type="date"
                :model-value="textValue(field.key)"
                :disabled="!isDraft"
                :aria-invalid="Boolean(fieldErrors[field.key])"
                @update:model-value="(v) => setAnswer(field.key, v)"
              />
              <Input
                v-else-if="field.type === 'datetime'"
                :id="`field-${field.key}`"
                type="datetime-local"
                :model-value="textValue(field.key)"
                :disabled="!isDraft"
                :aria-invalid="Boolean(fieldErrors[field.key])"
                @update:model-value="(v) => setAnswer(field.key, v)"
              />
              <Input
                v-else-if="field.type === 'email'"
                :id="`field-${field.key}`"
                type="email"
                :model-value="textValue(field.key)"
                :disabled="!isDraft"
                :aria-invalid="Boolean(fieldErrors[field.key])"
                @update:model-value="(v) => setAnswer(field.key, v)"
              />
              <Input
                v-else-if="field.type === 'phone'"
                :id="`field-${field.key}`"
                type="tel"
                :model-value="textValue(field.key)"
                :disabled="!isDraft"
                :aria-invalid="Boolean(fieldErrors[field.key])"
                @update:model-value="(v) => setAnswer(field.key, v)"
              />
              <Input
                v-else-if="field.type === 'url'"
                :id="`field-${field.key}`"
                type="url"
                :model-value="textValue(field.key)"
                :disabled="!isDraft"
                :aria-invalid="Boolean(fieldErrors[field.key])"
                @update:model-value="(v) => setAnswer(field.key, v)"
              />
              <Input
                v-else-if="field.type === 'currency'"
                :id="`field-${field.key}`"
                type="text"
                inputmode="numeric"
                placeholder="cth. 5000000"
                :model-value="textValue(field.key)"
                :disabled="!isDraft"
                :aria-invalid="Boolean(fieldErrors[field.key])"
                @update:model-value="(v) => setAnswer(field.key, v)"
              />
              <Select
                v-else-if="field.type === 'select'"
                :id="`field-${field.key}`"
                :model-value="textValue(field.key)"
                :disabled="!isDraft"
                @update:model-value="(v) => setAnswer(field.key, v)"
              >
                <SelectTrigger :aria-invalid="Boolean(fieldErrors[field.key])">
                  <SelectValue placeholder="Pilih salah satu" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem v-for="option in field.options ?? []" :key="option" :value="option">
                    {{ option }}
                  </SelectItem>
                </SelectContent>
              </Select>
              <div
                v-else-if="field.type === 'radio'"
                :id="`field-${field.key}`"
                class="space-y-1"
              >
                <RadioGroup
                  :model-value="textValue(field.key)"
                  :disabled="!isDraft"
                  @update:model-value="(v) => setAnswer(field.key, v)"
                >
                  <div
                    v-for="option in field.options ?? []"
                    :key="option"
                    class="flex min-h-11 cursor-pointer items-center gap-3"
                    @click="isDraft && setAnswer(field.key, option)"
                  >
                    <RadioGroupItem :value="option" :disabled="!isDraft" />
                    <span class="text-sm">{{ option }}</span>
                  </div>
                </RadioGroup>
              </div>
              <div
                v-else-if="field.type === 'multi_select'"
                :id="`field-${field.key}`"
                class="space-y-1"
              >
                <div
                  v-for="option in field.options ?? []"
                  :key="option"
                  class="flex min-h-11 cursor-pointer items-center gap-3"
                  @click="isDraft && toggleMultiSelect(field.key, option)"
                >
                  <Checkbox :model-value="isMultiSelected(field.key, option)" :disabled="!isDraft" />
                  <span class="text-sm">{{ option }}</span>
                </div>
              </div>
              <div
                v-else-if="field.type === 'checkbox'"
                class="flex min-h-11 cursor-pointer items-center gap-3"
                @click="isDraft && setAnswer(field.key, answers[field.key] !== true)"
              >
                <Checkbox :model-value="answers[field.key] === true" :disabled="!isDraft" />
                <span class="text-sm">Ya, saya menyatakan data ini benar.</span>
              </div>
              <div v-else-if="field.type === 'file'">
                <div
                  v-for="doc in documentsForField(field.key)"
                  :key="doc.id"
                  class="mb-2 flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm"
                >
                  <Paperclip class="size-4 shrink-0 text-muted-foreground" />
                  <span class="min-w-0 flex-1 truncate">{{ doc.originalName }}</span>
                  <Button
                    v-if="isDraft"
                    type="button"
                    variant="ghost"
                    size="icon"
                    class="size-11 shrink-0 text-destructive hover:text-destructive"
                    :aria-label="`Hapus ${doc.originalName}`"
                    @click="confirmingDeleteDocId = doc.id"
                  >
                    <Trash2 class="size-4" />
                  </Button>
                </div>
                <label
                  v-if="isDraft"
                  class="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-dashed border-input px-3 text-sm text-muted-foreground transition-colors hover:bg-muted/50"
                >
                  <Upload class="size-4" />
                  {{ uploadingKey === field.key ? 'Mengunggah…' : 'Pilih berkas' }}
                  <Input
                    type="file"
                    class="sr-only h-auto w-auto border-0 px-0 py-0 shadow-none"
                    :disabled="uploadingKey === field.key"
                    @change="handleUpload(field.key, field.documentTypeId, $event)"
                  />
                </label>
                <p v-if="isDraft" class="mt-1 text-xs text-muted-foreground">
                  Maksimal 1 MB per berkas.
                </p>
              </div>

              <p v-if="fieldErrors[field.key]" class="text-xs font-medium text-destructive" role="alert">
                {{ fieldErrors[field.key] }}
              </p>
            </div>
          </CardContent>
        </Card>

        <div
          v-if="isDraft"
          class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"
        >
          <Button
            type="button"
            variant="outline"
            class="min-h-11"
            :disabled="savingDraft"
            @click="saveDraft"
          >
            <Save class="size-4" />
            {{ savingDraft ? 'Menyimpan…' : 'Simpan draft' }}
          </Button>
          <Button type="submit" class="min-h-11" :disabled="submitting">
            <Send class="size-4" />
            {{ submitting ? 'Mengirim…' : 'Kirim lamaran' }}
          </Button>
        </div>
      </form>
    </template>

    <AlertDialog
      v-model:open="deleteDocDialogOpen"
      title="Hapus berkas?"
      :description="
        deleteDocTarget
          ? `Berkas “${deleteDocTarget.originalName}” akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`
          : undefined
      "
      :loading="deletingDoc"
      @confirm="confirmingDeleteDocId && handleDeleteDocument(confirmingDeleteDocId)"
    />
  </div>
</template>
