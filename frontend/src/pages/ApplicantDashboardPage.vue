<script setup lang="ts">
import { Briefcase, FileUp, LogOut, Trash2, UserRound } from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import EmptyState from '@/components/app/EmptyState.vue'
import PageHeader from '@/components/app/PageHeader.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { AlertDialog } from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ApiError, apiFetch } from '@/lib/api'
import { formatDateID } from '@/lib/format'
import { useAuthStore } from '@/stores/auth'
import { applicationStatusLabel, type ApplicationSummary } from '@/types/recruitment'

const auth = useAuthStore()
const router = useRouter()

const applications = ref<ApplicationSummary[]>([])
const confirmingDeleteCode = ref<string | null>(null)
const deleting = ref(false)
const deleteDialogOpen = computed({
  get: () => confirmingDeleteCode.value !== null,
  set: (value) => {
    if (!value) confirmingDeleteCode.value = null
  },
})
const deleteTarget = computed(
  () => applications.value.find((item) => item.code === confirmingDeleteCode.value) ?? null,
)
const loading = ref(true)
const error = ref<string | null>(null)

const profileItems = computed(() => [
  { label: 'Nama lengkap', value: auth.user?.name ?? '—' },
  { label: 'Email', value: auth.user?.email ?? '—' },
  { label: 'Verifikasi dua langkah', value: auth.user?.twoFactorEnabled ? 'Aktif' : 'Belum aktif' },
])

async function load() {
  loading.value = true
  error.value = null
  try {
    applications.value = await apiFetch<ApplicationSummary[]>('/applications')
  } catch (caught) {
    error.value =
      caught instanceof ApiError ? caught.message : 'Lamaran tidak dapat dimuat.'
    applications.value = []
  } finally {
    loading.value = false
  }
}

async function handleLogout() {
  await auth.logout()
  toast.success('Anda telah keluar.')
  await router.push('/masuk')
}

