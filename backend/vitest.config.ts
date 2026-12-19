import path from 'path'
import { fileURLToPath } from 'url'
import { defineConfig } from 'vitest/config';

// Test không bao giờ chạm DB/dịch vụ thật: mọi biến nhạy cảm bị ghi đè bằng giá trị giả.
// (dotenv không ghi đè biến đã tồn tại, nên file .env thật bị bỏ qua cho các khoá này.)
const __dirname = path.dirname(fileURLToPath(import.meta.url))
// Windows: terminal mở ở "d:\" (chữ thường) khiến Vitest nạp 2 bản module và lỗi
// "Cannot read properties of undefined (reading 'config')". Chuẩn hoá ký tự ổ đĩa.
const root = __dirname.replace(/^[a-z]:/, (d) => d.toUpperCase())

export default defineConfig({
  root,
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      DATABASE_URL: 'postgresql://x:x@127.0.0.1:1/x',
      DIRECT_URL: 'postgresql://x:x@127.0.0.1:1/x',
      JWT_ACCESS_SECRET: 'test-access-secret-0123456789abcdef',
      JWT_REFRESH_SECRET: 'test-refresh-secret-0123456789abcdef',
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'test-key',
      SUPABASE_STORAGE_BUCKET: 'test',
      CLIENT_ORIGIN: 'http://localhost:5173',
      CLIENT_URL: 'http://localhost:5173',
      SMTP_HOST: '',
      SMTP_USER: '',
      SMTP_PASS: '',
      GOOGLE_CLIENT_ID: '',
      FACEBOOK_APP_ID: '',
      FACEBOOK_APP_SECRET: '',
      TELEGRAM_BOT_TOKEN: '',
      TELEGRAM_CHAT_ID: '',
      SENTRY_DSN: '',
      VNPAY_TMN_CODE: 'TESTCODE',
      VNPAY_HASH_SECRET: 'TESTSECRETTESTSECRETTESTSECRET12',
      MOMO_PARTNER_CODE: 'MOMOTEST',
      MOMO_ACCESS_KEY: 'testaccess',
      MOMO_SECRET_KEY: 'testsecret',
    },
  },
});
