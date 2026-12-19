import React, { useState, useEffect, Suspense } from 'react'
import { Outlet, useLocation, Link } from 'react-router-dom'
import { LayoutDashboard } from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { CartDrawer } from '@/components/layout/CartDrawer'
import { MobileMenu } from '@/components/layout/MobileMenu'
import { ToastContainer } from '@/components/feedback/ToastContainer'
import { useAuthStore, useCartStore } from '@/store'
import { contentService } from '@/services'
import { CompareBar } from '@/components/product/CompareBar'
import { canAccessAdmin } from '@/types'

export const MainLayout: React.FC = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const location = useLocation()
  const { role } = useAuthStore()

  // Đồng bộ phí ship / ngưỡng freeship từ Cài đặt cửa hàng
  const setShippingConfig = useCartStore((s) => s.setShippingConfig)
  useEffect(() => {
    contentService
      .getStoreSettings()
      .then((st) => setShippingConfig({ standardFee: st.standardShippingFee, freeThreshold: st.freeShippingThreshold }))
      .catch(() => {
        /* giữ giá trị mặc định */
      })
  }, [setShippingConfig])

  // Scroll to top on route changes
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [location.pathname])

  return (
    <div className="min-h-screen flex flex-col bg-[#FBFBFC] text-slate-800 font-sans">
      {/* Admin Quick Return Bar if Admin is browsing Storefront */}
      {canAccessAdmin(role) && (
        <div className="bg-slate-950 text-slate-200 text-xs px-4 py-2 border-b border-indigo-900/60 flex items-center justify-between sticky top-0 z-50">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-slate-300">
              Đang xem cửa hàng với tư cách <strong className="text-white">Quản Trị Viên (Admin)</strong>
            </span>
          </div>
          <Link
            to="/admin/dashboard"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[11px] transition-all shadow-xs"
          >
            <LayoutDashboard className="w-3.5 h-3.5" />
            <span>Vào Bảng Điều Khiển Admin &rarr;</span>
          </Link>
        </div>
      )}

      {/* Header */}
      <Header onOpenMobileMenu={() => setIsMobileMenuOpen(true)} />

      {/* Main Page Outlet */}
      <main className="flex-1 flex flex-col">
        <Suspense fallback={<div className="min-h-[50vh] flex items-center justify-center" role="status" aria-label="Đang tải trang"><div className="w-8 h-8 border-[3px] border-slate-200 border-t-slate-900 rounded-full animate-spin" /></div>}>
          <Outlet />
        </Suspense>
      </main>

      {/* Footer */}
      <Footer />

      {/* Slide-in Cart Drawer */}
      <CartDrawer />
      <CompareBar />

      {/* Mobile Drawer Menu */}
      <MobileMenu
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
      />

      {/* Global Notification Toast Container */}
      <ToastContainer />
    </div>
  )
}
