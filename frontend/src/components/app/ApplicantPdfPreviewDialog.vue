<script setup lang="ts">
import { IdCard, RefreshCw } from 'lucide-vue-next'
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDateID } from '@/lib/format'
import {
  buildApplicantPdf,
  createAnswerResolver,
  DOC_STATUS_LABEL,
  OCR_STATUS_LABEL,
  type FetchDocumentBytes,
} from '@/lib/pdf-applicant'
import {
  buildParticipantCardPdf,
  fetchParticipantCardAssets,
  isParticipantCardReady,
} from '@/lib/participant-card'
import { ApiError, apiFetch } from '@/lib/api'
import type { AdminApplicationDetail, ApplicationDocument } from '@/types/recruitment'
import { applicationStatusLabel } from '@/types/recruitment'

const props = withDefaults(
  defineProps<{
    applicationId: number | null
    detail?: AdminApplicationDetail | null
    initialTab?: 'pdf' | 'card'
  }>(),
  { initialTab: 'pdf' },
)

const open = defineModel<boolean>('open', { default: false })

const loading = ref(false)
const loadError = ref<string | null>(null)
const currentDetail = ref<AdminApplicationDetail | null>(null)
const docUrls = reactive<Record<number, string>>({})
const pdfUrl = ref<string | null>(null)
const cardUrl = ref<string | null>(null)
const activeTab = ref<'pdf' | 'card'>('pdf')
const cardReady = computed(() => isParticipantCardReady(currentDetail.value?.status))

const title = computed(() =>
  currentDetail.value ? `Preview PDF — ${currentDetail.value.code}` : 'Preview PDF',
)
const description = computed(() =>
  currentDetail.value
    ? `${currentDetail.value.applicant.name} • ${currentDetail.value.vacancy.title}`
    : 'Detail pelamar beserta lampiran berkasnya.',
)

function revokePdf() {
  if (pdfUrl.value) {
    URL.revokeObjectURL(pdfUrl.value)
    pdfUrl.value = null
  }
  if (cardUrl.value) {
    URL.revokeObjectURL(cardUrl.value)
    cardUrl.value = null
  }
}

async function loadDocumentUrls(detail: AdminApplicationDetail) {
  for (const key of Object.keys(docUrls)) delete docUrls[Number(key)]
  await Promise.allSettled(
    detail.documents.map(async (doc) => {
      const result = await apiFetch<{ url: string }>(
        `/admin/applications/${detail.id}/documents/${doc.id}/url`,
      )
      docUrls[doc.id] = result.url
    }),
  )
}

function makeFetchBytes(): FetchDocumentBytes {
  return async (doc: ApplicationDocument) => {
    try {
      const url = docUrls[doc.id]
      if (!url) return null
      const res = await fetch(url, { credentials: 'include' })
      if (!res.ok) return null
      return { bytes: await res.arrayBuffer(), mimeType: doc.mimeType }
    } catch {
      return null
    }
  }
}

async function load() {
  if (props.applicationId === null) return
  loading.value = true
  loadError.value = null
  revokePdf()
  try {
    const detail =
      props.detail ??
      (await apiFetch<AdminApplicationDetail>(`/admin/applications/${props.applicationId}`))
    currentDetail.value = detail
    await loadDocumentUrls(detail)
    const fetchBytes = makeFetchBytes()
    const blob = await buildApplicantPdf(detail, createAnswerResolver(detail), fetchBytes)
    pdfUrl.value = URL.createObjectURL(blob)

    const photoDoc = detail.documents.find(
      (doc) =>
        doc.mimeType.startsWith('image/') &&
        (doc.documentTypeName.toLowerCase().includes('foto') ||
          (doc.fieldKey ?? '').toLowerCase().includes('foto')),
    )
    const photo = photoDoc ? await fetchBytes(photoDoc) : null
    const assets = await fetchParticipantCardAssets(
      '/icon_rsmd.png',
      photo ? docUrls[photoDoc!.id] ?? null : null,
      photo?.mimeType,
    )
    if (isParticipantCardReady(detail.status)) {
      const cardBlob = await buildParticipantCardPdf({
        detail,
        logoPngBytes: assets.logoPngBytes,
        photoBytes: photo?.bytes ?? assets.photoBytes,
        photoMimeType: assets.photoMimeType,
      })
      cardUrl.value = URL.createObjectURL(cardBlob)
    }
    activeTab.value = props.initialTab
  } catch (caught) {
    loadError.value =
      caught instanceof ApiError ? caught.message : 'Preview PDF tidak dapat dimuat.'
    currentDetail.value = null
  } finally {
    loading.value = false
  }
}

function isImageDoc(doc: ApplicationDocument): boolean {
  return doc.mimeType.startsWith('image/')
}

function isPdfDoc(doc: ApplicationDocument): boolean {
  return doc.mimeType === 'application/pdf'
}

