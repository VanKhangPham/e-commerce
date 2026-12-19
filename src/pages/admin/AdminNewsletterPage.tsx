import React, { useCallback, useEffect, useState } from 'react'
import { Download, Search, Trash2, ChevronLeft, ChevronRight } from 'lucide-react'
import { backofficeService, type NewsletterSubscriber } from '@/services'
import { useAuthStore, useToastStore } from '@/store'
import { formatDate } from '@/utils'

export const AdminNewsletterPage: React.FC = () => {
  const { showToast } = useToastStore()
  const isAdmin = useAuthStore((s) => s.role === 'admin')

  const [items, setItems] = useState<NewsletterSubscriber[]>([])
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [isLoading, setIsLoading] = useState(true)
  const [isExporting, setIsExporting] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 350)
    return () => clearTimeout(t)
  }, [search])

  const load = useCallback(async () => {
    setIsLoading(true)
    try {
      const data = await backofficeService.getSubscribers({ page, search: debounced })
      setItems(data.items)
      setTotal(data.total)
      setTotalPages(data.totalPages)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không tải được danh sách', 'error')
    } finally {
      setIsLoading(false)
    }
  }, [page, debounced, showToast])

  useEffect(() => {
    void load()
  }, [load])

  const handleExport = async () => {
    setIsExporting(true)
    try {
      await backofficeService.exportSubscribers()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Xuất file thất bại', 'error')
    } finally {
      setIsExporting(false)
    }
  }

  const handleDelete = async (sub: NewsletterSubscriber) => {
    if (!window.confirm(`Xóa ${sub.email} khỏi danh sách nhận bản tin?`)) return
    try {
      await backofficeService.deleteSubscriber(sub.id)
      showToast('Đã xóa', 'success')
      void load()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Xóa thất bại', 'error')
    }
  }

  return (
    <div className="space-y-6 max-w-4xl animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Đăng Ký Bản Tin</h1>
          <p className="text-xs text-slate-500 mt-1">{total} email đang nhận bản tin khuyến mãi</p>
        </div>
        <button
          onClick={handleExport}
          disabled={isExporting || total === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-50"
        >
          <Download className="w-4 h-4" />
          {isExporting ? 'Đang xuất...' : 'Xuất CSV'}
        </button>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 relative">
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder="Tìm email..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-7 top-1/2 -translate-y-1/2" />
        </div>

        <table className="w-full text-xs">
          <thead className="bg-slate-50 text-slate-500 text-left">
            <tr>
              <th className="p-3 font-bold">Email</th>
              <th className="p-3 font-bold">Ngày đăng ký</th>
              {isAdmin && <th className="p-3" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={3} className="p-10 text-center text-slate-400">Đang tải...</td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={3} className="p-10 text-center text-slate-400">Chưa có người đăng ký</td>
              </tr>
            ) : (
              items.map((sub) => (
                <tr key={sub.id} className="hover:bg-slate-50">
                  <td className="p-3 font-semibold text-slate-800">{sub.email}</td>
                  <td className="p-3 text-slate-500">{formatDate(sub.createdAt, true)}</td>
                  {isAdmin && (
                    <td className="p-3 text-right">
                      <button
                        onClick={() => handleDelete(sub)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-white"
                        aria-label={`Xóa ${sub.email}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>

        {totalPages > 1 && (
          <div className="p-4 border-t border-slate-100 flex items-center justify-end gap-1.5 text-xs">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40"
              aria-label="Trang trước"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 font-bold">
              {page} / {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40"
              aria-label="Trang sau"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
