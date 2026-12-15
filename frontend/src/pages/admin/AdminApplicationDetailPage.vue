<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import AdminApplicationDetailPanel from '@/components/app/AdminApplicationDetailPanel.vue'
import { Button } from '@/components/ui/button'

const route = useRoute()
const router = useRouter()
const applicationId = Number(route.params.id)
</script>

<template>
  <div class="space-y-6">
    <Button as-child variant="ghost" class="min-h-11 px-2">
      <RouterLink to="/admin/lamaran">
        <ArrowLeft class="size-4" />
        Semua lamaran
      </RouterLink>
    </Button>

    <AdminApplicationDetailPanel
      :key="applicationId"
      :application-id="applicationId"
      @deleted="router.push('/admin/lamaran')"
    />
  </div>
</template>
