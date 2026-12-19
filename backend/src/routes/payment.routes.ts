import { Router } from 'express';
import { PaymentController } from '../controllers/payment.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';
import { validate } from '../middlewares/validate.js';
import { idParamSchema } from '../validators/common.validator.js';

const router = Router();

// Cổng thanh toán gọi về (server-to-server), không cần đăng nhập: xác thực bằng chữ ký HMAC
router.get('/vnpay/ipn', PaymentController.vnpayIpn);
router.post('/momo/ipn', PaymentController.momoIpn);

// Trang /thanh-toan/ket-qua gọi để kiểm tra kết quả (cũng xác thực bằng chữ ký)
router.get('/vnpay/verify', PaymentController.vnpayVerify);
router.get('/momo/verify', PaymentController.momoVerify);

router.post('/:id/checkout', requireAuth, validate(idParamSchema, 'params'), PaymentController.createCheckout);

export const paymentRoutes = router;
