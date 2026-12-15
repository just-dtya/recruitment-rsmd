import { createRouter, createWebHistory } from 'vue-router'
import AdminLayout from '@/layouts/AdminLayout.vue'
import PublicLayout from '@/layouts/PublicLayout.vue'
import AnnouncementsPage from '@/pages/AnnouncementsPage.vue'
import AnnouncementDetailPage from '@/pages/AnnouncementDetailPage.vue'
import ApplicationDetailPage from '@/pages/ApplicationDetailPage.vue'
import ApplyFormPage from '@/pages/ApplyFormPage.vue'
import ApplicantDashboardPage from '@/pages/ApplicantDashboardPage.vue'
import HomePage from '@/pages/HomePage.vue'
import LoginPage from '@/pages/LoginPage.vue'
import NotFoundPage from '@/pages/NotFoundPage.vue'
import RegisterPage from '@/pages/RegisterPage.vue'
import TrackingPage from '@/pages/TrackingPage.vue'
import VacanciesPage from '@/pages/VacanciesPage.vue'
import VacancyDetailPage from '@/pages/VacancyDetailPage.vue'
import AdminAnnouncementsPage from '@/pages/admin/AdminAnnouncementsPage.vue'
import AdminApplicationDetailPage from '@/pages/admin/AdminApplicationDetailPage.vue'
import AdminApplicationsPage from '@/pages/admin/AdminApplicationsPage.vue'
import AdminDashboardPage from '@/pages/admin/AdminDashboardPage.vue'
import AdminFormsPage from '@/pages/admin/AdminFormsPage.vue'
import AdminInterviewDetailPage from '@/pages/admin/AdminInterviewDetailPage.vue'
import AdminInterviewsPage from '@/pages/admin/AdminInterviewsPage.vue'
import AdminMasterDataPage from '@/pages/admin/AdminMasterDataPage.vue'
import AdminObjectionsPage from '@/pages/admin/AdminObjectionsPage.vue'
import AdminReportsPage from '@/pages/admin/AdminReportsPage.vue'
import AdminSettingsPage from '@/pages/admin/AdminSettingsPage.vue'
import AdminVacanciesPage from '@/pages/admin/AdminVacanciesPage.vue'
import { useAuthStore } from '@/stores/auth'
import { useSiteStore } from '@/stores/site'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      component: PublicLayout,
      children: [
        { path: '', name: 'home', component: HomePage, meta: { title: 'Beranda' } },
        { path: 'lowongan', name: 'vacancies', component: VacanciesPage, meta: { title: 'Lowongan' } },
        {
          path: 'lowongan/:slug',
          name: 'vacancy-detail',
          component: VacancyDetailPage,
          meta: { title: 'Detail Lowongan' },
        },
        {
          path: 'lacak',
          name: 'tracking',
          component: TrackingPage,
          meta: { title: 'Lacak Lamaran' },
        },
        {
          path: 'lamaran/:code',
          name: 'application-detail',
          component: ApplicationDetailPage,
          meta: { title: 'Detail Lamaran', requiresAuth: true },
        },
        {
          path: 'lamaran/:code/isi',
          name: 'application-apply',
          component: ApplyFormPage,
          meta: { title: 'Isi Formulir Lamaran', requiresAuth: true },
        },
        {
          path: 'pengumuman',
          name: 'announcements',
          component: AnnouncementsPage,
          meta: { title: 'Pengumuman' },
        },
        {
          path: 'pengumuman/:slug',
          name: 'announcement-detail',
          component: AnnouncementDetailPage,
          meta: { title: 'Detail Pengumuman' },
        },
        {
          path: 'akun',
          name: 'account',
          component: ApplicantDashboardPage,
          meta: { title: 'Akun saya', requiresAuth: true },
        },
      ],
    },
    {
      path: '/masuk',
      name: 'login',
      component: LoginPage,
      meta: { title: 'Masuk', guestOnly: true },
    },
    {
      path: '/daftar',
      name: 'register',
      component: RegisterPage,
      meta: { title: 'Daftar', guestOnly: true },
    },
    {
      path: '/admin',
      component: AdminLayout,
      meta: {
        requiresAuth: true,
        roles: ['admin', 'hrd', 'interviewer', 'pimpinan'],
      },
      children: [
        {
          path: '',
          name: 'admin-dashboard',
          component: AdminDashboardPage,
          meta: { title: 'Dasbor' },
        },
        {
          path: 'lowongan',
          name: 'admin-vacancies',
          component: AdminVacanciesPage,
          meta: { title: 'Lowongan' },
        },
        {
          path: 'master-data',
          name: 'admin-master-data',
          component: AdminMasterDataPage,
          meta: { title: 'Master Data' },
        },
        {
          path: 'form',
          name: 'admin-forms',
          component: AdminFormsPage,
          meta: { title: 'Formulir' },
        },
        {
          path: 'lamaran',
          name: 'admin-applications',
          component: AdminApplicationsPage,
          meta: { title: 'Lamaran' },
        },
        {
          path: 'lamaran/:id',
          name: 'admin-application-detail',
          component: AdminApplicationDetailPage,
          meta: { title: 'Detail Lamaran' },
        },
        {
          path: 'wawancara',
          name: 'admin-interviews',
          component: AdminInterviewsPage,
          meta: { title: 'Wawancara' },
        },
        {
          path: 'wawancara/:id',
          name: 'admin-interview-detail',
          component: AdminInterviewDetailPage,
          meta: { title: 'Detail Wawancara' },
        },
        {
          path: 'pengumuman',
          name: 'admin-announcements',
          component: AdminAnnouncementsPage,
          meta: { title: 'Pengumuman' },
        },
        {
          path: 'sanggah',
          name: 'admin-objections',
          component: AdminObjectionsPage,
          meta: { title: 'Sanggah' },
        },
        {
          path: 'laporan',
          name: 'admin-reports',
          component: AdminReportsPage,
          meta: { title: 'Laporan' },
        },
        {
          path: 'pengaturan',
          name: 'admin-settings',
          component: AdminSettingsPage,
          meta: { title: 'Pengaturan' },
        },
      ],
    },
    { path: '/:pathMatch(.*)*', name: 'not-found', component: NotFoundPage, meta: { title: 'Tidak ditemukan' } },
  ],
  scrollBehavior(to) {
    if (to.hash) {
      return { el: to.hash, behavior: 'smooth' }
    }
    return { top: 0 }
  },
})

function dashboardFor(userRoles: string[]): string {
  const staffRoles = ['admin', 'hrd', 'interviewer', 'pimpinan']
  return userRoles.some((role) => staffRoles.includes(role)) ? '/admin' : '/akun'
}

router.beforeEach(async (to) => {
  const auth = useAuthStore()

  if (!auth.initialized) {
    await auth.init()
  }

  if (to.meta.requiresAuth && !auth.user) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }

  const roles = to.meta.roles as string[] | undefined
  if (roles && auth.user && !auth.user.roles.some((role) => roles.includes(role))) {
    return { name: 'account' }
  }

  if (to.meta.guestOnly && auth.user) {
    return dashboardFor(auth.user.roles)
  }

  return true
})

router.afterEach((to) => {
  const title = to.meta.title as string | undefined
  const siteName = useSiteStore().siteName
  document.title = title ? `${title} — ${siteName}` : siteName
})

export default router
