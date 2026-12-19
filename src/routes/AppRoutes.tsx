import React, { Suspense, lazy } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'

// Layouts (tải ngay vì dùng cho mọi trang)
import { MainLayout } from '@/layouts/MainLayout'
import { AdminLayout } from '@/layouts/AdminLayout'

// Route Guards
import { ProtectedRoute } from './ProtectedRoute'
import { AdminRoute, AdminOnlyRoute } from './AdminRoute'

/**
 * Tách mỗi trang thành một chunk riêng (code-splitting) để giảm dung lượng tải lần đầu.
 * Các trang đang dùng named export nên cần map sang default export cho React.lazy.
 */
function lazyPage<K extends string>(
  loader: () => Promise<Record<K, React.ComponentType>>,
  name: K
) {
  return lazy(() => loader().then((m) => ({ default: m[name] })))
}

const PageFallback: React.FC = () => (
  <div className="min-h-[60vh] flex items-center justify-center" role="status" aria-label="Đang tải trang">
    <div className="w-8 h-8 border-[3px] border-slate-200 border-t-slate-900 rounded-full animate-spin" />
  </div>
)

const HomePage = lazyPage(() => import('@/pages/customer/HomePage'), 'HomePage')
const ProductListPage = lazyPage(() => import('@/pages/customer/ProductListPage'), 'ProductListPage')
const ProductDetailPage = lazyPage(() => import('@/pages/customer/ProductDetailPage'), 'ProductDetailPage')
const SearchPage = lazyPage(() => import('@/pages/customer/SearchPage'), 'SearchPage')
const CartPage = lazyPage(() => import('@/pages/customer/CartPage'), 'CartPage')
const CheckoutPage = lazyPage(() => import('@/pages/customer/CheckoutPage'), 'CheckoutPage')
const OrderSuccessPage = lazyPage(() => import('@/pages/customer/OrderSuccessPage'), 'OrderSuccessPage')
const WishlistPage = lazyPage(() => import('@/pages/customer/WishlistPage'), 'WishlistPage')
const AccountDashboard = lazyPage(() => import('@/pages/customer/account/AccountDashboard'), 'AccountDashboard')
const AboutPage = lazyPage(() => import('@/pages/customer/static/AboutPage'), 'AboutPage')
const ContactPage = lazyPage(() => import('@/pages/customer/static/ContactPage'), 'ContactPage')
const BlogPage = lazyPage(() => import('@/pages/customer/static/BlogPage'), 'BlogPage')
const BlogDetailPage = lazyPage(() => import('@/pages/customer/static/BlogDetailPage'), 'BlogDetailPage')
const FaqPage = lazyPage(() => import('@/pages/customer/static/FaqPage'), 'FaqPage')
const PolicyPage = lazyPage(() => import('@/pages/customer/static/PolicyPage'), 'PolicyPage')
const NotFoundPage = lazyPage(() => import('@/pages/customer/NotFoundPage'), 'NotFoundPage')
const LoginPage = lazyPage(() => import('@/pages/auth/LoginPage'), 'LoginPage')
const RegisterPage = lazyPage(() => import('@/pages/auth/RegisterPage'), 'RegisterPage')
const ForgotPasswordPage = lazyPage(() => import('@/pages/auth/ForgotPasswordPage'), 'ForgotPasswordPage')
const AdminLoginPage = lazyPage(() => import('@/pages/admin/AdminLoginPage'), 'AdminLoginPage')
const AdminDashboardPage = lazyPage(() => import('@/pages/admin/AdminDashboardPage'), 'AdminDashboardPage')
const AdminProductsPage = lazyPage(() => import('@/pages/admin/AdminProductsPage'), 'AdminProductsPage')
const AdminCategoriesPage = lazyPage(() => import('@/pages/admin/AdminCategoriesPage'), 'AdminCategoriesPage')
const AdminOrdersPage = lazyPage(() => import('@/pages/admin/AdminOrdersPage'), 'AdminOrdersPage')
const AdminCustomersPage = lazyPage(() => import('@/pages/admin/AdminCustomersPage'), 'AdminCustomersPage')
const AdminCouponsPage = lazyPage(() => import('@/pages/admin/AdminCouponsPage'), 'AdminCouponsPage')
const AdminReviewsPage = lazyPage(() => import('@/pages/admin/AdminReviewsPage'), 'AdminReviewsPage')
const AdminSettingsPage = lazyPage(() => import('@/pages/admin/AdminSettingsPage'), 'AdminSettingsPage')
const AdminContactsPage = lazyPage(() => import('@/pages/admin/AdminContactsPage'), 'AdminContactsPage')
const AdminNewsletterPage = lazyPage(() => import('@/pages/admin/AdminNewsletterPage'), 'AdminNewsletterPage')
const AdminBlogPage = lazyPage(() => import('@/pages/admin/AdminBlogPage'), 'AdminBlogPage')
const AdminStaffPage = lazyPage(() => import('@/pages/admin/AdminStaffPage'), 'AdminStaffPage')
const VerifyEmailPage = lazyPage(() => import('@/pages/auth/VerifyEmailPage'), 'VerifyEmailPage')
const ComparePage = lazyPage(() => import('@/pages/customer/ComparePage'), 'ComparePage')
const PaymentResultPage = lazyPage(() => import('@/pages/customer/PaymentResultPage'), 'PaymentResultPage')
const ResetPasswordPage = lazyPage(() => import('@/pages/auth/ResetPasswordPage'), 'ResetPasswordPage')

