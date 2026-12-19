import { api, getAuthToken, HttpError } from './httpClient'
import type { BlogPost } from './contentService'

export type NotificationKind = 'order' | 'review' | 'contact' | 'low_stock'

export interface AdminNotification {
  id: string
  kind: NotificationKind
  title: string
  description: string
  link: string
  createdAt: string
  isUnread: boolean
}

export interface ContactMessage {
  id: string
  name: string
  email: string
  phone?: string | null
  subject: string
  message: string
  isRead: boolean
  createdAt: string
}

export interface NewsletterSubscriber {
  id: string
  email: string
  isActive: boolean
  createdAt: string
}

export interface StaffMember {
  id: string
  name: string
  email: string
  phone?: string | null
  role: 'ADMIN' | 'STAFF' | 'USER'
  isBlocked: boolean
  createdAt: string
}

export type BlogPayload = Omit<BlogPost, 'id' | 'slug' | 'publishedAt'> & { slug?: string; publishedAt?: string }

export interface Paginated<T> {
  items: T[]
  total: number
  totalPages: number
}

const qs = (params: Record<string, string | number | undefined>) => {
  const q = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '' && v !== 'all') q.set(k, String(v))
  })
  const str = q.toString()
  return str ? `?${str}` : ''
}

const API_BASE_URL =
  (import.meta.env?.VITE_API_BASE_URL || import.meta.env?.VITE_API_URL) ||
  (typeof window !== 'undefined' && window.location.hostname !== 'localhost' ? '/api' : 'http://localhost:5000/api')

/** Tải file (CSV) có kèm token đăng nhập rồi kích hoạt hộp thoại lưu file */
async function downloadFile(endpoint: string, filename: string) {
  const doFetch = () =>
    fetch(`${API_BASE_URL}${endpoint}`, {
      credentials: 'include',
      headers: { Authorization: `Bearer ${getAuthToken() || ''}` },
    })
  let res = await doFetch()
  if (res.status === 401) {
    // Access token hết hạn: gọi một request JSON bất kỳ để httpClient tự làm mới token, rồi thử lại
    await api.get('/admin/notifications').catch(() => {})
    res = await doFetch()
  }
  if (!res.ok) throw new HttpError(`Không tải được file (${res.status})`, res.status)
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

const today = () => new Date().toISOString().slice(0, 10)

export const backofficeService = {
  // Thông báo
  async getNotifications() {
    const res = await api.get<{
      items: AdminNotification[]
      unreadCount: number
      summary: { pendingReviews: number; unreadContacts: number; lowStockProducts: number }
    }>('/admin/notifications')
    return res.data
  },
  async markAllNotificationsRead() {
    await api.post('/admin/notifications/read-all')
  },

  // Liên hệ
  async getContacts(params: { page?: number; status?: string; search?: string }) {
    const res = await api.get<{ items: ContactMessage[]; unreadCount: number }>(
      `/admin/contacts${qs({ ...params, limit: 20 })}`
    )
    return {
      items: res.data.items,
      unreadCount: res.data.unreadCount,
      total: res.pagination?.total ?? res.data.items.length,
      totalPages: res.pagination?.totalPages ?? 1,
    }
  },
  async setContactRead(id: string, isRead: boolean) {
    await api.patch(`/admin/contacts/${id}/read`, { isRead })
  },
  async deleteContact(id: string) {
    await api.delete(`/admin/contacts/${id}`)
  },

  // Newsletter
  async getSubscribers(params: { page?: number; search?: string }): Promise<Paginated<NewsletterSubscriber>> {
    const res = await api.get<NewsletterSubscriber[]>(`/admin/newsletter${qs({ ...params, limit: 50 })}`)
    return { items: res.data, total: res.pagination?.total ?? res.data.length, totalPages: res.pagination?.totalPages ?? 1 }
  },
  async deleteSubscriber(id: string) {
    await api.delete(`/admin/newsletter/${id}`)
  },
  exportSubscribers: () => downloadFile('/admin/newsletter/export', `newsletter-${today()}.csv`),

  // Đơn hàng
  exportOrders: (params: { from?: string; to?: string; status?: string }) =>
    downloadFile(`/admin/orders/export${qs(params)}`, `don-hang-${today()}.csv`),

  // Blog
  async getBlogPosts(params: { page?: number; search?: string }): Promise<Paginated<BlogPost>> {
    const res = await api.get<BlogPost[]>(`/admin/blog${qs({ ...params, limit: 20 })}`)
    return { items: res.data, total: res.pagination?.total ?? res.data.length, totalPages: res.pagination?.totalPages ?? 1 }
  },
  async createBlogPost(data: BlogPayload) {
    return (await api.post<BlogPost>('/admin/blog', data)).data
  },
  async updateBlogPost(id: string, data: Partial<BlogPayload>) {
    return (await api.put<BlogPost>(`/admin/blog/${id}`, data)).data
  },
  async deleteBlogPost(id: string) {
    await api.delete(`/admin/blog/${id}`)
  },
  async uploadBlogImage(file: File) {
    const fd = new FormData()
    fd.append('image', file)
    return (await api.post<{ url: string }>('/admin/blog/upload', fd)).data.url
  },

  // Nhân viên
  async getStaff() {
    return (await api.get<StaffMember[]>('/admin/staff')).data
  },
  async createStaff(data: { name: string; email: string; password: string; role: 'ADMIN' | 'STAFF' }) {
    return (await api.post<StaffMember>('/admin/staff', data)).data
  },
  async changeRole(userId: string, role: 'ADMIN' | 'STAFF' | 'USER') {
    return (await api.patch<StaffMember>(`/admin/users/${userId}/role`, { role })).data
  },
}
