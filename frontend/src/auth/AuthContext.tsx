import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from '../api/api'
import { setUnauthorizedHandler, tokenStore } from '../api/client'
import type { AuthResponse, Teacher } from '../api/types'
import { storePending, type PendingRegistration } from './pendingRegistration'
import { canRememberOfficeSession, isOfficePresentation, officeSession } from './officeSession'
import { t } from '../lib/i18n'

interface AuthState {
  teacher: Teacher | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  completeGoogleLogin: (response: AuthResponse) => void
  register: (email: string, password: string, displayName: string) => Promise<PendingRegistration>
  verifyEmail: (challengeId: string, code: string) => Promise<void>
  logout: () => void
  /** Nouveau jeton après un changement du compte (nom, mot de passe, déconnexion des autres appareils). */
  updateSession: (response: AuthResponse) => void
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [teacher, setTeacher] = useState<Teacher | null>(null)
  const [loading, setLoading] = useState(true)

  const logout = useCallback(() => {
    tokenStore.set(null)
    setTeacher(null)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(logout)
    let active = true
    async function restoreSession() {
      if (tokenStore.get()) {
        try {
          const existing = await api.me()
          if (active) setTeacher(existing)
          return
        } catch {
          if (active) tokenStore.set(null)
        }
      }
      if (isOfficePresentation() && canRememberOfficeSession()) {
        const session = await officeSession.restore().catch(() => undefined)
        if (active && session) {
          tokenStore.set(session.token)
          setTeacher(session.teacher)
        }
      }
    }
    void restoreSession().finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [logout])

  const value = useMemo<AuthState>(
    () => ({
      teacher,
      loading,
      logout,
      updateSession: ({ token, teacher }) => {
        tokenStore.set(token)
        setTeacher(teacher)
      },
      completeGoogleLogin: ({ token, teacher }) => {
        tokenStore.set(token)
        setTeacher(teacher)
        storePending(null)
      },
      login: async (email, password) => {
        const res = await api.login(email, password)
        tokenStore.set(res.token)
        setTeacher(res.teacher)
      },
      register: async (email, password, displayName) => {
        const res = await api.register(email, password, displayName)
        storePending(res)
        return res
      },
      verifyEmail: async (challengeId, code) => {
        const res = await api.verifyEmail(challengeId, code)
        tokenStore.set(res.token)
        setTeacher(res.teacher)
        storePending(null)
      },
    }),
    [teacher, loading, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error(t("useAuth doit être utilisé dans <AuthProvider>"))
  return ctx
}
