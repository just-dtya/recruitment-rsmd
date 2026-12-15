<script setup lang="ts">
import {
  BarChart3,
  Briefcase,
  Building2,
  CalendarClock,
  FileText,
  Flag,
  Inbox,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Settings,
} from 'lucide-vue-next'
import { computed, ref, type Component } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import BrandMark from '@/components/app/BrandMark.vue'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

interface NavItem {
  to: string
  label: string
  icon: Component
  exact?: boolean
}

interface NavGroup {
  label: string
  items: NavItem[]
}

const navGroups: NavGroup[] = [
  {
    label: 'Utama',
    items: [{ to: '/admin', label: 'Dasbor', icon: LayoutDashboard, exact: true }],
  },
  {
    label: 'Rekrutmen',
    items: [
      { to: '/admin/lowongan', label: 'Lowongan', icon: Briefcase },
      { to: '/admin/form', label: 'Formulir', icon: FileText },
      { to: '/admin/lamaran', label: 'Lamaran', icon: Inbox },
      { to: '/admin/wawancara', label: 'Wawancara', icon: CalendarClock },
      { to: '/admin/pengumuman', label: 'Pengumuman', icon: Megaphone },
      { to: '/admin/sanggah', label: 'Sanggah', icon: Flag },
    ],
  },
  {
    label: 'Analitik',
    items: [{ to: '/admin/laporan', label: 'Laporan', icon: BarChart3 }],
  },
  {
    label: 'Sistem',
    items: [
      { to: '/admin/master-data', label: 'Master Data', icon: Building2 },
      { to: '/admin/pengaturan', label: 'Pengaturan', icon: Settings },
    ],
  },
]

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const mobileOpen = ref(false)

const pageTitle = computed(() => (route.meta.title as string | undefined) ?? 'Dasbor')
const roleLabel = computed(() => {
  const role = auth.user?.roles[0]
  const labels: Record<string, string> = {
    admin: 'Administrator',
    hrd: 'HRD',
    interviewer: 'Pewawancara',
    pimpinan: 'Pimpinan',
    applicant: 'Pelamar',
  }
  return role ? (labels[role] ?? role) : 'Pengguna'
})
const initials = computed(() =>
  (auth.user?.name ?? 'PP')
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase(),
)

function isActive(item: NavItem): boolean {
  if (item.exact) return route.path === item.to
  return route.path === item.to || route.path.startsWith(`${item.to}/`)
}

async function handleLogout() {
  await auth.logout()
  toast.success('Anda telah keluar.')
  await router.push('/masuk')
}
</script>

<template>
  <div class="min-h-dvh bg-background lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
    <aside class="hidden border-r border-sidebar-border bg-sidebar lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
      <div class="flex h-16 items-center justify-center border-b border-sidebar-border px-5">
        <BrandMark compact />
      </div>

      <nav class="flex-1 space-y-3 overflow-y-auto p-3" aria-label="Navigasi admin">
        <div v-for="group in navGroups" :key="group.label">
          <p class="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {{ group.label }}
          </p>
          <div class="space-y-0.5">
            <RouterLink
              v-for="item in group.items"
              :key="item.to"
              :to="item.to"
              :class="
                cn(
                  'flex min-h-10 items-center gap-2.5 rounded-md px-3 text-sm font-medium transition-colors',
                  isActive(item)
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
                )
              "
            >
              <component :is="item.icon" class="size-4 shrink-0" />
              {{ item.label }}
            </RouterLink>
          </div>
        </div>
      </nav>

      <div class="border-t border-sidebar-border p-3">
        <div class="flex items-center gap-2.5 rounded-md px-2 py-2">
          <Avatar class="size-9">
            <AvatarFallback class="rounded-md text-xs">{{ initials }}</AvatarFallback>
          </Avatar>
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-medium">{{ auth.user?.name }}</p>
            <p class="truncate text-xs text-muted-foreground">{{ roleLabel }}</p>
          </div>
          <Button variant="ghost" size="icon" aria-label="Keluar" @click="handleLogout">
            <LogOut class="size-4" />
          </Button>
        </div>
      </div>
    </aside>

    <div class="flex min-h-dvh flex-col">
      <header class="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border/80 bg-background/90 px-4 backdrop-blur sm:px-6">
        <Sheet v-model:open="mobileOpen" side="left">
          <template #trigger>
            <Button variant="ghost" size="icon" class="lg:hidden" aria-label="Buka menu admin">
              <Menu class="size-5" />
            </Button>
          </template>

          <div class="flex justify-center">
            <BrandMark compact />
          </div>
          <nav class="mt-2 flex-1 space-y-3 overflow-y-auto" aria-label="Navigasi admin seluler">
            <div v-for="group in navGroups" :key="group.label">
              <p class="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                {{ group.label }}
              </p>
              <div class="space-y-0.5">
                <RouterLink
                  v-for="item in group.items"
                  :key="item.to"
                  :to="item.to"
                  :class="
                    cn(
                      'flex min-h-11 items-center gap-2.5 rounded-md px-3 text-sm font-medium transition-colors',
                      isActive(item)
                        ? 'bg-accent text-accent-foreground'
                        : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                    )
                  "
                  @click="mobileOpen = false"
                >
                  <component :is="item.icon" class="size-4 shrink-0" />
                  {{ item.label }}
                </RouterLink>
              </div>
            </div>
          </nav>

          <div class="mt-auto border-t pt-4">
            <div class="flex items-center gap-2.5 px-2 pb-3">
              <span class="flex size-9 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground">
                {{ initials }}
              </span>
              <div class="min-w-0">
                <p class="truncate text-sm font-medium">{{ auth.user?.name }}</p>
                <p class="truncate text-xs text-muted-foreground">{{ roleLabel }}</p>
              </div>
            </div>
            <Button variant="outline" class="w-full" @click="handleLogout">
              <LogOut class="size-4" />
              Keluar
            </Button>
          </div>
        </Sheet>

        <div class="min-w-0 flex-1">
          <p class="truncate text-sm font-semibold">{{ pageTitle }}</p>
          <p class="truncate text-xs text-muted-foreground">Ruang kerja HRD</p>
        </div>

        <div class="hidden items-center gap-3 sm:flex">
          <Badge variant="outline">{{ roleLabel }}</Badge>
          <span class="max-w-40 truncate text-sm font-medium">{{ auth.user?.name }}</span>
        </div>
      </header>

      <main class="flex-1 p-4 sm:p-6 lg:p-8">
        <RouterView />
      </main>
    </div>
  </div>
</template>
