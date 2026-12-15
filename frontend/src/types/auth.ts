export interface AuthUser {
  id: number
  name: string
  email: string
  roles: string[]
  permissions: string[]
  twoFactorEnabled: boolean
}

export interface LoginPayload {
  email: string
  password: string
}

export interface RegisterPayload {
  name: string
  email: string
  password: string
  phone?: string
  consent: boolean
}

export interface AuthResult {
  user?: AuthUser
  twoFactorRequired?: boolean
  csrfToken: string
}
