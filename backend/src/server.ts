import { createApp } from './app.js';
import { env } from './config/env.js';
import { prisma } from './config/prisma.js';
import { logger } from './config/logger.js';
import { captureException } from './config/sentry.js';
import { AuthService } from './services/auth.service.js';

const TOKEN_CLEANUP_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 giờ

const app = createApp();

const startServer = async () => {
  try {
    // Verify database connection
    await prisma.$connect();
    console.log('✓ Kết nối cơ sở dữ liệu PostgreSQL thành công');

    const server = app.listen(env.PORT, () => {
      console.log('==================================================');
      console.log(`🚀 NOVA Commerce Backend Server đang chạy`);
      console.log(`📡 URL API:        http://localhost:${env.PORT}/api`);
      console.log(`📚 Swagger Docs:   http://localhost:${env.PORT}/api/docs`);
      console.log(`🩺 Health Check:   http://localhost:${env.PORT}/api/health`);
      console.log(`🌐 Frontend CORS:  ${env.CLIENT_ORIGIN}`);
      console.log(`⚙️  Môi trường:     ${env.NODE_ENV}`);
      console.log('==================================================');
    });

    // Dọn refresh/reset token hết hạn định kỳ
    const runCleanup = () =>
      AuthService.cleanupExpiredTokens()
        .then(({ refresh, reset }) => {
          if (refresh || reset) logger.info({ refresh, reset }, 'Đã dọn token hết hạn');
        })
        .catch((err) => logger.error({ err }, 'Dọn token thất bại'));
    runCleanup();
    const cleanupTimer = setInterval(runCleanup, TOKEN_CLEANUP_INTERVAL_MS);
    cleanupTimer.unref();

    // Graceful Shutdown
    const shutdown = async (signal: string) => {
      console.log(`\nNhận tín hiệu ${signal}. Đang đóng các kết nối...`);
      clearInterval(cleanupTimer);
      server.close(async () => {
        await prisma.$disconnect();
        console.log('✓ Đã ngắt kết nối cơ sở dữ liệu. Tiến trình dừng an toàn.');
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    logger.fatal({ err: error }, 'Không thể khởi động máy chủ');
    await prisma.$disconnect();
    process.exit(1);
  }
};

process.on('unhandledRejection', (reason) => {
  logger.error({ err: reason }, 'Unhandled promise rejection');
  captureException(reason);
});

startServer();
