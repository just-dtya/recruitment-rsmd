<script setup lang="ts">
import { LayoutDashboard, LogIn, Menu, UserPlus } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import BrandMark from '@/components/app/BrandMark.vue'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { useAuthStore } from '@/stores/auth'
import { useSiteStore } from '@/stores/site'

const auth = useAuthStore()
const site = useSiteStore()
const mobileOpen = ref(false)
const year = new Date().getFullYear()
const route = useRoute()
const isLanding = computed(() => route.path === '/')

const links = [
  { to: '/lowongan', label: 'Lowongan' },
  { to: '/lacak', label: 'Lacak Lamaran' },
  { to: '/#alur', label: 'Alur seleksi' },
  { to: '/pengumuman', label: 'Pengumuman' },
]
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <header class="sticky top-0 z-40 border-b border-border/80 bg-background/90 backdrop-blur">
      <div class="page-shell flex h-16 items-center justify-between gap-4">
        <BrandMark :compact="isLanding" />

        <nav class="hidden items-center gap-6 md:flex" aria-label="Navigasi utama">
          <RouterLink
            v-for="link in links"
            :key="link.to"
            :to="link.to"
            class="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            {{ link.label }}
          </RouterLink>
        </nav>

        <div class="hidden items-center gap-2 md:flex">
          <template v-if="auth.user">
            <Button as-child variant="outline" size="sm">
              <RouterLink :to="auth.hasRole('admin', 'hrd', 'interviewer', 'pimpinan') ? '/admin' : '/akun'">
                <LayoutDashboard class="size-4" />
                Dasbor
              </RouterLink>
            </Button>
          </template>
          <template v-else>
            <Button as-child variant="ghost" size="sm">
              <RouterLink to="/masuk">
                <LogIn class="size-4" />
                Masuk
              </RouterLink>
            </Button>
            <Button as-child size="sm">
              <RouterLink to="/daftar">
                <UserPlus class="size-4" />
                Daftar
              </RouterLink>
            </Button>
          </template>
        </div>

        <Sheet v-model:open="mobileOpen">
          <template #trigger>
            <Button variant="ghost" size="icon" class="md:hidden" aria-label="Buka menu navigasi">
              <Menu class="size-5" />
            </Button>
          </template>

          <BrandMark :compact="isLanding" />
          <nav class="mt-2 flex flex-col gap-1" aria-label="Navigasi seluler">
            <RouterLink
              v-for="link in links"
              :key="link.to"
              :to="link.to"
              class="flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-foreground hover:bg-accent"
              @click="mobileOpen = false"
            >
              {{ link.label }}
            </RouterLink>
          </nav>
          <div class="mt-auto flex flex-col gap-2 border-t pt-4">
            <template v-if="auth.user">
              <Button as-child variant="outline" class="w-full">
                <RouterLink
                  :to="auth.hasRole('admin', 'hrd', 'interviewer', 'pimpinan') ? '/admin' : '/akun'"
                  @click="mobileOpen = false"
                >
                  <LayoutDashboard class="size-4" />
                  Dasbor
                </RouterLink>
              </Button>
            </template>
            <template v-else>
              <Button as-child variant="outline" class="w-full">
                <RouterLink to="/masuk" @click="mobileOpen = false">
                  <LogIn class="size-4" />
                  Masuk
                </RouterLink>
              </Button>
              <Button as-child class="w-full">
                <RouterLink to="/daftar" @click="mobileOpen = false">
                  <UserPlus class="size-4" />
                  Daftar
                </RouterLink>
              </Button>
            </template>
          </div>
        </Sheet>
      </div>
    </header>

    <main class="flex-1">
      <RouterView />
    </main>

    <footer class="border-t border-border/80 bg-card">
      <div class="page-shell grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <BrandMark :compact="isLanding" />
          <p class="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">
            Sistem penerimaan pegawai untuk pengelolaan lowongan, lamaran, seleksi, dan pengumuman
            secara terpadu.
          </p>
        </div>
        <div>
          <p class="eyebrow">Pelamar</p>
          <ul class="mt-3 space-y-2 text-sm">
            <li><RouterLink to="/lowongan" class="text-muted-foreground hover:text-foreground">Lowongan</RouterLink></li>
            <li><RouterLink to="/daftar" class="text-muted-foreground hover:text-foreground">Buat akun</RouterLink></li>
            <li><RouterLink to="/masuk" class="text-muted-foreground hover:text-foreground">Masuk</RouterLink></li>
          </ul>
        </div>
        <div>
          <p class="eyebrow">Informasi</p>
          <ul class="mt-3 space-y-2 text-sm">
            <li><RouterLink to="/pengumuman" class="text-muted-foreground hover:text-foreground">Pengumuman</RouterLink></li>
            <li><RouterLink to="/#alur" class="text-muted-foreground hover:text-foreground">Alur seleksi</RouterLink></li>
          </ul>
        </div>
      </div>
      <div class="border-t border-border/80">
        <div class="page-shell flex flex-col gap-2 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {{ year }} {{ site.siteName }}. Hak cipta dilindungi.</p>
          <p>Data pelamar disimpan secara privat dan terbatas.</p>
        </div>
      </div>
    </footer>
  </div>
</template>
