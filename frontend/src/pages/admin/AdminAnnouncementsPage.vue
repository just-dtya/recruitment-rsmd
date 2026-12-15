<script setup lang="ts">
import { Megaphone, Plus, Trash2 } from 'lucide-vue-next'
import { computed, onMounted, reactive, ref } from 'vue'
import { toast } from 'vue-sonner'
import EmptyState from '@/components/app/EmptyState.vue'
import PageHeader from '@/components/app/PageHeader.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { AlertDialog } from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { ApiError, apiFetch } from '@/lib/api'
import { formatDateID } from '@/lib/format'
import {
  announcementTypeLabel,
  type Announcement,
  type AnnouncementType,
  type Vacancy,
} from '@/types/recruitment'

const announcements = ref<Announcement[]>([])
const vacancies = ref<Vacancy[]>([])
const loading = ref(true)
const submitting = ref(false)
const actingId = ref<number | null>(null)
const error = ref<string | null>(null)
const createOpen = ref(false)
const confirmingDeleteId = ref<number | null>(null)
const deleteDialogOpen = computed({
  get: () => confirmingDeleteId.value !== null,
  set: (value) => {
    if (!value) confirmingDeleteId.value = null
  },
})
const deleteTarget = computed(
  () => announcements.value.find((item) => item.id === confirmingDeleteId.value) ?? null,
)

const form = reactive({
  vacancyId: '',
  type: 'RESULT' as AnnouncementType,
  title: '',
  body: '',
})

async function loadAll() {
  loading.value = true
  error.value = null
  try {
    const [announcementData, vacancyData] = await Promise.all([
      apiFetch<Announcement[]>('/admin/announcements'),
      apiFetch<Vacancy[]>('/admin/vacancies'),
    ])
    announcements.value = announcementData
    vacancies.value = vacancyData.filter((item) => item.status !== 'ARCHIVED')
  } catch (caught) {
    error.value =
      caught instanceof ApiError ? caught.message : 'Pengumuman tidak dapat dimuat.'
  } finally {
    loading.value = false
  }
}

async function handleSubmit() {
  if (!form.vacancyId) {
    toast.error('Pilih lowongan terlebih dahulu.')
    return
  }
  submitting.value = true
  try {
    await apiFetch<Announcement>('/admin/announcements', {
      method: 'POST',
      body: JSON.stringify({
        vacancyId: Number(form.vacancyId),
        type: form.type,
        title: form.title,
        body: form.body,
      }),
    })
    toast.success('Pengumuman draft dibuat.')
    createOpen.value = false
    form.title = ''
    form.body = ''
    await loadAll()
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Pengumuman gagal dibuat.')
  } finally {
    submitting.value = false
  }
}

async function handleAction(id: number, action: 'publish' | 'unpublish' | 'delete') {
  actingId.value = id
  try {
    if (action === 'delete') {
      await apiFetch<void>(`/admin/announcements/${id}`, { method: 'DELETE' })
      toast.success('Pengumuman dihapus.')
      confirmingDeleteId.value = null
    } else {
      await apiFetch<Announcement>(`/admin/announcements/${id}/${action}`, { method: 'POST' })
      toast.success(action === 'publish' ? 'Pengumuman diterbitkan.' : 'Pengumuman ditarik.')
    }
    await loadAll()
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Aksi gagal dijalankan.')
  } finally {
    actingId.value = null
  }
}

