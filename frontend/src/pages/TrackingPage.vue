<script setup lang="ts">
import { Search } from 'lucide-vue-next'
import { reactive, ref } from 'vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError, apiFetch } from '@/lib/api'
import { formatDateID } from '@/lib/format'
import { applicationStatusLabel, type TrackingResult } from '@/types/recruitment'

const form = reactive({ code: '', email: '' })
const result = ref<TrackingResult | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)

async function handleTrack() {
  loading.value = true
  error.value = null
  result.value = null
  try {
    result.value = await apiFetch<TrackingResult>('/public/tracking', {
      method: 'POST',
      body: JSON.stringify({ code: form.code.trim(), email: form.email.trim() }),
    })
  } catch (caught) {
    error.value =
      caught instanceof ApiError && caught.status === 404
        ? 'Data lamaran tidak ditemukan. Periksa kembali kode dan email Anda.'
        : caught instanceof ApiError
          ? caught.message
          : 'Pelacakan gagal. Coba lagi nanti.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="page-shell py-12 lg:py-16">
    <div class="max-w-2xl">
      <p class="eyebrow">Lacak Lamaran</p>
      <h1 class="mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
        Pantau status lamaran Anda
      </h1>
      <p class="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
        Masukkan kode lamaran dan email yang digunakan saat mendaftar untuk melihat status
        terkini.
      </p>
    </div>

    <Card class="mt-10 max-w-xl">
      <CardHeader>
        <CardTitle>Kode lamaran dan email</CardTitle>
        <CardDescription>Kode lamaran Anda terima setelah membuat lamaran.</CardDescription>
      </CardHeader>
      <CardContent>
        <form class="space-y-4" @submit.prevent="handleTrack">
          <div class="space-y-1.5">
            <Label for="tracking-code">Kode lamaran</Label>
            <Input id="tracking-code" v-model="form.code" required placeholder="APP-2026-XXXXXX" />
          </div>
          <div class="space-y-1.5">
            <Label for="tracking-email">Email</Label>
            <Input
              id="tracking-email"
              v-model="form.email"
              type="email"
              required
              placeholder="nama@email.com"
            />
          </div>
          <Button type="submit" class="min-h-11 w-full" :disabled="loading">
            <Search class="size-4" />
            {{ loading ? 'Mencari…' : 'Lacak lamaran' }}
          </Button>
        </form>
      </CardContent>
    </Card>

    <div
      v-if="loading"
      class="mt-6 max-w-xl"
      role="status"
      aria-busy="true"
      aria-label="Memuat hasil pelacakan"
    >
      <span class="sr-only">Memuat hasil pelacakan…</span>
      <Skeleton class="h-40 w-full" />
    </div>

    <Alert v-else-if="error" variant="destructive" class="mt-6 max-w-xl">
      <AlertTitle>Lamaran tidak ditemukan</AlertTitle>
      <AlertDescription>{{ error }}</AlertDescription>
    </Alert>

    <Card v-else-if="result" class="mt-6 max-w-xl">
      <CardHeader>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>{{ result.vacancy.title }}</CardTitle>
          <Badge variant="outline">{{ applicationStatusLabel(result.status) }}</Badge>
        </div>
        <CardDescription>{{ result.code }}</CardDescription>
      </CardHeader>
      <CardContent>
        <ol v-if="result.timeline.length > 0" class="space-y-4">
          <li v-for="(item, index) in result.timeline" :key="index" class="flex gap-3">
            <span class="mt-1.5 size-2.5 shrink-0 rounded-full bg-primary" />
            <span>
              <span class="block text-sm font-medium">{{ applicationStatusLabel(item.status) }}</span>
              <span class="block text-xs text-muted-foreground">{{ formatDateID(item.at) }}</span>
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
