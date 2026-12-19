import { Router } from 'express';
import { prisma } from '../config/prisma.js';
import { BackofficeController } from '../controllers/backoffice.controller.js';
import { authRoutes, userRoutes } from './auth.routes.js';
import { productRoutes } from './product.routes.js';
import { categoryRoutes } from './category.routes.js';
import { cartRoutes, wishlistRoutes } from './cart.routes.js';
import { orderRoutes } from './order.routes.js';
import { couponRoutes } from './coupon.routes.js';
import { reviewRoutes } from './review.routes.js';
import { blogRoutes } from './blog.routes.js';
import { adminRoutes } from './admin.routes.js';
import { settingRoutes } from './setting.routes.js';
import { paymentRoutes } from './payment.routes.js';

const apiRouter = Router();

// Health check endpoint
// Health check endpoint (kiểm tra cả kết nối DB, dùng cho Docker/uptime monitor)
apiRouter.get('/health', async (_req, res) => {
  let database: 'up' | 'down' = 'up';
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    database = 'down';
  }
  res.status(database === 'up' ? 200 : 503).json({
    status: database === 'up' ? 'OK' : 'DEGRADED',
    service: 'NOVA Commerce REST API',
    database,
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

// SEO: sitemap động (sản phẩm, danh mục, bài viết)
apiRouter.get('/sitemap.xml', BackofficeController.sitemap);

// Mount modules
apiRouter.use('/auth', authRoutes);
apiRouter.use('/user', userRoutes);
apiRouter.use('/products', productRoutes);
apiRouter.use('/categories', categoryRoutes);
apiRouter.use('/cart', cartRoutes);
apiRouter.use('/wishlist', wishlistRoutes);
apiRouter.use('/orders', orderRoutes);
apiRouter.use('/user/orders', orderRoutes);
apiRouter.use('/coupons', couponRoutes);
apiRouter.use('/reviews', reviewRoutes);
apiRouter.use('/blog', blogRoutes);
apiRouter.use('/admin', adminRoutes);
apiRouter.use('/payments', paymentRoutes);
apiRouter.use('/', settingRoutes);

export { apiRouter };
