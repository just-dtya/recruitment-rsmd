<script setup lang="ts">
import { ArrowRight, BadgeCheck, FileText, LockKeyhole, UserPlus } from 'lucide-vue-next'
import { RouterLink } from 'vue-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
const steps = [
  {
    icon: UserPlus,
    title: 'Buat akun & pilih lowongan',
    description: 'Daftar sekali, lalu pilih posisi yang sesuai.',
  },
  {
    icon: FileText,
    title: 'Isi formulir & unggah dokumen',
    description: 'Formulir sesuai lowongan, tersimpan dalam satu akun.',
  },
  {
    icon: BadgeCheck,
    title: 'Pantau status seleksi',
    description: 'Setiap tahap dan keputusan tampil transparan di akun Anda.',
  },
]

const documents = [
  'Kartu Tanda Penduduk (KTP)',
  'Ijazah dan transkrip nilai',
  'Surat lamaran dan riwayat hidup',
  'SKCK dan sertifikat pendukung',
]
</script>

<template>
  <div>
    <section class="page-shell py-16 lg:py-24">
      <h1
        class="max-w-2xl text-4xl font-semibold leading-[1.08] tracking-tight text-balance sm:text-5xl"
      >
        Rekrutmen yang jelas, dari lamaran sampai keputusan.
      </h1>
      <p class="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
        Satu akun untuk melamar, melengkapi formulir dan dokumen, serta memantau setiap tahap
        seleksi.
      </p>

      <div class="mt-8 flex flex-wrap items-center gap-3">
        <Button as-child size="lg">
          <RouterLink to="/daftar">
            Mulai lamaran
            <ArrowRight class="size-4" />
          </RouterLink>
        </Button>
        <Button as-child variant="outline" size="lg">
          <RouterLink to="/lowongan">Lihat lowongan</RouterLink>
        </Button>
      </div>

      <p class="mt-8 flex items-center gap-2 text-sm text-muted-foreground">
        <LockKeyhole class="size-4 shrink-0" />
        Dokumen Anda privat dan hanya dapat diakses petugas yang berwenang.
      </p>
    </section>

    <section id="alur" class="border-t border-border/80 bg-card">
      <div class="page-shell py-14">
        <p class="eyebrow">Alur seleksi</p>
        <h2 class="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">Tiga langkah</h2>

        <div class="mt-8 grid gap-4 md:grid-cols-3">
          <Card v-for="(step, index) in steps" :key="step.title">
            <CardHeader>
              <div class="flex items-center justify-between">
                <span
                  class="flex size-10 items-center justify-center rounded-md bg-accent text-accent-foreground"
                >
                  <component :is="step.icon" class="size-5" />
                </span>
                <span class="text-xs font-semibold text-muted-foreground">0{{ index + 1 }}</span>
              </div>
              <CardTitle class="mt-2">{{ step.title }}</CardTitle>
              <CardDescription>{{ step.description }}</CardDescription>
            </CardHeader>
          </Card>
        </div>

        <div class="mt-10 flex flex-wrap items-center gap-2">
          <span class="text-sm font-medium">Siapkan dokumen:</span>
          <Badge v-for="document in documents" :key="document" variant="outline">
            {{ document }}
          </Badge>
        </div>
      </div>
    </section>

    <section class="bg-primary text-primary-foreground">
      <div class="page-shell flex flex-col gap-5 py-10 sm:flex-row sm:items-center sm:justify-between">
        <h2 class="text-xl font-semibold tracking-tight sm:text-2xl">Siap memulai lamaran?</h2>
        <div class="flex flex-wrap gap-3">
          <Button as-child variant="secondary" size="lg">
            <RouterLink to="/daftar">Buat akun</RouterLink>
          </Button>
          <Button
            as-child
            variant="outline"
            size="lg"
            class="border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
          >
            <RouterLink to="/lowongan">Lihat lowongan</RouterLink>
          </Button>
        </div>
      </div>
    </section>
  </div>
</template>
