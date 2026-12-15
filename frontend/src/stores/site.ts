import { defineStore } from 'pinia'
import { ref } from 'vue'
import { apiFetch } from '@/lib/api'

export const useSiteStore = defineStore('site', () => {
  const siteName = ref('Penerimaan Pegawai')
  const institutionName = ref('Instansi Pemerintah')
  const loaded = ref(false)

  async function load(): Promise<void> {
    if (loaded.value) return
    try {
      const data = await apiFetch<{ siteName: string; institutionName: string }>('/public/site')
      if (data.siteName) siteName.value = data.siteName
      if (data.institutionName) institutionName.value = data.institutionName
    } catch {
      // Pakai nama bawaan bila pengaturan situs tidak tersedia.
    } finally {
      loaded.value = true
    }
  }

  return { siteName, institutionName, loaded, load }
})
