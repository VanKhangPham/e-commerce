import React, { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react'
import { paymentService, type PaymentVerifyResult } from '@/services'
import { Seo } from '@/components/seo/Seo'

/**
 * VNPay / MoMo chuyển hướng trình duyệt về đây sau khi khách thanh toán.
 * Trang này gửi nguyên query string lên backend để kiểm tra chữ ký;
 * frontend không tự tin vào tham số trên URL.
 */
export const PaymentResultPage: React.FC = () => {
  const [params] = useSearchParams()
  const location = useLocation()
  // Nhận diện cổng theo tham số trả về: VNPay dùng tiền tố vnp_, MoMo có partnerCode
  const provider =
    params.get('provider') === 'momo' || (params.has('partnerCode') && !params.has('vnp_TxnRef')) ? 'momo' : 'vnpay'
  const [result, setResult] = useState<PaymentVerifyResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const ran = useRef(false)

  useEffect(() => {
    if (ran.current) return
    ran.current = true
    paymentService
      .verifyReturn(provider, location.search)
      .then(setResult)
      .catch((err) => setError(err instanceof Error ? err.message : 'Không xác minh được giao dịch'))
  }, [provider, location.search])

  if (!result && !error) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center space-y-3">
        <Loader2 className="w-10 h-10 mx-auto text-slate-400 animate-spin" />
        <p className="text-sm text-slate-600">Đang xác nhận kết quả thanh toán...</p>
      </div>
    )
  }

  const success = result?.success
  return (
    <div className="max-w-md mx-auto px-4 py-20 text-center space-y-5">
      <Seo title="Kết quả thanh toán" noindex />
      {success ? (
        <CheckCircle2 className="w-14 h-14 mx-auto text-emerald-600" />
      ) : (
        <XCircle className="w-14 h-14 mx-auto text-rose-500" />
      )}
      <h1 className="text-xl font-black text-slate-900">
        {success ? 'Thanh toán thành công' : 'Thanh toán chưa thành công'}
      </h1>
      <p className="text-sm text-slate-500">{error || result?.message}</p>
      {result?.orderNumber && (
        <p className="text-xs text-slate-500">
          Mã đơn hàng: <strong className="text-slate-900">#{result.orderNumber}</strong>
        </p>
      )}
      <div className="flex flex-col sm:flex-row gap-2 justify-center">
        <Link to="/tai-khoan" className="px-6 py-3 rounded-full bg-slate-900 text-white text-xs font-bold">
          Xem đơn hàng của tôi
        </Link>
        {!success && result?.orderId && (
          <button
            type="button"
            onClick={() =>
              paymentService
                .createCheckout(result.orderId!)
                .then((url) => window.location.assign(url))
                .catch((err) => setError(err instanceof Error ? err.message : 'Không tạo được phiên thanh toán'))
            }
            className="px-6 py-3 rounded-full border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50"
          >
            Thử thanh toán lại
          </button>
        )}
      </div>
    </div>
  )
}
