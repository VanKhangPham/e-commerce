import { describe, expect, it } from 'vitest'
import { formatCurrency } from '@/utils/formatCurrency'
import { getCarrierName, getTrackingUrl } from '@/utils/shipping'
import { buildInvoiceHtml } from '@/utils/invoice'
import { checkoutSchema, setPasswordSchema, changePasswordSchema } from '@/utils/validationSchemas'
import type { Order } from '@/types'

describe('formatCurrency', () => {
  it('định dạng tiền Việt Nam', () => {
    expect(formatCurrency(1250000)).toBe('1.250.000₫')
    expect(formatCurrency(0)).toBe('0₫')
  })
  it('trả về 0₫ khi không phải số', () => {
    expect(formatCurrency(Number.NaN)).toBe('0₫')
  })
})

describe('shipping', () => {
  it('trả về tên và link tra cứu của đơn vị đã biết', () => {
    expect(getCarrierName('GHN')).toContain('Giao Hàng Nhanh')
    expect(getTrackingUrl('GHN', 'ABC 123')).toBe('https://donhang.ghn.vn/?order_code=ABC%20123')
  })
  it('giữ nguyên tên tự nhập và không có link', () => {
    expect(getCarrierName('Ahamove')).toBe('Ahamove')
    expect(getTrackingUrl('Ahamove', 'X1')).toBeNull()
    expect(getTrackingUrl('GHN', '')).toBeNull()
  })
})

describe('buildInvoiceHtml', () => {
  const order: Order = {
    id: 'o1',
    orderNumber: 'NOVA-1',
    customerId: 'u1',
    customerName: 'A',
    customerPhone: '0900000000',
    customerEmail: 'a@example.com',
    shippingAddress: {
      fullName: '<script>alert(1)</script>',
      phone: '0900000000',
      email: 'a@example.com',
      province: 'HCM',
      district: 'Q1',
      ward: 'P1',
      addressDetail: '1 "Lê Lợi"',
    },
    items: [
      { id: 'i1', productId: 'p1', productName: 'Tai nghe <b>X</b>', productSlug: 'x', image: '', price: 100000, quantity: 2, totalPrice: 200000 },
    ],
    paymentMethod: 'cod',
    paymentStatus: 'pending',
    orderStatus: 'pending',
    subtotal: 200000,
    discountAmount: 0,
    shippingFee: 30000,
    totalAmount: 230000,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    timeline: [],
  }

  it('escape dữ liệu người dùng để chống XSS', () => {
    const html = buildInvoiceHtml(order, { storeName: 'NOVA', address: '', hotline: '', email: '' })
    expect(html).not.toContain('<script>alert(1)</script>')
    expect(html).toContain('&lt;script&gt;')
    expect(html).toContain('Tai nghe &lt;b&gt;X&lt;/b&gt;')
    expect(html).toContain('230.000₫')
  })
})

describe('validation schemas', () => {
  const validCheckout = {
    fullName: 'Nguyễn Văn A',
    phone: '0912345678',
    email: 'a@example.com',
    province: 'HCM',
    district: 'Q1',
    ward: 'P1',
    addressDetail: '123 Lê Lợi',
    paymentMethod: 'cod',
    note: '',
  }

  it('chấp nhận thông tin giao hàng hợp lệ', () => {
    expect(checkoutSchema.safeParse(validCheckout).success).toBe(true)
  })
  it('từ chối số điện thoại sai', () => {
    expect(checkoutSchema.safeParse({ ...validCheckout, phone: '123' }).success).toBe(false)
  })
  it('đổi mật khẩu bắt buộc mật khẩu hiện tại, đặt mật khẩu lần đầu thì không', () => {
    const data = { currentPassword: '', newPassword: 'abcdef', confirmNewPassword: 'abcdef' }
    expect(changePasswordSchema.safeParse(data).success).toBe(false)
    expect(setPasswordSchema.safeParse(data).success).toBe(true)
  })
  it('báo lỗi khi xác nhận mật khẩu không khớp', () => {
    const r = setPasswordSchema.safeParse({ currentPassword: '', newPassword: 'abcdef', confirmNewPassword: 'abcdeg' })
    expect(r.success).toBe(false)
  })
})
