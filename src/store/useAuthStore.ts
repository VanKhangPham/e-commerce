import { create } from 'zustand'
import { authService, type AuthResult } from '@/services'
import { api, AUTH_STORAGE_KEY, AUTH_SESSION_EVENT } from '@/services/httpClient'
import type { AuthSession, UserProfile, UserRole } from '@/types'

const STORAGE_KEY_AUTH = AUTH_STORAGE_KEY
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000 // khớp JWT_REFRESH_EXPIRES_IN mặc định

/**
 * Tài khoản demo chỉ bật khi khai báo trong biến môi trường lúc build
 * (VITE_DEMO_USER_EMAIL/PASSWORD, VITE_DEMO_ADMIN_EMAIL/PASSWORD).
 * Không khai báo thì nút demo bị ẩn và không có mật khẩu nào nằm trong bundle.
 */
const DEMO_ACCOUNTS = {
  user: {
    email: import.meta.env.VITE_DEMO_USER_EMAIL as string | undefined,
    password: import.meta.env.VITE_DEMO_USER_PASSWORD as string | undefined,
  },
  admin: {
    email: import.meta.env.VITE_DEMO_ADMIN_EMAIL as string | undefined,
    password: import.meta.env.VITE_DEMO_ADMIN_PASSWORD as string | undefined,
  },
}
export const isDemoLoginEnabled = (role: 'user' | 'admin') =>
  Boolean(DEMO_ACCOUNTS[role].email && DEMO_ACCOUNTS[role].password)

interface AuthState {
  currentUser: UserProfile | null
  token: string | null
  role: UserRole | null
  isAuthenticated: boolean
  isLoading: boolean

  // Actions
  login: (email: string, pass: string, role?: UserRole) => Promise<UserProfile>
  loginDemo: (role: 'user' | 'admin') => Promise<UserProfile>
  loginSocial: (provider: 'google' | 'facebook', credential: string) => Promise<UserProfile>
  register: (name: string, email: string, pass: string, phone: string) => Promise<UserProfile>
  logout: () => void
  updateUserProfile: (updates: Partial<UserProfile>) => Promise<void>
  /** Tải lại hồ sơ từ server (sau khi xác thực email, đặt mật khẩu...) */
  refreshProfile: () => Promise<void>
}

function loadInitialSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_AUTH)
    if (!raw) return null
    const session = JSON.parse(raw) as AuthSession & { refreshToken?: string }
    if (Date.now() > session.expiresAt) {
      localStorage.removeItem(STORAGE_KEY_AUTH)
      return null
    }
    // Phiên cũ từng lưu refresh token trong localStorage: xóa đi, giờ token nằm trong cookie httpOnly
    if (session.refreshToken) {
      delete session.refreshToken
      localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify(session))
    }
    return session
  } catch {
    return null
  }
}

function saveUser(user: UserProfile) {
  const session = loadInitialSession()
  if (session) {
    session.user = user
    session.role = user.role
    localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify(session))
  }
}

const initialSession = loadInitialSession()

/** Lưu phiên (chỉ access token ngắn hạn + hồ sơ) và trả về state tương ứng */
function persistSession(res: AuthResult) {
  const session: AuthSession = {
    token: res.token,
    user: res.user,
    role: res.user.role,
    expiresAt: Date.now() + SESSION_TTL_MS,
  }
  localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify(session))
  return {
    currentUser: res.user,
    token: res.token,
    role: res.user.role,
    isAuthenticated: true,
    isLoading: false,
  }
}

const loggedOutState = {
  currentUser: null,
  token: null,
  role: null,
  isAuthenticated: false,
  isLoading: false,
}

export const useAuthStore = create<AuthState>((set, get) => {
  /** Bọc một thao tác đăng nhập: bật loading, lưu phiên khi thành công */
  const runAuth = async (fn: () => Promise<AuthResult>) => {
    set({ isLoading: true })
    try {
      const res = await fn()
      set(persistSession(res))
      return res.user
    } catch (error) {
      set({ isLoading: false })
      throw error
    }
  }

  return {
    currentUser: initialSession?.user || null,
    token: initialSession?.token || null,
    role: initialSession?.role || null,
    isAuthenticated: !!initialSession?.token,
    isLoading: false,

    login: (email, pass, role) => runAuth(() => authService.login(email, pass, role)),

    loginDemo: (role) => {
      const account = DEMO_ACCOUNTS[role]
      if (!account.email || !account.password) {
        return Promise.reject(new Error('Tài khoản demo chưa được bật'))
      }
      return runAuth(() => authService.login(account.email!, account.password!, role))
    },

    loginSocial: (provider, credential) => runAuth(() => authService.socialLogin(provider, credential)),

    register: (name, email, pass, phone) =>
      runAuth(() => authService.register({ name, email, password: pass, phone })),

    logout: () => {
      // Thu hồi refresh token ở server và xóa cookie (fire-and-forget)
      api.post('/auth/logout').catch(() => {})
      localStorage.removeItem(STORAGE_KEY_AUTH)
      set(loggedOutState)
    },

    updateUserProfile: async (updates) => {
      const user = get().currentUser
      if (!user) return
      set({ isLoading: true })
      try {
        const updatedUser = await authService.updateProfile(user.id, updates)
        const merged = { ...user, ...updatedUser, addresses: updatedUser.addresses.length ? updatedUser.addresses : user.addresses }
        saveUser(merged)
        set({ currentUser: merged, isLoading: false })
      } catch (error) {
        set({ isLoading: false })
        throw error
      }
    },

    refreshProfile: async () => {
      if (!get().isAuthenticated) return
      const profile = await authService.getProfile()
      saveUser(profile)
      set({ currentUser: profile, role: profile.role })
    },
  }
})

// Đồng bộ store khi httpClient tự làm mới token, hoặc khi đăng nhập/đăng xuất ở tab khác
if (typeof window !== 'undefined') {
  const syncFromStorage = () => {
    const session = loadInitialSession()
    if (!session?.token) {
      useAuthStore.setState(loggedOutState)
      return
    }
    useAuthStore.setState({
      currentUser: session.user,
      token: session.token,
      role: session.role,
      isAuthenticated: true,
    })
  }
  window.addEventListener(AUTH_SESSION_EVENT, syncFromStorage)
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY_AUTH) syncFromStorage()
  })
}
