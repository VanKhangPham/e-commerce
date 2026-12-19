import { Router } from 'express';
import { ProductController } from '../controllers/product.controller.js';
import { validate } from '../middlewares/validate.js';
import { publicFormLimiter } from '../middlewares/rateLimiter.js';
import { BackofficeController } from '../controllers/backoffice.controller.js';
import { stockSubscribeSchema } from '../validators/backoffice.validator.js';
import { listProductsQuerySchema } from '../validators/product.validator.js';
import { idParamSchema, slugParamSchema } from '../validators/common.validator.js';

const router = Router();

// Đăng ký nhận email khi sản phẩm hết hàng có hàng trở lại
router.post('/:id/notify-stock', publicFormLimiter, validate(idParamSchema, 'params'), validate(stockSubscribeSchema), BackofficeController.subscribeStock);

router.get('/', validate(listProductsQuerySchema, 'query'), ProductController.listProducts);
router.get('/search/suggestions', ProductController.getSearchSuggestions);
router.get('/slug/:slug', validate(slugParamSchema, 'params'), ProductController.getProductBySlug);
router.get('/:id', validate(idParamSchema, 'params'), ProductController.getProductById);
router.get('/:id/related', validate(idParamSchema, 'params'), ProductController.getRelatedProducts);

export const productRoutes = router;
