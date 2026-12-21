<script setup lang="ts">
import {
  Briefcase,
  CalendarClock,
  Eye,
  EyeOff,
  FileEdit,
  FileText,
  Flag,
  Inbox,
  KeyRound,
  Megaphone,
} from 'lucide-vue-next'
import { computed, onMounted, reactive, ref, type Component } from 'vue'
import { RouterLink } from 'vue-router'
import { toast } from 'vue-sonner'
import EmptyState from '@/components/app/EmptyState.vue'
import PageHeader from '@/components/app/PageHeader.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError, apiFetch } from '@/lib/api'
import { formatDateID } from '@/lib/format'
import { useAuthStore } from '@/stores/auth'
import {
  applicationStatusLabel,
  vacancyStatusLabel,
  type AdminApplicationSummary,
  type FunnelRow,
  type PaginatedApplications,
  type ReportSummary,
  type StaffUser,
  type Vacancy,
} from '@/types/recruitment'

const auth = useAuthStore()
const isAdmin = computed(() => auth.hasRole('admin'))
const canViewReports = computed(() => auth.hasRole('admin', 'hrd', 'pimpinan'))

const vacancies = ref<Vacancy[]>([])
const applicationTotal = ref(0)
const summary = ref<ReportSummary | null>(null)
const funnel = ref<FunnelRow[]>([])
const recentApplications = ref<AdminApplicationSummary[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const staffUsers = ref<StaffUser[]>([])
const passwordForm = reactive({ userId: '', password: '', confirm: '' })
const showPassword = ref(false)
const showConfirm = ref(false)
const changingPassword = ref(false)

interface Stat {
  label: string
  value: string
  note: string
  icon: Component
}

const stats = computed<Stat[]>(() => {
  if (summary.value) {
    const data = summary.value
    const draftCount = Math.max(0, data.applicationsTotal - data.applicationsSubmitted)
    return [
      {
        label: 'Lamaran masuk',
        value: String(data.applicationsSubmitted),
        note: `dari ${data.applicationsTotal} total lamaran`,
        icon: Inbox,
      },
      {
        label: 'Lamaran draft',
        value: String(draftCount),
        note: 'Belum dikirim pelamar',
        icon: FileEdit,
      },
      {
        label: 'Lowongan dibuka',
        value: String(data.vacanciesPublished),
        note: `dari ${data.vacanciesTotal} lowongan`,
        icon: Megaphone,
      },
      {
        label: 'Berkas menunggu',
        value: String(data.documentsPending),
        note: `${data.documentsVerified} sudah diverifikasi`,
        icon: FileText,
      },
      {
        label: 'Wawancara terjadwal',
        value: String(data.interviewsScheduled),
        note: `${data.interviewsCompleted} selesai`,
        icon: CalendarClock,
      },
      {
        label: 'Sanggah menunggu',
        value: String(data.objectionsPending),
        note: 'Perlu ditindaklanjuti',
        icon: Flag,
      },
    ]
  }

  const totalVacancies = vacancies.value.length
  const published = vacancies.value.filter((item) => item.status === 'PUBLISHED').length
  const draft = vacancies.value.filter((item) => item.status === 'DRAFT').length
  return [
    {
      label: canViewReports.value ? 'Total lamaran' : 'Lamaran ditugaskan',
      value: String(applicationTotal.value),
      note: canViewReports.value ? 'Semua status' : 'Sesuai penugasan Anda',
      icon: Inbox,
    },
    {
      label: 'Lowongan dibuka',
      value: String(published),
      note: `dari ${totalVacancies} lowongan`,
      icon: Megaphone,
    },
    {
      label: 'Total lowongan',
      value: String(totalVacancies),
      note: 'Tanpa arsip',
      icon: Briefcase,
    },
    {
      label: 'Lowongan draft',
      value: String(draft),
      note: 'Belum diterbitkan',
      icon: FileEdit,
    },
  ]
})

const statsGridClass = computed(() =>
  summary.value ? 'sm:grid-cols-2 xl:grid-cols-3' : 'sm:grid-cols-2 xl:grid-cols-4',
)
const latestVacancies = computed(() => vacancies.value.slice(0, 5))

async function load() {
  loading.value = true
  error.value = null
  try {
    const applicationsQuery = new URLSearchParams({
      page: '1',
      perPage: '5',
      sortBy: 'createdAt',
      sortDir: 'desc',
    })
    const [vacancyData, applicationData, staffData, summaryData, funnelData] =
      await Promise.all([
        apiFetch<Vacancy[]>('/admin/vacancies'),
        apiFetch<PaginatedApplications>(
          `/admin/applications?${applicationsQuery.toString()}`,
        ),
        auth.hasRole('admin')
          ? apiFetch<StaffUser[]>('/admin/users?scope=staff').catch(() => [])
          : Promise.resolve<StaffUser[]>([]),
        canViewReports.value
          ? apiFetch<ReportSummary>('/admin/reports/summary').catch(() => null)
          : Promise.resolve(null),
        canViewReports.value
          ? apiFetch<FunnelRow[]>('/admin/reports/funnel').catch(() => [])
          : Promise.resolve<FunnelRow[]>([]),
      ])
    vacancies.value = vacancyData.filter((item) => item.status !== 'ARCHIVED')
    applicationTotal.value = applicationData.total
    recentApplications.value = applicationData.items
    summary.value = summaryData
    funnel.value = funnelData
    staffUsers.value = staffData
  } catch (caught) {
    error.value =
      caught instanceof ApiError ? caught.message : 'Ringkasan tidak dapat dimuat.'
    vacancies.value = []
    applicationTotal.value = 0
    recentApplications.value = []
    summary.value = null
    funnel.value = []
  } finally {
    loading.value = false
  }
}

function serverFieldMessages(error: unknown): string | null {
  if (!(error instanceof ApiError)) return null
  const details = error.details as { fields?: { message?: string }[] } | undefined
  const messages = (details?.fields ?? []).map((field) => field.message).filter(Boolean)
  return messages.length > 0 ? messages.join(' ') : null
}

async function handleChangePassword() {
  if (!passwordForm.userId) {
    toast.error('Pilih pengguna terlebih dahulu.')
    return
  }
  if (passwordForm.password !== passwordForm.confirm) {
    toast.error('Konfirmasi kata sandi tidak sama.')
    return
  }
  changingPassword.value = true
  try {
    await apiFetch(`/admin/users/${passwordForm.userId}/password`, {
      method: 'PATCH',
      body: JSON.stringify({ password: passwordForm.password }),
    })
    const target = staffUsers.value.find((user) => String(user.id) === passwordForm.userId)
    toast.success(
      target
        ? `Password ${target.name} berhasil diubah. Sesi pengguna tersebut telah dikeluarkan.`
        : 'Password pengguna berhasil diubah.',
    )
    passwordForm.password = ''
    passwordForm.confirm = ''
    showPassword.value = false
    showConfirm.value = false
  } catch (caught) {
    const fieldMessages = serverFieldMessages(caught)
    toast.error(
      fieldMessages
        ? `Password gagal diubah: ${fieldMessages}`
        : caught instanceof ApiError
          ? caught.message
          : 'Password gagal diubah.',
    )
  } finally {
    changingPassword.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Dasbor"
      description="Ringkasan penerimaan pegawai, lamaran terbaru, dan lowongan."
    >
      <template #actions>
        <Button as-child class="min-h-11 w-full sm:w-auto">
          <RouterLink to="/admin/lamaran">
            <Inbox class="size-4" />
            Lihat lamaran
          </RouterLink>
        </Button>
        <Button as-child variant="outline" class="min-h-11 w-full sm:w-auto">
          <RouterLink to="/admin/lowongan">
            <Briefcase class="size-4" />
            Kelola lowongan
          </RouterLink>
        </Button>
      </template>
    </PageHeader>

    <Alert v-if="error" variant="destructive">
      <AlertTitle>Ringkasan tidak dapat dimuat</AlertTitle>
      <AlertDescription>
        {{ error }}
        <span class="mt-3 block">
          <Button variant="outline" size="sm" class="min-h-11" @click="load">Coba lagi</Button>
        </span>
      </AlertDescription>
    </Alert>

    <div
      v-if="loading"
      class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
      role="status"
      aria-busy="true"
      aria-label="Memuat ringkasan"
    >
      <span class="sr-only">Memuat ringkasan…</span>
      <Card v-for="index in 6" :key="index" aria-hidden="true">
        <CardHeader class="space-y-3">
          <Skeleton class="size-9 rounded-md" />
          <Skeleton class="h-4 w-24" />
          <Skeleton class="h-7 w-16" />
          <Skeleton class="h-3 w-28" />
        </CardHeader>
      </Card>
    </div>

    <div v-else class="grid gap-4" :class="statsGridClass">
      <Card v-for="stat in stats" :key="stat.label">
        <CardHeader class="gap-3">
          <span
            class="flex size-9 items-center justify-center rounded-md bg-muted text-muted-foreground"
          >
            <component :is="stat.icon" class="size-4" />
          </span>
          <div>
            <p class="text-xs text-muted-foreground">{{ stat.label }}</p>
            <p class="mt-1 text-2xl font-semibold tracking-tight tabular-nums">
              {{ stat.value }}
            </p>
            <p class="mt-0.5 text-xs text-muted-foreground">{{ stat.note }}</p>
          </div>
        </CardHeader>
      </Card>
    </div>

    <div
      class="grid items-start gap-5"
      :class="canViewReports ? 'lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]' : ''"
    >
      <Card class="min-w-0">
        <CardHeader>
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0 space-y-1.5">
              <CardTitle>Lamaran terbaru</CardTitle>
              <CardDescription>Aktivitas lamaran yang paling baru.</CardDescription>
            </div>
            <Button as-child variant="outline" size="sm" class="min-h-11 w-full sm:w-auto">
              <RouterLink to="/admin/lamaran">Semua lamaran</RouterLink>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div
            v-if="loading"
            class="space-y-4"
            role="status"
            aria-busy="true"
            aria-label="Memuat lamaran terbaru"
          >
            <span class="sr-only">Memuat lamaran terbaru…</span>
            <div v-for="index in 4" :key="index" class="space-y-2 border-b border-border pb-3 last:border-0 last:pb-0">
              <div class="flex items-start justify-between gap-2">
                <Skeleton class="h-4 w-2/5" />
                <Skeleton class="h-5 w-24 rounded-full" />
              </div>
              <Skeleton class="h-3.5 w-3/5" />
              <Skeleton class="h-3 w-1/2" />
            </div>
          </div>

          <EmptyState
            v-else-if="recentApplications.length === 0"
            class="rounded-md"
            title="Belum ada lamaran"
            description="Lamaran pelamar akan tampil di sini setelah akun pelamar membuat lamaran."
          >
            <template #icon>
              <Inbox class="size-5" />
            </template>
            <template #action>
              <Button as-child class="min-h-11">
                <RouterLink to="/admin/lowongan">Kelola lowongan</RouterLink>
              </Button>
            </template>
          </EmptyState>

          <ul v-else class="divide-y divide-border">
            <li
              v-for="application in recentApplications"
              :key="application.id"
              class="py-3 first:pt-0 last:pb-0"
            >
              <div class="flex flex-wrap items-start justify-between gap-2">
                <div class="min-w-0 flex-1 basis-48">
                  <p class="break-words text-sm font-medium">
                    {{ application.applicant.name }}
                  </p>
                  <p class="mt-0.5 break-words text-xs text-muted-foreground">
                    {{ application.vacancy.title }}
                  </p>
                  <p class="mt-1 text-xs text-muted-foreground">
                    {{ application.code }} •
                    <template v-if="application.submittedAt">
                      Dikirim {{ formatDateID(application.submittedAt) }}
                    </template>
                    <template v-else>
                      Dibuat {{ formatDateID(application.createdAt) }}
                    </template>
                  </p>
                </div>
                <Badge variant="outline" class="shrink-0 whitespace-nowrap">
                  {{ applicationStatusLabel(application.status) }}
                </Badge>
              </div>
            </li>
          </ul>
        </CardContent>
      </Card>

      <Card v-if="canViewReports" class="min-w-0">
        <CardHeader>
          <CardTitle>Status lamaran</CardTitle>
          <CardDescription>Jumlah lamaran pada setiap tahap seleksi.</CardDescription>
        </CardHeader>
        <CardContent>
          <div
            v-if="loading"
            class="space-y-4"
            role="status"
            aria-busy="true"
            aria-label="Memuat status lamaran"
          >
            <span class="sr-only">Memuat status lamaran…</span>
            <div v-for="index in 6" :key="index" class="space-y-1.5">
              <div class="flex items-center justify-between gap-3">
                <Skeleton class="h-4 w-28" />
                <Skeleton class="h-4 w-14" />
              </div>
              <Skeleton class="h-1.5 w-full rounded-full" />
            </div>
          </div>

          <p v-else-if="funnel.length === 0" class="text-sm text-muted-foreground">
            Rangkuman status belum tersedia.
          </p>

          <ul v-else class="space-y-3">
            <li v-for="row in funnel" :key="row.status" class="space-y-1.5">
              <div class="flex items-center justify-between gap-3 text-sm">
                <span class="min-w-0 truncate">{{ applicationStatusLabel(row.status) }}</span>
                <span class="shrink-0 font-semibold tabular-nums">
                  {{ row.count }}
                  <span class="text-xs font-normal text-muted-foreground">
                    ({{ row.percentOfTotal }}%)
                  </span>
                </span>
              </div>
              <Progress :model-value="row.percentOfTotal" class="h-1.5" />
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>

    <Card>
      <CardHeader>
        <CardTitle>Lowongan terbaru</CardTitle>
        <CardDescription>Lowongan yang terakhir dibuat atau diubah.</CardDescription>
      </CardHeader>
      <CardContent>
        <div
          v-if="loading"
          class="space-y-4"
          role="status"
          aria-busy="true"
          aria-label="Memuat lowongan terbaru"
        >
          <span class="sr-only">Memuat lowongan terbaru…</span>
          <div v-for="index in 3" :key="index" class="space-y-2 border-b border-border pb-3 last:border-0 last:pb-0">
            <div class="flex items-start justify-between gap-2">
              <Skeleton class="h-4 w-2/5" />
              <Skeleton class="h-5 w-20 rounded-full" />
            </div>
            <Skeleton class="h-3 w-3/5" />
          </div>
        </div>

        <EmptyState
          v-else-if="latestVacancies.length === 0"
          class="rounded-md"
          title="Belum ada lowongan"
          description="Buat lowongan pertama, lalu terbitkan agar dapat dilihat pelamar."
        >
          <template #icon>
            <Inbox class="size-5" />
          </template>
          <template #action>
            <Button as-child class="min-h-11">
              <RouterLink to="/admin/lowongan">Buat lowongan</RouterLink>
            </Button>
          </template>
        </EmptyState>

        <ul v-else class="divide-y divide-border">
          <li
            v-for="vacancy in latestVacancies"
            :key="vacancy.id"
            class="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
          >
            <div class="min-w-0">
              <p class="break-words text-sm font-medium">{{ vacancy.title }}</p>
              <p class="mt-1 flex flex-wrap gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                <span>{{ vacancy.code }}</span>
                <span aria-hidden="true">•</span>
                <span>
                  {{ formatDateID(vacancy.openedAt) }} – {{ formatDateID(vacancy.closedAt) }}
                </span>
                <span aria-hidden="true">•</span>
                <span>{{ vacancy.applicationsCount ?? 0 }} lamaran</span>
              </p>
            </div>
            <Badge variant="outline" class="shrink-0 self-start whitespace-nowrap sm:self-auto">
              {{ vacancyStatusLabel(vacancy.status) }}
            </Badge>
          </li>
        </ul>
      </CardContent>
    </Card>

    <Card v-if="isAdmin && !loading">
      <CardHeader>
        <CardTitle class="flex items-center gap-2">
          <KeyRound class="size-5" />
          Ganti password pengguna
        </CardTitle>
        <CardDescription>
          Khusus admin. Pengguna terpilih akan dikeluarkan dari semua sesi setelah password
          diganti.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form class="space-y-4" @submit.prevent="handleChangePassword">
          <div class="grid gap-4 md:grid-cols-3">
            <div class="space-y-1.5">
              <Label for="password-user">Pengguna staff</Label>
              <Select
                id="password-user"
                v-model="passwordForm.userId"
                :disabled="staffUsers.length === 0"
              >
                <SelectTrigger>
                  <SelectValue
                    :placeholder="staffUsers.length ? 'Pilih pengguna' : 'Belum ada pengguna staff'"
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem
                    v-for="user in staffUsers"
                    :key="user.id"
                    :value="String(user.id)"
                  >
                    {{ user.name }} ({{ user.email }})
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div class="space-y-1.5">
              <Label for="password-new">Kata sandi baru</Label>
              <div class="relative">
                <Input
                  id="password-new"
                  v-model="passwordForm.password"
                  :type="showPassword ? 'text' : 'password'"
                  autocomplete="new-password"
                  placeholder="Password baru"
                  class="pr-12"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  class="absolute right-0 top-1/2 size-11 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  :aria-label="showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'"
                  :aria-pressed="showPassword"
                  @click="showPassword = !showPassword"
                >
                  <EyeOff v-if="showPassword" class="size-4" />
                  <Eye v-else class="size-4" />
                </Button>
              </div>
            </div>

            <div class="space-y-1.5">
              <Label for="password-confirm">Konfirmasi kata sandi baru</Label>
              <div class="relative">
                <Input
                  id="password-confirm"
                  v-model="passwordForm.confirm"
                  :type="showConfirm ? 'text' : 'password'"
                  autocomplete="new-password"
                  placeholder="Ulangi password baru"
                  class="pr-12"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  class="absolute right-0 top-1/2 size-11 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  :aria-label="showConfirm ? 'Sembunyikan konfirmasi kata sandi' : 'Tampilkan konfirmasi kata sandi'"
                  :aria-pressed="showConfirm"
                  @click="showConfirm = !showConfirm"
                >
                  <EyeOff v-if="showConfirm" class="size-4" />
                  <Eye v-else class="size-4" />
                </Button>
              </div>
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-3">
            <p class="text-xs text-muted-foreground">
              Minimal 10 karakter, mengandung huruf dan angka.
            </p>
            <Button
              type="submit"
              class="min-h-11"
              :disabled="changingPassword || staffUsers.length === 0"
            >
              <KeyRound class="size-4" />
              {{ changingPassword ? 'Memproses…' : 'Ganti password' }}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  </div>
</template>
