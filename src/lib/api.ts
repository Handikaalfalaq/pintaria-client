// REST client for Spring Boot — see docs/TECH_SPEC.md §1, §5.
//
// The access token is kept in memory (not localStorage) to mitigate XSS
// (docs/TECH_SPEC.md §5). The refresh token is managed via an httpOnly
// cookie by the backend, so it's never touched from JavaScript here.

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

export type ApiErrorBody = {
  error: { code: string; message: string }
}

export class ApiError extends Error {
  code: string
  status: number

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

let accessToken: string | null = null

export function setAccessToken(token: string | null) {
  accessToken = token
}

export function getAccessToken() {
  return accessToken
}

type ApiResponse<T> = {
  data: T
  meta?: { page: number; size: number; total: number }
}

// Render free-tier cold start (PRD §4): if the first request is slow
// (>3 seconds), notify the UI via a custom event so it can show
// "server is waking up from sleep mode" instead of a silent blank screen.
export const SLOW_REQUEST_EVENT = 'pintaria:slow-request'
export const REQUEST_SETTLED_EVENT = 'pintaria:request-settled'
const SLOW_REQUEST_THRESHOLD_MS = 3000

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  // FormData: let the browser set Content-Type (needs an automatic multipart boundary).
  if (!(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`)
  }

  let firedSlow = false
  const slowTimer = setTimeout(() => {
    firedSlow = true
    window.dispatchEvent(new CustomEvent(SLOW_REQUEST_EVENT))
  }, SLOW_REQUEST_THRESHOLD_MS)

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
      credentials: 'include', // send the httpOnly refresh cookie (TECH_SPEC §5)
    })
  } finally {
    clearTimeout(slowTimer)
    if (firedSlow) {
      window.dispatchEvent(new CustomEvent(REQUEST_SETTLED_EVENT))
    }
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiErrorBody | null
    throw new ApiError(
      response.status,
      body?.error.code ?? 'KESALAHAN_TIDAK_DIKETAHUI',
      body?.error.message ?? 'Terjadi kesalahan. Coba lagi.',
    )
  }

  if (response.status === 204) {
    return undefined as T
  }

  const body = (await response.json()) as ApiResponse<T>
  return body.data
}

export const api = {
  get: <T>(path: string) => request<T>(path, { method: 'GET' }),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined }),
  postForm: <T>(path: string, form: FormData) => request<T>(path, { method: 'POST', body: form }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'PATCH', body: body ? JSON.stringify(body) : undefined }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
}
