import { Router } from 'express';
import { SettingController } from '../controllers/setting.controller.js';
import { validate } from '../middlewares/validate.js';
import { publicFormLimiter } from '../middlewares/rateLimiter.js';
import { contactMessageSchema, newsletterSchema } from '../validators/setting.validator.js';

const router = Router();

router.get('/settings', SettingController.getSettings);
router.post('/contact', publicFormLimiter, validate(contactMessageSchema), SettingController.submitContact);
router.post('/newsletter', publicFormLimiter, validate(newsletterSchema), SettingController.subscribeNewsletter);

export const settingRoutes = router;
