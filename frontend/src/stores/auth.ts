import { defineStore } from 'pinia'
import { ref } from 'vue'
import { ApiError, apiFetch, clearCsrfToken, setCsrfToken } from '@/lib/api'
import type { AuthResult, AuthUser, LoginPayload, RegisterPayload } from '@/types/auth'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<AuthUser | null>(null)
  const initialized = ref(false)
  const loading = ref(false)
  const error = ref<string | null>(null)

  async function init(): Promise<void> {
    if (initialized.value) return

    loading.value = true
    try {
      const data = await apiFetch<{ user: AuthUser }>('/auth/me')
      user.value = data.user
    } catch (caught) {
      if (!(caught instanceof ApiError) || caught.status !== 401) {
        error.value =
          caught instanceof ApiError ? caught.message : 'Tidak dapat memeriksa sesi pengguna.'
      }
      user.value = null
    } finally {
      loading.value = false
      initialized.value = true
    }
  }

  async function login(payload: LoginPayload): Promise<AuthResult> {
    error.value = null
    const result = await apiFetch<AuthResult>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    })

    setCsrfToken(result.csrfToken)
    if (result.user) {
      user.value = result.user
      initialized.value = true
    }
    return result
  }

  async function verifyTwoFactor(code: string): Promise<AuthResult> {
    error.value = null
    const result = await apiFetch<AuthResult>('/auth/2fa/verify', {
      method: 'POST',
      body: JSON.stringify({ code }),
    })

    setCsrfToken(result.csrfToken)
    if (result.user) {
      user.value = result.user
      initialized.value = true
    }
    return result
  }

  async function register(payload: RegisterPayload): Promise<AuthResult> {
    error.value = null
    const result = await apiFetch<AuthResult>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    })

    setCsrfToken(result.csrfToken)
    if (result.user) {
      user.value = result.user
      initialized.value = true
    }
    return result
  }

  async function logout(): Promise<void> {
    try {
      await apiFetch<void>('/auth/logout', { method: 'POST' })
    } finally {
      user.value = null
      clearCsrfToken()
      initialized.value = true
    }
  }

  function hasRole(...roles: string[]): boolean {
    return Boolean(user.value?.roles.some((role) => roles.includes(role)))
  }

  function hasPermission(permission: string): boolean {
    return Boolean(user.value?.permissions.includes(permission))
  }

  return {
    user,
    initialized,
    loading,
    error,
    init,
    login,
    verifyTwoFactor,
    register,
    logout,
    hasRole,
    hasPermission,
  }
})
