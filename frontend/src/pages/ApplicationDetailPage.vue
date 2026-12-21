<script setup lang="ts">
import { ArrowLeft, Briefcase, ExternalLink, FileUp, Flag, IdCard, Trash2 } from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import EmptyState from '@/components/app/EmptyState.vue'
import ParticipantCardDialog from '@/components/app/ParticipantCardDialog.vue'
import { AlertDialog } from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ApiError, apiFetch } from '@/lib/api'
import { formatDateID } from '@/lib/format'
import { isParticipantCardReady } from '@/lib/participant-card'
import {
  applicationStatusLabel,
  objectionStatusLabel,
  type ApplicationDetail,
  type Objection,
} from '@/types/recruitment'

const route = useRoute()
const router = useRouter()
const code = String(route.params.code)

const detail = ref<ApplicationDetail | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)
const withdrawing = ref(false)
const confirmDeleteApplication = ref(false)
const deletingApplication = ref(false)
const objections = ref<Objection[]>([])
const objectionReason = ref('')
const submittingObjection = ref(false)
const participantCardOpen = ref(false)

const canObjection = computed(() => {
  if (!detail.value) return false
  return ['ACCEPTED', 'REJECTED', 'RESERVE'].includes(detail.value.status)
})

const canWithdraw = computed(() => {
  if (!detail.value) return false
  return !['ACCEPTED', 'REJECTED', 'RESERVE', 'WITHDRAWN'].includes(detail.value.status)
})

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

async function load() {
  loading.value = true
  loadError.value = null
  try {
    detail.value = await apiFetch<ApplicationDetail>(`/applications/${code}`)
    objections.value = await apiFetch<Objection[]>(`/applications/${code}/objections`).catch(
      () => [],
    )
  } catch (caught) {
    loadError.value =
      caught instanceof ApiError ? caught.message : 'Detail lamaran tidak dapat dimuat.'
  } finally {
    loading.value = false
  }
}

async function openDocument(documentId: number) {
  const win = window.open('', '_blank')
  try {
    const result = await apiFetch<{ url: string; expiresAt: string }>(
      `/applications/${code}/documents/${documentId}/url`,
    )
    if (win) {
      win.location.href = result.url
    } else {
      const anchor = document.createElement('a')
      anchor.href = result.url
      anchor.target = '_blank'
      anchor.rel = 'noopener'
      anchor.click()
    }
  } catch (caught) {
    win?.close()
    toast.error(caught instanceof ApiError ? caught.message : 'Berkas tidak dapat dibuka.')
  }
}

async function handleWithdraw() {
  withdrawing.value = true
  try {
    await apiFetch<ApplicationDetail>(`/applications/${code}/withdraw`, { method: 'POST' })
    toast.success('Lamaran ditarik.')
    await load()
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Lamaran gagal ditarik.')
  } finally {
    withdrawing.value = false
  }
}

async function handleObjection() {
  if (objectionReason.value.trim().length < 10) {
    toast.error('Alasan sanggah minimal 10 karakter.')
    return
  }
  submittingObjection.value = true
  try {
    await apiFetch<Objection>(`/applications/${code}/objections`, {
      method: 'POST',
      body: JSON.stringify({ reason: objectionReason.value.trim() }),
    })
    toast.success('Sanggah diajukan.')
    objectionReason.value = ''
    await load()
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Sanggah gagal diajukan.')
  } finally {
    submittingObjection.value = false
  }
}

async function handleDeleteApplication() {
  deletingApplication.value = true
  try {
    await apiFetch<void>(`/applications/${code}`, { method: 'DELETE' })
    toast.success('Lamaran dihapus.')
    confirmDeleteApplication.value = false
    await router.push('/akun')
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Lamaran gagal dihapus.')
  } finally {
    deletingApplication.value = false
  }
}

onMounted(async () => {
  await load()
  if (route.query.card === '1' && isParticipantCardReady(detail.value?.status)) {
    participantCardOpen.value = true
    await router.replace({ query: { ...route.query, card: undefined } })
  }
})
</script>

