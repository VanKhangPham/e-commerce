import React, { useState, useEffect } from 'react'
import {
  Store,
  Truck,
  Bell,
  Save,
  Landmark,
} from 'lucide-react'
import { useToastStore } from '@/store'
import { adminService, contentService } from '@/services'

interface StoreSettings {
  storeName: string
  hotline: string
  email: string
  address: string
  slogan: string
  standardShippingFee: number
  freeShippingThreshold: number
  enableCOD: boolean
  enableBanking: boolean
  enableMoMo: boolean
  enableVNPay: boolean
  notifyOrderEmail: boolean
  notifyLowStock: boolean
  notifyAdminTelegram: boolean
  lowStockThreshold: number
  bankBin: string
  bankName: string
  bankAccountNumber: string
  bankAccountName: string
}

/** Mã BIN theo chuẩn NAPAS dùng cho VietQR */
const VN_BANKS: { bin: string; name: string }[] = [
  { bin: '970436', name: 'Vietcombank' },
  { bin: '970415', name: 'VietinBank' },
  { bin: '970418', name: 'BIDV' },
  { bin: '970405', name: 'Agribank' },
  { bin: '970407', name: 'Techcombank' },
  { bin: '970422', name: 'MB Bank' },
  { bin: '970416', name: 'ACB' },
  { bin: '970432', name: 'VPBank' },
  { bin: '970423', name: 'TPBank' },
  { bin: '970403', name: 'Sacombank' },
  { bin: '970441', name: 'VIB' },
  { bin: '970437', name: 'HDBank' },
  { bin: '970443', name: 'SHB' },
  { bin: '970448', name: 'OCB' },
  { bin: '970426', name: 'MSB' },
  { bin: '970440', name: 'SeABank' },
  { bin: '970431', name: 'Eximbank' },
  { bin: '970449', name: 'LPBank' },
]

const defaultSettings: StoreSettings = {
  storeName: 'NOVA Commerce - Thế Giới Công Nghệ Đỉnh Cao',
  hotline: '1900 8899 (Miễn cước)',
  email: 'hotro@nova.vn',
  address: 'Số 123 Đường Lê Lợi, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh',
  slogan: 'Công nghệ tiên phong - Trải nghiệm hoàn mỹ',
  standardShippingFee: 30000,
  freeShippingThreshold: 2000000,
  enableCOD: true,
  enableBanking: true,
  enableMoMo: true,
  enableVNPay: true,
  notifyOrderEmail: true,
  notifyLowStock: true,
  notifyAdminTelegram: false,
  lowStockThreshold: 5,
  bankBin: '',
  bankName: '',
  bankAccountNumber: '',
  bankAccountName: '',
}

/** Chuẩn hoá dữ liệu từ API (null -> '') để dùng cho input có kiểm soát */
function normalize(data: Partial<Record<keyof StoreSettings, unknown>>): Partial<StoreSettings> {
  const out: Record<string, unknown> = { ...data }
  for (const key of ['slogan', 'bankBin', 'bankName', 'bankAccountNumber', 'bankAccountName'] as const) {
    out[key] = (data[key] as string | null | undefined) ?? ''
  }
  return out as Partial<StoreSettings>
}

