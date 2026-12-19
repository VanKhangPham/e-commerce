import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const isProduction = process.env.NODE_ENV === 'production';
const isDevelopment = (process.env.NODE_ENV || 'development') === 'development';
const configuredMaxFileSize = Number.parseInt(process.env.MAX_FILE_SIZE || '5242880', 10);

if (!Number.isSafeInteger(configuredMaxFileSize) || configuredMaxFileSize <= 0) {
  throw new Error('Cấu hình lỗi: MAX_FILE_SIZE phải là số nguyên dương tính bằng byte.');
}

const maxFileSize =
  process.env.VERCEL === '1'
    ? Math.min(configuredMaxFileSize, 4 * 1024 * 1024)
    : configuredMaxFileSize;

// Bắt buộc phải có, thiếu là báo lỗi rõ ràng (mọi môi trường)
function requireEnv(name: string, hint?: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(
      `Cấu hình lỗi: Thiếu biến môi trường ${name} trong file .env.` +
        (hint ? ` ${hint}` : '')
    );
  }
  return value;
}

// In production, enforce strong secrets and valid database URL
if (isProduction) {
  if (
    !process.env.JWT_ACCESS_SECRET ||
    process.env.JWT_ACCESS_SECRET.length < 32 ||
    process.env.JWT_ACCESS_SECRET.includes('nova_super_secure')
  ) {
    throw new Error(
      'Cấu hình bảo mật lỗi: Môi trường Production bắt buộc phải cấu hình JWT_ACCESS_SECRET riêng biệt, an toàn (tối thiểu 32 ký tự).'
    );
  }

  if (
    !process.env.JWT_REFRESH_SECRET ||
    process.env.JWT_REFRESH_SECRET.length < 32 ||
    process.env.JWT_REFRESH_SECRET.includes('nova_super_secure')
  ) {
    throw new Error(
      'Cấu hình bảo mật lỗi: Môi trường Production bắt buộc phải cấu hình JWT_REFRESH_SECRET riêng biệt, an toàn (tối thiểu 32 ký tự).'
    );
  }

  if (!process.env.DATABASE_URL) {
    throw new Error('Cấu hình cơ sở dữ liệu lỗi: Thiếu biến môi trường DATABASE_URL trong Production.');
  }
}

// Kiểm tra SUPABASE_URL hợp lệ
const supabaseUrl = requireEnv(
  'SUPABASE_URL',
  'Lấy ở Supabase Dashboard → Project Settings → API (dạng https://xxxx.supabase.co).'
);
try {
  new URL(supabaseUrl);
} catch {
  throw new Error(
    `Cấu hình Supabase lỗi: SUPABASE_URL không phải URL hợp lệ (đang là "${supabaseUrl}").`
  );
}

const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

export const env = {
  PORT: parseInt(process.env.PORT || '5000', 10),
  NODE_ENV: process.env.NODE_ENV || 'development',
  CLIENT_ORIGIN: clientOrigin,
  // URL công khai của frontend, dùng để tạo link trong email (đặt lại mật khẩu...)
  CLIENT_URL: (process.env.CLIENT_URL || clientOrigin.split(',')[0]).trim().replace(/\/$/, ''),
  DATABASE_URL: requireEnv('DATABASE_URL'),
  // Không còn secret mặc định trong code: thiếu là dừng ngay ở mọi môi trường
  JWT_ACCESS_SECRET: requireEnv('JWT_ACCESS_SECRET'),
  JWT_REFRESH_SECRET: requireEnv('JWT_REFRESH_SECRET'),
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  MAX_FILE_SIZE: maxFileSize,

  SUPABASE_URL: supabaseUrl,
  SUPABASE_SERVICE_ROLE_KEY: requireEnv(
    'SUPABASE_SERVICE_ROLE_KEY',
    'Lấy ở Supabase Dashboard → Project Settings → API (chỉ dùng ở server, không đưa lên client).'
  ),
  SUPABASE_STORAGE_BUCKET: requireEnv(
    'SUPABASE_STORAGE_BUCKET',
    'Ví dụ: nova-image (phải khớp chính xác tên bucket đã tạo).'
  ),

  // Email (SMTP). Để trống SMTP_HOST thì email chỉ được ghi ra log ở môi trường dev.
  SMTP_HOST: process.env.SMTP_HOST?.trim() || '',
  SMTP_PORT: parseInt(process.env.SMTP_PORT || '587', 10),
  SMTP_SECURE: process.env.SMTP_SECURE === 'true',
  SMTP_USER: process.env.SMTP_USER?.trim() || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  MAIL_FROM: process.env.MAIL_FROM?.trim() || 'NOVA Commerce <no-reply@nova.vn>',

  // Số proxy đứng trước app (Nginx, Vercel, Render...) để lấy đúng IP client cho rate limit
  TRUST_PROXY: parseInt(process.env.TRUST_PROXY || '1', 10),

  // URL công khai của chính API (dùng cho callback/IPN của VNPay, MoMo). Ví dụ https://api.nova.vn
  API_PUBLIC_URL: (process.env.API_PUBLIC_URL || `http://localhost:${process.env.PORT || '5000'}`)
    .trim()
    .replace(/\/$/, ''),

  // Cookie chứa refresh token (httpOnly). Frontend và API khác domain thì cần SameSite=none + Secure
  COOKIE_SAMESITE: (process.env.COOKIE_SAMESITE || (isProduction ? 'none' : 'lax')) as 'lax' | 'strict' | 'none',
  COOKIE_SECURE: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : isProduction,
  COOKIE_DOMAIN: process.env.COOKIE_DOMAIN?.trim() || undefined,

  // Đăng nhập mạng xã hội
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID?.trim() || '',
  FACEBOOK_APP_ID: process.env.FACEBOOK_APP_ID?.trim() || '',
  FACEBOOK_APP_SECRET: process.env.FACEBOOK_APP_SECRET?.trim() || '',

  // Thông báo quản trị
  ADMIN_NOTIFY_EMAIL: process.env.ADMIN_NOTIFY_EMAIL?.trim() || '',
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN?.trim() || '',
  TELEGRAM_CHAT_ID: process.env.TELEGRAM_CHAT_ID?.trim() || '',

  // Giám sát lỗi
  SENTRY_DSN: process.env.SENTRY_DSN?.trim() || '',
  LOG_LEVEL: process.env.LOG_LEVEL?.trim() || (isProduction ? 'info' : 'debug'),

  // VNPay (sandbox: https://sandbox.vnpayment.vn/paymentv2/vpcpay.html)
  VNPAY_TMN_CODE: process.env.VNPAY_TMN_CODE?.trim() || '',
  VNPAY_HASH_SECRET: process.env.VNPAY_HASH_SECRET?.trim() || '',
  VNPAY_URL: process.env.VNPAY_URL?.trim() || 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html',

  // MoMo (sandbox: https://test-payment.momo.vn)
  MOMO_PARTNER_CODE: process.env.MOMO_PARTNER_CODE?.trim() || '',
  MOMO_ACCESS_KEY: process.env.MOMO_ACCESS_KEY?.trim() || '',
  MOMO_SECRET_KEY: process.env.MOMO_SECRET_KEY?.trim() || '',
  MOMO_ENDPOINT: process.env.MOMO_ENDPOINT?.trim() || 'https://test-payment.momo.vn/v2/gateway/api/create',

  isDevelopment,
  isProduction,
};