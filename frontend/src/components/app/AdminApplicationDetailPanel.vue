<script setup lang="ts">
import { Briefcase, Check, File, FileText, IdCard, Printer, Trash2, X } from 'lucide-vue-next'
import { computed, onMounted, reactive, ref } from 'vue'
import { toast } from 'vue-sonner'
import EmptyState from '@/components/app/EmptyState.vue'
import { AlertDialog } from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { ApiError, apiFetch } from '@/lib/api'
import ApplicantPdfPreviewDialog from '@/components/app/ApplicantPdfPreviewDialog.vue'
import { formatDateID } from '@/lib/format'
import { isParticipantCardReady } from '@/lib/participant-card'
import { useAuthStore } from '@/stores/auth'
import {
  applicationStatusLabel,
  type AdminApplicationDetail,
  type ApplicationDocument,
} from '@/types/recruitment'

const props = defineProps<{ applicationId: number }>()
const emit = defineEmits<{ deleted: [] }>()
const auth = useAuthStore()
const applicationId = props.applicationId

const detail = ref<AdminApplicationDetail | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)

const docUrls = reactive<Record<number, string>>({})
const confirmingDeleteDocId = ref<number | null>(null)
const verifyOpen = ref(false)
const verifyDoc = ref<ApplicationDocument | null>(null)
const verifyDecision = ref<'VERIFIED' | 'REJECTED'>('VERIFIED')
const verifyNotes = ref('')
const verifying = ref(false)
const confirmDeleteApplication = ref(false)
const deletingApplication = ref(false)
const deletingDoc = ref(false)
const pdfPreviewOpen = ref(false)
const pdfPreviewTab = ref<'pdf' | 'card'>('pdf')

function openPdfPreview(tab: 'pdf' | 'card') {
  pdfPreviewTab.value = tab
  pdfPreviewOpen.value = true
}
const deleteDocDialogOpen = computed({
  get: () => confirmingDeleteDocId.value !== null,
  set: (value) => {
    if (!value) confirmingDeleteDocId.value = null
  },
})
const deleteDocTarget = computed(
  () => detail.value?.documents.find((doc) => doc.id === confirmingDeleteDocId.value) ?? null,
)
const selectedDoc = ref<ApplicationDocument | null>(null)
const previewOpen = ref(false)

const canWrite = computed(() => auth.hasRole('admin', 'hrd'))

function answerValue(key: string, type: string): string {
  if (!detail.value) return '—'
  if (type === 'file') {
    const docs = detail.value.documents.filter((doc) => doc.fieldKey === key)
    return docs.length > 0 ? docs.map((doc) => doc.originalName).join(', ') : '—'
  }
  const value = detail.value.answers[key]
  if (value === undefined || value === null || value === '') return '—'
  if (type === 'checkbox') return value === true ? 'Ya' : 'Tidak'
  return String(value)
}

async function loadDocumentUrls() {
  if (!detail.value) return
  for (const key of Object.keys(docUrls)) delete docUrls[Number(key)]
  await Promise.allSettled(
    detail.value.documents.map(async (doc) => {
      const result = await apiFetch<{ url: string }>(
        `/admin/applications/${applicationId}/documents/${doc.id}/url`,
      )
      docUrls[doc.id] = result.url
    }),
  )
}

async function load() {
  loading.value = true
  loadError.value = null
  try {
    detail.value = await apiFetch<AdminApplicationDetail>(`/admin/applications/${applicationId}`)
    await loadDocumentUrls()
  } catch (caught) {
    loadError.value =
      caught instanceof ApiError ? caught.message : 'Detail lamaran tidak dapat dimuat.'
    detail.value = null
  } finally {
    loading.value = false
  }
}

async function reload() {
  await load()
}

function isImageDoc(doc: ApplicationDocument): boolean {
  return doc.mimeType.startsWith('image/')
}

function isPdfDoc(doc: ApplicationDocument): boolean {
  return doc.mimeType === 'application/pdf'
}

