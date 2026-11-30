import { request } from '../api/client'
import type { AuthResponse } from '../api/types'

const base = '/api/auth/office'

export function isOfficePresentation() {
  return window.location.pathname === '/office' || /^\/office\/(activities|sessions)\//.test(window.location.pathname)
}

export function canRememberOfficeSession() {
  return window.location.protocol === 'https:'
}

export const officeSession = {
  login: (email: string, password: string, remember: boolean) =>
    request<AuthResponse>(base + '/login', { method: 'POST', body: { email, password, remember }, auth: false }),
  google: (code: string, remember: boolean) =>
    request<AuthResponse>(base + '/google', { method: 'POST', body: { code, remember }, auth: false }),
  restore: () => request<AuthResponse | undefined>(base + '/session', { method: 'POST', body: {}, auth: false }),
  logout: () => request<void>(base + '/logout', { method: 'POST', body: {}, auth: false }),
}