export const AppRoutes: React.FC = () => {
  return (
    <Suspense fallback={<PageFallback />}>
    <Routes>
      {/* Customer Routes in MainLayout */}
      <Route element={<MainLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/san-pham" element={<ProductListPage />} />
        <Route path="/san-pham/:slug" element={<ProductDetailPage />} />
        <Route path="/danh-muc/:slug" element={<ProductListPage />} />
        <Route path="/tim-kiem" element={<SearchPage />} />
        <Route path="/gio-hang" element={<CartPage />} />
        <Route path="/yeu-thich" element={<WishlistPage />} />
        <Route path="/gioi-thieu" element={<AboutPage />} />
        <Route path="/lien-he" element={<ContactPage />} />
        <Route path="/tin-tuc" element={<BlogPage />} />
        <Route path="/tin-tuc/:slug" element={<BlogDetailPage />} />
        <Route path="/faq" element={<FaqPage />} />
        <Route path="/chinh-sach/:type" element={<PolicyPage />} />
        <Route path="/so-sanh" element={<ComparePage />} />
        <Route path="/xac-thuc-email" element={<VerifyEmailPage />} />
        <Route path="/thanh-toan/ket-qua" element={<PaymentResultPage />} />

        {/* Customer Protected Routes */}
        <Route element={<ProtectedRoute />}>
          <Route path="/thanh-toan" element={<CheckoutPage />} />
          <Route path="/thanh-toan/thanh-cong" element={<OrderSuccessPage />} />
          <Route path="/tai-khoan" element={<AccountDashboard />} />
          <Route path="/tai-khoan/*" element={<AccountDashboard />} />
        </Route>

        {/* 404 Route within MainLayout */}
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* Auth Standalone Routes */}
      <Route path="/dang-nhap" element={<LoginPage />} />
      <Route path="/dang-ky" element={<RegisterPage />} />
      <Route path="/quen-mat-khau" element={<ForgotPasswordPage />} />
      <Route path="/dat-lai-mat-khau" element={<ResetPasswordPage />} />

      {/* Admin Auth Route */}
      <Route path="/admin/dang-nhap" element={<AdminLoginPage />} />

      {/* Admin Panel Protected Routes */}
      <Route element={<AdminRoute />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
          <Route path="/admin/san-pham" element={<AdminProductsPage />} />
          <Route path="/admin/danh-muc" element={<AdminCategoriesPage />} />
          <Route path="/admin/don-hang" element={<AdminOrdersPage />} />
          <Route path="/admin/khach-hang" element={<AdminCustomersPage />} />
          <Route path="/admin/danh-gia" element={<AdminReviewsPage />} />
          <Route path="/admin/lien-he" element={<AdminContactsPage />} />
          <Route path="/admin/ban-tin" element={<AdminNewsletterPage />} />
          <Route path="/admin/bai-viet" element={<AdminBlogPage />} />
          <Route element={<AdminOnlyRoute />}>
            <Route path="/admin/ma-giam-gia" element={<AdminCouponsPage />} />
            <Route path="/admin/nhan-vien" element={<AdminStaffPage />} />
            <Route path="/admin/cai-dat" element={<AdminSettingsPage />} />
          </Route>
        </Route>
      </Route>
    </Routes>
    </Suspense>
  )
}
