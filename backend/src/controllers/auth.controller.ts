import { Request, Response } from 'express';
import { AuthService } from '../services/auth.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { env } from '../config/env.js';
import { durationToMs } from '../services/auth.service.js';
import {
  deleteImages,
  getKeyFromPublicUrl,
  uploadImageToStorage,
} from '../services/storage.service.js';

const REFRESH_COOKIE = 'nova_rt';

/**
 * Refresh token chỉ nằm trong cookie httpOnly (JavaScript không đọc được → an toàn hơn trước XSS).
 * Path giới hạn ở /api/auth để cookie không bị gửi kèm mọi request.
 */
function setRefreshCookie(res: Response, token: string) {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAMESITE,
    domain: env.COOKIE_DOMAIN,
    path: '/api/auth',
    maxAge: durationToMs(env.JWT_REFRESH_EXPIRES_IN),
  });
}

function clearRefreshCookie(res: Response) {
  res.clearCookie(REFRESH_COOKIE, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAMESITE,
    domain: env.COOKIE_DOMAIN,
    path: '/api/auth',
  });
}

/** Đặt cookie rồi bỏ refreshToken khỏi body trả về */
function withSession<T extends { refreshToken: string }>(res: Response, result: T) {
  const { refreshToken, ...rest } = result;
  setRefreshCookie(res, refreshToken);
  return rest;
}

export class AuthController {
  // Customer Register
  static register = asyncHandler(async (req: Request, res: Response) => {
    const result = await AuthService.register(req.body);
    return ApiResponse.created({
      res,
      message: 'Đăng ký tài khoản thành công. Vui lòng kiểm tra email để xác thực tài khoản',
      data: withSession(res, result),
    });
  });

  // Customer Login
  static login = asyncHandler(async (req: Request, res: Response) => {
    const result = await AuthService.login(req.body);
    return ApiResponse.success({
      res,
      message: 'Đăng nhập thành công',
      data: withSession(res, result),
    });
  });

  // Admin / Staff Login
  static adminLogin = asyncHandler(async (req: Request, res: Response) => {
    const result = await AuthService.adminLogin(req.body);
    return ApiResponse.success({
      res,
      message: 'Đăng nhập quản trị viên thành công',
      data: withSession(res, result),
    });
  });

  // Social login: Google (ID token) / Facebook (access token)
  static socialLogin = asyncHandler(async (req: Request, res: Response) => {
    const provider = req.params.provider as 'google' | 'facebook';
    const result = await AuthService.socialLogin(provider, req.body.credential);
    return ApiResponse.success({
      res,
      message: 'Đăng nhập thành công',
      data: withSession(res, result),
    });
  });

