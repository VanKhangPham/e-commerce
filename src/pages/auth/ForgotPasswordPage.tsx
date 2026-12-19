import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  KeyRound,
  Mail,
  ArrowLeft,
  MailCheck,
} from 'lucide-react'
import { authService } from '@/services'
import { useToastStore } from '@/store'
import { forgotPasswordSchema, type ForgotPasswordFormData } from '@/utils'
import { Seo } from '@/components/seo/Seo'

export const ForgotPasswordPage: React.FC = () => {
  const { showToast } = useToastStore()

  const [step, setStep] = useState<'request' | 'sent'>('request')
  const [submittedEmail, setSubmittedEmail] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: '',
    },
  })

  const onSubmitRequest = async (data: ForgotPasswordFormData) => {
    setIsLoading(true)
    setErrorMessage(null)
    try {
      await authService.forgotPassword(data.email)
      setSubmittedEmail(data.email)
      setStep('sent')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Yêu cầu không thành công'
      setErrorMessage(msg)
      showToast(msg, 'error')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 py-12 bg-slate-50/50">
      <Seo title="Quên mật khẩu" noindex />
      <div className="max-w-md w-full">
        {/* Brand Header */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2.5 mb-4 group">
            <div className="w-11 h-11 rounded-2xl bg-slate-900 flex items-center justify-center text-white font-black text-xl shadow-md group-hover:scale-105 transition-transform">
              N
            </div>
            <div className="flex flex-col text-left">
              <span className="text-2xl font-black tracking-tight text-slate-900">NOVA</span>
              <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 -mt-1">
                Commerce
              </span>
            </div>
          </Link>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Khôi Phục Mật Khẩu</h1>
          <p className="text-xs text-slate-500 mt-1">
            Lấy lại quyền truy cập vào tài khoản mua sắm của bạn
          </p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-xl space-y-6">
          {step === 'request' ? (
            <>
              {errorMessage && (
                <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 font-medium">
                  {errorMessage}
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmitRequest)} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 block">Địa chỉ Email đăng ký *</label>
                  <div className="relative">
                    <input
                      type="email"
                      {...register('email')}
                      placeholder="name@example.com"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 transition-all"
                    />
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  </div>
                  {errors.email && (
                    <p className="text-[11px] text-rose-600">{errors.email.message}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full flex items-center justify-center gap-2 py-3.5 bg-slate-900 text-white rounded-2xl text-xs font-bold hover:bg-slate-800 transition-all shadow-md active:scale-[0.98] disabled:opacity-50"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{isLoading ? 'Đang kiểm tra...' : 'Gửi Yêu Cầu Khôi Phục'}</span>
                </button>
              </form>
            </>
          ) : (
            /* Step 2: Hướng dẫn kiểm tra email */
            <div className="space-y-4 text-center animate-in fade-in duration-200">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                <MailCheck className="w-7 h-7 text-emerald-600" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-base font-black text-slate-900">Kiểm tra hộp thư của bạn</h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Nếu <strong>{submittedEmail}</strong> đã đăng ký tài khoản, chúng tôi đã gửi một liên kết
                  đặt lại mật khẩu. Liên kết có hiệu lực trong 30 phút.
                </p>
                <p className="text-[11px] text-slate-400">
                  Không thấy email? Hãy kiểm tra thư mục Spam hoặc thử lại.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStep('request')}
                className="w-full py-3 border border-slate-200 text-slate-700 rounded-2xl text-xs font-bold hover:bg-slate-50 transition-all"
              >
                Gửi lại với email khác
              </button>
            </div>
          )}

          {/* Back to Login */}
          <div className="pt-4 border-t border-slate-100 text-center">
            <Link
              to="/dang-nhap"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-indigo-600 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quay lại trang Đăng nhập</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
