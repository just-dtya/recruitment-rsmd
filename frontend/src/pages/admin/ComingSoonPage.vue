<script setup lang="ts">
import { ArrowLeft, Construction } from 'lucide-vue-next'
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import PageHeader from '@/components/app/PageHeader.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

const route = useRoute()
const title = computed(() => (route.meta.title as string | undefined) ?? 'Modul')
const description = computed(
  () =>
    (route.meta.description as string | undefined) ??
    'Modul ini sedang dibangun dan akan tersedia pada fase berikutnya.',
)
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="title" :description="description" />

    <Card>
      <CardHeader>
        <div class="flex items-center gap-2">
          <span class="flex size-10 items-center justify-center rounded-md bg-warning/20 text-warning-foreground">
            <Construction class="size-5" />
          </span>
          <Badge variant="warning">Dalam pengembangan</Badge>
        </div>
        <CardTitle class="mt-3">Halaman belum tersedia</CardTitle>
        <CardDescription>Halaman ini sedang disiapkan. Silakan kembali lagi nanti.</CardDescription>
      </CardHeader>
      <CardContent>
        <Button as-child variant="outline" size="sm">
          <RouterLink to="/admin">
            <ArrowLeft class="size-4" />
            Kembali ke dasbor
          </RouterLink>
        </Button>
      </CardContent>
    </Card>
  </div>
</template>
