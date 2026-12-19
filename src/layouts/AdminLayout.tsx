import React, { useState, useEffect, Suspense } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { AdminSidebar } from '@/components/admin/AdminSidebar'
import { AdminHeader } from '@/components/admin/AdminHeader'
import { ToastContainer } from '@/components/feedback/ToastContainer'
import { Seo } from '@/components/seo/Seo'

export const AdminLayout: React.FC = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const location = useLocation()

  // Auto scroll to top on section change
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [location.pathname])

  return (
    // <div className="min-h-screen bg-slate-100/70 text-slate-800 flex font-sans">
    <div className="min-h-screen bg-slate-100/70 text-slate-800 flex font-sans">
      <Seo title="Quản trị" noindex />
      {/* Sidebar for Desktop & Mobile */}
      <AdminSidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Top Header */}
        <AdminHeader onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)} />

        {/* Dynamic Outlet Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Suspense fallback={<div className="min-h-[50vh] flex items-center justify-center" role="status" aria-label="Đang tải trang"><div className="w-8 h-8 border-[3px] border-slate-200 border-t-slate-900 rounded-full animate-spin" /></div>}>
            <Outlet />
          </Suspense>
        </main>
      </div>

      {/* Global Notifications */}
      <ToastContainer />
    </div>
  )
}