function fileExtension(doc: ApplicationDocument): string {
  const ext = doc.originalName.split('.').pop()
  return ext ? ext.toUpperCase() : 'BERKAS'
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

async function openPreview(doc: ApplicationDocument) {
  selectedDoc.value = doc
  if (!docUrls[doc.id]) {
    try {
      const result = await apiFetch<{ url: string }>(
        `/admin/applications/${applicationId}/documents/${doc.id}/url`,
      )
      docUrls[doc.id] = result.url
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Berkas tidak dapat dibuka.')
      return
    }
  }
  previewOpen.value = true
}

async function handleDeleteDocument(documentId: number) {
  deletingDoc.value = true
  try {
    await apiFetch<void>(`/admin/applications/${applicationId}/documents/${documentId}`, {
      method: 'DELETE',
    })
    toast.success('Berkas dihapus.')
    confirmingDeleteDocId.value = null
    await reload()
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Berkas gagal dihapus.')
  } finally {
    deletingDoc.value = false
  }
}



async function handleDeleteApplication() {
  deletingApplication.value = true
  try {
    await apiFetch<void>(`/admin/applications/${applicationId}`, { method: 'DELETE' })
    toast.success('Lamaran dihapus.')
    confirmDeleteApplication.value = false
    emit('deleted')
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Lamaran gagal dihapus.')
  } finally {
    deletingApplication.value = false
  }
}

function openVerify(doc: ApplicationDocument, decision: 'VERIFIED' | 'REJECTED') {
  verifyDoc.value = doc
  verifyDecision.value = decision
  verifyNotes.value = ''
  verifyOpen.value = true
}

async function submitVerification() {
  if (!verifyDoc.value) return
  await reviewDocument(verifyDoc.value.id, verifyDecision.value, verifyNotes.value)
}

async function reviewDocument(
  documentId: number,
  status: 'VERIFIED' | 'REJECTED',
  notes?: string,
) {
  verifying.value = true
  try {
    await apiFetch(`/admin/applications/${applicationId}/documents/${documentId}/review`, {
      method: 'POST',
      body: JSON.stringify({ status, notes: notes?.trim() || undefined }),
    })
    toast.success(status === 'VERIFIED' ? 'Berkas terverifikasi.' : 'Berkas ditolak.')
    verifyOpen.value = false
    await reload()
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Review berkas gagal.')
  } finally {
    verifying.value = false
  }
}

onMounted(() => {
  void load()
})
</script>

<template>
  <div class="space-y-5">

    <div
      v-if="loading"
      class="space-y-5"
      role="status"
      aria-busy="true"
      aria-label="Memuat detail lamaran"
    >
      <span class="sr-only">Memuat detail lamaran…</span>
      <Skeleton class="h-9 w-full max-w-md" />
      <Skeleton class="h-40 w-full" />
      <Skeleton class="h-72 w-full" />
      <Skeleton class="h-72 w-full" />
    </div>

    <EmptyState
      v-else-if="loadError || !detail"
      title="Lamaran tidak ditemukan"
      :description="loadError ?? 'Lamaran ini tidak tersedia.'"
    >
      <template #icon>
        <Briefcase class="size-5" />
      </template>
      <template #action>
        <Button class="min-h-11" @click="load">Coba lagi</Button>
      </template>
    </EmptyState>

    <template v-else>
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {{ detail.code }}
          </p>
          <h1 class="mt-1 text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
            {{ detail.applicant.name }} — {{ detail.vacancy.title }}
          </h1>
          <p class="mt-1 text-sm text-muted-foreground">
            {{ detail.applicant.email }} •
            {{ detail.submittedAt ? `Terkirim ${formatDateID(detail.submittedAt)}` : 'Masih draft' }}
          </p>
        </div>
        <div class="flex flex-col items-end gap-2">
          <Badge variant="outline" class="shrink-0">
            {{ applicationStatusLabel(detail.status) }}
          </Badge>
          <Button variant="outline" size="sm" class="min-h-11" @click="openPdfPreview('pdf')">
            <Printer class="size-4" />
            Preview PDF
          </Button>
          <Button
            v-if="isParticipantCardReady(detail.status)"
            variant="outline"
            size="sm"
            class="min-h-11"
            @click="openPdfPreview('card')"
          >
            <IdCard class="size-4" />
            Kartu Peserta
          </Button>
          <template v-if="canWrite">
            <Button
              variant="ghost"
              size="sm"
              class="min-h-11 text-destructive hover:text-destructive"
              @click="confirmDeleteApplication = true"
            >
              <Trash2 class="size-4" />
              Hapus lamaran
            </Button>
          </template>
        </div>
      </div>

      <div class="space-y-5">
          <Card v-for="section in detail.formSchema.sections.slice(0, 1)" :key="section.key">
            <CardHeader>
              <CardTitle>{{ section.title }}</CardTitle>
            </CardHeader>
            <CardContent>
              <dl class="space-y-3 text-sm">
                <div v-for="field in section.fields" :key="field.key">
                  <dt class="text-xs text-muted-foreground">{{ field.label }}</dt>
                  <dd class="mt-0.5 font-medium break-words">{{ answerValue(field.key, field.type) }}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Berkas</CardTitle>
              <CardDescription>Klik berkas untuk melihat lebih besar.</CardDescription>
            </CardHeader>
            <CardContent>
              <p v-if="detail.documents.length === 0" class="text-sm text-muted-foreground">
                Belum ada berkas yang diunggah.
              </p>
              <div v-else class="space-y-3">
                <div
                  v-for="doc in detail.documents"
                  :key="doc.id"
                  class="flex gap-3 rounded-md border border-border p-3"
                >
                  <Button
                    type="button"
                    variant="ghost"
                    class="h-24 w-20 shrink-0 overflow-hidden border border-border bg-muted/40 p-0 hover:bg-muted/60"
                    :aria-label="`Lihat berkas ${doc.originalName}`"
                    @click="openPreview(doc)"
                  >
                    <img
                      v-if="isImageDoc(doc) && docUrls[doc.id]"
                      :src="docUrls[doc.id]"
                      :alt="doc.originalName"
                      class="h-full w-full object-cover"
                    />
                    <span
                      v-else
                      class="flex flex-col items-center justify-center gap-1 text-muted-foreground"
                    >
                      <FileText v-if="isPdfDoc(doc)" class="size-6" />
                      <File v-else class="size-6" />
                      <span class="text-[11px] font-semibold uppercase tracking-wide">
                        {{ fileExtension(doc) }}
                      </span>
                    </span>
                  </Button>
                  <div class="min-w-0 flex-1">
                    <p class="truncate text-sm font-medium">{{ doc.originalName }}</p>
                    <p class="mt-0.5 text-xs text-muted-foreground">
                      {{ doc.documentTypeName }} • {{ doc.status }} • OCR: {{ doc.ocrStatus }}
                    </p>
                    <p v-if="doc.notes" class="mt-1 text-xs text-muted-foreground">
                      {{ doc.notes }}
                    </p>
                    <div v-if="canWrite" class="mt-2 flex flex-wrap gap-1.5">
                      <template v-if="doc.status === 'PENDING'">
                        <Button
                          size="sm"
                          class="min-h-11 px-2 text-xs"
                          @click="openVerify(doc, 'VERIFIED')"
                        >
                          <Check class="size-4" />
                          Verifikasi
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          class="min-h-11 px-2 text-xs"
                          @click="openVerify(doc, 'REJECTED')"
                        >
                          <X class="size-4" />
                          Tolak
                        </Button>
                      </template>
                      <Button
                        variant="ghost"
                        size="sm"
                        class="min-h-11 px-2 text-xs text-destructive hover:text-destructive"
                        @click="confirmingDeleteDocId = doc.id"
                      >
                        <Trash2 class="size-4" />
                        Hapus berkas
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card v-for="section in detail.formSchema.sections.slice(1)" :key="section.key">
            <CardHeader>
              <CardTitle>{{ section.title }}</CardTitle>
            </CardHeader>
            <CardContent>
              <dl class="space-y-3 text-sm">
                <div v-for="field in section.fields" :key="field.key">
                  <dt class="text-xs text-muted-foreground">{{ field.label }}</dt>
                  <dd class="mt-0.5 font-medium break-words">{{ answerValue(field.key, field.type) }}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Linimasa</CardTitle>
            </CardHeader>
            <CardContent>
              <ol v-if="detail.timeline.length > 0" class="space-y-4">
                <li v-for="(item, index) in detail.timeline" :key="index" class="flex gap-3">
                  <span class="mt-1.5 size-2.5 shrink-0 rounded-full bg-primary" />
                  <span>
                    <span class="block text-sm font-medium">
                      {{ applicationStatusLabel(item.status) }}
                      <Badge variant="outline" class="ml-1 align-middle">
                        {{ item.isPublic ? 'Publik' : 'Internal' }}
                      </Badge>
                    </span>
                    <span class="block text-xs text-muted-foreground">{{ formatDateID(item.at) }}</span>
                    <span v-if="item.note" class="mt-0.5 block text-xs text-muted-foreground">
                      {{ item.note }}
                    </span>
                  </span>
                </li>
              </ol>
              <p v-else class="text-sm text-muted-foreground">Belum ada riwayat status.</p>
            </CardContent>
          </Card>
      </div>

      <ApplicantPdfPreviewDialog
        v-model:open="pdfPreviewOpen"
        :application-id="applicationId"
        :detail="detail"
        :initial-tab="pdfPreviewTab"
      />

      <Dialog
        v-model:open="previewOpen"
        :title="selectedDoc?.originalName ?? 'Berkas'"
        :description="
          selectedDoc
            ? `${selectedDoc.documentTypeName} • ${formatFileSize(selectedDoc.sizeBytes)} • ${formatDateID(selectedDoc.createdAt)}`
            : undefined
        "
      >
        <div v-if="selectedDoc">
          <img
            v-if="isImageDoc(selectedDoc) && docUrls[selectedDoc.id]"
            :src="docUrls[selectedDoc.id]"
            :alt="selectedDoc.originalName"
            class="max-h-[70vh] w-full rounded-md border border-border object-contain"
          />
          <iframe
            v-else-if="isPdfDoc(selectedDoc) && docUrls[selectedDoc.id]"
            :src="docUrls[selectedDoc.id]"
            :title="selectedDoc.originalName"
            class="h-[70vh] w-full rounded-md border border-border bg-white"
          />
          <div v-else class="flex flex-col items-start gap-3 py-6">
            <p class="text-sm text-muted-foreground">
              Pratinjau tidak tersedia untuk jenis berkas ini.
            </p>
            <Button v-if="docUrls[selectedDoc.id]" as-child>
              <a :href="docUrls[selectedDoc.id]" download>Unduh berkas</a>
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        v-model:open="verifyOpen"
        title="Verifikasi berkas"
        :description="verifyDoc?.originalName"
        class="w-[min(28rem,calc(100vw-1rem))]"
      >
        <form class="space-y-3.5" @submit.prevent="submitVerification">
          <div class="space-y-1.5">
            <Label for="verify-decision">Keputusan</Label>
            <Select id="verify-decision" v-model="verifyDecision">
              <SelectTrigger>
                <SelectValue placeholder="Pilih keputusan" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="VERIFIED">Verifikasi — berkas diterima</SelectItem>
                <SelectItem value="REJECTED">Tolak berkas</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div class="space-y-1.5">
            <Label for="verify-notes">Catatan</Label>
            <Textarea
              id="verify-notes"
              v-model="verifyNotes"
              :rows="3"
              placeholder="Catatan untuk pelamar atau arsip HRD"
            />
          </div>
          <div
            class="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end"
          >
            <Button type="button" variant="outline" class="min-h-11" @click="verifyOpen = false">
              Batal
            </Button>
            <Button
              type="submit"
              class="min-h-11"
              :variant="verifyDecision === 'REJECTED' ? 'destructive' : 'default'"
              :disabled="verifying"
            >
              {{ verifying ? 'Menyimpan…' : 'Simpan keputusan' }}
            </Button>
          </div>
        </form>
      </Dialog>

      <AlertDialog
        v-model:open="confirmDeleteApplication"
        title="Hapus lamaran?"
        :description="
          detail
            ? `Lamaran ${detail.code} dari ${detail.applicant.name} beserta seluruh jawaban, berkas, dan catatan terkait akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`
            : undefined
        "
        :loading="deletingApplication"
        @confirm="handleDeleteApplication"
      />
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
    </template>
  </div>
</template>