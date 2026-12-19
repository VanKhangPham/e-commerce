import { Request, Response } from 'express';
import { Role } from '@prisma/client';
import { BackofficeService } from '../services/backoffice.service.js';
import { NotificationService } from '../services/notification.service.js';
import { uploadImageToStorage } from '../services/storage.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const sendCsv = (res: Response, filename: string, csv: string) => {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(csv);
};

const today = () => new Date().toISOString().slice(0, 10);

export class BackofficeController {
  // Thông báo
  static getNotifications = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) throw ApiError.unauthorized();
    const data = await NotificationService.getAdminNotifications(req.user.id);
    return ApiResponse.success({ res, data });
  });

  static markNotificationsRead = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) throw ApiError.unauthorized();
    await NotificationService.markAllRead(req.user.id);
    return ApiResponse.success({ res, message: 'Đã đánh dấu đọc tất cả', data: null });
  });

  // Liên hệ
  static listContacts = asyncHandler(async (req: Request, res: Response) => {
    const { items, unreadCount, pagination } = await BackofficeService.listContacts(req.query);
    return ApiResponse.success({ res, data: { items, unreadCount }, pagination });
  });

  static setContactRead = asyncHandler(async (req: Request, res: Response) => {
    const data = await BackofficeService.setContactRead(req.params.id, Boolean(req.body.isRead));
    return ApiResponse.success({ res, data });
  });

  static deleteContact = asyncHandler(async (req: Request, res: Response) => {
    await BackofficeService.deleteContact(req.params.id);
    return ApiResponse.success({ res, message: 'Đã xóa tin nhắn', data: null });
  });

  // Newsletter
  static listSubscribers = asyncHandler(async (req: Request, res: Response) => {
    const { items, pagination } = await BackofficeService.listSubscribers(req.query);
    return ApiResponse.success({ res, data: items, pagination });
  });

  static deleteSubscriber = asyncHandler(async (req: Request, res: Response) => {
    await BackofficeService.deleteSubscriber(req.params.id);
    return ApiResponse.success({ res, message: 'Đã xóa người đăng ký', data: null });
  });

  static exportSubscribers = asyncHandler(async (_req: Request, res: Response) => {
    sendCsv(res, `newsletter-${today()}.csv`, await BackofficeService.exportSubscribersCsv());
  });

  // Blog
  static listBlogPosts = asyncHandler(async (req: Request, res: Response) => {
    const { items, pagination } = await BackofficeService.listBlogPosts(req.query);
    return ApiResponse.success({ res, data: items, pagination });
  });

  static createBlogPost = asyncHandler(async (req: Request, res: Response) => {
    const data = await BackofficeService.createBlogPost(req.body);
    return ApiResponse.created({ res, message: 'Đã tạo bài viết', data });
  });

  static updateBlogPost = asyncHandler(async (req: Request, res: Response) => {
    const data = await BackofficeService.updateBlogPost(req.params.id, req.body);
    return ApiResponse.success({ res, message: 'Đã cập nhật bài viết', data });
  });

  static deleteBlogPost = asyncHandler(async (req: Request, res: Response) => {
    await BackofficeService.deleteBlogPost(req.params.id);
    return ApiResponse.success({ res, message: 'Đã xóa bài viết', data: null });
  });

  static uploadBlogImage = asyncHandler(async (req: Request, res: Response) => {
    if (!req.file) throw ApiError.badRequest('Vui lòng chọn ảnh');
    const { url } = await uploadImageToStorage(req.file, 'blog');
    return ApiResponse.created({ res, data: { url } });
  });

  // Nhân viên
  static listStaff = asyncHandler(async (_req: Request, res: Response) => {
    return ApiResponse.success({ res, data: await BackofficeService.listStaff() });
  });

  static createStaff = asyncHandler(async (req: Request, res: Response) => {
    const data = await BackofficeService.createStaff(req.body);
    return ApiResponse.created({ res, message: 'Đã tạo tài khoản nhân viên', data });
  });

  static changeRole = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) throw ApiError.unauthorized();
    const data = await BackofficeService.changeRole(req.user.id, req.params.id, req.body.role as Role);
    return ApiResponse.success({ res, message: 'Đã cập nhật vai trò', data });
  });

  // Báo cáo
  static exportOrders = asyncHandler(async (req: Request, res: Response) => {
    const csv = await BackofficeService.exportOrdersCsv(req.query as Record<string, string>);
    sendCsv(res, `don-hang-${today()}.csv`, csv);
  });

  // Công khai
  static subscribeStock = asyncHandler(async (req: Request, res: Response) => {
    const result = await BackofficeService.subscribeStock(req.params.id, req.body.email);
    return ApiResponse.success({ res, message: result.message, data: null });
  });

  static sitemap = asyncHandler(async (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(await BackofficeService.buildSitemap());
  });
}
