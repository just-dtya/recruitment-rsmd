<script setup lang="ts">
import { Briefcase, Eye, EyeOff, FileEdit, Inbox, KeyRound, Megaphone } from 'lucide-vue-next'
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ApiError, apiFetch } from '@/lib/api'
import { formatDateID } from '@/lib/format'
import { useAuthStore } from '@/stores/auth'
import {
  vacancyStatusLabel,
  type PaginatedApplications,
  type StaffUser,
  type Vacancy,
} from '@/types/recruitment'

const auth = useAuthStore()
const isAdmin = computed(() => auth.hasRole('admin'))

const vacancies = ref<Vacancy[]>([])
const applicationTotal = ref(0)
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
  const total = vacancies.value.length
  const published = vacancies.value.filter((item) => item.status === 'PUBLISHED').length
  const draft = vacancies.value.filter((item) => item.status === 'DRAFT').length
  return [
    { label: 'Total lowongan', value: String(total), note: 'Semua status', icon: Briefcase },
    { label: 'Sedang dibuka', value: String(published), note: 'Terpublikasi', icon: Megaphone },
    { label: 'Total lamaran', value: String(applicationTotal.value), note: 'Semua status', icon: Inbox },
    { label: 'Draft', value: String(draft), note: 'Belum diterbitkan', icon: FileEdit },
  ]
})

const latestVacancies = computed(() => vacancies.value.slice(0, 5))

async function load() {
  loading.value = true
  error.value = null
  try {
    const [vacancyData, applicationData, staffData] = await Promise.all([
      apiFetch<Vacancy[]>('/admin/vacancies'),
      apiFetch<PaginatedApplications>('/admin/applications?perPage=1').catch(() => null),
      auth.hasRole('admin')
        ? apiFetch<StaffUser[]>('/admin/users?scope=staff').catch(() => [])
        : Promise.resolve<StaffUser[]>([]),
    ])
    vacancies.value = vacancyData.filter((item) => item.status !== 'ARCHIVED')
    applicationTotal.value = applicationData?.total ?? 0
    staffUsers.value = staffData
  } catch (caught) {
    error.value =
      caught instanceof ApiError ? caught.message : 'Ringkasan tidak dapat dimuat.'
    vacancies.value = []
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
      description="Ringkasan penerimaan pegawai dan lowongan terbaru."
    >
      <template #actions>
        <Button as-child variant="outline" class="min-h-11">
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
      class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      role="status"
      aria-busy="true"
      aria-label="Memuat ringkasan"
    >
      <span class="sr-only">Memuat ringkasan…</span>
      <Card v-for="index in 4" :key="index" aria-hidden="true">
        <CardHeader class="space-y-3">
          <Skeleton class="size-9 rounded-md" />
          <Skeleton class="h-4 w-24" />
          <Skeleton class="h-7 w-16" />
          <Skeleton class="h-3 w-28" />
        </CardHeader>
      </Card>
    </div>

    <div v-else class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Card v-for="stat in stats" :key="stat.label">
        <CardHeader class="gap-3">
          <span class="flex size-9 items-center justify-center rounded-md bg-muted text-muted-foreground">
            <component :is="stat.icon" class="size-4" />
          </span>
          <div>
            <p class="text-xs text-muted-foreground">{{ stat.label }}</p>
            <p class="mt-1 text-2xl font-semibold tracking-tight">{{ stat.value }}</p>
            <p class="mt-0.5 text-xs text-muted-foreground">{{ stat.note }}</p>
          </div>
        </CardHeader>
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
          class="space-y-3"
          role="status"
          aria-busy="true"
          aria-label="Memuat lowongan terbaru"
        >
          <span class="sr-only">Memuat lowongan terbaru…</span>
          <Skeleton v-for="index in 3" :key="index" class="h-16 w-full" />
        </div>

        <EmptyState
          v-else-if="latestVacancies.length === 0"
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

        <Table v-else>
          <TableHeader>
            <TableRow>
              <TableHead>Lowongan</TableHead>
              <TableHead>Periode</TableHead>
              <TableHead class="text-right">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="vacancy in latestVacancies" :key="vacancy.id">
              <TableCell>
                <span class="block max-w-72 truncate font-medium">{{ vacancy.title }}</span>
                <span class="block truncate text-xs text-muted-foreground">
                  {{ vacancy.code }}
                </span>
              </TableCell>
              <TableCell class="whitespace-nowrap text-muted-foreground">
                {{ formatDateID(vacancy.openedAt) }} – {{ formatDateID(vacancy.closedAt) }}
              </TableCell>
              <TableCell class="text-right">
                <Badge variant="outline">{{ vacancyStatusLabel(vacancy.status) }}</Badge>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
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
