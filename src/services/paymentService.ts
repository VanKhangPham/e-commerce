import { api } from './httpClient'

export interface PaymentVerifyResult {
  success: boolean
  message: string
  orderId?: string
  orderNumber?: string
}

export const paymentService = {
  /** Tạo phiên thanh toán VNPay/MoMo cho đơn hàng, trả về URL để chuyển hướng khách */
  async createCheckout(orderId: string): Promise<string> {
    const res = await api.post<{ payUrl: string }>(`/payments/${orderId}/checkout`)
    return res.data.payUrl
  },

  /** Gửi nguyên query string cổng thanh toán trả về để backend kiểm tra chữ ký */
  async verifyReturn(provider: 'vnpay' | 'momo', search: string): Promise<PaymentVerifyResult> {
    const res = await api.get<PaymentVerifyResult>(`/payments/${provider}/verify${search}`)
    return res.data
  },
}