<template>
  <div class="page-shell py-10 lg:py-14">
    <Button as-child variant="ghost" class="min-h-11 px-2">
      <RouterLink to="/akun">
        <ArrowLeft class="size-4" />
        Lamaran saya
      </RouterLink>
    </Button>

    <div
      v-if="loading"
      class="mt-6 space-y-5"
      role="status"
      aria-busy="true"
      aria-label="Memuat detail lamaran"
    >
      <span class="sr-only">Memuat detail lamaran…</span>
      <Skeleton class="h-9 w-full max-w-md" />
      <div class="grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
        <Skeleton class="h-64 w-full" />
        <Skeleton class="h-64 w-full" />
      </div>
    </div>

    <EmptyState
      v-else-if="loadError || !detail"
      class="mt-10"
      title="Lamaran tidak ditemukan"
      :description="loadError ?? 'Lamaran ini tidak tersedia.'"
    >
      <template #icon>
        <Briefcase class="size-5" />
      </template>
      <template #action>
        <Button as-child class="min-h-11">
          <RouterLink to="/akun">Kembali ke akun saya</RouterLink>
        </Button>
      </template>
    </EmptyState>

    <template v-else>
      <div class="mt-6 flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="eyebrow">{{ detail.code }}</p>
          <h1 class="mt-2 text-3xl font-semibold tracking-tight text-balance">
            {{ detail.vacancy.title }}
          </h1>
          <p class="mt-1 text-sm text-muted-foreground">
            Dibuat {{ formatDateID(detail.createdAt) }}
            <template v-if="detail.submittedAt"> • Dikirim {{ formatDateID(detail.submittedAt) }}</template>
          </p>
        </div>
        <Badge variant="outline" class="shrink-0">
          {{ applicationStatusLabel(detail.status) }}
        </Badge>
      </div>

      <div class="mt-8 flex flex-wrap gap-2">
        <Button v-if="detail.status === 'DRAFT'" as-child class="min-h-11">
          <RouterLink :to="`/lamaran/${code}/isi`">
            <FileUp class="size-4" />
            Lanjutkan pengisian
          </RouterLink>
        </Button>
        <Button
          v-if="detail.participantNo && isParticipantCardReady(detail.status)"
          class="min-h-11"
          @click="participantCardOpen = true"
        >
          <IdCard class="size-4" />
          Kartu Tanda Peserta
        </Button>
        <Button
          v-if="canWithdraw"
          variant="outline"
          class="min-h-11"
          :disabled="withdrawing"
          @click="handleWithdraw"
        >
          {{ withdrawing ? 'Memproses…' : 'Tarik lamaran' }}
        </Button>
        <template v-if="detail.status === 'DRAFT'">
          <Button
            variant="ghost"
            class="min-h-11 text-destructive hover:text-destructive"
            @click="confirmDeleteApplication = true"
          >
            <Trash2 class="size-4" />
            Hapus lamaran
          </Button>
        </template>
      </div>
      <p
        v-if="detail.participantNo && !isParticipantCardReady(detail.status)"
        class="mt-3 text-sm text-muted-foreground"
      >
        Kartu tanda peserta dapat dicetak setelah lamaran lolos verifikasi berkas.
      </p>

      <div class="mt-6 grid items-start gap-5 lg:grid-cols-[1.3fr_0.7fr]">
        <div class="space-y-5">
          <Card v-for="section in detail.formSchema.sections" :key="section.key">
            <CardHeader>
              <CardTitle>{{ section.title }}</CardTitle>
            </CardHeader>
            <CardContent>
              <dl class="space-y-3 text-sm">
                <div v-for="field in section.fields" :key="field.key">
                  <dt class="text-xs text-muted-foreground">{{ field.label }}</dt>
                  <dd class="mt-0.5 font-medium break-words">
                    {{ answerValue(field.key, field.type) }}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Berkas</CardTitle>
            </CardHeader>
            <CardContent>
              <p v-if="detail.documents.length === 0" class="text-sm text-muted-foreground">
                Belum ada berkas yang diunggah.
              </p>
              <Table v-else>
                <TableHeader>
                  <TableRow>
                    <TableHead>Berkas</TableHead>
                    <TableHead>Tanggal</TableHead>
                    <TableHead class="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow v-for="doc in detail.documents" :key="doc.id">
                    <TableCell>
                      <span class="block max-w-64 truncate font-medium">{{ doc.originalName }}</span>
                      <span class="block truncate text-xs text-muted-foreground">
                        {{ doc.documentTypeName }}
                      </span>
                    </TableCell>
                    <TableCell class="whitespace-nowrap text-muted-foreground">
                      {{ formatDateID(doc.createdAt) }}
                    </TableCell>
                    <TableCell class="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        class="min-h-11"
                        @click="openDocument(doc.id)"
                      >
                        <ExternalLink class="size-4" />
                        Buka
                      </Button>
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Sanggah hasil seleksi</CardTitle>
          </CardHeader>
          <CardContent class="space-y-4">
            <Table v-if="objections.length > 0">
              <TableHeader>
                <TableRow>
                  <TableHead>Status</TableHead>
                  <TableHead>Alasan</TableHead>
                  <TableHead>Keputusan</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-for="objection in objections" :key="objection.id">
                  <TableCell>
                    <Badge variant="outline">{{ objectionStatusLabel(objection.status) }}</Badge>
                    <span class="mt-1 block whitespace-nowrap text-xs text-muted-foreground">
                      {{ formatDateID(objection.submittedAt) }} • Batas
                      {{ formatDateID(objection.deadlineAt) }}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span class="block max-w-80 whitespace-pre-line">{{ objection.reason }}</span>
                  </TableCell>
                  <TableCell>
                    <span class="block max-w-64 whitespace-pre-line text-muted-foreground">
                      {{ objection.decisionNote ?? '—' }}
                    </span>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
            <p v-else class="text-sm text-muted-foreground">Belum ada sanggahan.</p>

            <form
              v-if="canObjection"
              class="space-y-3 border-t border-border pt-4"
              @submit.prevent="handleObjection"
            >
              <div class="space-y-1.5">
                <Label for="objection-reason">Alasan sanggah</Label>
                <Textarea
                  id="objection-reason"
                  v-model="objectionReason"
                  :rows="4"
                  required
                  placeholder="Jelaskan keberatan Anda atas hasil seleksi"
                />
              </div>
              <Button type="submit" class="min-h-11" :disabled="submittingObjection">
                <Flag class="size-4" />
                {{ submittingObjection ? 'Mengajukan…' : 'Ajukan sanggah' }}
              </Button>
            </form>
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
                  </span>
                  <span class="block text-xs text-muted-foreground">
                    {{ formatDateID(item.at) }}
                  </span>
                  <span v-if="item.note" class="mt-0.5 block text-xs text-muted-foreground">
                    {{ item.note }}
                  </span>
                </span>
              </li>
            </ol>
            <p v-else class="text-sm text-muted-foreground">Belum ada pembaruan status.</p>
          </CardContent>
        </Card>
      </div>
    </template>

    <ParticipantCardDialog v-model:open="participantCardOpen" :application-code="code" />

    <AlertDialog
      v-model:open="confirmDeleteApplication"
      title="Hapus lamaran?"
      description="Lamaran beserta seluruh jawaban dan berkasnya akan dihapus permanen. Tindakan ini tidak dapat dibatalkan."
      :loading="deletingApplication"
      @confirm="handleDeleteApplication"
    />
  </div>
</template>
