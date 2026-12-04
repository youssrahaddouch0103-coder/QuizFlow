// Petit client HTTP : ajoute le jeton, transforme les erreurs du backend en ApiError.
import { isOfficePresentation } from '../lib/officeRoutes'
import { isTeamsRoute } from '../integrations/teams/teamsRoutes'
import { isMeetRoute } from '../integrations/meet/meetRoutes'

export class ApiError extends Error {
  status: number
  code: string
  details?: { field: string; message: string }[]

  constructor(status: number, code: string, message: string, details?: { field: string; message: string }[]) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

const TOKEN_KEY = 'quizflow.token'
let memoryToken: string | null = null
const usesEmbeddedToken = (pathname: string) => isTeamsRoute(pathname) || isMeetRoute(pathname)
const isEmbeddedDocument = typeof window !== 'undefined' && usesEmbeddedToken(window.location.pathname)
const usesMemoryToken = () => isEmbeddedDocument || usesEmbeddedToken(window.location.pathname) || isOfficePresentation()

export const tokenStore = {
  get(): string | null {
    if (usesMemoryToken()) return memoryToken
    try {
      return localStorage.getItem(TOKEN_KEY)
    } catch {
      return memoryToken
    }
  },
  set(token: string | null) {
    memoryToken = token
    if (usesMemoryToken()) return
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token)
      else localStorage.removeItem(TOKEN_KEY)
    } catch {
      /* stockage indisponible : la session reste en mémoire */
    }
  },
}

type Options = {
  method?: string
  body?: unknown
  headers?: Record<string, string>
  auth?: boolean
}

let onUnauthorized: (() => void) | null = null
export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler
}

export async function request<T>(path: string, { method = 'GET', body, headers = {}, auth = true }: Options = {}): Promise<T> {
  const finalHeaders: Record<string, string> = { Accept: 'application/json', ...headers }
  // FormData (envoi de fichier) : le navigateur fixe lui-même le Content-Type multipart.
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData
  if (body !== undefined && !isForm) finalHeaders['Content-Type'] = 'application/json'
  const token = auth ? tokenStore.get() : null
  if (token) finalHeaders.Authorization = `Bearer ${token}`

  let res: Response
  try {
    res = await fetch(path, { method, headers: finalHeaders, body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body) })
  } catch {
    throw new ApiError(0, 'NETWORK', 'Serveur injoignable. Vérifiez votre connexion.')
  }

  if (res.status === 204) return undefined as T
  const text = await res.text()
  const data = text ? safeJson(text) : null

  if (!res.ok) {
    if (res.status === 401 && auth && token) onUnauthorized?.()
    const d = (data ?? {}) as { code?: string; message?: string; details?: { field: string; message: string }[] }
    throw new ApiError(res.status, d.code ?? 'HTTP_' + res.status, d.message ?? 'Erreur ' + res.status, d.details)
  }
  return data as T
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.details?.length) return e.details.map((d) => `${d.field} : ${d.message}`).join(' · ')
    return e.message
  }
  return 'Une erreur inattendue est survenue'
}
