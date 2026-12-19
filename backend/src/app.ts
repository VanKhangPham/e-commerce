import express, { Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import cookieParser from 'cookie-parser';
import { randomUUID } from 'crypto';
import compression from 'compression';
import swaggerUi from 'swagger-ui-express';

import './config/sentry.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { apiLimiter } from './middlewares/rateLimiter.js';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';
import { apiRouter } from './routes/index.js';
import { swaggerDocument } from './config/swagger.js';

export const createApp = (): Express => {
  const app = express();

  // Chạy sau reverse proxy (Nginx/Vercel/Render): cần để rate limit lấy đúng IP client
  app.set('trust proxy', env.TRUST_PROXY);
  app.disable('x-powered-by');

  // 1. Security & Core Middlewares
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const allowedOrigins = env.isProduction
    ? env.CLIENT_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean)
    : [
        ...env.CLIENT_ORIGIN.split(',').map((o) => o.trim()),
        'http://localhost:5173',
        'http://127.0.0.1:5173',
      ].filter(Boolean);

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error(`CORS blocked for origin: ${origin}`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    })
  );

  app.use(compression());
  // Log request có cấu trúc, mỗi request có id riêng (trả về qua header X-Request-Id)
  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const id = (req.headers['x-request-id'] as string) || randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },
      autoLogging: { ignore: (req) => req.url === '/api/health' },
      customLogLevel: (_req, res, err) =>
        err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
      serializers: {
        req: (req) => ({ id: req.id, method: req.method, url: req.url }),
        res: (res) => ({ statusCode: res.statusCode }),
      },
    })
  );
  app.use(cookieParser());
  // Upload ảnh đi qua multer (multipart), nên JSON không cần giới hạn lớn
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  // 3. Swagger UI Documentation
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

  // 4. Rate Limiting on API endpoints
  app.use('/api', apiLimiter);

  // 5. Mount API Routes
  app.use('/api', apiRouter);

  // 6. Error Handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};

const app = createApp();
export default app;
