import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';

export class SettingService {
  // 1. Get Store Settings
  static async getSettings() {
    let setting = await prisma.storeSetting.findUnique({
      where: { id: 'default' },
    });

    if (!setting) {
      setting = await prisma.storeSetting.create({
        data: {
          id: 'default',
          storeName: 'NOVA Commerce',
          hotline: '1900 6868',
          email: 'support@nova.vn',
          address: 'Tầng 18, Keangnam Landmark 72, Đường Phạm Hùng, Q. Cầu Giấy, Hà Nội',
          standardShippingFee: 30000,
          freeShippingThreshold: 2000000,
        },
      });
    }

    return setting;
  }

  // 1b. Cấu hình công khai cho khách: không lộ cờ thông báo nội bộ, ngưỡng tồn kho...
  // VNPay/MoMo chỉ bật khi admin bật VÀ server đã cấu hình khoá cổng thanh toán.
  static async getPublicSettings() {
    const s = await this.getSettings();
    const vnpayReady = Boolean(env.VNPAY_TMN_CODE && env.VNPAY_HASH_SECRET);
    const momoReady = Boolean(env.MOMO_PARTNER_CODE && env.MOMO_ACCESS_KEY && env.MOMO_SECRET_KEY);
    return {
      storeName: s.storeName,
      hotline: s.hotline,
      email: s.email,
      address: s.address,
      slogan: s.slogan,
      standardShippingFee: s.standardShippingFee,
      freeShippingThreshold: s.freeShippingThreshold,
      enableCOD: s.enableCOD,
      enableBanking: s.enableBanking,
      enableMoMo: s.enableMoMo && momoReady,
      enableVNPay: s.enableVNPay && vnpayReady,
      bankBin: s.bankBin,
      bankName: s.bankName,
      bankAccountNumber: s.bankAccountNumber,
      bankAccountName: s.bankAccountName,
    };
  }

  // 2. Submit Contact Message
  static async submitContact(data: {
    name: string;
    email: string;
    phone?: string;
    subject: string;
    message: string;
  }) {
    const contact = await prisma.contactMessage.create({
      data: {
        name: data.name,
        email: data.email,
        phone: data.phone || null,
        subject: data.subject,
        message: data.message,
      },
    });

    return {
      message: 'Cảm ơn bạn đã liên hệ với NOVA Commerce! Đội ngũ hỗ trợ sẽ phản hồi trong 24 giờ làm việc.',
      contactId: contact.id,
    };
  }

  // 3. Subscribe Newsletter (bảng riêng, không trùng email)
  static async subscribeNewsletter(email: string) {
    await prisma.newsletterSubscriber.upsert({
      where: { email: email.toLowerCase() },
      update: { isActive: true },
      create: { email: email.toLowerCase() },
    });

    return {
      message: 'Đăng ký nhận bản tin thành công! Bạn sẽ nhận được các ưu đãi công nghệ sớm nhất.',
    };
  }
}
