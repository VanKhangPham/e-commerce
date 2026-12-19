import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { EmailService } from './email.service.js';
import { logger } from '../config/logger.js';

const formatVnd = (n: number) => `${n.toLocaleString('vi-VN')}₫`;

type NotificationKind = 'order' | 'review' | 'contact' | 'low_stock';

export interface AdminNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  description: string;
  link: string;
  createdAt: Date;
  isUnread: boolean;
}

async function getSettings() {
  return prisma.storeSetting.findUnique({ where: { id: 'default' } });
}

async function sendTelegram(text: string) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return;
  try {
    const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text, disable_web_page_preview: true }),
    });
    if (!res.ok) logger.warn({ status: res.status }, 'Gửi Telegram thất bại');
  } catch (err) {
    logger.warn({ err }, 'Gửi Telegram thất bại');
  }
}

export class NotificationService {
  /**
   * Thông báo trong trang quản trị, tổng hợp trực tiếp từ dữ liệu (không cần bảng riêng):
   * đơn hàng mới, đánh giá chờ duyệt, tin nhắn liên hệ chưa đọc, sản phẩm sắp hết hàng.
   */
  static async getAdminNotifications(userId: string) {
    const [user, settings] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { notificationsReadAt: true } }),
      getSettings(),
    ]);
    const readAt = user?.notificationsReadAt ?? new Date(0);
    const threshold = settings?.lowStockThreshold ?? 5;
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [orders, reviews, contacts, lowStock, lowStockCount] = await Promise.all([
      prisma.order.findMany({
        where: { createdAt: { gte: since } },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: { id: true, orderNumber: true, customerName: true, totalAmount: true, createdAt: true },
      }),
      prisma.review.findMany({
        where: { approved: false },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          rating: true,
          createdAt: true,
          user: { select: { name: true } },
          product: { select: { name: true } },
        },
      }),
      prisma.contactMessage.findMany({
        where: { isRead: false },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: { id: true, name: true, subject: true, createdAt: true },
      }),
      prisma.product.findMany({
        where: { stock: { lte: threshold } },
        orderBy: { stock: 'asc' },
        take: 10,
        select: { id: true, name: true, stock: true, updatedAt: true },
      }),
      prisma.product.count({ where: { stock: { lte: threshold } } }),
    ]);

    const items: AdminNotification[] = [
      ...orders.map((o) => ({
        id: `order-${o.id}`,
        kind: 'order' as const,
        title: `Đơn hàng mới #${o.orderNumber}`,
        description: `${o.customerName} vừa đặt hàng ${formatVnd(o.totalAmount)}`,
        link: '/admin/don-hang',
        createdAt: o.createdAt,
        isUnread: o.createdAt > readAt,
      })),
      ...reviews.map((r) => ({
        id: `review-${r.id}`,
        kind: 'review' as const,
        title: 'Đánh giá mới chờ duyệt',
        description: `${r.user.name} đánh giá ${r.rating} sao cho ${r.product.name}`,
        link: '/admin/danh-gia',
        createdAt: r.createdAt,
        isUnread: r.createdAt > readAt,
      })),
      ...contacts.map((c) => ({
        id: `contact-${c.id}`,
        kind: 'contact' as const,
        title: 'Tin nhắn liên hệ mới',
        description: `${c.name}: ${c.subject}`,
        link: '/admin/lien-he',
        createdAt: c.createdAt,
        isUnread: c.createdAt > readAt,
      })),
      ...lowStock.map((p) => ({
        id: `stock-${p.id}`,
        kind: 'low_stock' as const,
        title: p.stock === 0 ? 'Sản phẩm đã hết hàng' : 'Sản phẩm sắp hết hàng',
        description: `${p.name}: còn ${p.stock} sản phẩm`,
        link: '/admin/san-pham',
        createdAt: p.updatedAt,
        isUnread: p.updatedAt > readAt,
      })),
    ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    return {
      items: items.slice(0, 30),
      unreadCount: items.filter((i) => i.isUnread).length,
      summary: {
        pendingReviews: reviews.length,
        unreadContacts: contacts.length,
        lowStockProducts: lowStockCount,
      },
    };
  }

  static async markAllRead(userId: string) {
    await prisma.user.update({ where: { id: userId }, data: { notificationsReadAt: new Date() } });
  }

  /** Gọi sau khi tạo đơn: email cho admin + Telegram, tuỳ theo cài đặt cửa hàng */
  static async onOrderCreated(order: {
    orderNumber: string;
    customerName: string;
    customerPhone: string;
    totalAmount: number;
    paymentMethod: string;
  }) {
    const settings = await getSettings();
    const adminEmail = env.ADMIN_NOTIFY_EMAIL || settings?.email;
    const lines = [
      `Khách hàng: ${order.customerName} (${order.customerPhone})`,
      `Tổng tiền: ${formatVnd(order.totalAmount)}`,
      `Thanh toán: ${order.paymentMethod}`,
    ];

    if (settings?.notifyOrderEmail !== false && adminEmail) {
      void EmailService.sendAdminAlert(adminEmail, `Đơn hàng mới #${order.orderNumber}`, lines, `${env.CLIENT_URL}/admin/don-hang`);
    }
    if (settings?.notifyAdminTelegram) {
      void sendTelegram(`🛒 Đơn hàng mới #${order.orderNumber}\n${lines.join('\n')}`);
    }
  }

  /** Gọi sau khi tồn kho giảm: cảnh báo khi sản phẩm vừa chạm ngưỡng sắp hết hàng */
  static async checkLowStock(productIds: string[]) {
    if (productIds.length === 0) return;
    const settings = await getSettings();
    if (settings?.notifyLowStock === false) return;
    const threshold = settings?.lowStockThreshold ?? 5;

    const products = await prisma.product.findMany({
      where: { id: { in: productIds }, stock: { lte: threshold } },
      select: { name: true, stock: true },
    });
    if (products.length === 0) return;

    const lines = products.map((p) => `${p.name}: còn ${p.stock} sản phẩm`);
    const adminEmail = env.ADMIN_NOTIFY_EMAIL || settings?.email;
    if (adminEmail) {
      void EmailService.sendAdminAlert(adminEmail, 'Cảnh báo tồn kho thấp', lines, `${env.CLIENT_URL}/admin/san-pham`);
    }
    if (settings?.notifyAdminTelegram) {
      void sendTelegram(`⚠️ Tồn kho thấp\n${lines.join('\n')}`);
    }
  }

  /** Gửi email "đã có hàng" cho người đăng ký khi sản phẩm từ 0 chuyển sang còn hàng */
  static async notifyBackInStock(productId: string) {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { name: true, slug: true, price: true, thumbnail: true, stock: true },
    });
    if (!product || product.stock <= 0) return;

    const subs = await prisma.stockSubscription.findMany({
      where: { productId, notifiedAt: null },
      take: 500,
    });
    if (subs.length === 0) return;

    for (const sub of subs) {
      await EmailService.sendBackInStock(sub.email, product);
    }
    await prisma.stockSubscription.updateMany({
      where: { id: { in: subs.map((s) => s.id) } } satisfies Prisma.StockSubscriptionWhereInput,
      data: { notifiedAt: new Date() },
    });
    logger.info({ productId, count: subs.length }, 'Đã gửi thông báo có hàng trở lại');
  }
}
