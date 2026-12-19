import React, { useCallback, useEffect, useState } from 'react'
import { Mail, MailOpen, Trash2, Search, ChevronLeft, ChevronRight, Reply, X } from 'lucide-react'
import { backofficeService, type ContactMessage } from '@/services'
import { useAuthStore, useToastStore } from '@/store'
import { formatDate } from '@/utils'

export const AdminContactsPage: React.FC = () => {
  const { showToast } = useToastStore()
  const isAdmin = useAuthStore((s) => s.role === 'admin')

  const [items, setItems] = useState<ContactMessage[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [status, setStatus] = useState<'all' | 'unread' | 'read'>('all')
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [isLoading, setIsLoading] = useState(true)
  const [selected, setSelected] = useState<ContactMessage | null>(null)

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 350)
    return () => clearTimeout(t)
  }, [search])

  const load = useCallback(async () => {
    setIsLoading(true)
    try {
      const data = await backofficeService.getContacts({ page, status, search: debouncedSearch })
      setItems(data.items)
      setUnreadCount(data.unreadCount)
      setTotalPages(data.totalPages)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không tải được tin nhắn', 'error')
    } finally {
      setIsLoading(false)
    }
  }, [page, status, debouncedSearch, showToast])

  useEffect(() => {
    void load()
  }, [load])

  const toggleRead = async (msg: ContactMessage, isRead = !msg.isRead) => {
    try {
      await backofficeService.setContactRead(msg.id, isRead)
      setItems((prev) => prev.map((m) => (m.id === msg.id ? { ...m, isRead } : m)))
      setUnreadCount((c) => c + (isRead ? -1 : 1))
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Thao tác thất bại', 'error')
    }
  }

  const openMessage = (msg: ContactMessage) => {
    setSelected(msg)
    if (!msg.isRead) void toggleRead(msg, true)
  }

  const handleDelete = async (msg: ContactMessage) => {
    if (!window.confirm(`Xóa tin nhắn của ${msg.name}?`)) return
    try {
      await backofficeService.deleteContact(msg.id)
      showToast('Đã xóa tin nhắn', 'success')
      setSelected(null)
      void load()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Xóa thất bại', 'error')
    }
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Tin Nhắn Liên Hệ</h1>
          <p className="text-xs text-slate-500 mt-1">
            {unreadCount > 0 ? `${unreadCount} tin nhắn chưa đọc` : 'Đã đọc hết tin nhắn'}
          </p>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Tìm theo tên, email, chủ đề..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          </div>
          <div className="flex gap-1.5">
            {(['all', 'unread', 'read'] as const).map((s) => (
              <button
                key={s}
                onClick={() => {
                  setStatus(s)
                  setPage(1)
                }}
                className={`px-3 py-2 rounded-xl text-xs font-bold ${
                  status === s ? 'bg-slate-900 text-white' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {s === 'all' ? 'Tất cả' : s === 'unread' ? 'Chưa đọc' : 'Đã đọc'}
              </button>
            ))}
          </div>
        </div>

        <ul className="divide-y divide-slate-100">
          {isLoading ? (
            <li className="p-10 text-center text-xs text-slate-400">Đang tải...</li>
          ) : items.length === 0 ? (
            <li className="p-10 text-center text-xs text-slate-400">Không có tin nhắn nào</li>
          ) : (
            items.map((msg) => (
              <li key={msg.id} className={`flex items-start gap-3 p-4 hover:bg-slate-50 ${msg.isRead ? '' : 'bg-indigo-50/30'}`}>
                <button onClick={() => openMessage(msg)} className="flex-1 min-w-0 text-left">
                  <div className="flex items-center gap-2">
                    {msg.isRead ? (
                      <MailOpen className="w-4 h-4 text-slate-300 flex-shrink-0" />
                    ) : (
                      <Mail className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                    )}
                    <span className={`text-xs truncate ${msg.isRead ? 'text-slate-700' : 'font-bold text-slate-900'}`}>
                      {msg.name}
                    </span>
                    <span className="text-[11px] text-slate-400 truncate">&lt;{msg.email}&gt;</span>
                    <span className="ml-auto text-[10px] text-slate-400 whitespace-nowrap">{formatDate(msg.createdAt, true)}</span>
                  </div>
                  <p className={`text-xs mt-1 truncate ${msg.isRead ? 'text-slate-600' : 'font-semibold text-slate-800'}`}>
                    {msg.subject}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">{msg.message}</p>
                </button>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => toggleRead(msg)}
                    title={msg.isRead ? 'Đánh dấu chưa đọc' : 'Đánh dấu đã đọc'}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-white"
                  >
                    {msg.isRead ? <Mail className="w-4 h-4" /> : <MailOpen className="w-4 h-4" />}
                  </button>
                  {isAdmin && (
                    <button
                      onClick={() => handleDelete(msg)}
                      title="Xóa"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-white"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </li>
            ))
          )}
        </ul>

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

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div onClick={() => setSelected(null)} className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" />
          <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl p-6 space-y-4 z-10">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-slate-900">{selected.subject}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selected.name} · {selected.email}
                  {selected.phone ? ` · ${selected.phone}` : ''}
                </p>
                <p className="text-[11px] text-slate-400">{formatDate(selected.createdAt, true)}</p>
              </div>
              <button onClick={() => setSelected(null)} className="p-1.5 text-slate-400 hover:text-slate-700" aria-label="Đóng">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-700 whitespace-pre-line bg-slate-50 rounded-2xl p-4 border border-slate-100">
              {selected.message}
            </p>
            <div className="flex justify-end gap-2">
              {isAdmin && (
                <button
                  onClick={() => handleDelete(selected)}
                  className="px-4 py-2 rounded-xl border border-rose-200 text-rose-600 text-xs font-bold hover:bg-rose-50"
                >
                  Xóa
                </button>
              )}
              <a
                href={`mailto:${selected.email}?subject=${encodeURIComponent('Re: ' + selected.subject)}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
              >
                <Reply className="w-4 h-4" />
                Trả lời qua email
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
