import { create } from 'zustand'
import type { Product } from '@/types'

const STORAGE_KEY = 'nova_compare'
export const MAX_COMPARE = 4

/** Chỉ lưu thông tin tối thiểu để hiển thị thanh so sánh; trang so sánh tải lại dữ liệu đầy đủ */
export type CompareItem = Pick<Product, 'id' | 'slug' | 'name' | 'thumbnail' | 'categoryId'>

function load(): CompareItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as CompareItem[]).slice(0, MAX_COMPARE) : []
  } catch {
    return []
  }
}

function save(items: CompareItem[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
}

interface CompareState {
  items: CompareItem[]
  /** Trả về lý do khi không thêm được, null nếu thêm/bỏ thành công */
  toggle: (product: Product) => { added: boolean; error?: string }
  remove: (id: string) => void
  clear: () => void
  has: (id: string) => boolean
}

export const useCompareStore = create<CompareState>((set, get) => ({
  items: load(),

  toggle: (product) => {
    const { items } = get()
    if (items.some((i) => i.id === product.id)) {
      const next = items.filter((i) => i.id !== product.id)
      save(next)
      set({ items: next })
      return { added: false }
    }
    if (items.length >= MAX_COMPARE) {
      return { added: false, error: `Chỉ so sánh tối đa ${MAX_COMPARE} sản phẩm cùng lúc` }
    }
    if (items.length > 0 && items[0].categoryId !== product.categoryId) {
      return { added: false, error: 'Chỉ so sánh được các sản phẩm cùng danh mục' }
    }
    const next = [
      ...items,
      { id: product.id, slug: product.slug, name: product.name, thumbnail: product.thumbnail, categoryId: product.categoryId },
    ]
    save(next)
    set({ items: next })
    return { added: true }
  },

  remove: (id) => {
    const next = get().items.filter((i) => i.id !== id)
    save(next)
    set({ items: next })
  },

  clear: () => {
    save([])
    set({ items: [] })
  },

  has: (id) => get().items.some((i) => i.id === id),
}))