watch(open, (isOpen) => {
  if (isOpen) {
    void load()
  } else {
    revokePdf()
    currentDetail.value = null
    for (const key of Object.keys(docUrls)) delete docUrls[Number(key)]
  }
})

onBeforeUnmount(revokePdf)
</script>

<template>
  <Dialog
    v-model:open="open"
    :title="title"
    :description="description"
    class="w-[min(64rem,calc(100vw-1rem))]"
  >
    <div v-if="loading" class="space-y-3" role="status" aria-busy="true">
      <span class="sr-only">Membuat preview PDF…</span>
      <Skeleton class="h-[60vh] w-full" />
      <p class="text-sm text-muted-foreground">Membuat preview PDF beserta lampiran berkas…</p>
    </div>

    <Alert v-else-if="loadError" variant="destructive">
      <AlertTitle>Preview PDF tidak dapat dimuat</AlertTitle>
      <AlertDescription>
        {{ loadError }}
        <span class="mt-3 block">
          <Button variant="outline" size="sm" class="min-h-11" @click="load">
            <RefreshCw class="size-4" />
            Coba lagi
          </Button>
        </span>
      </AlertDescription>
    </Alert>

    <div v-else-if="currentDetail" class="space-y-5">
      <div class="flex flex-wrap gap-2">
        <Button
          :variant="activeTab === 'pdf' ? 'default' : 'outline'"
          class="min-h-11"
          @click="activeTab = 'pdf'"
        >
          Berkas PDF
        </Button>
        <Button
          :variant="activeTab === 'card' ? 'default' : 'outline'"
          class="min-h-11"
          @click="activeTab = 'card'"
        >
          <IdCard class="size-4" />
          Kartu Tanda Peserta
          <span v-if="!currentDetail.participantNo" class="text-xs opacity-80">(belum ada nomor)</span>
        </Button>
      </div>

      <div v-if="activeTab === 'pdf'">
        <p class="mb-2 text-sm font-medium">Berkas PDF</p>
        <iframe
          v-if="pdfUrl"
          :src="pdfUrl"
          title="Preview PDF pelamar"
          class="h-[62vh] w-full rounded-md border border-border bg-white"
        />
        <Skeleton v-else class="h-[62vh] w-full" />
      </div>
      <div v-else-if="!cardReady">
        <Alert>
          <AlertTitle>Kartu peserta belum dapat dicetak</AlertTitle>
          <AlertDescription>
            Kartu tanda peserta tersedia setelah lamaran lolos verifikasi berkas oleh panitia.
            Status saat ini: {{ applicationStatusLabel(currentDetail.status) }}.
          </AlertDescription>
        </Alert>
      </div>
      <div v-else>
        <p class="mb-2 text-sm font-medium">Kartu Tanda Peserta</p>
        <iframe
          v-if="cardUrl"
          :src="cardUrl"
          title="Kartu Tanda Peserta"
          class="h-[48vh] w-full rounded-md border border-border bg-white"
        />
        <Skeleton v-else class="h-[48vh] w-full" />
      </div>

      <div>
        <p class="mb-2 text-sm font-medium">
          Lampiran berkas ({{ currentDetail.documents.length }})
        </p>
        <p v-if="currentDetail.documents.length === 0" class="text-sm text-muted-foreground">
          Belum ada berkas yang diunggah.
        </p>
        <div v-else class="space-y-3">
          <div
            v-for="doc in currentDetail.documents"
            :key="doc.id"
            class="space-y-2 rounded-md border border-border p-3"
          >
            <div class="flex flex-wrap items-baseline justify-between gap-2">
              <p class="min-w-0 truncate text-sm font-medium">{{ doc.originalName }}</p>
              <p class="text-xs text-muted-foreground">
                {{ doc.documentTypeName }} •
                {{ DOC_STATUS_LABEL[doc.status] ?? doc.status }} • OCR:
                {{ OCR_STATUS_LABEL[doc.ocrStatus] ?? doc.ocrStatus }} •
                {{ formatDateID(doc.createdAt) }}
              </p>
            </div>
            <img
              v-if="isImageDoc(doc) && docUrls[doc.id]"
              :src="docUrls[doc.id]"
              :alt="doc.originalName"
              class="max-h-96 w-full rounded-md border border-border bg-muted/40 object-contain"
            />
            <iframe
              v-else-if="isPdfDoc(doc) && docUrls[doc.id]"
              :src="docUrls[doc.id]"
              :title="doc.originalName"
              class="h-96 w-full rounded-md border border-border bg-white"
            />
            <p v-else class="text-xs text-muted-foreground">
              Pratinjau tidak tersedia untuk format berkas ini.
            </p>
            <p v-if="doc.notes" class="text-xs text-muted-foreground">{{ doc.notes }}</p>
          </div>
        </div>
      </div>
    </div>
  </Dialog>
</template>
