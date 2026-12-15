const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api/v1'

let csrfToken: string | undefined

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details?: unknown

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export function setCsrfToken(token: string): void {
  csrfToken = token
}

export function clearCsrfToken(): void {
  csrfToken = undefined
}

async function ensureCsrfToken(): Promise<string> {
  if (csrfToken) return csrfToken

  const response = await fetch(`${API_BASE}/auth/csrf`, { credentials: 'include' })
  if (!response.ok) {
    throw new ApiError(response.status, 'CSRF_FETCH_FAILED', 'Gagal menyiapkan sesi aman.')
  }

  const body = (await response.json()) as { data?: { token?: string } }
  if (!body.data?.token) {
    throw new ApiError(500, 'CSRF_FETCH_FAILED', 'Token CSRF tidak tersedia.')
  }

  csrfToken = body.data.token
  return csrfToken
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { skipCsrf?: boolean } = {},
): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase()
  const headers = new Headers(options.headers)

  if (options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && !options.skipCsrf) {
    headers.set('X-CSRF-Token', await ensureCsrfToken())
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  })

  if (response.status === 204) {
    return undefined as T
  }

  const body = (await response.json().catch(() => null)) as
    | { data?: T; error?: { code?: string; message?: string; details?: unknown } }
    | null

  if (!response.ok) {
    throw new ApiError(
      response.status,
      body?.error?.code ?? 'REQUEST_FAILED',
      body?.error?.message ?? 'Permintaan gagal diproses.',
      body?.error?.details,
    )
  }

  return body?.data as T
}