  // Refresh Token (đọc từ cookie; vẫn nhận body để tương thích client cũ/mobile)
  static refreshToken = asyncHandler(async (req: Request, res: Response) => {
    const raw = (req.cookies?.[REFRESH_COOKIE] as string | undefined) || req.body?.refreshToken;
    if (!raw) {
      throw ApiError.unauthorized('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
    }
    try {
      const tokens = await AuthService.refreshTokens(raw);
      return ApiResponse.success({
        res,
        message: 'Làm mới token thành công',
        data: withSession(res, tokens),
      });
    } catch (err) {
      clearRefreshCookie(res);
      throw err;
    }
  });

  // Logout
  static logout = asyncHandler(async (req: Request, res: Response) => {
    const raw = (req.cookies?.[REFRESH_COOKIE] as string | undefined) || req.body?.refreshToken;
    await AuthService.logout(raw);
    clearRefreshCookie(res);
    return ApiResponse.success({
      res,
      message: 'Đăng xuất thành công',
      data: null,
    });
  });

  // Email verification
  static verifyEmail = asyncHandler(async (req: Request, res: Response) => {
    const result = await AuthService.verifyEmail(req.body.token);
    return ApiResponse.success({ res, message: result.message, data: null });
  });

  static resendVerification = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) throw ApiError.unauthorized();
    const result = await AuthService.sendVerificationEmail(req.user.id);
    return ApiResponse.success({
      res,
      message: result.alreadyVerified ? 'Email của bạn đã được xác thực' : 'Đã gửi lại email xác thực',
      data: result,
    });
  });

  // Forgot Password
  static forgotPassword = asyncHandler(async (req: Request, res: Response) => {
    const { email } = req.body;
    const result = await AuthService.forgotPassword(email);
    return ApiResponse.success({
      res,
      message: result.message,
      data: null,
    });
  });

  // Reset Password
  static resetPassword = asyncHandler(async (req: Request, res: Response) => {
    const { token, newPassword } = req.body;
    const result = await AuthService.resetPassword(token, newPassword);
    return ApiResponse.success({
      res,
      message: result.message,
      data: null,
    });
  });

  // Get Current Profile
  static getProfile = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) throw ApiError.unauthorized();
    const profile = await AuthService.getProfile(req.user.id);
    return ApiResponse.success({
      res,
      data: profile,
    });
  });

  // Update Profile
  static updateProfile = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) throw ApiError.unauthorized();
    const updated = await AuthService.updateProfile(req.user.id, req.body);
    return ApiResponse.success({
      res,
      message: 'Cập nhật thông tin thành công',
      data: updated,
    });
  });

  // Change Password
  static changePassword = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) throw ApiError.unauthorized();
    const { currentPassword, newPassword } = req.body;
    const result = await AuthService.changePassword(req.user.id, currentPassword, newPassword);
    return ApiResponse.success({
      res,
      message: result.message,
      data: null,
    });
  });

  // Upload Avatar
  static uploadAvatar = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) throw ApiError.unauthorized();
    if (!req.file) {
      throw ApiError.badRequest('Vui lòng chọn tập tin ảnh đại diện');
    }

    const current = await AuthService.getProfile(req.user.id);
    const oldAvatar: string | null | undefined = current?.avatar;

    const { url: avatarUrl } = await uploadImageToStorage(req.file, 'avatars');

    let updated;
    try {
      updated = await AuthService.updateProfile(req.user.id, { avatar: avatarUrl });
    } catch (updateError) {
      const newKey = getKeyFromPublicUrl(avatarUrl);
      if (newKey) {
        try {
          await deleteImages([newKey]);
        } catch (cleanupError) {
          console.error('Failed to remove newly uploaded avatar after profile update failed:', cleanupError);
        }
      }
      throw updateError;
    }

    if (oldAvatar) {
      const oldKey = getKeyFromPublicUrl(oldAvatar);
      if (oldKey) {
        try {
          await deleteImages([oldKey]);
        } catch (cleanupError) {
          console.error('Failed to remove previous avatar from Supabase Storage:', cleanupError);
        }
      }
    }

    return ApiResponse.success({
      res,
      message: 'Tải lên ảnh đại diện thành công',
      data: { avatar: avatarUrl, user: updated },
    });
  });

  // Address Handlers
  static getAddresses = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) throw ApiError.unauthorized();
    const addresses = await AuthService.getAddresses(req.user.id);
    return ApiResponse.success({
      res,
      data: addresses,
    });
  });

  static createAddress = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) throw ApiError.unauthorized();
    const address = await AuthService.createAddress(req.user.id, req.body);
    return ApiResponse.created({
      res,
      message: 'Thêm địa chỉ giao hàng thành công',
      data: address,
    });
  });

  static updateAddress = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) throw ApiError.unauthorized();
    const address = await AuthService.updateAddress(req.user.id, req.params.id, req.body);
    return ApiResponse.success({
      res,
      message: 'Cập nhật địa chỉ thành công',
      data: address,
    });
  });

  static deleteAddress = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) throw ApiError.unauthorized();
    const result = await AuthService.deleteAddress(req.user.id, req.params.id);
    return ApiResponse.success({
      res,
      message: result.message,
      data: null,
    });
  });

  static setDefaultAddress = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) throw ApiError.unauthorized();
    const address = await AuthService.setDefaultAddress(req.user.id, req.params.id);
    return ApiResponse.success({
      res,
      message: 'Đặt địa chỉ mặc định thành công',
      data: address,
    });
  });
}
