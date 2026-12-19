import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { GitCompareArrows, X } from 'lucide-react'
import { useCompareStore, MAX_COMPARE } from '@/store/useCompareStore'

/** Thanh nổi ở cuối màn hình khi khách đã chọn sản phẩm để so sánh */
export const CompareBar: React.FC = () => {
  const { items, remove, clear } = useCompareStore()
  const location = useLocation()

  if (items.length === 0 || location.pathname === '/so-sanh') return null

  return (
    <div className="fixed bottom-4 inset-x-4 z-40 flex justify-center pointer-events-none">
      <div className="pointer-events-auto bg-slate-900 text-white rounded-2xl shadow-2xl p-3 flex items-center gap-3 max-w-3xl w-full">
        <GitCompareArrows className="w-5 h-5 text-indigo-300 flex-shrink-0 hidden sm:block" />
        <div className="flex gap-2 flex-1 overflow-x-auto">
          {items.map((item) => (
            <div key={item.id} className="relative flex-shrink-0">
              <img src={item.thumbnail} alt={item.name} title={item.name} className="w-12 h-12 rounded-xl object-contain bg-white p-1" />
              <button
                onClick={() => remove(item.id)}
                className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-500 flex items-center justify-center"
                aria-label={`Bỏ ${item.name} khỏi so sánh`}
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
          {Array.from({ length: MAX_COMPARE - items.length }).map((_, i) => (
            <div key={i} className="w-12 h-12 rounded-xl border border-dashed border-slate-600 flex-shrink-0" />
          ))}
        </div>
        <button onClick={clear} className="text-[11px] text-slate-400 hover:text-white px-2">
          Xóa hết
        </button>
        <Link
          to="/so-sanh"
          className={`px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap ${
            items.length >= 2 ? 'bg-indigo-500 hover:bg-indigo-400' : 'bg-slate-700 pointer-events-none opacity-60'
          }`}
          aria-disabled={items.length < 2}
        >
          So sánh ({items.length})
        </Link>
      </div>
    </div>
  )
}
