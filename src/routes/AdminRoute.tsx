import React, { useEffect } from 'react'
import { Navigate, useLocation, Outlet } from 'react-router-dom'
import { useAuthStore, useToastStore } from '@/store'
import { canAccessAdmin } from '@/types'

interface AdminRouteProps {
  children?: React.ReactNode
}

export const AdminRoute: React.FC<AdminRouteProps> = ({ children }) => {
  const { isAuthenticated, role } = useAuthStore()
  const { showToast } = useToastStore()
  const location = useLocation()

  useEffect(() => {
    if (isAuthenticated && !canAccessAdmin(role)) {
      showToast('Tài khoản của bạn không có quyền truy cập khu vực Quản trị viên.', 'warning')
    }
  }, [isAuthenticated, role, showToast])

  if (!isAuthenticated) {
    return <Navigate to="/admin/dang-nhap" state={{ from: location }} replace />
  }

  if (!canAccessAdmin(role)) {
    return <Navigate to="/" replace />
  }

  return children ? <>{children}</> : <Outlet />
}

/** Chặn nhân viên (STAFF) khỏi các trang chỉ dành cho quản trị viên */
export const AdminOnlyRoute: React.FC = () => {
  const { role } = useAuthStore()
  if (role !== 'admin') {
    return (
      <div className="max-w-md mx-auto mt-20 text-center space-y-2">
        <h1 className="text-lg font-black text-slate-900">Không có quyền truy cập</h1>
        <p className="text-xs text-slate-500">Trang này chỉ dành cho Quản trị viên. Vui lòng liên hệ quản trị viên nếu bạn cần quyền.</p>
      </div>
    )
  }
  return <Outlet />
}
