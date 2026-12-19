import React, { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { X, Star, ShoppingBag } from 'lucide-react'
import { productService } from '@/services'
import { useCartStore, useToastStore } from '@/store'
import { useCompareStore } from '@/store/useCompareStore'
import { formatCurrency } from '@/utils'
import type { Product } from '@/types'
import { Seo } from '@/components/seo/Seo'

export const ComparePage: React.FC = () => {
  const { items, remove, clear } = useCompareStore()
  const { addItem, openCartDrawer } = useCartStore()
  const { showToast } = useToastStore()
  const [products, setProducts] = useState<Product[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [onlyDiff, setOnlyDiff] = useState(false)

  const ids = items.map((i) => i.slug).join(',')
  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    Promise.all(items.map((i) => productService.getProductBySlug(i.slug).catch(() => null)))
      .then((list) => {
        if (!cancelled) setProducts(list.filter((p): p is Product => Boolean(p)))
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids])

  // Gộp tất cả tên thông số của các sản phẩm, giữ thứ tự xuất hiện
  const specNames = useMemo(() => {
    const names: string[] = []
    products.forEach((p) => p.specifications.forEach((s) => !names.includes(s.name) && names.push(s.name)))
    return names
  }, [products])

  const specValue = (p: Product, name: string) => p.specifications.find((s) => s.name === name)?.value || '—'

  const rows: { label: string; render: (p: Product) => React.ReactNode; raw: (p: Product) => string }[] = [
    { label: 'Giá bán', render: (p) => <span className="font-black text-rose-600">{formatCurrency(p.price)}</span>, raw: (p) => String(p.price) },
    { label: 'Thương hiệu', render: (p) => p.brand, raw: (p) => p.brand },
    {
      label: 'Đánh giá',
      render: (p) => (
        <span className="inline-flex items-center gap-1">
          <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
          {p.rating.toFixed(1)} ({p.reviewCount})
        </span>
      ),
      raw: (p) => `${p.rating}`,
    },
    { label: 'Đã bán', render: (p) => p.soldCount, raw: (p) => String(p.soldCount) },
    { label: 'Tình trạng', render: (p) => (p.stock > 0 ? 'Còn hàng' : 'Hết hàng'), raw: (p) => String(p.stock > 0) },
    ...specNames.map((name) => ({ label: name, render: (p: Product) => specValue(p, name), raw: (p: Product) => specValue(p, name) })),
  ]

  const visibleRows = onlyDiff ? rows.filter((r) => new Set(products.map(r.raw)).size > 1) : rows

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <Seo title="So sánh sản phẩm" description="So sánh chi tiết thông số, giá và đánh giá giữa các sản phẩm." noindex />
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900">So Sánh Sản Phẩm</h1>
          <p className="text-xs text-slate-500 mt-1">Đặt các sản phẩm cạnh nhau để chọn lựa dễ dàng hơn</p>
        </div>
        {products.length > 1 && (
          <div className="flex items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
              <input type="checkbox" checked={onlyDiff} onChange={(e) => setOnlyDiff(e.target.checked)} className="w-4 h-4" />
              Chỉ hiện điểm khác nhau
            </label>
            <button onClick={clear} className="text-rose-600 font-bold hover:underline">
              Xóa tất cả
            </button>
          </div>
        )}
      </div>

      {items.length < 2 && !isLoading ? (
        <div className="p-10 text-center bg-white rounded-3xl border border-slate-200 space-y-3">
          <p className="text-sm text-slate-600">Hãy chọn ít nhất 2 sản phẩm cùng danh mục để so sánh.</p>
          <Link to="/san-pham" className="inline-block px-6 py-3 rounded-full bg-slate-900 text-white text-xs font-bold">
            Chọn sản phẩm
          </Link>
        </div>
      ) : isLoading ? (
        <div className="p-10 text-center text-xs text-slate-400">Đang tải...</div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-x-auto">
          <table className="w-full text-xs min-w-[640px]">
            <thead>
              <tr>
                <th className="p-4 w-40 text-left align-bottom text-slate-400 font-semibold">Sản phẩm</th>
                {products.map((p) => (
                  <th key={p.id} className="p-4 align-top text-left font-normal">
                    <div className="relative space-y-2">
                      <button
                        onClick={() => remove(p.id)}
                        className="absolute -top-1 -right-1 p-1 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        aria-label={`Bỏ ${p.name}`}
                      >
                        <X className="w-4 h-4" />
                      </button>
                      <Link to={`/san-pham/${p.slug}`} className="block">
                        <img src={p.thumbnail} alt={p.name} className="w-28 h-28 object-contain mx-auto" />
                        <p className="mt-2 font-bold text-slate-900 line-clamp-2 hover:text-indigo-600">{p.name}</p>
                      </Link>
                      <button
                        disabled={p.stock <= 0}
                        onClick={() => {
                          addItem(p, p.variants?.[0], 1)
                          showToast(`Đã thêm "${p.name}" vào giỏ hàng`, 'success')
                          openCartDrawer()
                        }}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-900 text-white font-bold hover:bg-slate-800 disabled:opacity-40"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        {p.stock > 0 ? 'Thêm vào giỏ' : 'Hết hàng'}
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleRows.map((row) => (
                <tr key={row.label} className="hover:bg-slate-50/60">
                  <th scope="row" className="p-4 text-left font-semibold text-slate-500 bg-slate-50/50">
                    {row.label}
                  </th>
                  {products.map((p) => (
                    <td key={p.id} className="p-4 text-slate-800">
                      {row.render(p)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
