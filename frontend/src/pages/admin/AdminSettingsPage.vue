<script setup lang="ts">
import { Building2, Plus, Save, Users } from 'lucide-vue-next'
import { computed, onMounted, reactive, ref } from 'vue'
import { toast } from 'vue-sonner'
import EmptyState from '@/components/app/EmptyState.vue'
import PageHeader from '@/components/app/PageHeader.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ApiError, apiFetch } from '@/lib/api'
import { formatDateID } from '@/lib/format'
import { roleLabel, type AppSetting, type StaffUser } from '@/types/recruitment'

interface SettingField {
  key: string
  label: string
  hint: string
  type: 'text' | 'number'
}

const SETTING_FIELDS: SettingField[] = [
  { key: 'site.name', label: 'Nama situs', hint: 'Nama aplikasi yang tampil di judul', type: 'text' },
  { key: 'site.institution', label: 'Nama instansi', hint: 'Instansi pemilik penerimaan', type: 'text' },
  { key: 'privacy.version', label: 'Versi persetujuan privasi', hint: 'Versi teks consent yang berlaku', type: 'text' },
  { key: 'retention.years', label: 'Retensi dokumen (tahun)', hint: 'Masa simpan berkas lamaran', type: 'number' },
]

const settings = ref<AppSetting[]>([])
const staffUsers = ref<StaffUser[]>([])
const applicants = ref<StaffUser[]>([])
const usersTab = ref<'staff' | 'applicants'>('staff')
const visibleUsers = computed(() =>
  usersTab.value === 'staff' ? staffUsers.value : applicants.value,
)
const loading = ref(true)
const error = ref<string | null>(null)
const saving = ref(false)
const creatingUser = ref(false)
const userOpen = ref(false)
const togglingId = ref<number | null>(null)

const settingValues = reactive<Record<string, string>>({})
const userForm = reactive({
  name: '',
  email: '',
  password: '',
  role: 'hrd',
})

const roleOptions = ['admin', 'hrd', 'interviewer', 'pimpinan']

const otherSettings = computed(() =>
  settings.value.filter((item) => !SETTING_FIELDS.some((field) => field.key === item.key)),
)

function initSettingValues() {
  for (const field of SETTING_FIELDS) {
    const found = settings.value.find((item) => item.key === field.key)
    settingValues[field.key] =
      found?.value === undefined || found?.value === null ? '' : String(found.value)
  }
}

async function loadAll() {
  loading.value = true
  error.value = null
  try {
    const [settingData, staffData, applicantData] = await Promise.all([
      apiFetch<AppSetting[]>('/admin/settings'),
      apiFetch<StaffUser[]>('/admin/users?scope=staff'),
      apiFetch<StaffUser[]>('/admin/users?scope=applicant'),
    ])
    settings.value = settingData
    staffUsers.value = staffData
    applicants.value = applicantData
    initSettingValues()
  } catch (caught) {
    error.value =
      caught instanceof ApiError ? caught.message : 'Pengaturan tidak dapat dimuat.'
  } finally {
    loading.value = false
  }
}

async function handleSaveSettings() {
  for (const field of SETTING_FIELDS) {
    if (field.type === 'number') {
      const parsed = Number(settingValues[field.key] ?? '')
      if (!Number.isInteger(parsed) || parsed < 1) {
        toast.error(`${field.label} harus bilangan bulat minimal 1.`)
        return
      }
    }
  }
  saving.value = true
  const failures: string[] = []
  try {
    for (const field of SETTING_FIELDS) {
      const raw = settingValues[field.key] ?? ''
      const value = field.type === 'number' ? Number(raw) : raw
      try {
        await apiFetch<AppSetting>('/admin/settings', {
          method: 'PUT',
          body: JSON.stringify({ key: field.key, value }),
        })
      } catch {
        failures.push(field.label)
      }
    }
    if (failures.length > 0) {
      toast.error(`Pengaturan yang gagal disimpan: ${failures.join(', ')}.`)
    } else {
      toast.success('Pengaturan tersimpan.')
    }
    await loadAll()
  } finally {
    saving.value = false
  }
}

