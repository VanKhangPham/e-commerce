import { OrderStatus, PaymentStatus, Prisma, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { getPagination, createPaginationMeta } from '../utils/pagination.js';

type PageQuery = { page?: string; limit?: string; search?: string };

/** Escape một ô CSV (RFC 4180) và chặn CSV injection khi mở bằng Excel */
function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let s = value instanceof Date ? value.toISOString() : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: string[], rows: unknown[][]): string {
  // BOM để Excel nhận đúng UTF-8 (tiếng Việt có dấu)
  return '﻿' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
}

export const slugify = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export class BackofficeService {
  // ───────────── Tin nhắn liên hệ ─────────────
  static async listContacts(query: PageQuery & { status?: string }) {
    const { page, limit, skip } = getPagination(query);
    const where: Prisma.ContactMessageWhereInput = {};
    if (query.status === 'unread') where.isRead = false;
    if (query.status === 'read') where.isRead = true;
    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { subject: { contains: q, mode: 'insensitive' } },
      ];
    }
    const [total, items, unreadCount] = await Promise.all([
      prisma.contactMessage.count({ where }),
      prisma.contactMessage.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: limit }),
      prisma.contactMessage.count({ where: { isRead: false } }),
    ]);
    return { items, unreadCount, pagination: createPaginationMeta(total, page, limit) };
  }

  static async setContactRead(id: string, isRead: boolean) {
    const exists = await prisma.contactMessage.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw ApiError.notFound('Không tìm thấy tin nhắn');
    return prisma.contactMessage.update({ where: { id }, data: { isRead } });
  }

  static async deleteContact(id: string) {
    const exists = await prisma.contactMessage.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw ApiError.notFound('Không tìm thấy tin nhắn');
    await prisma.contactMessage.delete({ where: { id } });
  }

  // ───────────── Bản tin (Newsletter) ─────────────
  static async listSubscribers(query: PageQuery) {
    const { page, limit, skip } = getPagination(query);
    const where: Prisma.NewsletterSubscriberWhereInput = query.search?.trim()
      ? { email: { contains: query.search.trim(), mode: 'insensitive' } }
      : {};
    const [total, items] = await Promise.all([
      prisma.newsletterSubscriber.count({ where }),
      prisma.newsletterSubscriber.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: limit }),
    ]);
    return { items, pagination: createPaginationMeta(total, page, limit) };
  }

  static async deleteSubscriber(id: string) {
    await prisma.newsletterSubscriber.delete({ where: { id } }).catch(() => {
      throw ApiError.notFound('Không tìm thấy người đăng ký');
    });
  }

  static async exportSubscribersCsv() {
    const subs = await prisma.newsletterSubscriber.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'desc' },
    });
    return toCsv(
      ['Email', 'Ngày đăng ký'],
      subs.map((s) => [s.email, s.createdAt])
    );
  }

  // ───────────── Blog ─────────────
  static async listBlogPosts(query: PageQuery) {
    const { page, limit, skip } = getPagination(query);
    const where: Prisma.BlogPostWhereInput = query.search?.trim()
      ? { title: { contains: query.search.trim(), mode: 'insensitive' } }
      : {};
    const [total, items] = await Promise.all([
      prisma.blogPost.count({ where }),
      prisma.blogPost.findMany({ where, orderBy: { publishedAt: 'desc' }, skip, take: limit }),
    ]);
    return { items, pagination: createPaginationMeta(total, page, limit) };
  }

  static async createBlogPost(data: BlogInput) {
    const slug = slugify(data.slug || data.title);
    if (!slug) throw ApiError.badRequest('Không tạo được đường dẫn (slug) từ tiêu đề');
    if (await prisma.blogPost.findUnique({ where: { slug } })) {
      throw ApiError.conflict('Đường dẫn (slug) bài viết đã tồn tại');
    }
    return prisma.blogPost.create({
      data: {
        ...data,
        slug,
        readTime: data.readTime || estimateReadTime(data.content),
        publishedAt: data.publishedAt ? new Date(data.publishedAt) : new Date(),
      },
    });
  }

  static async updateBlogPost(id: string, data: Partial<BlogInput>) {
    const existing = await prisma.blogPost.findUnique({ where: { id } });
    if (!existing) throw ApiError.notFound('Không tìm thấy bài viết');

    let slug: string | undefined;
    if (data.slug !== undefined) {
      slug = slugify(data.slug);
      if (slug !== existing.slug && (await prisma.blogPost.findUnique({ where: { slug } }))) {
        throw ApiError.conflict('Đường dẫn (slug) bài viết đã tồn tại');
      }
    }

    return prisma.blogPost.update({
      where: { id },
      data: {
        ...data,
        ...(slug && { slug }),
        ...(data.content && !data.readTime && { readTime: estimateReadTime(data.content) }),
        ...(data.publishedAt && { publishedAt: new Date(data.publishedAt) }),
      },
    });
  }

  static async deleteBlogPost(id: string) {
    const existing = await prisma.blogPost.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw ApiError.notFound('Không tìm thấy bài viết');
    await prisma.blogPost.delete({ where: { id } });
  }

  // ───────────── Nhân viên (phân quyền) ─────────────
  static async listStaff() {
    return prisma.user.findMany({
      where: { role: { in: [Role.ADMIN, Role.STAFF] } },
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
      select: { id: true, name: true, email: true, phone: true, role: true, isBlocked: true, createdAt: true },
    });
  }

  static async createStaff(data: { name: string; email: string; password: string; role: 'ADMIN' | 'STAFF' }) {
    const email = data.email.toLowerCase();
    if (await prisma.user.findUnique({ where: { email } })) {
      throw ApiError.conflict('Email này đã được sử dụng. Hãy đổi vai trò của tài khoản đó thay vì tạo mới');
    }
    return prisma.user.create({
      data: {
        name: data.name,
        email,
        password: await bcrypt.hash(data.password, 10),
        role: data.role,
        emailVerified: true,
        cart: { create: {} },
      },
      select: { id: true, name: true, email: true, role: true, isBlocked: true, createdAt: true },
    });
  }

  static async changeRole(actorId: string, targetId: string, role: Role) {
    if (actorId === targetId) {
      throw ApiError.badRequest('Bạn không thể tự thay đổi vai trò của chính mình');
    }
    const target = await prisma.user.findUnique({ where: { id: targetId } });
    if (!target) throw ApiError.notFound('Không tìm thấy tài khoản');

    // Luôn giữ lại ít nhất một quản trị viên
    if (target.role === Role.ADMIN && role !== Role.ADMIN) {
      const adminCount = await prisma.user.count({ where: { role: Role.ADMIN, isBlocked: false } });
      if (adminCount <= 1) throw ApiError.badRequest('Hệ thống cần ít nhất một quản trị viên');
    }

    const [updated] = await prisma.$transaction([
      prisma.user.update({
        where: { id: targetId },
        data: { role },
        select: { id: true, name: true, email: true, role: true, isBlocked: true, createdAt: true },
      }),
      // Thu hồi phiên để quyền mới có hiệu lực ngay
      prisma.refreshToken.updateMany({ where: { userId: targetId, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
    return updated;
  }

  // ───────────── Báo cáo ─────────────
  static async exportOrdersCsv(query: { from?: string; to?: string; status?: string }) {
    const where: Prisma.OrderWhereInput = {};
    if (query.from || query.to) {
      where.createdAt = {
        ...(query.from && { gte: new Date(query.from) }),
        ...(query.to && { lte: new Date(`${query.to}T23:59:59.999`) }),
      };
    }
    if (query.status && query.status !== 'all' && query.status in OrderStatus) {
      where.orderStatus = query.status as OrderStatus;
    }

    const orders = await prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 10000,
      include: { items: { select: { productName: true, quantity: true } } },
    });

    return toCsv(
      [
        'Mã đơn', 'Ngày đặt', 'Khách hàng', 'Điện thoại', 'Email', 'Địa chỉ',
        'Sản phẩm', 'Tạm tính', 'Phí ship', 'Giảm giá', 'Tổng tiền',
        'Thanh toán', 'TT thanh toán', 'Trạng thái', 'Mã giảm giá', 'Đơn vị VC', 'Mã vận đơn',
      ],
      orders.map((o) => {
        const a = o.shippingAddress as Record<string, string>;
        return [
          o.orderNumber,
          o.createdAt,
          o.customerName,
          o.customerPhone,
          o.customerEmail,
          [a?.addressDetail, a?.ward, a?.district, a?.province].filter(Boolean).join(', '),
          o.items.map((i) => `${i.productName} x${i.quantity}`).join('; '),
          o.subtotal,
          o.shippingFee,
          o.discountAmount,
          o.totalAmount,
          o.paymentMethod,
          o.paymentStatus === PaymentStatus.PAID ? 'Đã thanh toán' : o.paymentStatus,
          o.orderStatus,
          o.couponCode,
          o.shippingCarrier,
          o.trackingCode,
        ];
      })
    );
  }

  // ───────────── Công khai: báo khi có hàng ─────────────
  static async subscribeStock(productId: string, email: string) {
    const product = await prisma.product.findUnique({ where: { id: productId }, select: { stock: true } });
    if (!product) throw ApiError.notFound('Không tìm thấy sản phẩm');
    if (product.stock > 0) throw ApiError.badRequest('Sản phẩm hiện đang còn hàng');

    await prisma.stockSubscription.upsert({
      where: { productId_email: { productId, email: email.toLowerCase() } },
      update: { notifiedAt: null },
      create: { productId, email: email.toLowerCase() },
    });
    return { message: 'Chúng tôi sẽ gửi email cho bạn ngay khi sản phẩm có hàng trở lại' };
  }

  // ───────────── Công khai: sitemap.xml ─────────────
  static async buildSitemap() {
    const base = env.CLIENT_URL;
    const [products, categories, posts] = await Promise.all([
      prisma.product.findMany({ select: { slug: true, updatedAt: true } }),
      prisma.category.findMany({ select: { slug: true } }),
      prisma.blogPost.findMany({ select: { slug: true, updatedAt: true } }),
    ]);

    const staticPaths = ['/', '/san-pham', '/tin-tuc', '/gioi-thieu', '/lien-he', '/faq'];
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const url = (loc: string, lastmod?: Date, priority = '0.6') =>
      `<url><loc>${esc(base + loc)}</loc>${lastmod ? `<lastmod>${lastmod.toISOString().slice(0, 10)}</lastmod>` : ''}<priority>${priority}</priority></url>`;

    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...staticPaths.map((p) => url(p, undefined, p === '/' ? '1.0' : '0.7')),
      ...categories.map((c) => url(`/danh-muc/${encodeURIComponent(c.slug)}`, undefined, '0.7')),
      ...products.map((p) => url(`/san-pham/${encodeURIComponent(p.slug)}`, p.updatedAt, '0.8')),
      ...posts.map((p) => url(`/tin-tuc/${encodeURIComponent(p.slug)}`, p.updatedAt, '0.5')),
      '</urlset>',
    ].join('\n');
  }
}

export interface BlogInput {
  title: string;
  slug?: string;
  excerpt: string;
  content: string;
  category: string;
  categoryName: string;
  coverImage: string;
  authorName: string;
  authorAvatar?: string | null;
  readTime?: string;
  isFeatured?: boolean;
  publishedAt?: string;
}

function estimateReadTime(content: string) {
  const words = content.trim().split(/\s+/).length;
  return `${Math.max(1, Math.round(words / 200))} phút đọc`;
}
