import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().min(2, 'Họ tên phải có ít nhất 2 ký tự').max(100, 'Họ tên quá dài'),
  email: z.string().email('Địa chỉ email không đúng định dạng'),
  password: z.string().min(6, 'Mật khẩu phải có ít nhất 6 ký tự'),
  phone: z
    .string()
    .regex(/^(0|\+84)[3|5|7|8|9][0-9]{8}$/, 'Số điện thoại không hợp lệ')
    .optional()
    .or(z.literal('')),
});

export const loginSchema = z.object({
  email: z.string().email('Địa chỉ email không đúng định dạng'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
});

// Refresh token nằm trong cookie httpOnly; body chỉ còn để tương thích ngược
export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1).optional(),
});

export const socialProviderParamSchema = z.object({
  provider: z.enum(['google', 'facebook'], { errorMap: () => ({ message: 'Nhà cung cấp đăng nhập không hợp lệ' }) }),
});

export const socialLoginSchema = z.object({
  credential: z.string().min(10, 'Thiếu thông tin xác thực từ nhà cung cấp'),
});

export const verifyEmailSchema = z.object({
  token: z.string().min(10, 'Mã xác thực không hợp lệ'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email('Địa chỉ email không đúng định dạng'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Mã xác thực token không hợp lệ'),
  newPassword: z.string().min(6, 'Mật khẩu mới phải có ít nhất 6 ký tự'),
});

export const changePasswordSchema = z.object({
  // Tài khoản Google/Facebook chưa có mật khẩu được để trống (service kiểm tra lại)
  currentPassword: z.string().max(200).optional().default(''),
  newPassword: z.string().min(6, 'Mật khẩu mới phải có ít nhất 6 ký tự'),
});

export const updateProfileSchema = z.object({
  name: z.string().min(2, 'Họ tên phải có ít nhất 2 ký tự').max(100, 'Họ tên quá dài').optional(),
  phone: z
    .string()
    .regex(/^(0|\+84)[3|5|7|8|9][0-9]{8}$/, 'Số điện thoại không hợp lệ')
    .optional()
    .or(z.literal('')),
  avatar: z.string().url('Đường dẫn ảnh đại diện không hợp lệ').optional().or(z.literal('')),
});

export const addressSchema = z.object({
  fullName: z.string().min(2, 'Họ và tên người nhận phải có ít nhất 2 ký tự'),
  phone: z.string().regex(/^(0|\+84)[3|5|7|8|9][0-9]{8}$/, 'Số điện thoại nhận hàng không hợp lệ'),
  province: z.string().min(1, 'Vui lòng chọn Tỉnh/Thành phố'),
  district: z.string().min(1, 'Vui lòng chọn Quận/Huyện'),
  ward: z.string().min(1, 'Vui lòng chọn Phường/Xã'),
  addressDetail: z.string().min(5, 'Địa chỉ chi tiết phải có ít nhất 5 ký tự'),
  isDefault: z.boolean().optional(),
});
