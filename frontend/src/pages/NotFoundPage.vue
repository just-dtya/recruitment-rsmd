<script setup lang="ts">
import { ArrowLeft, Home } from 'lucide-vue-next'
import { RouterLink } from 'vue-router'
import BrandMark from '@/components/app/BrandMark.vue'
import { Button } from '@/components/ui/button'
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-background">
    <header class="border-b border-border/80">
      <div class="page-shell flex h-16 items-center">
        <BrandMark />
      </div>
    </header>

    <main class="flex flex-1 items-center justify-center px-4 py-16">
      <div class="w-full max-w-lg text-center">
        <p class="text-6xl font-semibold tracking-tight text-primary">404</p>
        <h1 class="mt-4 text-2xl font-semibold tracking-tight">Halaman tidak ditemukan</h1>
        <p class="mt-2 text-sm leading-relaxed text-muted-foreground">
          Alamat yang Anda buka tidak tersedia atau sudah dipindahkan.
        </p>
        <div class="mt-6 flex flex-wrap justify-center gap-3">
          <Button as-child>
            <RouterLink to="/">
              <Home class="size-4" />
              Ke beranda
            </RouterLink>
          </Button>
          <Button as-child variant="outline">
            <RouterLink to="/lowongan">
              <ArrowLeft class="size-4" />
              Lihat lowongan
            </RouterLink>
          </Button>
        </div>
      </div>
    </main>
  </div>
</template>