export const AdminSettingsPage: React.FC = () => {
  const { showToast } = useToastStore()

  const [settings, setSettings] = useState<StoreSettings>(defaultSettings)
  const [isSaving, setIsSaving] = useState(false)
  // Chỉ cho lưu khi đã tải được cấu hình thật, tránh ghi đè DB bằng giá trị mặc định
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const data = await adminService.getSettings()
        if (data) {
          setSettings((prev) => ({ ...prev, ...normalize(data) }))
        }
        setLoadState('ready')
      } catch (err) {
        console.error('Failed to load settings:', err)
        setLoadState('error')
        showToast('Không tải được cấu hình cửa hàng. Vui lòng tải lại trang.', 'error')
      }
    }
    loadSettings()
  }, [showToast])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    try {
      if (loadState !== 'ready') return
      const saved = await adminService.updateSettings({
        ...settings,
        bankBin: settings.bankBin.trim() || null,
        bankName: settings.bankName.trim() || null,
        bankAccountNumber: settings.bankAccountNumber.replace(/\s/g, '') || null,
        bankAccountName: settings.bankAccountName.trim().toUpperCase() || null,
      })
      if (saved) setSettings((prev) => ({ ...prev, ...normalize(saved) }))
      contentService.invalidateStoreSettings()
      showToast('Đã lưu cấu hình hệ thống thành công!', 'success')
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Không thể lưu cấu hình hệ thống, vui lòng thử lại',
        'error'
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="space-y-6 max-w-4xl animate-in fade-in duration-200">
      {/* Title */}
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">
          Cài Đặt Hệ Thống & Cửa Hàng
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Cấu hình thông tin thương hiệu, biểu phí vận chuyển và cơ chế thông báo tự động
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6 text-xs">
        {/* Section 1: Store Information */}
        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100 font-bold text-slate-900 text-sm">
            <Store className="w-5 h-5 text-indigo-600" />
            <span>Thông Tin Thương Hiệu Cửa Hàng</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2 space-y-1">
              <label className="font-bold text-slate-700 block">Tên hiển thị cửa hàng *</label>
              <input
                type="text"
                value={settings.storeName}
                onChange={(e) => setSettings({ ...settings, storeName: e.target.value })}
                required
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 font-bold text-slate-900"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">Hotline chăm sóc khách hàng *</label>
              <input
                type="text"
                value={settings.hotline}
                onChange={(e) => setSettings({ ...settings, hotline: e.target.value })}
                required
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">Email tiếp nhận hỗ trợ *</label>
              <input
                type="email"
                value={settings.email}
                onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                required
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label className="font-bold text-slate-700 block">Địa chỉ văn phòng / Trụ sở chính *</label>
              <input
                type="text"
                value={settings.address}
                onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                required
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label className="font-bold text-slate-700 block">Khẩu hiệu / Slogan</label>
              <input
                type="text"
                value={settings.slogan}
                onChange={(e) => setSettings({ ...settings, slogan: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 italic"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Shipping & Payment Settings */}
        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100 font-bold text-slate-900 text-sm">
            <Truck className="w-5 h-5 text-indigo-600" />
            <span>Biểu Phí Vận Chuyển & Thanh Toán</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">Phí giao hàng tiêu chuẩn (VNĐ) *</label>
              <input
                type="number"
                value={settings.standardShippingFee}
                onChange={(e) =>
                  setSettings({ ...settings, standardShippingFee: Number(e.target.value) })
                }
                min={0}
                step={5000}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 font-bold"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">
                Ngưỡng miễn phí vận chuyển (Freeship từ VNĐ) *
              </label>
              <input
                type="number"
                value={settings.freeShippingThreshold}
                onChange={(e) =>
                  setSettings({ ...settings, freeShippingThreshold: Number(e.target.value) })
                }
                min={0}
                step={100000}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 font-bold text-emerald-700"
              />
            </div>
          </div>

          <div className="pt-2">
            <span className="font-bold text-slate-700 block mb-2">
              Các cổng thanh toán chấp nhận:
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <label className="flex items-center gap-2 p-3 rounded-2xl border border-slate-200 cursor-pointer bg-slate-50 hover:bg-white">
                <input
                  type="checkbox"
                  checked={settings.enableCOD}
                  onChange={(e) => setSettings({ ...settings, enableCOD: e.target.checked })}
                  className="rounded text-indigo-600 w-4 h-4"
                />
                <span className="font-bold">Tiền mặt (COD)</span>
              </label>

              <label className="flex items-center gap-2 p-3 rounded-2xl border border-slate-200 cursor-pointer bg-slate-50 hover:bg-white">
                <input
                  type="checkbox"
                  checked={settings.enableBanking}
                  onChange={(e) => setSettings({ ...settings, enableBanking: e.target.checked })}
                  className="rounded text-indigo-600 w-4 h-4"
                />
                <span className="font-bold">Chuyển khoản</span>
              </label>

              <label className="flex items-center gap-2 p-3 rounded-2xl border border-slate-200 cursor-pointer bg-slate-50 hover:bg-white">
                <input
                  type="checkbox"
                  checked={settings.enableMoMo}
                  onChange={(e) => setSettings({ ...settings, enableMoMo: e.target.checked })}
                  className="rounded text-indigo-600 w-4 h-4"
                />
                <span className="font-bold">Ví MoMo</span>
              </label>

              <label className="flex items-center gap-2 p-3 rounded-2xl border border-slate-200 cursor-pointer bg-slate-50 hover:bg-white">
                <input
                  type="checkbox"
                  checked={settings.enableVNPay}
                  onChange={(e) => setSettings({ ...settings, enableVNPay: e.target.checked })}
                  className="rounded text-indigo-600 w-4 h-4"
                />
                <span className="font-bold">VNPAY-QR</span>
              </label>
            </div>
          </div>
        </div>

        {/* Section: Bank account for transfers / VietQR */}
        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100 font-bold text-slate-900 text-sm">
            <Landmark className="w-5 h-5 text-indigo-600" />
            <span>Tài Khoản Nhận Chuyển Khoản (VietQR)</span>
          </div>
          <p className="text-[11px] text-slate-400">
            Hiển thị cho khách ở bước thanh toán khi chọn "Chuyển khoản". Có mã BIN, hệ thống sẽ tự tạo mã QR
            kèm số tiền và nội dung là mã đơn hàng.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">Ngân hàng</label>
              <select
                value={settings.bankBin}
                onChange={(e) => {
                  const bank = VN_BANKS.find((b) => b.bin === e.target.value)
                  setSettings({ ...settings, bankBin: e.target.value, bankName: bank?.name || settings.bankName })
                }}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                <option value="">-- Chọn ngân hàng --</option>
                {VN_BANKS.map((b) => (
                  <option key={b.bin} value={b.bin}>
                    {b.name} ({b.bin})
                  </option>
                ))}
                {settings.bankBin && !VN_BANKS.some((b) => b.bin === settings.bankBin) && (
                  <option value={settings.bankBin}>{settings.bankName || settings.bankBin}</option>
                )}
              </select>
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">Số tài khoản</label>
              <input
                type="text"
                inputMode="numeric"
                value={settings.bankAccountNumber}
                onChange={(e) => setSettings({ ...settings, bankAccountNumber: e.target.value.replace(/[^0-9]/g, '') })}
                maxLength={20}
                placeholder="Ví dụ: 19036868686868"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 font-bold"
              />
            </div>
            <div className="sm:col-span-2 space-y-1">
              <label className="font-bold text-slate-700 block">Chủ tài khoản</label>
              <input
                type="text"
                value={settings.bankAccountName}
                onChange={(e) => setSettings({ ...settings, bankAccountName: e.target.value })}
                maxLength={100}
                placeholder="CONG TY TNHH NOVA COMMERCE"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 uppercase"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Notification Toggles */}
        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100 font-bold text-slate-900 text-sm">
            <Bell className="w-5 h-5 text-indigo-600" />
            <span>Thông Báo Tự Động & Cảnh Báo</span>
          </div>

          <div className="space-y-3">
            <label className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 cursor-pointer">
              <div>
                <p className="font-bold text-slate-900">Email báo đơn hàng mới cho quản trị</p>
                <p className="text-[11px] text-slate-400">
                  Gửi tới ADMIN_NOTIFY_EMAIL (hoặc email cửa hàng). Khách luôn nhận email xác nhận đơn.
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.notifyOrderEmail}
                onChange={(e) => setSettings({ ...settings, notifyOrderEmail: e.target.checked })}
                className="rounded text-indigo-600 w-4 h-4"
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 cursor-pointer">
              <div>
                <p className="font-bold text-slate-900">Cảnh báo tồn kho thấp cho thủ kho</p>
                <p className="text-[11px] text-slate-400">
                  Gửi email/Telegram khi sản phẩm còn ≤ {settings.lowStockThreshold} chiếc sau khi có đơn
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.notifyLowStock}
                onChange={(e) => setSettings({ ...settings, notifyLowStock: e.target.checked })}
                className="rounded text-indigo-600 w-4 h-4"
              />
            </label>

            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
              <div>
                <p className="font-bold text-slate-900">Ngưỡng tồn kho thấp</p>
                <p className="text-[11px] text-slate-400">Dùng cho cảnh báo, chuông thông báo và Dashboard</p>
              </div>
              <input
                type="number"
                min={0}
                max={1000}
                value={settings.lowStockThreshold}
                onChange={(e) => setSettings({ ...settings, lowStockThreshold: Math.max(0, Number(e.target.value) || 0) })}
                className="w-24 px-3 py-2 bg-white border border-slate-200 rounded-xl font-bold text-right"
              />
            </div>

            <label className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 cursor-pointer">
              <div>
                <p className="font-bold text-slate-900">Báo cáo đơn hàng tức thì qua Telegram Admin Bot</p>
                <p className="text-[11px] text-slate-400">
                  Cần cấu hình TELEGRAM_BOT_TOKEN và TELEGRAM_CHAT_ID ở backend
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.notifyAdminTelegram}
                onChange={(e) => setSettings({ ...settings, notifyAdminTelegram: e.target.checked })}
                className="rounded text-indigo-600 w-4 h-4"
              />
            </label>
          </div>
        </div>

        {/* Submit */}
        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={isSaving || loadState !== 'ready'}
            className="flex items-center gap-2 px-8 py-3.5 bg-slate-900 text-white rounded-2xl text-xs font-bold hover:bg-slate-800 transition-all shadow-md active:scale-[0.98] disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Đang lưu cấu hình...' : 'Lưu Thay Đổi Cài Đặt'}</span>
          </button>
        </div>
      </form>
    </div>
  )
}
