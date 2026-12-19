/**
 * HTTP Client for NOVA Commerce REST API
 * Automatically handles JWT authentication, error handling, and JSON responses.
 */

const API_BASE_URL =
  (typeof import.meta !== 'undefined' &&
    (import.meta.env?.VITE_API_BASE_URL || import.meta.env?.VITE_API_URL)) ||
  (typeof window !== 'undefined' && window.location.hostname !== 'localhost'
    ? '/api'
    : 'http://localhost:5000/api')

interface ApiResponse<T = unknown> {
  success: boolean
  message: string
  data: T
  pagination?: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export class HttpError extends Error {
  public statusCode: number
  public errors?: unknown[]

  constructor(message: string, statusCode: number, errors?: unknown[]) {
    super(message)
    this.name = 'HttpError'
    this.statusCode = statusCode
    this.errors = errors
  }
}

export const AUTH_STORAGE_KEY = 'nova_auth_session'
/** Phát ra khi phiên đăng nhập được làm mới hoặc hết hạn, để store đồng bộ lại */
export const AUTH_SESSION_EVENT = 'nova:auth-session-changed'

interface StoredAuthSession {
  token?: string
  role?: string
  [key: string]: unknown
}

export function getAuthSession(): StoredAuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as StoredAuthSession) : null
  } catch {
    return null
  }
}

export function getAuthToken(): string | null {
  return getAuthSession()?.token || null
}

// Chỉ một request refresh chạy tại một thời điểm, các request 401 khác chờ chung.
// Refresh token nằm trong cookie httpOnly (trình duyệt tự gửi kèm), JavaScript không đọc được.
let refreshPromise: Promise<string | null> | null = null

async function refreshAccessToken(): Promise<string | null> {
  const session = getAuthSession()
  if (!session?.token) return null

  try {
    const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: '{}',
    })

    if (!response.ok) {
      // Chỉ xóa phiên khi server từ chối token (401/403), không xóa khi mất mạng hay lỗi 5xx
      if (response.status === 401 || response.status === 403) {
        localStorage.removeItem(AUTH_STORAGE_KEY)
        window.dispatchEvent(new CustomEvent(AUTH_SESSION_EVENT, { detail: null }))
      }
      return null
    }

    const json = (await response.json()) as ApiResponse<{ accessToken: string }>
    const updated = {
      ...session,
      token: json.data.accessToken,
      // Refresh token mới có hạn 7 ngày kể từ lúc làm mới (JWT_REFRESH_EXPIRES_IN)
      expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
    }
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(updated))
    window.dispatchEvent(new CustomEvent(AUTH_SESSION_EVENT, { detail: updated }))
    return json.data.accessToken
  } catch {
    return null
  }
}

function refreshOnce(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = refreshAccessToken().finally(() => {
      refreshPromise = null
    })
  }
  return refreshPromise
}

const AUTH_ENDPOINTS_WITHOUT_REFRESH = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/social/', '/admin/auth/login']

export async function httpClient<T>(
  endpoint: string,
  options: RequestInit = {},
  _isRetry = false
): Promise<{ data: T; pagination?: ApiResponse['pagination']; message?: string }> {
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`

  const headers = new Headers(options.headers || {})

  // Set default Content-Type if not FormData
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  // Attach Bearer Token if available
  const token = getAuthToken()
  const hadCustomAuth = headers.has('Authorization')
  if (token && !hadCustomAuth) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  let response: Response
  try {
    response = await fetch(url, {
      credentials: 'include',
      ...options,
      headers,
    })
  } catch (error) {
    // Network error (e.g. backend server offline)
    console.warn(`[HTTP Client] Không thể kết nối tới backend tại ${url}:`, error)
    throw new HttpError(
      'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng hoặc thử lại sau.',
      0
    )
  }

  // Access token hết hạn: làm mới một lần rồi gửi lại request
  if (
    response.status === 401 &&
    !_isRetry &&
    token &&
    !hadCustomAuth &&
    !AUTH_ENDPOINTS_WITHOUT_REFRESH.some((p) => url.includes(p))
  ) {
    const newToken = await refreshOnce()
    if (newToken) {
      return httpClient<T>(endpoint, options, true)
    }
  }

  // Handle 204 No Content
  if (response.status === 204) {
    return { data: null as unknown as T }
  }

  const contentType = response.headers.get('content-type')
  const isJson = contentType && contentType.includes('application/json')

  if (!isJson) {
    if (!response.ok) {
      throw new HttpError(`Lỗi máy chủ (${response.status})`, response.status)
    }
    return { data: null as unknown as T }
  }

  let json: ApiResponse<T>
  try {
    json = await response.json()
  } catch {
    throw new HttpError(`Phản hồi không hợp lệ từ máy chủ (${response.status})`, response.status)
  }

  if (!response.ok || json.success === false) {
    const errorMsg = json.message || `Lỗi máy chủ (${response.status})`
    throw new HttpError(errorMsg, response.status, json.data as unknown[])
  }

  return {
    data: json.data,
    pagination: json.pagination,
    message: json.message,
  }
}

export const api = {
  get: <T>(endpoint: string, options?: RequestInit) =>
    httpClient<T>(endpoint, { method: 'GET', ...options }),

  post: <T>(endpoint: string, body?: unknown, options?: RequestInit) =>
    httpClient<T>(endpoint, {
      method: 'POST',
      body: body instanceof FormData ? body : JSON.stringify(body),
      ...options,
    }),

  put: <T>(endpoint: string, body?: unknown, options?: RequestInit) =>
    httpClient<T>(endpoint, {
      method: 'PUT',
      body: body instanceof FormData ? body : JSON.stringify(body),
      ...options,
    }),

  patch: <T>(endpoint: string, body?: unknown, options?: RequestInit) =>
    httpClient<T>(endpoint, {
      method: 'PATCH',
      body: body instanceof FormData ? body : JSON.stringify(body),
      ...options,
    }),

  delete: <T>(endpoint: string, options?: RequestInit) =>
    httpClient<T>(endpoint, { method: 'DELETE', ...options }),
}
