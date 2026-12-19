import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

let transporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (!env.SMTP_HOST) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });
  }
  return transporter;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const formatVnd = (n: number) => `${n.toLocaleString('vi-VN')}₫`;

function layout(title: string, body: string) {
  return `<!DOCTYPE html><html><body style="margin:0;background:#f8fafc;font-family:Arial,sans-serif;color:#0f172a">
  <div style="max-width:560px;margin:24px auto;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:28px">
    <div style="font-size:22px;font-weight:900;margin-bottom:16px">NOVA <span style="font-size:11px;color:#94a3b8;letter-spacing:2px">COMMERCE</span></div>
    <h2 style="font-size:18px;margin:0 0 12px">${escapeHtml(title)}</h2>
    ${body}
    <p style="font-size:12px;color:#94a3b8;margin-top:28px">Email này được gửi tự động, vui lòng không trả lời.</p>
  </div></body></html>`;
}

export class EmailService {
  /** Gửi email. Không ném lỗi ra ngoài để không làm hỏng luồng nghiệp vụ chính. */
  static async send(to: string, subject: string, html: string): Promise<boolean> {
    const t = getTransporter();
    if (!t) {
      if (env.isDevelopment) {
        logger.info({ to, subject, text: html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() }, '[EMAIL - chưa cấu hình SMTP]');
      } else {
        logger.warn({ subject }, '[EMAIL] Chưa cấu hình SMTP_HOST, bỏ qua email');
      }
      return false;
    }
    try {
      await t.sendMail({ from: env.MAIL_FROM, to, subject, html });
      return true;
    } catch (err) {
      logger.error({ err, subject }, '[EMAIL] Gửi email thất bại');
      return false;
    }
  }

  static sendPasswordReset(to: string, name: string, resetUrl: string, ttlMinutes: number) {
    const html = layout(
      'Đặt lại mật khẩu',
      `<p style="font-size:14px">Xin chào ${escapeHtml(name)},</p>
       <p style="font-size:14px">Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn. Nhấn nút bên dưới để tạo mật khẩu mới. Liên kết có hiệu lực trong ${ttlMinutes} phút.</p>
       <p style="margin:24px 0"><a href="${escapeHtml(resetUrl)}" style="background:#0f172a;color:#fff;text-decoration:none;padding:12px 22px;border-radius:12px;font-weight:bold;font-size:14px">Đặt lại mật khẩu</a></p>
       <p style="font-size:12px;color:#64748b">Nếu bạn không yêu cầu, hãy bỏ qua email này. Mật khẩu của bạn sẽ không thay đổi.</p>`
    );
    return this.send(to, 'Đặt lại mật khẩu tài khoản NOVA Commerce', html);
  }

  static sendOrderConfirmation(
    to: string,
    order: {
      orderNumber: string;
      customerName: string;
      totalAmount: number;
      items: { productName: string; quantity: number; price: number }[];
    }
  ) {
    const rows = order.items
      .map(
        (i) =>
          `<tr><td style="padding:6px 0;font-size:13px">${escapeHtml(i.productName)} × ${i.quantity}</td><td style="text-align:right;font-size:13px">${formatVnd(i.price * i.quantity)}</td></tr>`
      )
      .join('');
    const html = layout(
      `Đặt hàng thành công #${order.orderNumber}`,
      `<p style="font-size:14px">Cảm ơn ${escapeHtml(order.customerName)} đã mua sắm tại NOVA Commerce. Đơn hàng của bạn đã được ghi nhận.</p>
       <table style="width:100%;border-collapse:collapse;margin:16px 0">${rows}
         <tr><td style="padding-top:10px;border-top:1px solid #e2e8f0;font-weight:bold">Tổng cộng</td><td style="padding-top:10px;border-top:1px solid #e2e8f0;text-align:right;font-weight:bold">${formatVnd(order.totalAmount)}</td></tr>
       </table>
       <p style="margin:20px 0"><a href="${escapeHtml(env.CLIENT_URL)}/tai-khoan" style="color:#4f46e5;font-weight:bold;font-size:14px">Theo dõi đơn hàng</a></p>`
    );
    return this.send(to, `Xác nhận đơn hàng #${order.orderNumber}`, html);
  }

  static sendOrderStatusUpdate(to: string, orderNumber: string, statusLabel: string) {
    const html = layout(
      `Cập nhật đơn hàng #${orderNumber}`,
      `<p style="font-size:14px">Đơn hàng <strong>#${escapeHtml(orderNumber)}</strong> của bạn đã chuyển sang trạng thái: <strong>${escapeHtml(statusLabel)}</strong>.</p>
       <p style="margin:20px 0"><a href="${escapeHtml(env.CLIENT_URL)}/tai-khoan" style="color:#4f46e5;font-weight:bold;font-size:14px">Xem chi tiết đơn hàng</a></p>`
    );
    return this.send(to, `Đơn hàng #${orderNumber}: ${statusLabel}`, html);
  }

  static sendEmailVerification(to: string, name: string, verifyUrl: string, ttlHours: number) {
    const html = layout(
      'Xác thực địa chỉ email',
      `<p style="font-size:14px">Xin chào ${escapeHtml(name)},</p>
       <p style="font-size:14px">Cảm ơn bạn đã đăng ký tài khoản NOVA Commerce. Nhấn nút bên dưới để xác thực email. Liên kết có hiệu lực trong ${ttlHours} giờ.</p>
       <p style="margin:24px 0"><a href="${escapeHtml(verifyUrl)}" style="background:#0f172a;color:#fff;text-decoration:none;padding:12px 22px;border-radius:12px;font-weight:bold;font-size:14px">Xác thực email</a></p>`
    );
    return this.send(to, 'Xác thực email tài khoản NOVA Commerce', html);
  }

  static sendBackInStock(to: string, product: { name: string; slug: string; price: number; thumbnail: string }) {
    const url = `${env.CLIENT_URL}/san-pham/${encodeURIComponent(product.slug)}`;
    const html = layout(
      'Sản phẩm bạn quan tâm đã có hàng',
      `<p style="font-size:14px"><strong>${escapeHtml(product.name)}</strong> đã có hàng trở lại với giá ${formatVnd(product.price)}.</p>
       <img src="${escapeHtml(product.thumbnail)}" alt="" style="max-width:200px;border-radius:12px;margin:12px 0" />
       <p style="margin:20px 0"><a href="${escapeHtml(url)}" style="background:#0f172a;color:#fff;text-decoration:none;padding:12px 22px;border-radius:12px;font-weight:bold;font-size:14px">Mua ngay</a></p>
       <p style="font-size:12px;color:#64748b">Số lượng có hạn, chúng tôi chỉ gửi thông báo này một lần.</p>`
    );
    return this.send(to, `${product.name} đã có hàng trở lại`, html);
  }

  /** Email nội bộ gửi quản trị viên (đơn mới, sắp hết hàng...) */
  static sendAdminAlert(to: string, subject: string, lines: string[], link?: string) {
    const html = layout(
      subject,
      `${lines.map((l) => `<p style="font-size:14px;margin:6px 0">${escapeHtml(l)}</p>`).join('')}
       ${link ? `<p style="margin:20px 0"><a href="${escapeHtml(link)}" style="color:#4f46e5;font-weight:bold;font-size:14px">Mở trang quản trị</a></p>` : ''}`
    );
    return this.send(to, `[NOVA Admin] ${subject}`, html);
  }
}
