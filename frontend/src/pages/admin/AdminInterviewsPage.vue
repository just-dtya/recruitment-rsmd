<script setup lang="ts">
import { ArrowRight, CalendarClock, Plus } from 'lucide-vue-next'
import { computed, onMounted, reactive, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { toast } from 'vue-sonner'
import EmptyState from '@/components/app/EmptyState.vue'
import PageHeader from '@/components/app/PageHeader.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ApiError, apiFetch } from '@/lib/api'
import { formatDateID } from '@/lib/format'
import {
  interviewModeLabel,
  interviewStatusLabel,
  type AdminApplicationSummary,
  type Interview,
  type StaffUser,
} from '@/types/recruitment'

const interviews = ref<Interview[]>([])
const candidates = ref<AdminApplicationSummary[]>([])
const staffUsers = ref<StaffUser[]>([])
const loading = ref(true)
const submitting = ref(false)
const error = ref<string | null>(null)
const createOpen = ref(false)

const form = reactive({
  applicationId: '',
  scheduledAt: '',
  durationMinutes: 60,
  mode: 'online' as 'online' | 'onsite',
  location: '',
  meetingUrl: '',
  panelistIds: [] as number[],
})

const hasCandidates = computed(() => candidates.value.length > 0)

async function loadAll() {
  loading.value = true
  error.value = null
  try {
    const [interviewData, hrReview, interviewing, users] = await Promise.all([
      apiFetch<Interview[]>('/admin/interviews'),
      apiFetch<{ items: AdminApplicationSummary[] }>('/admin/applications?status=HR_REVIEW&perPage=100'),
      apiFetch<{ items: AdminApplicationSummary[] }>('/admin/applications?status=INTERVIEW&perPage=100'),
      apiFetch<StaffUser[]>('/admin/users?scope=staff&activeOnly=true').catch(() => []),
    ])
    interviews.value = interviewData
    candidates.value = [...hrReview.items, ...interviewing.items]
    staffUsers.value = users
  } catch (caught) {
    error.value =
      caught instanceof ApiError ? caught.message : 'Wawancara tidak dapat dimuat.'
  } finally {
    loading.value = false
  }
}

function togglePanelist(userId: number, checked: boolean) {
  if (checked) {
    if (!form.panelistIds.includes(userId)) form.panelistIds.push(userId)
  } else {
    form.panelistIds = form.panelistIds.filter((id) => id !== userId)
  }
}

async function handleSubmit() {
  if (!form.applicationId) {
    toast.error('Pilih lamaran terlebih dahulu.')
    return
  }
  submitting.value = true
  try {
    await apiFetch<Interview>('/admin/interviews', {
      method: 'POST',
      body: JSON.stringify({
        applicationId: Number(form.applicationId),
        scheduledAt: new Date(form.scheduledAt).toISOString(),
        durationMinutes: Number(form.durationMinutes),
        mode: form.mode,
        ...(form.mode === 'online'
          ? { meetingUrl: form.meetingUrl }
          : { location: form.location }),
        panelistIds: form.panelistIds,
      }),
    })
    toast.success('Wawancara terjadwal.')
    createOpen.value = false
    form.applicationId = ''
    form.meetingUrl = ''
    form.location = ''
    await loadAll()
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Wawancara gagal dijadwalkan.')
  } finally {
    submitting.value = false
  }
}

onMounted(loadAll)
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Wawancara"
      description="Jadwalkan wawancara untuk lamaran pada tahap peninjauan HRD atau wawancara."
    >
      <template #actions>
        <Button class="min-h-11" @click="createOpen = true">
          <Plus class="size-4" />
          Jadwalkan wawancara
        </Button>
      </template>
    </PageHeader>

    <Alert v-if="error" variant="destructive">
      <AlertTitle>Wawancara tidak dapat dimuat</AlertTitle>
      <AlertDescription>
        {{ error }}
        <span class="mt-3 block">
          <Button variant="outline" size="sm" class="min-h-11" @click="loadAll">Coba lagi</Button>
        </span>
      </AlertDescription>
    </Alert>

    <Dialog
      v-model:open="createOpen"
      title="Jadwalkan wawancara"
      description="Lamaran harus berada pada tahap peninjauan HRD atau wawancara."
      class="w-[min(42rem,calc(100vw-1rem))]"
    >
      <form class="space-y-3.5" @submit.prevent="handleSubmit">
            <div class="space-y-1.5">
              <Label for="interview-application">Lamaran</Label>
              <Select id="interview-application" v-model="form.applicationId" :disabled="!hasCandidates">
                <SelectTrigger>
                  <SelectValue
                    :placeholder="hasCandidates ? 'Pilih lamaran' : 'Tidak ada lamaran yang layak'"
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem
                    v-for="application in candidates"
                    :key="application.id"
                    :value="String(application.id)"
                  >
                    {{ application.applicant.name }} — {{ application.vacancy.title }}
                  </SelectItem>
                </SelectContent>
              </Select>
              <p v-if="!hasCandidates && !loading" class="text-xs text-muted-foreground">
                Teruskan lamaran ke tahap peninjauan HRD terlebih dahulu.
              </p>
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="space-y-1.5">
                <Label for="interview-when">Tanggal dan waktu</Label>
                <Input id="interview-when" v-model="form.scheduledAt" type="datetime-local" required />
              </div>
              <div class="space-y-1.5">
                <Label for="interview-duration">Durasi (menit)</Label>
                <Input id="interview-duration" v-model="form.durationMinutes" type="number" min="15" max="480" required />
              </div>
            </div>
            <div class="space-y-1.5">
              <Label for="interview-mode">Mode</Label>
              <Select id="interview-mode" v-model="form.mode">
                <SelectTrigger>
                  <SelectValue placeholder="Pilih mode" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="online">Daring (online)</SelectItem>
                  <SelectItem value="onsite">Luring (di tempat)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div v-if="form.mode === 'online'" class="space-y-1.5">
              <Label for="interview-url">URL pertemuan</Label>
              <Input id="interview-url" v-model="form.meetingUrl" type="url" required placeholder="https://meet.example.com/abc" />
            </div>
            <div v-else class="space-y-1.5">
              <Label for="interview-location">Lokasi</Label>
              <Input id="interview-location" v-model="form.location" required placeholder="Ruang rapat lantai 2" />
            </div>

            <div v-if="staffUsers.length > 0" class="space-y-1.5">
              <Label>Panelis</Label>
              <div class="space-y-1">
                <div
                  v-for="user in staffUsers"
                  :key="user.id"
                  class="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-1"
                  @click="togglePanelist(user.id, !form.panelistIds.includes(user.id))"
                >
                  <Checkbox :model-value="form.panelistIds.includes(user.id)" />
                  <span class="text-sm">
                    {{ user.name }}
                    <span class="text-muted-foreground">({{ user.email }})</span>
                  </span>
                </div>
              </div>
            </div>

            <div class="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" class="min-h-11" @click="createOpen = false">
                Batal
              </Button>
              <Button type="submit" class="min-h-11" :disabled="submitting || !hasCandidates">
                <Plus class="size-4" />
                {{ submitting ? 'Menjadwalkan…' : 'Jadwalkan wawancara' }}
              </Button>
            </div>
          </form>
        </Dialog>

      <Card>
        <CardHeader>
          <CardTitle>Semua wawancara</CardTitle>
          <CardDescription>{{ interviews.length }} jadwal</CardDescription>
        </CardHeader>
        <CardContent>
          <div
            v-if="loading"
            class="space-y-3"
            role="status"
            aria-busy="true"
            aria-label="Memuat wawancara"
          >
            <span class="sr-only">Memuat wawancara…</span>
            <Skeleton v-for="index in 4" :key="index" class="h-20 w-full" />
          </div>

          <EmptyState
            v-else-if="interviews.length === 0"
            title="Belum ada wawancara"
            description="Wawancara yang terjadwal akan tampil di sini. Jadwalkan melalui tombol di atas."
          >
            <template #icon>
              <CalendarClock class="size-5" />
            </template>
          </EmptyState>

          <Table v-else>
            <TableHeader>
              <TableRow>
                <TableHead>Pelamar</TableHead>
                <TableHead>Jadwal</TableHead>
                <TableHead>Mode</TableHead>
                <TableHead>Status</TableHead>
                <TableHead class="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow v-for="interview in interviews" :key="interview.id">
                <TableCell>
                  <span class="block max-w-56 truncate font-medium">
                    {{ interview.applicant.name }}
                  </span>
                  <span class="block max-w-56 truncate text-xs text-muted-foreground">
                    {{ interview.applicationCode }} • {{ interview.vacancy.title }}
                  </span>
                </TableCell>
                <TableCell class="whitespace-nowrap">
                  {{ formatDateID(interview.scheduledAt) }} • {{ interview.durationMinutes }} menit
                </TableCell>
                <TableCell>
                  {{ interviewModeLabel(interview.mode) }}
                  <template v-if="interview.location"> • {{ interview.location }}</template>
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{{ interviewStatusLabel(interview.status) }}</Badge>
                </TableCell>
                <TableCell class="text-right">
                  <Button as-child variant="outline" size="sm" class="min-h-11">
                    <RouterLink :to="`/admin/wawancara/${interview.id}`">
                      Detail dan penilaian
                      <ArrowRight class="size-4" />
                    </RouterLink>
                  </Button>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>
  </div>
</template>
