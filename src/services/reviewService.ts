import type { ProductReview, ReviewEligibility } from '@/types'
import { api } from './httpClient'

interface BackendReview {
  id: string
  productId: string
  userId: string
  userName?: string
  userAvatar?: string | null
  user?: { id: string; name: string; avatar?: string | null }
  rating: number
  comment: string
  createdAt: string
  approved: boolean
  orderVerified?: boolean
  images?: string[]
  product?: { id: string; name: string; thumbnail?: string | null }
}

export interface AdminReview extends ProductReview {
  productName?: string
  productImage?: string
}

function formatReview(r: BackendReview): ProductReview {
  return {
    id: r.id,
    productId: r.productId,
    userId: r.userId,
    userName: r.userName || r.user?.name || 'Khách hàng NOVA',
    userAvatar: r.userAvatar || r.user?.avatar || undefined,
    rating: r.rating,
    comment: r.comment,
    createdAt: r.createdAt || new Date().toISOString(),
    approved: Boolean(r.approved),
    orderVerified: Boolean(r.orderVerified),
    images: Array.isArray(r.images) ? r.images : [],
  }
}

export const reviewService = {
  /**
   * Get reviews for a product (or all reviews for admin)
   */
  async getReviews(productId?: string): Promise<ProductReview[]> {
    if (productId) {
      const res = await api.get<BackendReview[]>(`/reviews/product/${productId}`)
      return (res.data || []).map(formatReview)
    } else {
      const res = await api.get<BackendReview[]>('/admin/reviews?limit=100')
      return (res.data || []).map(formatReview)
    }
  },

  /**
   * Get all reviews for admin panel
   */
  async getAllReviewsAdmin(): Promise<ProductReview[]> {
    return this.getReviews()
  },

  /**
   * Add a review (Authenticated user)
   */
  async addReview(data: Omit<ProductReview, 'id' | 'createdAt' | 'approved'>): Promise<ProductReview> {
    const res = await api.post<BackendReview>('/reviews', {
      productId: data.productId,
      rating: data.rating,
      comment: data.comment,
      images: data.images && data.images.length > 0 ? data.images : undefined,
    })
    return formatReview(res.data)
  },

  /**
   * Kiểm tra người dùng hiện tại có được đánh giá sản phẩm không
   * (chỉ khách đã mua & nhận hàng, mỗi người 1 đánh giá)
   */
  async getEligibility(productId: string): Promise<ReviewEligibility> {
    const res = await api.get<ReviewEligibility>(`/reviews/product/${productId}/eligibility`)
    return res.data
  },

  /**
   * Upload ảnh đính kèm đánh giá, trả về URL
   */
  async uploadImage(file: File): Promise<string> {
    const fd = new FormData()
    fd.append('image', file)
    const res = await api.post<{ url: string }>('/reviews/upload', fd)
    return res.data.url
  },

  /**
   * Admin: danh sách đánh giá kèm tên/ảnh sản phẩm
   */
  async getAdminReviews(): Promise<AdminReview[]> {
    const res = await api.get<BackendReview[]>('/admin/reviews?limit=100')
    return (res.data || []).map((r) => ({
      ...formatReview(r),
      productName: r.product?.name,
      productImage: r.product?.thumbnail || undefined,
    }))
  },

  /**
   * Admin: duyệt (hiển thị) hoặc ẩn đánh giá
   */
  async setApproval(reviewId: string, approved: boolean): Promise<ProductReview> {
    const res = await api.patch<BackendReview>(`/admin/reviews/${reviewId}/approve`, { approved })
    return formatReview(res.data)
  },

  /**
   * Delete review
   */
  async deleteReview(reviewId: string): Promise<boolean> {
    await api.delete(`/admin/reviews/${reviewId}`)
    return true
  },
}
