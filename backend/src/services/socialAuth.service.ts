import { OAuth2Client } from 'google-auth-library';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export interface SocialProfile {
  providerId: string;
  email: string;
  name: string;
  avatar?: string;
}

let googleClient: OAuth2Client | null = null;

export class SocialAuthService {
  /** Xác minh Google ID token (credential nhận từ Google Identity Services ở frontend) */
  static async verifyGoogle(idToken: string): Promise<SocialProfile> {
    if (!env.GOOGLE_CLIENT_ID) {
      throw ApiError.badRequest('Đăng nhập Google chưa được cấu hình trên máy chủ');
    }
    googleClient ??= new OAuth2Client(env.GOOGLE_CLIENT_ID);

    let payload;
    try {
      const ticket = await googleClient.verifyIdToken({ idToken, audience: env.GOOGLE_CLIENT_ID });
      payload = ticket.getPayload();
    } catch {
      throw ApiError.unauthorized('Phiên đăng nhập Google không hợp lệ');
    }

    if (!payload?.sub || !payload.email) {
      throw ApiError.unauthorized('Không lấy được thông tin tài khoản Google');
    }
    if (!payload.email_verified) {
      throw ApiError.badRequest('Email Google của bạn chưa được xác minh');
    }

    return {
      providerId: payload.sub,
      email: payload.email.toLowerCase(),
      name: payload.name || payload.email.split('@')[0],
      avatar: payload.picture,
    };
  }

  /** Xác minh Facebook access token: kiểm tra token thuộc đúng App rồi lấy hồ sơ */
  static async verifyFacebook(accessToken: string): Promise<SocialProfile> {
    if (!env.FACEBOOK_APP_ID || !env.FACEBOOK_APP_SECRET) {
      throw ApiError.badRequest('Đăng nhập Facebook chưa được cấu hình trên máy chủ');
    }

    const appToken = `${env.FACEBOOK_APP_ID}|${env.FACEBOOK_APP_SECRET}`;
    const debugRes = await fetch(
      `https://graph.facebook.com/debug_token?input_token=${encodeURIComponent(accessToken)}&access_token=${encodeURIComponent(appToken)}`
    );
    const debug = (await debugRes.json()) as { data?: { is_valid?: boolean; app_id?: string; user_id?: string } };

    if (!debug.data?.is_valid || debug.data.app_id !== env.FACEBOOK_APP_ID || !debug.data.user_id) {
      throw ApiError.unauthorized('Phiên đăng nhập Facebook không hợp lệ');
    }

    const meRes = await fetch(
      `https://graph.facebook.com/v19.0/me?fields=id,name,email,picture.type(large)&access_token=${encodeURIComponent(accessToken)}`
    );
    const me = (await meRes.json()) as {
      id?: string;
      name?: string;
      email?: string;
      picture?: { data?: { url?: string } };
    };

    if (!me.id || me.id !== debug.data.user_id) {
      throw ApiError.unauthorized('Không lấy được thông tin tài khoản Facebook');
    }
    if (!me.email) {
      throw ApiError.badRequest(
        'Tài khoản Facebook chưa cấp quyền email. Vui lòng cho phép chia sẻ email hoặc dùng cách đăng nhập khác'
      );
    }

    return {
      providerId: me.id,
      email: me.email.toLowerCase(),
      name: me.name || me.email.split('@')[0],
      avatar: me.picture?.data?.url,
    };
  }
}
