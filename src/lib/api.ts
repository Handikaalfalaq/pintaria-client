// Klien REST ke Spring Boot — lihat docs/TECH_SPEC.md §1, §5.
//
// Access token disimpan di memory (bukan localStorage) untuk mitigasi XSS
// (docs/TECH_SPEC.md §5). Refresh token dikelola lewat httpOnly cookie oleh
// backend, jadi tidak pernah disentuh dari JavaScript di sini.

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

// Cold start Render free tier (PRD §4): kalau request pertama lambat
// (>3 detik), beri tahu UI lewat custom event supaya bisa tampilkan
// "server sedang bangun dari mode tidur" alih-alih layar kosong diam.
export const SLOW_REQUEST_EVENT = 'pintaria:slow-request'
export const REQUEST_SETTLED_EVENT = 'pintaria:request-settled'
const SLOW_REQUEST_THRESHOLD_MS = 3000

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  // FormData: biarkan browser set Content-Type (perlu boundary multipart otomatis).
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
      credentials: 'include', // kirim httpOnly refresh cookie (TECH_SPEC §5)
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
