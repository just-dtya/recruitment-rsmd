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
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import heroImage from '@/assets/images/hero-section.jpeg'

const quickActions = [
  {
    title: 'Informasi Lowongan',
    description: 'Lowongan yang sedang dibuka',
    to: '/lowongan',
    icon: Briefcase,
  },
  {
    title: 'Pelacakan Lamaran',
    description: 'Pantau status dengan kode dan email',
    to: '/lacak',
    icon: Search,
  },
  {
    title: 'Tahapan Seleksi',
    description: 'Prosedur seleksi pegawai',
    to: '/#alur',
    icon: BadgeCheck,
  },
  {
    title: 'Pengumuman Resmi',
    description: 'Informasi hasil seleksi',
    to: '/pengumuman',
    icon: Megaphone,
  },
]

const steps = [
  {
    icon: UserPlus,
    title: 'Registrasi Akun dan Pemilihan Lowongan',
    description: 'Pelamar membuat akun, kemudian memilih lowongan yang tersedia.',
  },
  {
    icon: FileText,
    title: 'Pengisian Formulir dan Pengunggahan Dokumen',
    description:
      'Formulir diisi sesuai ketentuan lowongan dan dokumen diunggah melalui akun pelamar.',
  },
  {
    icon: BadgeCheck,
    title: 'Pemantauan Status Seleksi',
    description:
      'Setiap tahapan dan keputusan seleksi dapat dipantau secara transparan melalui akun pelamar.',
  },
]
</script>

<template>
  <div>
    <section
      class="relative flex min-h-[600px] items-center overflow-hidden bg-primary text-primary-foreground lg:min-h-[640px]"
    >
      <div class="absolute inset-0 z-0" aria-hidden="true">
        <img
          :src="heroImage"
          alt=""
          class="h-full w-full object-cover object-[70%_center] opacity-100 sm:object-center"
        />
        <div
          class="absolute inset-0 bg-gradient-to-r from-primary from-25% via-primary/80 via-52% to-primary/35 to-85% sm:to-transparent sm:to-78%"
        />
      </div>

      <div class="page-shell relative z-10 pt-10 pb-[27rem] sm:pt-12 sm:pb-[20rem] lg:pb-44">
        <div class="max-w-2xl space-y-4">
          <div
            class="inline-flex max-w-full items-center gap-2 rounded-lg border border-primary-foreground/25 bg-primary-foreground/10 px-3 py-1.5 text-xs font-medium backdrop-blur-md"
          >
            <span class="min-w-0 break-words leading-snug">
              Selamat Datang di Portal Resmi Penerimaan Pegawai RSMD Soepardjo Roestam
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
            Portal resmi penerimaan pegawai yang menyediakan informasi lowongan, pengisian
            formulir lamaran, pengunggahan dokumen persyaratan, serta pemantauan tahapan seleksi
            secara transparan dan akuntabel.
          </p>
        </div>
      </div>

      <div class="absolute inset-x-0 bottom-4 z-20 sm:bottom-6">
        <div class="page-shell">
          <div class="flex flex-col items-stretch gap-3 lg:flex-row lg:items-center">
            <div
              class="relative flex min-w-0 flex-1 flex-col justify-center overflow-hidden rounded-lg border border-border/80 bg-card/95 p-4 text-card-foreground shadow-xs backdrop-blur-md"
            >
              <div class="absolute inset-x-0 top-0 h-0.5 bg-primary" aria-hidden="true"></div>

              <div class="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                <span class="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <UserPlus class="size-3.5 shrink-0 text-primary" />
                  Portal Penerimaan Pegawai
                </span>
                <span class="text-[10px] font-normal text-muted-foreground">
                  RSMD Soepardjo Roestam
                </span>
              </div>

              <p class="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                Silakan membuat akun untuk mengajukan lamaran, atau masuk apabila telah memiliki
                akun pelamar.
              </p>

              <div class="mt-3 flex flex-col gap-2 min-[480px]:flex-row">
                <Button as-child size="sm" class="min-h-11 flex-1 sm:flex-none">
                  <RouterLink to="/daftar">
                    Registrasi Akun
                    <ArrowRight class="size-4" />
                  </RouterLink>
                </Button>
                <Button as-child variant="outline" size="sm" class="min-h-11 flex-1 sm:flex-none">
                  <RouterLink to="/masuk">Masuk</RouterLink>
                </Button>
              </div>
            </div>

            <div class="grid flex-[1.8] grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5">
              <RouterLink
                v-for="action in quickActions"
                :key="action.to"
                :to="action.to"
                class="group relative flex min-h-[72px] min-w-0 flex-col items-center justify-center overflow-hidden rounded-lg border border-border/80 bg-card/95 px-2 py-2 text-center text-card-foreground shadow-xs backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:bg-accent/70 sm:min-h-[84px] sm:p-2.5"
              >
                <div
                  class="absolute inset-x-0 top-0 h-0.5 bg-primary/20 transition-colors group-hover:bg-primary"
                  aria-hidden="true"
                ></div>

                <div
                  class="mb-1.5 flex size-7 items-center justify-center rounded-md bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground sm:size-8"
                >
                  <component :is="action.icon" class="size-3.5 sm:size-4" />
                </div>

                <div class="space-y-0.5">
                  <span class="block text-[10px] font-semibold leading-tight text-foreground sm:text-[11px]">
                    {{ action.title }}
                  </span>
                  <span
                    class="hidden text-[9px] leading-tight text-muted-foreground sm:block"
                  >
                    {{ action.description }}
                  </span>
                </div>
              </RouterLink>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section id="alur" class="border-t border-border/80 bg-card">
      <div class="page-shell py-14">
        <p class="eyebrow">Prosedur Seleksi</p>
        <h2 class="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
          Tahapan Seleksi Pegawai
        </h2>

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

        <p class="mt-8 flex items-center gap-2 text-sm text-muted-foreground">
          <LockKeyhole class="size-4 shrink-0" />
          Dokumen pelamar bersifat rahasia dan hanya dapat diakses oleh petugas yang berwenang.
        </p>
      </div>
    </section>

    <section class="bg-primary text-primary-foreground">
      <div class="page-shell flex flex-col gap-5 py-10 sm:flex-row sm:items-center sm:justify-between">
        <h2 class="text-xl font-semibold tracking-tight sm:text-2xl">
          Siap Mengajukan Lamaran?
        </h2>
        <div class="flex flex-wrap gap-3">
          <Button as-child variant="secondary" size="lg">
            <RouterLink to="/daftar">Registrasi Akun</RouterLink>
          </Button>
          <Button
            as-child
            variant="outline"
            size="lg"
            class="border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
          >
            <RouterLink to="/lowongan">Informasi Lowongan</RouterLink>
          </Button>
        </div>
      </div>
    </section>
  </div>
</template>
