<script setup lang="ts">
import { ArrowLeft, CheckCircle2, LockKeyhole } from 'lucide-vue-next'
import { RouterLink } from 'vue-router'
import { useSiteStore } from '@/stores/site'

const site = useSiteStore()
</script>

<template>
  <div class="grid min-h-dvh bg-background lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
    <aside class="hidden flex-col justify-between bg-primary p-10 text-primary-foreground lg:flex">
      <RouterLink to="/" class="flex flex-col leading-tight" :aria-label="`${site.siteName}, beranda`">
        <span class="text-base font-semibold tracking-tight">{{ site.siteName }}</span>
        <span class="text-xs text-primary-foreground/70">{{ site.institutionName }}</span>
      </RouterLink>

      <div class="max-w-md">
        <h2 class="text-3xl font-semibold leading-tight tracking-tight text-balance">
          Lamaran yang rapi, keputusan yang jelas.
        </h2>
        <ul class="mt-6 space-y-3 text-sm text-primary-foreground/85">
          <li class="flex gap-3">
            <CheckCircle2 class="mt-0.5 size-4 shrink-0" />
            <span>Formulir dan dokumen tersimpan dalam satu akun.</span>
          </li>
          <li class="flex gap-3">
            <CheckCircle2 class="mt-0.5 size-4 shrink-0" />
            <span>Status seleksi dapat dipantau tanpa menebak-nebak.</span>
          </li>
          <li class="flex gap-3">
            <LockKeyhole class="mt-0.5 size-4 shrink-0" />
            <span>Dokumen privat, hanya diakses petugas berwenang.</span>
          </li>
        </ul>
      </div>

      <p class="max-w-sm text-xs leading-relaxed text-primary-foreground/60">
        Dengan menggunakan layanan ini, Anda menyetujui pemrosesan data sesuai kebijakan privasi
        instansi.
      </p>
    </aside>

    <main class="flex min-h-dvh flex-col">
      <div class="flex items-center justify-between border-b border-border/80 px-4 py-4 sm:px-6">
        <div class="lg:hidden">
          <RouterLink
            to="/"
            class="flex flex-col leading-tight"
            :aria-label="`${site.siteName}, beranda`"
          >
            <span class="text-sm font-semibold tracking-tight">{{ site.siteName }}</span>
            <span class="text-[11px] text-muted-foreground">{{ site.institutionName }}</span>
          </RouterLink>
        </div>
        <RouterLink
          to="/"
          class="ml-auto inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft class="size-4" />
          Beranda
        </RouterLink>
      </div>

      <div class="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div class="w-full max-w-md">
          <slot />
        </div>
      </div>
    </main>
  </div>
</template>
