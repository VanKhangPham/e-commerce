import React, { useEffect, useRef, useState } from 'react'
import { useAuthStore, useToastStore } from '@/store'
import type { UserProfile } from '@/types'

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined
const FACEBOOK_APP_ID = import.meta.env.VITE_FACEBOOK_APP_ID as string | undefined

const isSocialLoginEnabled = Boolean(GOOGLE_CLIENT_ID || FACEBOOK_APP_ID)

interface GoogleCredentialResponse {
  credential: string
}

interface FacebookLoginResponse {
  authResponse?: { accessToken: string }
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (cfg: { client_id: string; callback: (r: GoogleCredentialResponse) => void }) => void
          renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void
        }
      }
    }
    FB?: {
      init: (cfg: Record<string, unknown>) => void
      login: (cb: (r: FacebookLoginResponse) => void, opts: { scope: string }) => void
    }
    fbAsyncInit?: () => void
  }
}

const loadScript = (src: string, id: string) =>
  new Promise<void>((resolve, reject) => {
    if (document.getElementById(id)) return resolve()
    const s = document.createElement('script')
    s.src = src
    s.id = id
    s.async = true
    s.defer = true
    s.onload = () => resolve()
    s.onerror = () => reject(new Error(`Không tải được ${src}`))
    document.head.appendChild(s)
  })

interface Props {
  onSuccess: (user: UserProfile) => void
}

/**
 * Nút đăng nhập Google / Facebook. Chỉ hiển thị nút nào đã cấu hình
 * VITE_GOOGLE_CLIENT_ID / VITE_FACEBOOK_APP_ID lúc build.
 * Token nhận được gửi lên backend để xác minh, frontend không tin token trực tiếp.
 */
export const SocialLoginButtons: React.FC<Props> = ({ onSuccess }) => {
  const { loginSocial } = useAuthStore()
  const { showToast } = useToastStore()
  const googleBtnRef = useRef<HTMLDivElement>(null)
  const [fbReady, setFbReady] = useState(false)
  const [busy, setBusy] = useState(false)

  const handleCredential = async (provider: 'google' | 'facebook', credential: string) => {
    setBusy(true)
    try {
      onSuccess(await loginSocial(provider, credential))
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Đăng nhập thất bại', 'error')
    } finally {
      setBusy(false)
    }
  }

  // Google Identity Services
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return
    let cancelled = false
    loadScript('https://accounts.google.com/gsi/client', 'google-gsi')
      .then(() => {
        if (cancelled || !window.google || !googleBtnRef.current) return
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (r) => void handleCredential('google', r.credential),
        })
        window.google.accounts.id.renderButton(googleBtnRef.current, {
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'pill',
          locale: 'vi',
          width: googleBtnRef.current.offsetWidth || 280,
        })
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Facebook JS SDK
  useEffect(() => {
    if (!FACEBOOK_APP_ID) return
    window.fbAsyncInit = () => {
      window.FB?.init({ appId: FACEBOOK_APP_ID, cookie: false, xfbml: false, version: 'v19.0' })
      setFbReady(true)
    }
    loadScript('https://connect.facebook.net/vi_VN/sdk.js', 'facebook-jssdk').catch(() => {})
    if (window.FB) setFbReady(true)
  }, [])

  const handleFacebook = () => {
    window.FB?.login(
      (r) => {
        if (r.authResponse?.accessToken) void handleCredential('facebook', r.authResponse.accessToken)
      },
      { scope: 'public_profile,email' }
    )
  }

  if (!isSocialLoginEnabled) return null

  return (
    <div className="space-y-3" aria-busy={busy}>
      <div className="relative my-4">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-slate-200" />
        </div>
        <div className="relative flex justify-center text-xs">
          <span className="bg-white px-3 text-slate-400 font-medium">Hoặc tiếp tục với</span>
        </div>
      </div>

      <div className="flex flex-col items-stretch gap-2.5">
        {GOOGLE_CLIENT_ID && <div ref={googleBtnRef} className="flex justify-center min-h-[44px]" />}
        {FACEBOOK_APP_ID && (
          <button
            type="button"
            onClick={handleFacebook}
            disabled={!fbReady || busy}
            className="flex items-center justify-center gap-2 py-2.5 rounded-full bg-[#1877F2] text-white text-xs font-bold hover:bg-[#166fe0] transition-colors disabled:opacity-50"
          >
            <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M24 12.07C24 5.41 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.04V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.5c-1.5 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.5h-2.8V24C19.62 23.1 24 18.1 24 12.07" />
            </svg>
            <span>Tiếp tục với Facebook</span>
          </button>
        )}
      </div>
    </div>
  )
}
