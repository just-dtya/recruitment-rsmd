<script setup lang="ts">
import { IdCard, Printer, RefreshCw } from 'lucide-vue-next'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError, apiFetch } from '@/lib/api'
import { buildParticipantCardPdf, fetchParticipantCardAssets, isParticipantCardReady } from '@/lib/participant-card'
import { useAuthStore } from '@/stores/auth'
import { applicationStatusLabel, type ApplicationDetail } from '@/types/recruitment'

const auth = useAuthStore()

const props = defineProps<{
  applicationCode: string | null
}>()

const open = defineModel<boolean>('open', { default: false })

const loading = ref(false)
const loadError = ref<string | null>(null)
const detail = ref<ApplicationDetail | null>(null)
const cardUrl = ref<string | null>(null)
const ready = computed(() => isParticipantCardReady(detail.value?.status))

const title = computed(() =>
  detail.value?.participantNo
    ? `Kartu Tanda Peserta — ${detail.value.participantNo}`
    : 'Kartu Tanda Peserta',
)
const description = computed(() =>
  detail.value
    ? `${detail.value.vacancy.title} • ${detail.value.code}`
    : 'Kartu peserta dari lamaran yang sudah dikirim.',
)

function revokeCard() {
  if (cardUrl.value) {
    URL.revokeObjectURL(cardUrl.value)
    cardUrl.value = null
  }
}

async function load() {
  if (!props.applicationCode) return
  loading.value = true
  loadError.value = null
  revokeCard()
  try {
    const data = await apiFetch<ApplicationDetail>(`/applications/${props.applicationCode}`)
    detail.value = data
    if (!isParticipantCardReady(data.status)) return
    const photoDoc = data.documents.find(
      (doc) =>
        doc.mimeType.startsWith('image/') &&
        (doc.documentTypeName.toLowerCase().includes('foto') ||
          (doc.fieldKey ?? '').toLowerCase().includes('foto')),
    )
    let photoUrl: string | null = null
    let photoMimeType: string | undefined
    if (photoDoc) {
      const signed = await apiFetch<{ url: string }>(
        `/applications/${data.code}/documents/${photoDoc.id}/url`,
      )
      photoUrl = signed.url
      photoMimeType = photoDoc.mimeType
    }
    const assets = await fetchParticipantCardAssets('/icon_rsmd.png', photoUrl, photoMimeType)
    const blob = await buildParticipantCardPdf({
      detail: data as never,
      applicantName: auth.user?.name,
      applicantEmail: auth.user?.email,
      logoPngBytes: assets.logoPngBytes,
      photoBytes: assets.photoBytes,
      photoMimeType: assets.photoMimeType,
    })
    cardUrl.value = URL.createObjectURL(blob)
  } catch (caught) {
    loadError.value =
      caught instanceof ApiError ? caught.message : 'Kartu peserta tidak dapat dimuat.'
    detail.value = null
  } finally {
    loading.value = false
  }
}

function handlePrint() {
  if (!cardUrl.value) return
  const link = document.createElement('a')
  link.href = cardUrl.value
  link.download = `kartu-peserta-${detail.value?.participantNo ?? detail.value?.code ?? 'peserta'}.pdf`
  document.body.appendChild(link)
  link.click()
  link.remove()
}

watch(open, (isOpen) => {
  if (isOpen) {
    void load()
  } else {
    revokeCard()
    detail.value = null
  }
})

onBeforeUnmount(revokeCard)
</script>

<template>
  <Dialog
    v-model:open="open"
    :title="title"
    :description="description"
    class="w-[min(56rem,calc(100vw-1rem))]"
  >
    <div v-if="loading" class="space-y-3" role="status" aria-busy="true">
      <span class="sr-only">Membuat kartu peserta…</span>
      <Skeleton class="h-[46vh] w-full" />
      <p class="text-sm text-muted-foreground">Membuat kartu tanda peserta…</p>
    </div>

    <Alert v-else-if="loadError" variant="destructive">
      <AlertTitle>Kartu peserta tidak dapat dimuat</AlertTitle>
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

    <Alert v-else-if="detail && !ready">
      <AlertTitle>Kartu peserta belum dapat dicetak</AlertTitle>
      <AlertDescription>
        Kartu tanda peserta tersedia setelah lamaran lolos verifikasi berkas oleh panitia.
        Status saat ini: {{ applicationStatusLabel(detail.status) }}.
      </AlertDescription>
    </Alert>

    <div v-else-if="detail" class="space-y-4">
      <div class="flex items-center justify-between gap-3">
        <p class="flex min-w-0 items-center gap-2 text-sm font-medium">
          <IdCard class="size-4 shrink-0" />
          <span class="truncate">
            {{ detail.participantNo ?? 'Nomor peserta belum tersedia' }}
          </span>
        </p>
        <Button variant="outline" size="sm" class="min-h-11 shrink-0" :disabled="!cardUrl" @click="handlePrint">
          <Printer class="size-4" />
          Unduh / Cetak kartu
        </Button>
      </div>
      <iframe
        v-if="cardUrl"
        :src="cardUrl"
        title="Kartu Tanda Peserta"
        class="h-[52vh] w-full rounded-md border border-border bg-white"
      />
      <Skeleton v-else class="h-[52vh] w-full" />
      <p v-if="!detail.participantNo" class="text-xs text-muted-foreground">
        Nomor peserta muncul setelah lamaran dikirim.
      </p>
    </div>
  </Dialog>
</template>
