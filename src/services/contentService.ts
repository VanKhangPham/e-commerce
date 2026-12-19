import { api } from './httpClient'

// Mã danh mục do người viết bài đặt (vd: danh-gia, tin-tuc, tu-van)
export type BlogCategory = string

export interface BlogPost {
  id: string
  slug: string
  title: string
  excerpt: string
  content: string
  category: BlogCategory
  categoryName: string
  coverImage: string
  authorName: string
  authorAvatar?: string | null
  publishedAt: string
  readTime: string
  isFeatured?: boolean
}

export interface PublicStoreSettings {
  storeName: string
  hotline: string
  email: string
  address: string
  slogan?: string | null
  standardShippingFee: number
  freeShippingThreshold: number
  enableCOD: boolean
  enableBanking: boolean
  enableMoMo: boolean
  enableVNPay: boolean
  bankBin?: string | null
  bankName?: string | null
  bankAccountNumber?: string | null
  bankAccountName?: string | null
}

export interface ContactPayload {
  name: string
  email: string
  phone?: string
  subject: string
  message: string
}

let settingsCache: Promise<PublicStoreSettings> | null = null

export const contentService = {
  async getBlogPosts(params: { category?: string; search?: string; limit?: number } = {}): Promise<BlogPost[]> {
    const qs = new URLSearchParams()
    if (params.category && params.category !== 'all') qs.set('category', params.category)
    if (params.search?.trim()) qs.set('search', params.search.trim())
    qs.set('limit', String(params.limit ?? 50))
    const res = await api.get<BlogPost[]>(`/blog?${qs.toString()}`)
    return res.data
  },

  async getBlogPost(slug: string): Promise<BlogPost> {
    const res = await api.get<BlogPost>(`/blog/${encodeURIComponent(slug)}`)
    return res.data
  },

  /** Cấu hình công khai của cửa hàng; được cache trong phiên để không gọi lặp lại */
  /** Xoá cache sau khi admin lưu cài đặt */
  invalidateStoreSettings() {
    settingsCache = null
  },

  getStoreSettings(): Promise<PublicStoreSettings> {
    if (!settingsCache) {
      settingsCache = api
        .get<PublicStoreSettings>('/settings')
        .then((res) => res.data)
        .catch((err) => {
          settingsCache = null
          throw err
        })
    }
    return settingsCache
  },

  async submitContact(payload: ContactPayload): Promise<string> {
    const res = await api.post('/contact', payload)
    return res.message || 'Gửi liên hệ thành công'
  },

  async subscribeNewsletter(email: string): Promise<string> {
    const res = await api.post('/newsletter', { email: email.trim().toLowerCase() })
    return res.message || 'Đăng ký nhận bản tin thành công'
  },
}
