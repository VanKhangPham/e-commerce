import { z } from 'zod';

export const contactReadSchema = z.object({
  isRead: z.boolean(),
});

const blogBase = {
  title: z.string().min(5, 'Tiêu đề phải có ít nhất 5 ký tự').max(200),
  slug: z.string().max(200).optional(),
  excerpt: z.string().min(10, 'Tóm tắt phải có ít nhất 10 ký tự').max(500),
  content: z.string().min(50, 'Nội dung phải có ít nhất 50 ký tự'),
  category: z.string().min(2).max(50),
  categoryName: z.string().min(2).max(100),
  coverImage: z.string().url('Ảnh bìa phải là URL hợp lệ'),
  authorName: z.string().min(2).max(100),
  authorAvatar: z.string().url().optional().nullable().or(z.literal('')),
  readTime: z.string().max(30).optional(),
  isFeatured: z.boolean().optional(),
  publishedAt: z.string().datetime({ offset: true }).optional().or(z.string().date().optional()),
};

export const createBlogSchema = z.object(blogBase);
export const updateBlogSchema = z.object(blogBase).partial();

export const createStaffSchema = z.object({
  name: z.string().min(2, 'Họ tên phải có ít nhất 2 ký tự').max(100),
  email: z.string().email('Email không hợp lệ'),
  password: z.string().min(8, 'Mật khẩu nhân viên phải có ít nhất 8 ký tự'),
  role: z.enum(['ADMIN', 'STAFF']),
});

export const changeRoleSchema = z.object({
  role: z.enum(['USER', 'STAFF', 'ADMIN']),
});

export const stockSubscribeSchema = z.object({
  email: z.string().email('Email không hợp lệ'),
});
