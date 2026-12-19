// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, AUTH_STORAGE_KEY, HttpError } from '@/services/httpClient'

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

describe('httpClient', () => {
  const fetchMock = vi.fn<typeof fetch>()

  beforeEach(() => {
    localStorage.clear()
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('gắn Bearer token và gửi cookie', async () => {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ token: 'abc' }))
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: true, message: 'ok', data: { id: 1 } }))

    const res = await api.get<{ id: number }>('/user/profile')
    expect(res.data.id).toBe(1)
    const [, init] = fetchMock.mock.calls[0]
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer abc')
    expect(init?.credentials).toBe('include')
  })

  it('tự làm mới access token khi gặp 401 rồi gửi lại request', async () => {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ token: 'old' }))
    fetchMock
      .mockResolvedValueOnce(jsonResponse(401, { success: false, message: 'expired' }))
      .mockResolvedValueOnce(jsonResponse(200, { success: true, message: 'ok', data: { accessToken: 'new' } }))
      .mockResolvedValueOnce(jsonResponse(200, { success: true, message: 'ok', data: 'done' }))

    const res = await api.get<string>('/user/orders')
    expect(res.data).toBe('done')
    expect(String(fetchMock.mock.calls[1][0])).toContain('/auth/refresh')
    expect(new Headers(fetchMock.mock.calls[2][1]?.headers).get('Authorization')).toBe('Bearer new')
    expect(JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY)!).token).toBe('new')
  })

  it('xoá phiên khi refresh bị từ chối', async () => {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ token: 'old' }))
    fetchMock
      .mockResolvedValueOnce(jsonResponse(401, { success: false, message: 'expired' }))
      .mockResolvedValueOnce(jsonResponse(401, { success: false, message: 'invalid refresh' }))

    await expect(api.get('/user/orders')).rejects.toBeInstanceOf(HttpError)
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull()
  })

  it('không refresh cho endpoint đăng nhập', async () => {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ token: 'old' }))
    fetchMock.mockResolvedValueOnce(jsonResponse(401, { success: false, message: 'Sai mật khẩu' }))

    await expect(api.post('/auth/login', {})).rejects.toThrow('Sai mật khẩu')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('báo lỗi mạng thân thiện', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    await expect(api.get('/products')).rejects.toMatchObject({ statusCode: 0 })
  })
})
