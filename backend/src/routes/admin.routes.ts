import { Router } from 'express';
import { AdminController } from '../controllers/admin.controller.js';
import { AuthController } from '../controllers/auth.controller.js';
import { BackofficeController } from '../controllers/backoffice.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { upload } from '../middlewares/upload.js';
import { authLimiter } from '../middlewares/rateLimiter.js';
import { loginSchema } from '../validators/auth.validator.js';
import { createProductSchema, updateProductSchema } from '../validators/product.validator.js';
import { createCategorySchema, updateCategorySchema } from '../validators/category.validator.js';
import { updateOrderStatusSchema } from '../validators/order.validator.js';
import { createCouponSchema, updateCouponSchema } from '../validators/coupon.validator.js';
import { updateStoreSettingSchema } from '../validators/setting.validator.js';
import { idParamSchema } from '../validators/common.validator.js';
import {
  contactReadSchema,
  createBlogSchema,
  updateBlogSchema,
  createStaffSchema,
  changeRoleSchema,
} from '../validators/backoffice.validator.js';

const router = Router();

// 1. Admin Authentication (Separate from customer login)
router.post('/auth/login', authLimiter, validate(loginSchema), AuthController.adminLogin);

// Tất cả route bên dưới yêu cầu đăng nhập với vai trò ADMIN hoặc STAFF.
// Các thao tác nhạy cảm (cài đặt, nhân viên, mã giảm giá, khóa khách hàng, xóa dữ liệu) chỉ ADMIN.
router.use(requireAuth, requireRole('ADMIN', 'STAFF'));
const adminOnly = requireRole('ADMIN');

// 2. Dashboard & thông báo
router.get('/dashboard', AdminController.getDashboard);
router.get('/notifications', BackofficeController.getNotifications);
router.post('/notifications/read-all', BackofficeController.markNotificationsRead);

// 3. Products
router.get('/products', AdminController.listProducts);
router.post('/products', validate(createProductSchema), AdminController.createProduct);
router.put('/products/:id', validate(idParamSchema, 'params'), validate(updateProductSchema), AdminController.updateProduct);
router.delete('/products/:id', adminOnly, validate(idParamSchema, 'params'), AdminController.deleteProduct);
router.post('/upload', upload.single('image'), AdminController.uploadImage);

// 4. Categories
router.get('/categories', AdminController.listCategories);
router.post('/categories', adminOnly, validate(createCategorySchema), AdminController.createCategory);
router.put('/categories/:id', adminOnly, validate(idParamSchema, 'params'), validate(updateCategorySchema), AdminController.updateCategory);
router.delete('/categories/:id', adminOnly, validate(idParamSchema, 'params'), AdminController.deleteCategory);

// 5. Orders
router.get('/orders', AdminController.listOrders);
router.get('/orders/export', BackofficeController.exportOrders);
router.get('/orders/:id', validate(idParamSchema, 'params'), AdminController.getOrderById);
router.patch('/orders/:id/status', validate(idParamSchema, 'params'), validate(updateOrderStatusSchema), AdminController.updateOrderStatus);

// 6. Customers
router.get('/customers', AdminController.listCustomers);
router.get('/customers/:id', validate(idParamSchema, 'params'), AdminController.getCustomerDetail);
router.patch('/customers/:id/toggle-block', adminOnly, validate(idParamSchema, 'params'), AdminController.toggleBlockCustomer);

// 7. Coupons (chỉ ADMIN)
router.get('/coupons', adminOnly, AdminController.listCoupons);
router.post('/coupons', adminOnly, validate(createCouponSchema), AdminController.createCoupon);
router.put('/coupons/:id', adminOnly, validate(idParamSchema, 'params'), validate(updateCouponSchema), AdminController.updateCoupon);
router.delete('/coupons/:id', adminOnly, validate(idParamSchema, 'params'), AdminController.deleteCoupon);

// 8. Reviews
router.get('/reviews', AdminController.listReviews);
router.patch('/reviews/:id/approve', validate(idParamSchema, 'params'), AdminController.approveReview);
router.delete('/reviews/:id', validate(idParamSchema, 'params'), AdminController.deleteReview);

// 9. Store Settings
router.get('/settings', AdminController.getSettings);
router.put('/settings', adminOnly, validate(updateStoreSettingSchema), AdminController.updateSettings);

// 10. Tin nhắn liên hệ
router.get('/contacts', BackofficeController.listContacts);
router.patch('/contacts/:id/read', validate(idParamSchema, 'params'), validate(contactReadSchema), BackofficeController.setContactRead);
router.delete('/contacts/:id', adminOnly, validate(idParamSchema, 'params'), BackofficeController.deleteContact);

// 11. Newsletter
router.get('/newsletter', BackofficeController.listSubscribers);
router.get('/newsletter/export', BackofficeController.exportSubscribers);
router.delete('/newsletter/:id', adminOnly, validate(idParamSchema, 'params'), BackofficeController.deleteSubscriber);

// 12. Blog
router.get('/blog', BackofficeController.listBlogPosts);
router.post('/blog', validate(createBlogSchema), BackofficeController.createBlogPost);
router.post('/blog/upload', upload.single('image'), BackofficeController.uploadBlogImage);
router.put('/blog/:id', validate(idParamSchema, 'params'), validate(updateBlogSchema), BackofficeController.updateBlogPost);
router.delete('/blog/:id', adminOnly, validate(idParamSchema, 'params'), BackofficeController.deleteBlogPost);

// 13. Nhân viên & phân quyền (chỉ ADMIN)
router.get('/staff', adminOnly, BackofficeController.listStaff);
router.post('/staff', adminOnly, validate(createStaffSchema), BackofficeController.createStaff);
router.patch('/users/:id/role', adminOnly, validate(idParamSchema, 'params'), validate(changeRoleSchema), BackofficeController.changeRole);

export const adminRoutes = router;
