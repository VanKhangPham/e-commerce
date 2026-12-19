export type UserRole = 'user' | 'staff' | 'admin'

/** Admin và nhân viên đều vào được trang quản trị (quyền chi tiết do backend kiểm soát) */
export const canAccessAdmin = (role?: UserRole | null): boolean => role === 'admin' || role === 'staff'

export interface SavedAddress {
  id: string
  fullName: string
  phone: string
  province: string
  district: string
  ward: string
  addressDetail: string
  isDefault: boolean
}

export interface UserProfile {
  id: string
  name: string
  email: string
  phone: string
  avatar?: string
  role: UserRole
  emailVerified?: boolean
  /** false với tài khoản chỉ đăng nhập bằng Google/Facebook */
  hasPassword?: boolean
  isBlocked?: boolean
  orderCount?: number
  totalSpent?: number
  addresses: SavedAddress[]
  createdAt: string
}

export interface AuthSession {
  token: string
  user: UserProfile
  role: UserRole
  expiresAt: number
}
