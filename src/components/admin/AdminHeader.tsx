import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, Link, useNavigate } from 'react-router-dom'
import { Menu, Bell, Globe, ChevronRight, ShoppingBag, Star, Mail, PackageX } from 'lucide-react'
import { useAuthStore } from '@/store'
import { backofficeService, type AdminNotification } from '@/services'

const POLL_INTERVAL_MS = 60_000

const kindIcon: Record<AdminNotification['kind'], { icon: React.ElementType; cls: string }> = {
  order: { icon: ShoppingBag, cls: 'bg-indigo-50 text-indigo-600' },
  review: { icon: Star, cls: 'bg-amber-50 text-amber-600' },
  contact: { icon: Mail, cls: 'bg-sky-50 text-sky-600' },
  low_stock: { icon: PackageX, cls: 'bg-rose-50 text-rose-600' },
}

function timeAgo(iso: string) {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime())
  const m = Math.floor(diff / 60000)
  if (m < 1) return 'Vừa xong'
  if (m < 60) return `${m} phút trước`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} giờ trước`
  return `${Math.floor(h / 24)} ngày trước`
}

interface AdminHeaderProps {
  onToggleSidebar: () => void
}

const sectionTitleMap: Record<string, string> = {
  '/admin/dashboard': 'Bảng Điều Khiển Tổng Quan',
  '/admin/san-pham': 'Quản Lý Danh Sách Sản Phẩm',
  '/admin/danh-muc': 'Quản Lý Danh Mục Ngành Hàng',
  '/admin/don-hang': 'Quản Lý Đơn Hàng & Vận Chuyển',
  '/admin/khach-hang': 'Quản Lý Hồ Sơ Khách Hàng',
  '/admin/ma-giam-gia': 'Quản Lý Mã Giảm Giá & Ưu Đãi',
  '/admin/danh-gia': 'Kiểm Duyệt Bình Luận & Đánh Giá',
  '/admin/cai-dat': 'Cài Đặt Cửa Hàng & Cấu Hình Hệ Thống',
  '/admin/lien-he': 'Tin Nhắn Liên Hệ Từ Khách Hàng',
  '/admin/ban-tin': 'Danh Sách Đăng Ký Bản Tin',
  '/admin/bai-viet': 'Quản Lý Bài Viết & Tin Tức',
  '/admin/nhan-vien': 'Nhân Viên & Phân Quyền',
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({ onToggleSidebar }) => {
  const location = useLocation()
  const { currentUser } = useAuthStore()
  const navigate = useNavigate()
  const [showNotifications, setShowNotifications] = useState(false)
  const [notifications, setNotifications] = useState<AdminNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const panelRef = useRef<HTMLDivElement>(null)

  const loadNotifications = useCallback(async () => {
    try {
      const data = await backofficeService.getNotifications()
      setNotifications(data.items)
      setUnreadCount(data.unreadCount)
    } catch {
      // Bỏ qua lỗi mạng tạm thời, lần poll sau sẽ thử lại
    }
  }, [])

  // Tải ngay và cập nhật định kỳ; dừng khi tab bị ẩn để tiết kiệm request
  useEffect(() => {
    void loadNotifications()
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void loadNotifications()
    }, POLL_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [loadNotifications])

  // Đóng panel khi bấm ra ngoài
  useEffect(() => {
    if (!showNotifications) return
    const onClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) setShowNotifications(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [showNotifications])

  const handleMarkAllRead = async () => {
    try {
      await backofficeService.markAllNotificationsRead()
      setUnreadCount(0)
      setNotifications((prev) => prev.map((n) => ({ ...n, isUnread: false })))
    } catch {
      // ignore
    }
  }

  const currentTitle =
    sectionTitleMap[location.pathname] || 'Trang Quản Trị Hệ Thống NOVA'

  return (
    <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between shadow-xs">
      {/* Left: Mobile Toggle & Title */}
      <div className="flex items-center gap-3">
          
        <div className="flex items-center gap-2 text-xs">
          <span className="hidden sm:inline font-semibold text-slate-400">Admin</span>
          <ChevronRight className="hidden sm:inline w-3 h-3 text-slate-300" />
          <h1 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
            {currentTitle}
          </h1>
        </div>
      </div>

      {/* Right: Quick actions */}
      <div className="flex items-center gap-2 sm:gap-4">
        {/* Quick link to storefront */}
        <Link
          to="/"
          target="_blank"
          rel="noopener noreferrer"
          className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600 hover:bg-slate-50 rounded-lg border border-slate-200 transition-colors"
          title="Mở website bán hàng trong tab mới"
        >
          <Globe className="w-3.5 h-3.5" />
          <span>Vào Cửa Hàng</span>
        </Link>

        {/* Notifications */}
        <div className="relative" ref={panelRef}>
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            aria-label={unreadCount > 0 ? `Thông báo (${unreadCount} chưa đọc)` : 'Thông báo'}
            aria-expanded={showNotifications}
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-xl border border-slate-100 p-3 z-50 animate-in fade-in duration-150">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <span className="text-xs font-bold text-slate-900">Thông báo</span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="text-[10px] text-indigo-600 font-semibold hover:underline"
                  >
                    Đánh dấu đã đọc tất cả
                  </button>
                )}
              </div>
              <div className="divide-y divide-slate-50 py-1 text-xs max-h-96 overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="py-6 text-center text-slate-400">Không có thông báo nào</p>
                ) : (
                  notifications.map((n) => {
                    const { icon: Icon, cls } = kindIcon[n.kind]
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setShowNotifications(false)
                          navigate(n.link)
                        }}
                        className={`w-full text-left py-2.5 px-1.5 flex gap-2.5 rounded-lg hover:bg-slate-50 ${n.isUnread ? '' : 'opacity-60'}`}
                      >
                        <span className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${cls}`}>
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className="flex items-center gap-1.5">
                            <span className="font-semibold text-slate-800 truncate">{n.title}</span>
                            {n.isUnread && <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 flex-shrink-0" />}
                          </span>
                          <span className="block text-[11px] text-slate-500 truncate">{n.description}</span>
                          <span className="text-[10px] text-slate-400">{timeAgo(n.createdAt)}</span>
                        </span>
                      </button>
                    )
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* User preview */}
        <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
          <img
            src={
              currentUser?.avatar ||
              'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?q=80&w=200&auto=format&fit=crop'
            }
            alt={currentUser?.name || 'Admin'}
            className="w-8 h-8 rounded-full object-cover ring-2 ring-indigo-600/20"
          />
          <div className="hidden md:flex flex-col text-left">
            <span className="text-xs font-bold text-slate-800 leading-tight">
              {currentUser?.name || 'Quản trị viên'}
            </span>
            <span className="text-[10px] text-slate-400 font-semibold">
              {currentUser?.role === 'staff' ? 'Nhân viên' : 'Quản trị viên'}
            </span>
            <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Đang trực tuyến
            </span>
          </div>
        </div>
      </div>
    </header>
  )
}
