import React, { useCallback, useEffect, useState } from 'react'
import { UserPlus, ShieldCheck, X } from 'lucide-react'
import { backofficeService, type StaffMember } from '@/services'
import { useAuthStore, useToastStore } from '@/store'
import { formatDate } from '@/utils'

const ROLE_LABEL: Record<StaffMember['role'], string> = {
  ADMIN: 'Quản trị viên',
  STAFF: 'Nhân viên',
  USER: 'Khách hàng',
}

const PERMISSIONS = [
  ['Xem dashboard, đơn hàng, khách hàng', true, true],
  ['Thêm / sửa sản phẩm, cập nhật đơn hàng & vận đơn', true, true],
  ['Duyệt đánh giá, đọc tin nhắn, viết blog', true, true],
  ['Xóa sản phẩm, danh mục, bài viết, tin nhắn', true, false],
  ['Mã giảm giá, khóa khách hàng', true, false],
  ['Cài đặt cửa hàng, quản lý nhân viên', true, false],
] as const

const inputCls =
  'w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900'

export const AdminStaffPage: React.FC = () => {
  const { showToast } = useToastStore()
  const currentUserId = useAuthStore((s) => s.currentUser?.id)

  const [staff, setStaff] = useState<StaffMember[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'STAFF' as 'ADMIN' | 'STAFF' })
  const [isSaving, setIsSaving] = useState(false)

  const load = useCallback(async () => {
    setIsLoading(true)
    try {
      setStaff(await backofficeService.getStaff())
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không tải được danh sách', 'error')
    } finally {
      setIsLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    void load()
  }, [load])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    try {
      await backofficeService.createStaff(form)
      showToast('Đã tạo tài khoản. Hãy gửi mật khẩu cho nhân viên qua kênh an toàn.', 'success')
      setShowForm(false)
      setForm({ name: '', email: '', password: '', role: 'STAFF' })
      void load()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Tạo tài khoản thất bại', 'error')
    } finally {
      setIsSaving(false)
    }
  }

  const handleRoleChange = async (member: StaffMember, role: StaffMember['role']) => {
    const msg =
      role === 'USER'
        ? `Thu hồi quyền quản trị của ${member.name}? Tài khoản sẽ trở thành khách hàng thường.`
        : `Đổi vai trò của ${member.name} thành ${ROLE_LABEL[role]}?`
    if (!window.confirm(msg)) return
    try {
      await backofficeService.changeRole(member.id, role)
      showToast('Đã cập nhật vai trò. Người dùng cần đăng nhập lại.', 'success')
      void load()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Cập nhật thất bại', 'error')
    }
  }

  return (
    <div className="space-y-6 max-w-5xl animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Nhân Viên & Phân Quyền</h1>
          <p className="text-xs text-slate-500 mt-1">Tài khoản có quyền truy cập trang quản trị</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
        >
          <UserPlus className="w-4 h-4" />
          Thêm nhân viên
        </button>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 text-slate-500 text-left">
            <tr>
              <th className="p-3 font-bold">Họ tên</th>
              <th className="p-3 font-bold">Email</th>
              <th className="p-3 font-bold">Ngày tạo</th>
              <th className="p-3 font-bold">Vai trò</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr><td colSpan={4} className="p-10 text-center text-slate-400">Đang tải...</td></tr>
            ) : (
              staff.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50">
                  <td className="p-3 font-bold text-slate-900">
                    {m.name} {m.id === currentUserId && <span className="text-[10px] text-indigo-600">(Bạn)</span>}
                    {m.isBlocked && <span className="ml-1 text-[10px] text-rose-600">(Đã khóa)</span>}
                  </td>
                  <td className="p-3 text-slate-600">{m.email}</td>
                  <td className="p-3 text-slate-500">{formatDate(m.createdAt)}</td>
                  <td className="p-3">
                    <select
                      value={m.role}
                      disabled={m.id === currentUserId}
                      onChange={(e) => handleRoleChange(m, e.target.value as StaffMember['role'])}
                      className="py-1.5 px-2.5 rounded-xl border border-slate-200 font-bold bg-white disabled:opacity-60"
                      aria-label={`Vai trò của ${m.name}`}
                    >
                      <option value="ADMIN">Quản trị viên</option>
                      <option value="STAFF">Nhân viên</option>
                      <option value="USER">Thu hồi quyền (Khách hàng)</option>
                    </select>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 space-y-3">
        <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
          <ShieldCheck className="w-5 h-5 text-indigo-600" />
          Bảng phân quyền
        </div>
        <table className="w-full text-xs">
          <thead className="text-slate-500 text-left">
            <tr>
              <th className="py-2 font-bold">Chức năng</th>
              <th className="py-2 font-bold text-center w-32">Quản trị viên</th>
              <th className="py-2 font-bold text-center w-32">Nhân viên</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {PERMISSIONS.map(([label, admin, staffOk]) => (
              <tr key={label}>
                <td className="py-2 text-slate-700">{label}</td>
                <td className="py-2 text-center">{admin ? '✓' : '—'}</td>
                <td className="py-2 text-center">{staffOk ? '✓' : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div onClick={() => setShowForm(false)} className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" />
          <form onSubmit={handleCreate} className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 space-y-4 z-10 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">Thêm tài khoản quản trị</h3>
              <button type="button" onClick={() => setShowForm(false)} className="p-1.5 text-slate-400" aria-label="Đóng">
                <X className="w-5 h-5" />
              </button>
            </div>
            <label className="block space-y-1">
              <span className="font-bold text-slate-700">Họ tên *</span>
              <input required minLength={2} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
            </label>
            <label className="block space-y-1">
              <span className="font-bold text-slate-700">Email *</span>
              <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} />
            </label>
            <label className="block space-y-1">
              <span className="font-bold text-slate-700">Mật khẩu tạm thời * (tối thiểu 8 ký tự)</span>
              <input required minLength={8} type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className={inputCls} />
            </label>
            <label className="block space-y-1">
              <span className="font-bold text-slate-700">Vai trò</span>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as 'ADMIN' | 'STAFF' })} className={inputCls}>
                <option value="STAFF">Nhân viên</option>
                <option value="ADMIN">Quản trị viên</option>
              </select>
            </label>
            <p className="text-[11px] text-slate-500">
              Người đó đã có tài khoản khách hàng? Không cần tạo mới: vào Quản lý khách hàng, mở hồ sơ và chọn "Cấp quyền nhân viên".
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2.5 rounded-xl border border-slate-200 font-bold">
                Hủy
              </button>
              <button type="submit" disabled={isSaving} className="px-6 py-2.5 rounded-xl bg-slate-900 text-white font-bold disabled:opacity-50">
                {isSaving ? 'Đang tạo...' : 'Tạo tài khoản'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