async function handleCreateUser() {
  creatingUser.value = true
  try {
    await apiFetch<StaffUser>('/admin/users', {
      method: 'POST',
      body: JSON.stringify({
        name: userForm.name,
        email: userForm.email,
        password: userForm.password,
        roles: [userForm.role],
      }),
    })
    toast.success('Pengguna dibuat.')
    userOpen.value = false
    userForm.name = ''
    userForm.email = ''
    userForm.password = ''
    userForm.role = 'hrd'
    await loadAll()
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Pengguna gagal dibuat.')
  } finally {
    creatingUser.value = false
  }
}

async function toggleActive(user: StaffUser) {
  togglingId.value = user.id
  try {
    await apiFetch<StaffUser>(`/admin/users/${user.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !(user.isActive ?? true) }),
    })
    toast.success('Status pengguna diperbarui.')
    await loadAll()
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Status pengguna gagal diubah.')
  } finally {
    togglingId.value = null
  }
}

onMounted(loadAll)
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Pengaturan"
      description="Identitas instansi, kebijakan, serta akun pengguna dan perannya."
    />

    <Alert v-if="error" variant="destructive">
      <AlertTitle>Pengaturan tidak dapat dimuat</AlertTitle>
      <AlertDescription>
        {{ error }}
        <span class="mt-3 block">
          <Button variant="outline" size="sm" class="min-h-11" @click="loadAll">Coba lagi</Button>
        </span>
      </AlertDescription>
    </Alert>

    <div
      v-if="loading"
      class="space-y-5"
      role="status"
      aria-busy="true"
      aria-label="Memuat pengaturan"
    >
      <span class="sr-only">Memuat pengaturan…</span>
      <Skeleton class="h-80 w-full" />
      <Skeleton class="h-80 w-full" />
    </div>

    <template v-else>
      <Card>
        <CardHeader>
          <CardTitle class="flex items-center gap-2">
            <Building2 class="size-5" />
            Instansi dan kebijakan
          </CardTitle>
          <CardDescription>Perubahan berlaku untuk seluruh aplikasi.</CardDescription>
        </CardHeader>
        <CardContent>
          <form class="space-y-4" @submit.prevent="handleSaveSettings">
            <div
              v-for="field in SETTING_FIELDS"
              :key="field.key"
              class="grid gap-1.5 sm:grid-cols-[14rem_minmax(0,1fr)] sm:items-center"
            >
              <div>
                <Label :for="`setting-${field.key}`">{{ field.label }}</Label>
                <p class="text-xs text-muted-foreground">{{ field.hint }}</p>
              </div>
              <Input
                :id="`setting-${field.key}`"
                v-model="settingValues[field.key]"
                :type="field.type"
                :required="field.type === 'text'"
              />
            </div>
            <Button type="submit" class="min-h-11" :disabled="saving">
              <Save class="size-4" />
              {{ saving ? 'Menyimpan…' : 'Simpan pengaturan' }}
            </Button>
          </form>

          <div v-if="otherSettings.length > 0" class="mt-6 border-t border-border pt-4">
            <p class="text-sm font-medium">Pengaturan lain</p>
            <dl class="mt-2 space-y-1.5 text-sm">
              <div v-for="item in otherSettings" :key="item.key" class="flex flex-wrap gap-2">
                <dt class="font-medium">{{ item.key }}</dt>
                <dd class="text-muted-foreground break-all">{{ JSON.stringify(item.value) }}</dd>
              </div>
            </dl>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader class="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle class="flex items-center gap-2">
              <Users class="size-5" />
              Pengguna dan peran
            </CardTitle>
            <CardDescription>
              {{
                usersTab === 'staff'
                  ? `${staffUsers.length} pengguna staff terdaftar`
                  : `${applicants.length} akun pelamar terdaftar`
              }}
            </CardDescription>
          </div>
          <Button
            v-if="usersTab === 'staff'"
            size="sm"
            class="min-h-11 shrink-0"
            @click="userOpen = true"
          >
            <Plus class="size-4" />
            Pengguna
          </Button>
        </CardHeader>
        <CardContent class="space-y-5">
          <Tabs v-model="usersTab">
            <TabsList>
              <TabsTrigger value="staff">Pengguna staff ({{ staffUsers.length }})</TabsTrigger>
              <TabsTrigger value="applicants">Pelamar ({{ applicants.length }})</TabsTrigger>
            </TabsList>
          </Tabs>
          <p v-if="usersTab === 'applicants'" class="text-xs text-muted-foreground">
            Akun pelamar dibuat sendiri oleh pelamar melalui pendaftaran. Nonaktifkan untuk
            memblokir akun pelamar.
          </p>

          <Dialog
            v-model:open="userOpen"
            title="Tambah pengguna"
            class="w-[min(32rem,calc(100vw-1rem))]"
          >
          <form
            class="space-y-3.5"
            @submit.prevent="handleCreateUser"
          >
            <div class="space-y-1.5">
              <Label for="user-name">Nama</Label>
              <Input id="user-name" v-model="userForm.name" required placeholder="Nama lengkap" />
            </div>
            <div class="space-y-1.5">
              <Label for="user-email">Email</Label>
              <Input id="user-email" v-model="userForm.email" type="email" required placeholder="nama@instansi.go.id" />
            </div>
            <div class="space-y-1.5">
              <Label for="user-password">Kata sandi</Label>
              <Input id="user-password" v-model="userForm.password" type="password" required placeholder="Minimal 10 karakter" />
            </div>
            <div class="space-y-1.5">
              <Label for="user-role">Peran</Label>
              <Select id="user-role" v-model="userForm.role">
                <SelectTrigger>
                  <SelectValue placeholder="Pilih peran" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem v-for="role in roleOptions" :key="role" :value="role">
                    {{ roleLabel(role) }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div class="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" class="min-h-11" @click="userOpen = false">
                Batal
              </Button>
              <Button type="submit" class="min-h-11" :disabled="creatingUser">
                <Plus class="size-4" />
                {{ creatingUser ? 'Membuat…' : 'Tambah pengguna' }}
              </Button>
            </div>
          </form>
          </Dialog>

          <EmptyState
            v-if="visibleUsers.length === 0"
            :title="usersTab === 'staff' ? 'Belum ada pengguna staff' : 'Belum ada pelamar'"
            :description="
              usersTab === 'staff'
                ? 'Tambahkan melalui tombol Pengguna di atas.'
                : 'Akun pelamar muncul setelah pelamar mendaftar sendiri.'
            "
          >
            <template #icon>
              <Users class="size-5" />
            </template>
          </EmptyState>

          <Table v-else>
            <TableHeader>
              <TableRow>
                <TableHead>Pengguna</TableHead>
                <TableHead>Peran</TableHead>
                <TableHead>Status</TableHead>
                <TableHead class="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow v-for="user in visibleUsers" :key="user.id">
                <TableCell>
                  <span class="block max-w-64 truncate font-medium">{{ user.name }}</span>
                  <span class="block max-w-64 truncate text-xs text-muted-foreground">
                    {{ user.email }}
                  </span>
                </TableCell>
                <TableCell>
                  <span class="flex flex-wrap gap-1.5">
                    <Badge v-for="role in user.roles" :key="role" variant="outline">
                      {{ roleLabel(role) }}
                    </Badge>
                  </span>
                </TableCell>
                <TableCell>
                  <Badge variant="outline">
                    {{ user.isActive === false ? 'Nonaktif' : 'Aktif' }}
                  </Badge>
                </TableCell>
                <TableCell class="text-right">
                  <Button
                    variant="outline"
                    size="sm"
                    class="min-h-11"
                    :disabled="togglingId === user.id"
                    @click="toggleActive(user)"
                  >
                    {{ user.isActive === false ? 'Aktifkan' : 'Nonaktifkan' }}
                  </Button>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
          <p class="text-xs text-muted-foreground">
            Terakhir diperbarui {{ settings[0] ? formatDateID(settings[0].updatedAt) : '—' }}
          </p>
        </CardContent>
      </Card>
    </template>
  </div>
</template>
