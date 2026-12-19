import path from 'path'
import { fileURLToPath } from 'url'
import { defineConfig } from 'vitest/config'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
// Windows: terminal mở ở "d:\" (chữ thường) khiến Vitest nạp 2 bản module và lỗi
// "Cannot read properties of undefined (reading 'config')". Chuẩn hoá ký tự ổ đĩa.
const root = __dirname.replace(/^[a-z]:/, (d) => d.toUpperCase())

// Cấu hình riêng cho test: không nạp plugin React/Tailwind của vite.config.ts
export default defineConfig({
  root,
  resolve: {
    alias: { '@': path.resolve(root, './src') },
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'node',
  },
})