async function handleDelete(code: string) {
  deleting.value = true
  try {
    await apiFetch<void>(`/applications/${code}`, { method: 'DELETE' })
    toast.success('Lamaran dihapus.')
    confirmingDeleteCode.value = null
    await load()
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Lamaran gagal dihapus.')
  } finally {
    deleting.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="page-shell py-8 sm:py-10 lg:py-14">
    <PageHeader
      :title="`Halo, ${auth.user?.name?.split(' ')[0] ?? 'Pelamar'}`"
      description="Pantau lamaran, lengkapi formulir, dan unggah berkas Anda dari satu tempat."
    >
      <template #actions>
        <Button variant="outline" class="min-h-11 w-full sm:w-auto" @click="handleLogout">
          <LogOut class="size-4" />
          Keluar
        </Button>
      </template>
    </PageHeader>

    <div class="mt-6 grid items-start gap-5 sm:mt-8 lg:grid-cols-[minmax(0,1fr)_18rem] xl:grid-cols-[minmax(0,1fr)_20rem]">
      <Card class="min-w-0">
        <CardHeader class="p-4 sm:p-5">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0 space-y-1.5">
              <CardTitle>Lamaran saya</CardTitle>
              <CardDescription>Riwayat dan status lamaran yang sedang berjalan.</CardDescription>
            </div>
            <Skeleton v-if="loading" class="h-5 w-20 rounded-full" />
            <Badge
              v-else-if="!error"
              variant="outline"
              class="shrink-0 whitespace-nowrap"
            >
              {{ applications.length }} lamaran
            </Badge>
          </div>
        </CardHeader>
        <CardContent class="p-4 pt-0 sm:p-5 sm:pt-0">
          <div
            v-if="loading"
            class="space-y-3"
            role="status"
            aria-busy="true"
            aria-label="Memuat lamaran"
          >
            <span class="sr-only">Memuat lamaran…</span>

            <div class="grid gap-3 sm:grid-cols-2 xl:hidden">
              <div
                v-for="index in 2"
                :key="index"
                class="space-y-3 rounded-md border border-border p-4"
              >
                <div class="flex items-center justify-between gap-2">
                  <Skeleton class="h-4 w-24" />
                  <Skeleton class="h-5 w-24 rounded-full" />
                </div>
                <Skeleton class="h-5 w-4/5" />
                <Skeleton class="h-3.5 w-1/2" />
                <Skeleton class="h-11 w-full" />
              </div>
            </div>

            <div class="hidden space-y-2 xl:block">
              <Skeleton class="h-10 w-full" />
              <div v-for="index in 2" :key="index" class="flex items-center gap-4">
                <Skeleton class="h-5 flex-1" />
                <Skeleton class="h-5 w-28" />
                <Skeleton class="h-11 w-36" />
              </div>
            </div>
          </div>

          <Alert v-else-if="error" variant="destructive">
            <AlertTitle>Lamaran tidak dapat dimuat</AlertTitle>
            <AlertDescription>
              {{ error }}
              <span class="mt-3 block">
                <Button variant="outline" size="sm" class="min-h-11" @click="load">
                  Coba lagi
                </Button>
              </span>
            </AlertDescription>
          </Alert>

          <EmptyState
            v-else-if="applications.length === 0"
            class="rounded-md"
            title="Belum ada lamaran"
            description="Pilih lowongan yang sesuai, lalu lengkapi formulir dan dokumen yang diminta."
          >
            <template #icon>
              <Briefcase class="size-5" />
            </template>
            <template #action>
              <Button as-child class="min-h-11">
                <RouterLink to="/lowongan">Lihat lowongan</RouterLink>
              </Button>
            </template>
          </EmptyState>

          <template v-else>
            <ul class="grid gap-3 sm:grid-cols-2 xl:hidden">
              <li
                v-for="application in applications"
                :key="application.id"
                class="flex min-w-0 flex-col rounded-md border border-border bg-background p-4"
              >
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="break-all text-xs font-medium text-muted-foreground">
                    {{ application.code }}
                  </span>
                  <Badge variant="outline" class="shrink-0 whitespace-nowrap">
                    {{ applicationStatusLabel(application.status) }}
                  </Badge>
                </div>
                <h2 class="mt-2 break-words text-sm font-semibold leading-snug">
                  {{ application.vacancy.title }}
                </h2>
                <p class="mt-2 text-xs leading-relaxed text-muted-foreground">
                  <span class="block">Dibuat {{ formatDateID(application.createdAt) }}</span>
                  <span v-if="application.submittedAt" class="block">
                    Dikirim {{ formatDateID(application.submittedAt) }}
                  </span>
                </p>
                <div class="mt-auto flex flex-wrap gap-2 pt-4">
                  <Button
                    v-if="application.status === 'DRAFT'"
                    as-child
                    size="sm"
                    class="min-h-11 w-full"
                  >
                    <RouterLink :to="`/lamaran/${application.code}/isi`">
                      <FileUp class="size-4" />
                      Lanjutkan pengisian
                    </RouterLink>
                  </Button>
                  <Button as-child variant="outline" size="sm" class="min-h-11 flex-1">
                    <RouterLink :to="`/lamaran/${application.code}`">Detail</RouterLink>
                  </Button>
                  <Button
                    v-if="application.status === 'DRAFT'"
                    variant="ghost"
                    size="sm"
                    class="min-h-11 flex-1 text-destructive hover:text-destructive"
                    @click="confirmingDeleteCode = application.code"
                  >
                    <Trash2 class="size-4" />
                    Hapus
                  </Button>
                </div>
              </li>
            </ul>

            <div class="hidden xl:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Lamaran</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead class="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow v-for="application in applications" :key="application.id">
                    <TableCell>
                      <span class="block max-w-72 truncate font-medium">
                        {{ application.vacancy.title }}
                      </span>
                      <span class="block truncate text-xs text-muted-foreground">
                        {{ application.code }} • Dibuat {{ formatDateID(application.createdAt) }}
                        <template v-if="application.submittedAt">
                          • Dikirim {{ formatDateID(application.submittedAt) }}
                        </template>
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" class="whitespace-nowrap">
                        {{ applicationStatusLabel(application.status) }}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div class="flex flex-wrap justify-end gap-1.5">
                        <Button
                          v-if="application.status === 'DRAFT'"
                          as-child
                          size="sm"
                          class="min-h-11"
                        >
                          <RouterLink :to="`/lamaran/${application.code}/isi`">
                            <FileUp class="size-4" />
                            Lanjutkan pengisian
                          </RouterLink>
                        </Button>
                        <Button as-child variant="outline" size="sm" class="min-h-11">
                          <RouterLink :to="`/lamaran/${application.code}`">Detail</RouterLink>
                        </Button>
                        <template v-if="application.status === 'DRAFT'">
                          <Button
                            variant="ghost"
                            size="sm"
                            class="min-h-11 text-destructive hover:text-destructive"
                            :aria-label="`Hapus lamaran ${application.vacancy.title}`"
                            @click="confirmingDeleteCode = application.code"
                          >
                            <Trash2 class="size-4" />
                            Hapus
                          </Button>
                        </template>
                      </div>
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </template>
        </CardContent>
      </Card>

      <div class="space-y-5">
        <Card class="min-w-0">
          <CardHeader class="p-4 sm:p-5">
            <div class="flex items-start gap-3">
              <span
                class="flex size-10 shrink-0 items-center justify-center rounded-md bg-accent text-accent-foreground"
              >
                <UserRound class="size-5" />
              </span>
              <div class="min-w-0">
                <CardTitle>Profil akun</CardTitle>
                <CardDescription class="mt-1">
                  Data akun yang digunakan untuk melamar.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent class="p-4 pt-0 sm:p-5 sm:pt-0">
            <dl class="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
              <div v-for="item in profileItems" :key="item.label" class="min-w-0">
                <dt class="text-xs text-muted-foreground">{{ item.label }}</dt>
                <dd class="mt-0.5 break-words text-sm font-medium">{{ item.value }}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>
    </div>

    <AlertDialog
      v-model:open="deleteDialogOpen"
      title="Hapus lamaran?"
      :description="
        deleteTarget
          ? `Lamaran untuk “${deleteTarget.vacancy.title}” beserta berkasnya akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`
          : undefined
      "
      :loading="deleting"
      @confirm="confirmingDeleteCode && handleDelete(confirmingDeleteCode)"
    />
  </div>
</template>
