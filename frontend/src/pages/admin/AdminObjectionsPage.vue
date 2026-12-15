<script setup lang="ts">
import { Flag } from 'lucide-vue-next'
import { onMounted, reactive, ref } from 'vue'
import { toast } from 'vue-sonner'
import EmptyState from '@/components/app/EmptyState.vue'
import PageHeader from '@/components/app/PageHeader.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ApiError, apiFetch } from '@/lib/api'
import { formatDateID } from '@/lib/format'
import { objectionStatusLabel, type AdminObjection } from '@/types/recruitment'

const objections = ref<AdminObjection[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const decidingId = ref<number | null>(null)
const statusFilter = ref('')
const decisionNotes = reactive<Record<number, string>>({})

async function load() {
  loading.value = true
  error.value = null
  try {
    const query = statusFilter.value ? `?status=${statusFilter.value}` : ''
    objections.value = await apiFetch<AdminObjection[]>(`/admin/objections${query}`)
  } catch (caught) {
    error.value =
      caught instanceof ApiError ? caught.message : 'Sanggah tidak dapat dimuat.'
    objections.value = []
  } finally {
    loading.value = false
  }
}

async function handleDecide(id: number, status: 'ACCEPTED' | 'REJECTED') {
  decidingId.value = id
  try {
    await apiFetch<AdminObjection>(`/admin/objections/${id}/decide`, {
      method: 'POST',
      body: JSON.stringify({
        status,
        decisionNote: decisionNotes[id]?.trim() || undefined,
      }),
    })
    toast.success(status === 'ACCEPTED' ? 'Sanggah diterima.' : 'Sanggah ditolak.')
    await load()
  } catch (caught) {
    toast.error(caught instanceof ApiError ? caught.message : 'Keputusan gagal disimpan.')
  } finally {
    decidingId.value = null
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Sanggah"
      description="Tindak lanjuti sanggahan pelamar atas hasil seleksi."
    />

    <div class="max-w-xs space-y-1.5">
      <Label for="objection-status">Status</Label>
      <Select id="objection-status" v-model="statusFilter" @update:model-value="load">
        <SelectTrigger>
          <SelectValue placeholder="Semua status" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="SUBMITTED">Menunggu</SelectItem>
          <SelectItem value="IN_REVIEW">Sedang ditinjau</SelectItem>
          <SelectItem value="ACCEPTED">Diterima</SelectItem>
          <SelectItem value="REJECTED">Ditolak</SelectItem>
        </SelectContent>
      </Select>
    </div>

    <Alert v-if="error" variant="destructive">
      <AlertTitle>Sanggah tidak dapat dimuat</AlertTitle>
      <AlertDescription>
        {{ error }}
        <span class="mt-3 block">
          <Button variant="outline" size="sm" class="min-h-11" @click="load">Coba lagi</Button>
        </span>
      </AlertDescription>
    </Alert>

    <Card v-else>
      <CardHeader>
        <CardTitle>{{ objections.length }} sanggahan</CardTitle>
      </CardHeader>
      <CardContent>
        <div
          v-if="loading"
          class="space-y-3"
          role="status"
          aria-busy="true"
          aria-label="Memuat sanggahan"
        >
          <span class="sr-only">Memuat sanggahan…</span>
          <Skeleton v-for="index in 3" :key="index" class="h-32 w-full" />
        </div>

        <EmptyState
          v-else-if="objections.length === 0"
          title="Tidak ada sanggahan"
          description="Sanggahan yang masuk akan tampil di sini."
        >
          <template #icon>
            <Flag class="size-5" />
          </template>
        </EmptyState>

        <Table v-else>
          <TableHeader>
            <TableRow>
              <TableHead>Pemohon</TableHead>
              <TableHead>Alasan</TableHead>
              <TableHead>Status</TableHead>
              <TableHead class="text-right">Keputusan</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="objection in objections" :key="objection.id">
              <TableCell>
                <span class="block max-w-48 truncate font-medium">
                  {{ objection.application.user.name }}
                </span>
                <span class="block max-w-48 truncate text-xs text-muted-foreground">
                  {{ objection.application.code }} • {{ objection.application.vacancy.title }}
                </span>
                <span class="block text-xs text-muted-foreground">
                  {{ formatDateID(objection.submittedAt) }} • Batas
                  {{ formatDateID(objection.deadlineAt) }}
                </span>
              </TableCell>
              <TableCell>
                <span class="block max-w-80 whitespace-pre-line">{{ objection.reason }}</span>
                <span
                  v-if="objection.decisionNote"
                  class="mt-1 block text-xs text-muted-foreground"
                >
                  Keputusan: {{ objection.decisionNote }}
                </span>
              </TableCell>
              <TableCell>
                <Badge variant="outline">{{ objectionStatusLabel(objection.status) }}</Badge>
              </TableCell>
              <TableCell>
                <div
                  v-if="objection.status === 'SUBMITTED' || objection.status === 'IN_REVIEW'"
                  class="flex min-w-56 flex-col gap-2"
                >
                  <div class="space-y-1.5">
                    <Label :for="`decision-note-${objection.id}`" class="text-xs">
                      Catatan keputusan
                    </Label>
                    <Input
                      :id="`decision-note-${objection.id}`"
                      v-model="decisionNotes[objection.id]"
                      placeholder="Alasan keputusan"
                    />
                  </div>
                  <div class="flex gap-2">
                    <Button
                      size="sm"
                      class="min-h-11 flex-1"
                      :disabled="decidingId === objection.id"
                      @click="handleDecide(objection.id, 'ACCEPTED')"
                    >
                      Terima
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      class="min-h-11 flex-1"
                      :disabled="decidingId === objection.id"
                      @click="handleDecide(objection.id, 'REJECTED')"
                    >
                      Tolak
                    </Button>
                  </div>
                </div>
                <span v-else class="text-xs text-muted-foreground">Sudah diputuskan</span>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  </div>
</template>
