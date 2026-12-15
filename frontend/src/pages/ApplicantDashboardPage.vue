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
  <div class="page-shell py-10 lg:py-14">
    <PageHeader
      :title="`Halo, ${auth.user?.name?.split(' ')[0] ?? 'Pelamar'}`"
      description="Pantau lamaran, lengkapi formulir, dan unggah berkas Anda dari satu tempat."
    >
      <template #actions>
        <Button variant="outline" class="min-h-11" @click="handleLogout">
          <LogOut class="size-4" />
          Keluar
        </Button>
      </template>
    </PageHeader>

    <div class="mt-8 grid gap-5 lg:grid-cols-[1.3fr_0.7fr]">
      <Card>
        <CardHeader>
          <div class="flex items-center justify-between gap-3">
            <div>
              <CardTitle>Lamaran saya</CardTitle>
              <CardDescription>Riwayat dan status lamaran yang sedang berjalan.</CardDescription>
            </div>
            <Badge variant="outline">{{ applications.length }} lamaran</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div
            v-if="loading"
            class="space-y-3"
            role="status"
            aria-busy="true"
            aria-label="Memuat lamaran"
          >
            <span class="sr-only">Memuat lamaran…</span>
            <Skeleton v-for="index in 3" :key="index" class="h-20 w-full" />
          </div>

          <Alert v-else-if="error" variant="destructive">
            <AlertTitle>Lamaran tidak dapat dimuat</AlertTitle>
            <AlertDescription>
              {{ error }}
              <span class="mt-3 block">
                <Button variant="outline" size="sm" class="min-h-11" @click="load">Coba lagi</Button>
              </span>
            </AlertDescription>
          </Alert>

          <EmptyState
            v-else-if="applications.length === 0"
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

          <Table v-else>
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
                  <Badge variant="outline">{{ applicationStatusLabel(application.status) }}</Badge>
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
        </CardContent>
      </Card>

      <div class="space-y-5">
        <Card>
          <CardHeader>
            <span class="flex size-10 items-center justify-center rounded-md bg-accent text-accent-foreground">
              <UserRound class="size-5" />
            </span>
            <CardTitle class="mt-2">Profil akun</CardTitle>
          </CardHeader>
          <CardContent>
            <dl class="space-y-3 text-sm">
              <div v-for="item in profileItems" :key="item.label">
                <dt class="text-xs text-muted-foreground">{{ item.label }}</dt>
                <dd class="mt-0.5 font-medium">{{ item.value }}</dd>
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
