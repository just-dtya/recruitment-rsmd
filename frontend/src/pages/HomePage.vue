<script setup lang="ts">
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  FileText,
  LockKeyhole,
  Megaphone,
  Search,
  UserPlus,
} from 'lucide-vue-next'
import { RouterLink } from 'vue-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import heroImage from '@/assets/images/hero-section.jpeg'

const quickActions = [
  {
    title: 'Lihat Lowongan',
    description: 'Posisi yang sedang dibuka',
    to: '/lowongan',
    icon: Briefcase,
  },
  {
    title: 'Lacak Lamaran',
    description: 'Cek status dengan kode & email',
    to: '/lacak',
    icon: Search,
  },
  {
    title: 'Alur Seleksi',
    description: 'Tahapan rekrutmen pegawai',
    to: '/#alur',
    icon: BadgeCheck,
  },
  {
    title: 'Pengumuman',
    description: 'Informasi hasil seleksi',
    to: '/pengumuman',
    icon: Megaphone,
  },
]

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
    <section
      class="relative flex min-h-[620px] items-center overflow-hidden bg-primary text-primary-foreground lg:min-h-[640px]"
    >
      <div class="absolute inset-0 z-0" aria-hidden="true">
        <img
          :src="heroImage"
          alt=""
          class="h-full w-full object-cover object-[72%_center] opacity-85 sm:object-center"
        />
        <div
          class="absolute inset-0 bg-gradient-to-r from-primary via-primary/85 to-primary/15 lg:via-primary/75 lg:to-transparent"
        />
      </div>

      <div class="page-shell relative z-10 pt-10 pb-[32rem] sm:pt-12 sm:pb-[25rem] lg:pb-44">
        <div class="max-w-2xl space-y-4">
          <div
            class="inline-flex max-w-full items-center gap-2 rounded-lg border border-primary-foreground/25 bg-primary-foreground/10 px-3 py-1.5 text-xs font-medium backdrop-blur-md"
          >
            <span class="min-w-0 break-words leading-snug">
              Selamat datang di Portal Penerimaan Pegawai RSMD Soepardjo Roestam
            </span>
          </div>

          <h1
            class="text-3xl font-bold leading-tight tracking-tight text-balance drop-shadow-sm sm:text-4xl lg:text-5xl"
          >
            Pengadaan Recruitment <br class="hidden sm:block" />Pegawai
          </h1>

          <p
            class="max-w-xl text-sm leading-relaxed text-primary-foreground/90 drop-shadow-sm sm:text-base"
          >
            Satu portal untuk melihat lowongan, melengkapi formulir lamaran, mengunggah dokumen,
            dan memantau setiap tahap seleksi pegawai secara transparan.
          </p>
        </div>
      </div>

      <div class="absolute inset-x-0 bottom-4 z-20 sm:bottom-6">
        <div class="page-shell">
          <div class="flex flex-col items-stretch gap-3 lg:flex-row">
            <div
              class="relative flex min-w-0 flex-1 flex-col justify-center overflow-hidden rounded-lg border border-border/80 bg-card/95 p-4 text-card-foreground shadow-xs backdrop-blur-md"
            >
              <div class="absolute inset-x-0 top-0 h-0.5 bg-primary" aria-hidden="true"></div>

              <div class="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                <span class="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <UserPlus class="size-3.5 shrink-0 text-primary" />
                  Portal Rekrutmen Pegawai
                </span>
                <span class="text-[10px] font-normal text-muted-foreground">
                  RSMD Soepardjo Roestam
                </span>
              </div>

              <p class="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                Buat akun untuk memulai lamaran, atau masuk jika sudah memiliki akun pelamar.
              </p>

              <div class="mt-3 flex flex-col gap-2 min-[480px]:flex-row">
                <Button as-child size="sm" class="min-h-11 flex-1 sm:flex-none">
                  <RouterLink to="/daftar">
                    Mulai lamaran
                    <ArrowRight class="size-4" />
                  </RouterLink>
                </Button>
                <Button as-child variant="outline" size="sm" class="min-h-11 flex-1 sm:flex-none">
                  <RouterLink to="/masuk">Masuk</RouterLink>
                </Button>
              </div>
            </div>

            <div class="grid flex-[1.8] grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
              <RouterLink
                v-for="action in quickActions"
                :key="action.to"
                :to="action.to"
                class="group relative flex min-h-[104px] min-w-0 flex-col items-center justify-between overflow-hidden rounded-lg border border-border/80 bg-card/95 p-2.5 text-center text-card-foreground shadow-xs backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:bg-accent/70 sm:p-3.5"
              >
                <div
                  class="absolute inset-x-0 top-0 h-1 bg-primary/20 transition-colors group-hover:bg-primary"
                  aria-hidden="true"
                ></div>

                <div
                  class="mt-1 mb-2 flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground sm:size-11"
                >
                  <component :is="action.icon" class="size-4 sm:size-5" />
                </div>

                <div class="space-y-0.5">
                  <span class="block text-[11px] font-bold leading-tight text-foreground sm:text-xs">
                    {{ action.title }}
                  </span>
                  <span class="block text-[9px] leading-tight text-muted-foreground sm:text-[10px]">
                    {{ action.description }}
                  </span>
                </div>

                <ArrowRight
                  class="mt-1 size-3 text-primary/70 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </RouterLink>
            </div>
          </div>
        </div>
      </div>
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
        <p class="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
          <LockKeyhole class="size-4 shrink-0" />
          Dokumen Anda privat dan hanya dapat diakses petugas yang berwenang.
        </p>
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