onMounted(loadAll)
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Pengumuman"
      description="Publikasikan undangan wawancara dan hasil seleksi kepada pelamar."
    >
      <template #actions>
        <Button class="min-h-11" @click="createOpen = true">
          <Plus class="size-4" />
          Tambah pengumuman
        </Button>
      </template>
    </PageHeader>

    <Alert v-if="error" variant="destructive">
      <AlertTitle>Pengumuman tidak dapat dimuat</AlertTitle>
      <AlertDescription>
        {{ error }}
        <span class="mt-3 block">
          <Button variant="outline" size="sm" class="min-h-11" @click="loadAll">Coba lagi</Button>
        </span>
      </AlertDescription>
    </Alert>

    <Dialog
      v-model:open="createOpen"
      title="Tambah pengumuman"
      description="Tersimpan sebagai draft sampai diterbitkan."
      class="w-[min(42rem,calc(100vw-1rem))]"
    >
      <form class="space-y-3.5" @submit.prevent="handleSubmit">
            <div class="grid gap-4 sm:grid-cols-2">
            <div class="space-y-1.5">
              <Label for="announcement-vacancy">Lowongan</Label>
              <Select id="announcement-vacancy" v-model="form.vacancyId">
                <SelectTrigger>
                  <SelectValue placeholder="Pilih lowongan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem v-for="vacancy in vacancies" :key="vacancy.id" :value="String(vacancy.id)">
                    {{ vacancy.title }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div class="space-y-1.5">
              <Label for="announcement-type">Jenis</Label>
              <Select id="announcement-type" v-model="form.type">
                <SelectTrigger>
                  <SelectValue placeholder="Pilih jenis" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="INVITATION">Undangan</SelectItem>
                  <SelectItem value="RESULT">Hasil</SelectItem>
                  <SelectItem value="GENERAL">Umum</SelectItem>
                </SelectContent>
              </Select>
            </div>
            </div>
            <div class="space-y-1.5">
              <Label for="announcement-title">Judul</Label>
              <Input id="announcement-title" v-model="form.title" required placeholder="Pengumuman hasil seleksi administrasi" />
            </div>
            <div class="space-y-1.5">
              <Label for="announcement-body">Isi pengumuman</Label>
              <Textarea id="announcement-body" v-model="form.body" :rows="6" required />
            </div>
            <div class="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" class="min-h-11" @click="createOpen = false">
                Batal
              </Button>
              <Button type="submit" class="min-h-11" :disabled="submitting">
                <Plus class="size-4" />
                {{ submitting ? 'Menyimpan…' : 'Simpan sebagai draft' }}
              </Button>
            </div>
          </form>
        </Dialog>

      <Card>
        <CardHeader>
          <CardTitle>Semua pengumuman</CardTitle>
          <CardDescription>{{ announcements.length }} pengumuman</CardDescription>
        </CardHeader>
        <CardContent>
          <div
            v-if="loading"
            class="space-y-3"
            role="status"
            aria-busy="true"
            aria-label="Memuat pengumuman"
          >
            <span class="sr-only">Memuat pengumuman…</span>
            <Skeleton v-for="index in 4" :key="index" class="h-24 w-full" />
          </div>

          <EmptyState
            v-else-if="announcements.length === 0"
            title="Belum ada pengumuman"
            description="Buat pengumuman pertama Anda melalui tombol Tambah pengumuman di atas."
          >
            <template #icon>
              <Megaphone class="size-5" />
            </template>
          </EmptyState>

          <Table v-else>
            <TableHeader>
              <TableRow>
                <TableHead>Judul</TableHead>
                <TableHead>Jenis</TableHead>
                <TableHead>Status</TableHead>
                <TableHead class="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow v-for="item in announcements" :key="item.id">
                <TableCell>
                  <span class="block max-w-72 truncate font-medium">{{ item.title }}</span>
                  <span class="block max-w-72 truncate text-xs text-muted-foreground">
                    {{ item.vacancyTitle }}
                  </span>
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{{ announcementTypeLabel(item.type) }}</Badge>
                </TableCell>
                <TableCell class="whitespace-nowrap text-muted-foreground">
                  {{ item.publishedAt ? `Terbit ${formatDateID(item.publishedAt)}` : 'Draft' }}
                </TableCell>
                <TableCell>
                  <div class="flex flex-wrap justify-end gap-1.5">
                    <Button
                      v-if="!item.publishedAt"
                      size="sm"
                      class="min-h-11"
                      :disabled="actingId === item.id"
                      @click="handleAction(item.id, 'publish')"
                    >
                      Terbitkan
                    </Button>
                    <Button
                      v-else
                      variant="outline"
                      size="sm"
                      class="min-h-11"
                      :disabled="actingId === item.id"
                      @click="handleAction(item.id, 'unpublish')"
                    >
                      Tarik
                    </Button>
                    <Button
                      v-if="!item.publishedAt"
                      variant="ghost"
                      size="sm"
                      class="min-h-11 text-destructive hover:text-destructive"
                      :disabled="actingId === item.id"
                      @click="confirmingDeleteId = item.id"
                    >
                      <Trash2 class="size-4" />
                      Hapus
                    </Button>
                    <span
                      v-if="actingId === item.id"
                      class="self-center text-xs text-muted-foreground"
                      aria-live="polite"
                    >
                      Memproses…
                    </span>
                  </div>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

    <AlertDialog
      v-model:open="deleteDialogOpen"
      title="Hapus pengumuman?"
      :description="
        deleteTarget
          ? `Pengumuman “${deleteTarget.title}” akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`
          : undefined
      "
      :loading="actingId !== null"
      @confirm="confirmingDeleteId && handleAction(confirmingDeleteId, 'delete')"
    />
  </div>
</template>
