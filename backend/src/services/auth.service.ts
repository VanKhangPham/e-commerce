import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Role } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { EmailService } from './email.service.js';
import { SocialAuthService } from './socialAuth.service.js';
import { ApiError } from '../utils/ApiError.js';
import {
  generateAccessToken,
  generateRefreshToken,
  hashToken,
  verifyRefreshToken,
} from '../utils/tokenUtils.js';

const BCRYPT_ROUNDS = 10;
const RESET_TOKEN_TTL_MINUTES = 30;
const VERIFY_TOKEN_TTL_HOURS = 24;
// Hash bcrypt hợp lệ của một chuỗi ngẫu nhiên, dùng khi không tìm thấy user
const DUMMY_HASH = bcrypt.hashSync(crypto.randomBytes(16).toString('hex'), BCRYPT_ROUNDS);

/** Đổi chuỗi thời hạn kiểu "7d", "12h", "30m" thành mili giây */
export function durationToMs(value: string): number {
  const m = /^(\d+)\s*([smhd])$/.exec(value.trim());
  if (!m) return 7 * 24 * 60 * 60 * 1000;
  const unit = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[m[2] as 's' | 'm' | 'h' | 'd'];
  return Number(m[1]) * unit;
}

export class AuthService {
  /** Tạo cặp access/refresh token và lưu hash của refresh token */
  private static async issueTokens(user: { id: string; email: string; role: Role }) {
    const payload = { userId: user.id, email: user.email, role: user.role };
    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + durationToMs(env.JWT_REFRESH_EXPIRES_IN)),
      },
    });

    return { accessToken, refreshToken };
  }

  /** Thông tin user an toàn để trả về client */
  private static toPublicUser(user: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    role: Role;
    avatar: string | null;
    emailVerified: boolean;
    createdAt: Date;
    password?: string | null;
  }) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      avatar: user.avatar,
      emailVerified: user.emailVerified,
      hasPassword: user.password === undefined ? undefined : Boolean(user.password),
      createdAt: user.createdAt,
    };
  }

  // 1. Customer Register
  static async register(data: {
    name: string;
    email: string;
    password: string;
    phone?: string;
  }) {
    const existingUser = await prisma.user.findUnique({
      where: { email: data.email.toLowerCase() },
    });

    if (existingUser) {
      throw ApiError.conflict('Email này đã được sử dụng trong hệ thống');
    }

    const hashedPassword = await bcrypt.hash(data.password, BCRYPT_ROUNDS);

    const user = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email.toLowerCase(),
        password: hashedPassword,
        phone: data.phone || null,
        role: 'USER',
        emailVerified: false,
        cart: {
          create: {},
        },
      },
    });

    // Gửi email xác thực (không chặn việc đăng ký nếu gửi lỗi)
    await AuthService.sendVerificationEmail(user.id).catch((err) =>
      logger.error({ err }, '[AUTH] Gửi email xác thực thất bại')
    );

    const { accessToken, refreshToken } = await AuthService.issueTokens(user);

    return {
      user: AuthService.toPublicUser(user),
      accessToken,
      refreshToken,
    };
  }

  // 2. Customer Login
  static async login(data: { email: string; password: string }) {
    const user = await prisma.user.findUnique({
      where: { email: data.email.toLowerCase() },
    });

    // So sánh với hash giả khi không có user để thời gian phản hồi tương đương (chống dò email)
    const isMatch = await bcrypt.compare(data.password, user?.password || DUMMY_HASH);

    if (!user || !user.password || !isMatch) {
      if (user && !user.password) {
        throw ApiError.badRequest('Tài khoản này đăng nhập bằng Google/Facebook. Vui lòng dùng nút đăng nhập tương ứng');
      }
      throw ApiError.badRequest('Email hoặc mật khẩu không chính xác');
    }

    if (user.isBlocked) {
      throw ApiError.forbidden('Tài khoản của bạn đã bị khóa. Vui lòng liên hệ hỗ trợ');
    }

    const { accessToken, refreshToken } = await AuthService.issueTokens(user);

    return {
      user: AuthService.toPublicUser(user),
      accessToken,
      refreshToken,
    };
  }

  // 3. Admin / Staff Login
  static async adminLogin(data: { email: string; password: string }) {
    const user = await prisma.user.findUnique({
      where: { email: data.email.toLowerCase() },
    });

    const isMatch = await bcrypt.compare(data.password, user?.password || DUMMY_HASH);

    if (!user || !user.password || !isMatch) {
      throw ApiError.badRequest('Tài khoản hoặc mật khẩu quản trị không chính xác');
    }

    if (user.role !== 'ADMIN' && user.role !== 'STAFF') {
      throw ApiError.forbidden('Tài khoản không có quyền truy cập trang quản trị');
    }

    if (user.isBlocked) {
      throw ApiError.forbidden('Tài khoản quản trị này đã bị vô hiệu hóa');
    }

    const { accessToken, refreshToken } = await AuthService.issueTokens(user);

    return {
      user: AuthService.toPublicUser(user),
      accessToken,
      refreshToken,
    };
  }

  // 3b. Email verification
  static async sendVerificationEmail(userId: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw ApiError.notFound('Tài khoản không tồn tại');
    if (user.emailVerified) return { alreadyVerified: true };

    // Chống spam: tối đa 1 email mỗi 60 giây
    const recent = await prisma.emailVerificationToken.findFirst({
      where: { userId, createdAt: { gt: new Date(Date.now() - 60_000) } },
    });
    if (recent) {
      throw ApiError.tooManyRequests('Vui lòng chờ 1 phút trước khi gửi lại email xác thực');
    }

    const token = crypto.randomBytes(32).toString('hex');
    await prisma.$transaction([
      prisma.emailVerificationToken.updateMany({
        where: { userId, usedAt: null },
        data: { usedAt: new Date() },
      }),
      prisma.emailVerificationToken.create({
        data: {
          userId,
          tokenHash: hashToken(token),
          expiresAt: new Date(Date.now() + VERIFY_TOKEN_TTL_HOURS * 3_600_000),
        },
      }),
    ]);

    const url = `${env.CLIENT_URL}/xac-thuc-email?token=${token}`;
    await EmailService.sendEmailVerification(user.email, user.name, url, VERIFY_TOKEN_TTL_HOURS);
    return { alreadyVerified: false };
  }

  static async verifyEmail(token: string) {
    const stored = await prisma.emailVerificationToken.findUnique({
      where: { tokenHash: hashToken(token) },
    });

    if (!stored || stored.usedAt || stored.expiresAt < new Date()) {
      throw ApiError.badRequest('Liên kết xác thực không hợp lệ hoặc đã hết hạn');
    }

    await prisma.$transaction([
      prisma.user.update({ where: { id: stored.userId }, data: { emailVerified: true } }),
      prisma.emailVerificationToken.update({ where: { id: stored.id }, data: { usedAt: new Date() } }),
    ]);

    return { message: 'Xác thực email thành công' };
  }

  // 3c. Social login (Google / Facebook)
  static async socialLogin(provider: 'google' | 'facebook', credential: string) {
    const profile =
      provider === 'google'
        ? await SocialAuthService.verifyGoogle(credential)
        : await SocialAuthService.verifyFacebook(credential);

    const idField = provider === 'google' ? 'googleId' : 'facebookId';

    let user =
      (await prisma.user.findFirst({ where: { [idField]: profile.providerId } })) ||
      (await prisma.user.findUnique({ where: { email: profile.email } }));

    if (user) {
      if (user.isBlocked) {
        throw ApiError.forbidden('Tài khoản của bạn đã bị khóa. Vui lòng liên hệ hỗ trợ');
      }
      // Liên kết tài khoản sẵn có theo email (email đã được Google/Facebook xác minh)
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          [idField]: profile.providerId,
          emailVerified: true,
          avatar: user.avatar || profile.avatar || null,
        },
      });
    } else {
      user = await prisma.user.create({
        data: {
          name: profile.name,
          email: profile.email,
          password: null,
          avatar: profile.avatar || null,
          role: 'USER',
          emailVerified: true,
          [idField]: profile.providerId,
          cart: { create: {} },
        },
      });
    }

    const { accessToken, refreshToken } = await AuthService.issueTokens(user);
    return { user: AuthService.toPublicUser(user), accessToken, refreshToken };
  }

  // 4. Refresh Token
  static async refreshTokens(rawRefreshToken: string) {
    let payload;
    try {
      payload = verifyRefreshToken(rawRefreshToken);
    } catch {
      throw ApiError.unauthorized('Phiên làm việc đã hết hạn hoặc không hợp lệ');
    }

    const tokenHash = hashToken(rawRefreshToken);

    const storedToken = await prisma.refreshToken.findFirst({
      where: {
        tokenHash,
        userId: payload.userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: {
        user: true,
      },
    });

    if (!storedToken || !storedToken.user) {
      throw ApiError.unauthorized('Phiên đăng nhập đã bị hủy hoặc không tồn tại');
    }

    if (storedToken.user.isBlocked) {
      throw ApiError.forbidden('Tài khoản đã bị tạm khóa');
    }

    // Revoke old refresh token (rotation)
    await prisma.refreshToken.update({
      where: { id: storedToken.id },
      data: { revokedAt: new Date() },
    });

    const { accessToken, refreshToken: newRefreshToken } = await AuthService.issueTokens(storedToken.user);

    return {
      accessToken,
      refreshToken: newRefreshToken,
    };
  }

  // 5. Logout
  static async logout(rawRefreshToken?: string) {
    if (rawRefreshToken) {
      const tokenHash = hashToken(rawRefreshToken);
      await prisma.refreshToken.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return { success: true };
  }

  // 6. Forgot Password: tạo token ngẫu nhiên (chỉ lưu hash), gửi link qua email
  static async forgotPassword(email: string) {
    const genericMessage = 'Nếu email tồn tại trong hệ thống, hướng dẫn khôi phục mật khẩu đã được gửi';
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    // Không tiết lộ email có tồn tại hay không
    if (!user || user.isBlocked) {
      return { message: genericMessage };
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60 * 1000);

    await prisma.$transaction([
      // Vô hiệu hóa các token cũ chưa dùng
      prisma.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      }),
      prisma.passwordResetToken.create({
        data: { userId: user.id, tokenHash: hashToken(resetToken), expiresAt },
      }),
    ]);

    const resetUrl = `${env.CLIENT_URL}/dat-lai-mat-khau?token=${resetToken}`;
    await EmailService.sendPasswordReset(user.email, user.name, resetUrl, RESET_TOKEN_TTL_MINUTES);

    return { message: genericMessage };
  }

  // 7. Reset Password: bắt buộc có token hợp lệ, dùng một lần
  static async resetPassword(token: string, newPassword: string) {
    const stored = await prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashToken(token) },
    });

    if (!stored || stored.usedAt || stored.expiresAt < new Date()) {
      throw ApiError.badRequest('Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn');
    }

    const hashedPassword = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    const now = new Date();

    await prisma.$transaction([
      prisma.user.update({
        where: { id: stored.userId },
        data: { password: hashedPassword },
      }),
      prisma.passwordResetToken.update({
        where: { id: stored.id },
        data: { usedAt: now },
      }),
      // Đăng xuất mọi phiên đang hoạt động
      prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);

    return { message: 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới' };
  }

  // Dọn token hết hạn/đã thu hồi để bảng không phình to
  static async cleanupExpiredTokens() {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [refresh, reset] = await prisma.$transaction([
      prisma.refreshToken.deleteMany({
        where: { OR: [{ expiresAt: { lt: new Date() } }, { revokedAt: { lt: cutoff } }] },
      }),
      prisma.passwordResetToken.deleteMany({
        where: { OR: [{ expiresAt: { lt: new Date() } }, { usedAt: { lt: cutoff } }] },
      }),
      prisma.emailVerificationToken.deleteMany({
        where: { OR: [{ expiresAt: { lt: new Date() } }, { usedAt: { lt: cutoff } }] },
      }),
    ]);
    return { refresh: refresh.count, reset: reset.count };
  }

  // 8. Get Profile
  static async getProfile(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        avatar: true,
        role: true,
        emailVerified: true,
        password: true,
        createdAt: true,
        addresses: {
          orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
        },
      },
    });

    if (!user) {
      throw ApiError.notFound('Không tìm thấy thông tin người dùng');
    }

    const { password, ...rest } = user;
    return { ...rest, hasPassword: Boolean(password) };
  }

  // 9. Update Profile
  static async updateProfile(
    userId: string,
    data: { name?: string; phone?: string; avatar?: string }
  ) {
    const user = await prisma.user.update({
      where: { id: userId },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        avatar: true,
        role: true,
        emailVerified: true,
        createdAt: true,
      },
    });

    return user;
  }

  // 10. Change Password
  static async changePassword(
    userId: string,
    currentPass: string,
    newPass: string
  ) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw ApiError.notFound('Tài khoản không tồn tại');
    }

    // Tài khoản Google/Facebook chưa có mật khẩu: cho phép đặt mật khẩu lần đầu
    if (user.password) {
      const isMatch = await bcrypt.compare(currentPass, user.password);
      if (!isMatch) {
        throw ApiError.badRequest('Mật khẩu hiện tại không chính xác');
      }
    }

    const hashedPassword = await bcrypt.hash(newPass, BCRYPT_ROUNDS);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: userId },
        data: { password: hashedPassword },
      }),
      // Đăng xuất các phiên khác sau khi đổi mật khẩu
      prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    return { message: 'Đổi mật khẩu thành công' };
  }

  // 11. Address Operations
  static async getAddresses(userId: string) {
    return prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  }

  static async createAddress(
    userId: string,
    data: {
      fullName: string;
      phone: string;
      province: string;
      district: string;
      ward: string;
      addressDetail: string;
      isDefault?: boolean;
    }
  ) {
    // If setting as default or if first address, set others to false
    if (data.isDefault) {
      await prisma.address.updateMany({
        where: { userId },
        data: { isDefault: false },
      });
    }

    const addressCount = await prisma.address.count({ where: { userId } });

    return prisma.address.create({
      data: {
        ...data,
        isDefault: data.isDefault ?? addressCount === 0,
        userId,
      },
    });
  }

  static async updateAddress(
    userId: string,
    addressId: string,
    data: Partial<{
      fullName: string;
      phone: string;
      province: string;
      district: string;
      ward: string;
      addressDetail: string;
      isDefault: boolean;
    }>
  ) {
    const existing = await prisma.address.findFirst({
      where: { id: addressId, userId },
    });

    if (!existing) {
      throw ApiError.notFound('Không tìm thấy địa chỉ này');
    }

    if (data.isDefault) {
      await prisma.address.updateMany({
        where: { userId, id: { not: addressId } },
        data: { isDefault: false },
      });
    }

    return prisma.address.update({
      where: { id: addressId },
      data,
    });
  }

  static async deleteAddress(userId: string, addressId: string) {
    const existing = await prisma.address.findFirst({
      where: { id: addressId, userId },
    });

    if (!existing) {
      throw ApiError.notFound('Không tìm thấy địa chỉ cần xóa');
    }

    await prisma.address.delete({
      where: { id: addressId },
    });

    // If deleted address was default, make the most recent one default
    if (existing.isDefault) {
      const remaining = await prisma.address.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });
      if (remaining) {
        await prisma.address.update({
          where: { id: remaining.id },
          data: { isDefault: true },
        });
      }
    }

    return { message: 'Xóa địa chỉ thành công' };
  }

  static async setDefaultAddress(userId: string, addressId: string) {
    const existing = await prisma.address.findFirst({
      where: { id: addressId, userId },
    });

    if (!existing) {
      throw ApiError.notFound('Không tìm thấy địa chỉ này');
    }

    await prisma.address.updateMany({
      where: { userId },
      data: { isDefault: false },
    });

    return prisma.address.update({
      where: { id: addressId },
      data: { isDefault: true },
    });
  }
}
