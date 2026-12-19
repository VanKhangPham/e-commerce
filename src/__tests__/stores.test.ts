// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import type { Product } from '@/types'
import { useCompareStore, MAX_COMPARE } from '@/store/useCompareStore'
import { useCartStore } from '@/store/useCartStore'

const makeProduct = (id: string, categoryId = 'phone', price = 1_000_000): Product =>
  ({
    id,
    slug: `p-${id}`,
    name: `Sản phẩm ${id}`,
    thumbnail: '',
    images: [],
    categoryId,
    price,
    originalPrice: price,
    stock: 10,
  }) as unknown as Product

describe('useCompareStore', () => {
  beforeEach(() => {
    useCompareStore.getState().clear()
  })

  it('thêm và bỏ sản phẩm khỏi danh sách so sánh', () => {
    expect(useCompareStore.getState().toggle(makeProduct('1')).added).toBe(true)
    expect(useCompareStore.getState().has('1')).toBe(true)
    expect(useCompareStore.getState().toggle(makeProduct('1')).added).toBe(false)
    expect(useCompareStore.getState().items).toHaveLength(0)
  })

  it('chỉ cho so sánh cùng danh mục', () => {
    useCompareStore.getState().toggle(makeProduct('1', 'phone'))
    const r = useCompareStore.getState().toggle(makeProduct('2', 'laptop'))
    expect(r.added).toBe(false)
    expect(r.error).toBeTruthy()
  })

  it(`giới hạn tối đa ${MAX_COMPARE} sản phẩm và lưu vào localStorage`, () => {
    for (let i = 0; i < MAX_COMPARE; i++) useCompareStore.getState().toggle(makeProduct(String(i)))
    const r = useCompareStore.getState().toggle(makeProduct('extra'))
    expect(r.added).toBe(false)
    expect(JSON.parse(localStorage.getItem('nova_compare') || '[]')).toHaveLength(MAX_COMPARE)
  })
})

describe('useCartStore.getSummary', () => {
  beforeEach(() => {
    useCartStore.getState().clearCart()
    useCartStore.getState().removeCoupon()
    useCartStore.getState().setShippingConfig({ standardFee: 30000, freeThreshold: 2_000_000 })
  })

  it('giỏ trống không tính phí ship', () => {
    expect(useCartStore.getState().getSummary()).toMatchObject({ subtotal: 0, shippingFee: 0, total: 0 })
  })

  it('tính phí ship theo cấu hình cửa hàng', () => {
    useCartStore.getState().addItem(makeProduct('1', 'phone', 500_000), undefined, 1)
    expect(useCartStore.getState().getSummary()).toMatchObject({ subtotal: 500_000, shippingFee: 30000, total: 530_000 })

    useCartStore.getState().setShippingConfig({ standardFee: 25000, freeThreshold: 400_000 })
    expect(useCartStore.getState().getSummary().shippingFee).toBe(0)
  })
})
