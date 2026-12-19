import crypto from 'crypto';
import { OrderStatus, PaymentMethod, PaymentStatus } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Thanh toán online qua VNPay (v2.1.0) và MoMo (API v2, captureWallet).
 *
 * Luồng chung:
 *  1. Khách đặt đơn (paymentMethod = VNPAY/MOMO, paymentStatus = PENDING)
 *  2. POST /payments/:orderId/checkout -> tạo URL cổng thanh toán, chuyển khách sang đó
 *  3. Cổng gọi IPN (server-to-server) -> backend kiểm chữ ký + số tiền -> đánh dấu PAID
 *  4. Cổng chuyển khách về CLIENT_URL/thanh-toan/ket-qua -> frontend gọi /verify để hiển thị kết quả
 *     (/verify cũng cập nhật đơn nếu IPN chưa tới, ví dụ khi chạy localhost không nhận được IPN)
 *
 * Mọi cập nhật đều idempotent: gọi IPN nhiều lần không ghi đè đơn đã PAID.
 */

export type PaymentProvider = 'vnpay' | 'momo';

export interface PaymentResult {
  success: boolean;
  message: string;
  orderId?: string;
  orderNumber?: string;
}

// ---------------------------------------------------------------------------
// Mã giao dịch gửi sang cổng: duy nhất cho mỗi lần thanh toán, chỉ gồm chữ và số.
// "NOVA-20261218-AB12CD34" -> "NOVA20261218AB12CD34" + "T" + thời điểm (base36)
// ---------------------------------------------------------------------------
function buildTxnRef(orderNumber: string): string {
  return `${orderNumber.replace(/[^A-Za-z0-9]/g, '')}T${Date.now().toString(36).toUpperCase()}`;
}

async function findOrderByTxnRef(ref: string) {
  // Lần thanh toán gần nhất lưu ref trong paymentRef
  const byRef = await prisma.order.findFirst({ where: { paymentRef: ref } });
  if (byRef) return byRef;
  // Lần thanh toán cũ hơn (khách bấm thanh toán lại): suy ra mã đơn từ ref
  const m = /^NOVA(\d{8})([A-Z0-9]{8})T[A-Z0-9]+$/.exec(ref);
  if (!m) return null;
  return prisma.order.findUnique({ where: { orderNumber: `NOVA-${m[1]}-${m[2]}` } });
}

const safeEqual = (a: string, b: string) => {
  const ba = Buffer.from(a.toLowerCase());
  const bb = Buffer.from(b.toLowerCase());
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
};

/** Bỏ dấu tiếng Việt: VNPay/MoMo khuyến nghị orderInfo không dấu */
const stripAccents = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');

type MarkResult = 'ok' | 'not_found' | 'invalid_amount' | 'already_paid';

/** Đánh dấu đơn đã thanh toán (idempotent, có kiểm tra số tiền) */
async function markPaid(
  orderId: string,
  amount: number,
  provider: PaymentProvider,
  transactionNo: string
): Promise<MarkResult> {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) return 'not_found';
  if (order.totalAmount !== amount) return 'invalid_amount';
  if (order.paymentStatus === PaymentStatus.PAID) return 'already_paid';

  const providerName = provider === 'vnpay' ? 'VNPay' : 'MoMo';
  const cancelled = order.orderStatus === OrderStatus.CANCELLED;

  // updateMany + điều kiện để 2 request IPN đồng thời không cùng ghi
  const updated = await prisma.order.updateMany({
    where: { id: orderId, paymentStatus: { not: PaymentStatus.PAID } },
    data: { paymentStatus: PaymentStatus.PAID, paidAt: new Date(), paymentRef: `${provider}:${transactionNo}` },
  });
  if (updated.count === 0) return 'already_paid';

  await prisma.orderTimeline.create({
    data: {
      orderId,
      status: order.orderStatus,
      note: cancelled
        ? `Nhận thanh toán ${providerName} (mã GD ${transactionNo}) nhưng đơn đã hủy - cần hoàn tiền cho khách`
        : `Đã thanh toán qua ${providerName} (mã GD ${transactionNo})`,
    },
  });
  logger.info({ orderNumber: order.orderNumber, provider, transactionNo }, 'Order paid');
  return 'ok';
}

async function markFailed(orderId: string) {
  await prisma.order.updateMany({
    where: { id: orderId, paymentStatus: PaymentStatus.PENDING },
    data: { paymentStatus: PaymentStatus.FAILED },
  });
}

// ===========================================================================
// VNPay
// ===========================================================================

/** Mã hoá giống thư viện mẫu của VNPay: encodeURIComponent, khoảng trắng thành "+" */
const vnpEncode = (v: string) => encodeURIComponent(v).replace(/%20/g, '+');

function vnpSignData(params: Record<string, string>): string {
  return Object.keys(params)
    .sort()
    .map((k) => `${vnpEncode(k)}=${vnpEncode(params[k])}`)
    .join('&');
}

function vnpSign(params: Record<string, string>): string {
  return crypto.createHmac('sha512', env.VNPAY_HASH_SECRET).update(Buffer.from(vnpSignData(params), 'utf-8')).digest('hex');
}

/** yyyyMMddHHmmss theo giờ Việt Nam (GMT+7) */
function vnpDate(d: Date): string {
  const t = new Date(d.getTime() + 7 * 3600 * 1000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${t.getUTCFullYear()}${p(t.getUTCMonth() + 1)}${p(t.getUTCDate())}${p(t.getUTCHours())}${p(t.getUTCMinutes())}${p(t.getUTCSeconds())}`;
}

function normalizeIp(ip?: string): string {
  if (!ip || ip === '::1') return '127.0.0.1';
  return ip.replace(/^::ffff:/, '');
}

/** Tách tham số vnp_* và kiểm tra chữ ký */
function vnpVerify(query: Record<string, unknown>): { valid: boolean; params: Record<string, string> } {
  const params: Record<string, string> = {};
  for (const [k, v] of Object.entries(query)) {
    if (k.startsWith('vnp_') && typeof v === 'string') params[k] = v;
  }
  const secureHash = params.vnp_SecureHash || '';
  delete params.vnp_SecureHash;
  delete params.vnp_SecureHashType;
  if (!secureHash || !env.VNPAY_HASH_SECRET) return { valid: false, params };
  return { valid: safeEqual(vnpSign(params), secureHash), params };
}

// ===========================================================================
// MoMo
// ===========================================================================

const momoSign = (raw: string) => crypto.createHmac('sha256', env.MOMO_SECRET_KEY).update(raw).digest('hex');

const MOMO_RESULT_FIELDS = [
  'amount', 'extraData', 'message', 'orderId', 'orderInfo', 'orderType', 'partnerCode',
  'payType', 'requestId', 'responseTime', 'resultCode', 'transId',
] as const;

/** Chữ ký của dữ liệu MoMo trả về (redirect + IPN) */
function momoVerify(data: Record<string, unknown>): boolean {
  const signature = typeof data.signature === 'string' ? data.signature : '';
  if (!signature || !env.MOMO_SECRET_KEY) return false;
  const raw =
    `accessKey=${env.MOMO_ACCESS_KEY}&` +
    MOMO_RESULT_FIELDS.map((k) => `${k}=${data[k] ?? ''}`).join('&');
  return safeEqual(momoSign(raw), signature);
}

// ===========================================================================

export class PaymentService {
  static isConfigured(provider: PaymentProvider): boolean {
    return provider === 'vnpay'
      ? Boolean(env.VNPAY_TMN_CODE && env.VNPAY_HASH_SECRET)
      : Boolean(env.MOMO_PARTNER_CODE && env.MOMO_ACCESS_KEY && env.MOMO_SECRET_KEY);
  }

  /** Tạo URL thanh toán cho đơn của chính khách hàng đang đăng nhập */
  static async createCheckout(userId: string, orderId: string, clientIp?: string): Promise<{ payUrl: string }> {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order || order.userId !== userId) throw ApiError.notFound('Không tìm thấy đơn hàng');
    if (order.paymentStatus === PaymentStatus.PAID) throw ApiError.badRequest('Đơn hàng đã được thanh toán');
    if (order.orderStatus === OrderStatus.CANCELLED) throw ApiError.badRequest('Đơn hàng đã bị hủy');

    const provider: PaymentProvider | null =
      order.paymentMethod === PaymentMethod.VNPAY ? 'vnpay' : order.paymentMethod === PaymentMethod.MOMO ? 'momo' : null;
    if (!provider) throw ApiError.badRequest('Đơn hàng không dùng phương thức thanh toán online');
    if (!this.isConfigured(provider)) {
      throw ApiError.badRequest(`Cổng ${provider === 'vnpay' ? 'VNPay' : 'MoMo'} chưa được cấu hình trên máy chủ`);
    }

    const txnRef = buildTxnRef(order.orderNumber);
    const payUrl =
      provider === 'vnpay'
        ? this.buildVnpayUrl(order, txnRef, clientIp)
        : await this.createMomoPayment(order, txnRef);

    // Lưu mã lần thanh toán này để IPN tìm lại đơn; đơn bị FAILED trước đó quay về PENDING
    await prisma.order.update({
      where: { id: order.id },
      data: { paymentRef: txnRef, paymentStatus: PaymentStatus.PENDING },
    });
    return { payUrl };
  }

  // ------------------------------- VNPay ----------------------------------

  private static buildVnpayUrl(order: { orderNumber: string; totalAmount: number }, txnRef: string, clientIp?: string) {
    const now = new Date();
    const params: Record<string, string> = {
      vnp_Version: '2.1.0',
      vnp_Command: 'pay',
      vnp_TmnCode: env.VNPAY_TMN_CODE,
      vnp_Locale: 'vn',
      vnp_CurrCode: 'VND',
      vnp_TxnRef: txnRef,
      vnp_OrderInfo: `Thanh toan don hang ${order.orderNumber}`,
      vnp_OrderType: 'other',
      vnp_Amount: String(order.totalAmount * 100), // VNPay yêu cầu nhân 100
      // Không kèm query string: VNPay tự nối tham số kết quả vào URL này
      vnp_ReturnUrl: `${env.CLIENT_URL}/thanh-toan/ket-qua`,
      vnp_IpAddr: normalizeIp(clientIp),
      vnp_CreateDate: vnpDate(now),
      vnp_ExpireDate: vnpDate(new Date(now.getTime() + 15 * 60 * 1000)),
    };
    const signed = { ...params, vnp_SecureHash: vnpSign(params) };
    return `${env.VNPAY_URL}?${vnpSignData(signed)}`;
  }

  /** Xử lý dữ liệu VNPay trả về (dùng chung cho IPN và trang kết quả) */
  private static async handleVnpay(query: Record<string, unknown>) {
    const { valid, params } = vnpVerify(query);
    if (!valid) return { code: '97', message: 'Invalid signature' } as const;

    const order = await findOrderByTxnRef(params.vnp_TxnRef || '');
    if (!order) return { code: '01', message: 'Order not found' } as const;

    const amount = Number(params.vnp_Amount) / 100;
    if (order.totalAmount !== amount) return { code: '04', message: 'Invalid amount', order } as const;

    const success = params.vnp_ResponseCode === '00' && params.vnp_TransactionStatus === '00';
    if (!success) {
      if (order.paymentStatus === PaymentStatus.PAID) return { code: '02', message: 'Order already confirmed', order } as const;
      await markFailed(order.id);
      return { code: '00', message: 'Confirm Success', order, paid: false } as const;
    }

    const r = await markPaid(order.id, amount, 'vnpay', params.vnp_TransactionNo || params.vnp_TxnRef);
    if (r === 'already_paid') return { code: '02', message: 'Order already confirmed', order, paid: true } as const;
    if (r === 'invalid_amount') return { code: '04', message: 'Invalid amount', order } as const;
    if (r === 'not_found') return { code: '01', message: 'Order not found' } as const;
    return { code: '00', message: 'Confirm Success', order, paid: true } as const;
  }

  /** IPN của VNPay: luôn trả HTTP 200 với {RspCode, Message} theo đặc tả */
  static async vnpayIpn(query: Record<string, unknown>) {
    try {
      const r = await this.handleVnpay(query);
      return { RspCode: r.code, Message: r.message };
    } catch (err) {
      logger.error({ err }, 'VNPay IPN error');
      return { RspCode: '99', Message: 'Unknown error' };
    }
  }

  static async vnpayVerifyReturn(query: Record<string, unknown>): Promise<PaymentResult> {
    const r = await this.handleVnpay(query);
    if (r.code === '97') return { success: false, message: 'Chữ ký không hợp lệ. Giao dịch không được ghi nhận.' };
    if (r.code === '01') return { success: false, message: 'Không tìm thấy đơn hàng.' };
    const base = { orderId: r.order.id, orderNumber: r.order.orderNumber };
    if (r.code === '04') return { ...base, success: false, message: 'Số tiền thanh toán không khớp với đơn hàng.' };
    if ('paid' in r && r.paid) return { ...base, success: true, message: 'Thanh toán VNPay thành công!' };
    const code = String(query.vnp_ResponseCode || '');
    return {
      ...base,
      success: false,
      message: code === '24' ? 'Bạn đã hủy giao dịch.' : `Thanh toán không thành công (mã ${code || 'không xác định'}).`,
    };
  }

  // -------------------------------- MoMo ----------------------------------

  private static async createMomoPayment(order: { orderNumber: string; totalAmount: number }, txnRef: string) {
    if (order.totalAmount < 1000 || order.totalAmount > 50_000_000) {
      throw ApiError.badRequest('MoMo chỉ hỗ trợ đơn từ 1.000₫ đến 50.000.000₫');
    }
    const requestId = `${txnRef}R`;
    const body = {
      partnerCode: env.MOMO_PARTNER_CODE,
      requestId,
      amount: order.totalAmount,
      orderId: txnRef,
      orderInfo: stripAccents(`Thanh toan don hang ${order.orderNumber}`),
      redirectUrl: `${env.CLIENT_URL}/thanh-toan/ket-qua`,
      ipnUrl: `${env.API_PUBLIC_URL}/api/payments/momo/ipn`,
      requestType: 'captureWallet',
      extraData: '',
      lang: 'vi',
    };
    const raw =
      `accessKey=${env.MOMO_ACCESS_KEY}&amount=${body.amount}&extraData=${body.extraData}` +
      `&ipnUrl=${body.ipnUrl}&orderId=${body.orderId}&orderInfo=${body.orderInfo}` +
      `&partnerCode=${body.partnerCode}&redirectUrl=${body.redirectUrl}` +
      `&requestId=${body.requestId}&requestType=${body.requestType}`;

    let data: { resultCode?: number; message?: string; payUrl?: string };
    try {
      const res = await fetch(env.MOMO_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, signature: momoSign(raw) }),
        signal: AbortSignal.timeout(30_000),
      });
      data = (await res.json()) as typeof data;
    } catch (err) {
      logger.error({ err }, 'MoMo create payment failed');
      throw new ApiError(502, 'Không kết nối được cổng MoMo, vui lòng thử lại');
    }
    if (data.resultCode !== 0 || !data.payUrl) {
      logger.warn({ resultCode: data.resultCode, message: data.message }, 'MoMo rejected payment');
      throw ApiError.badRequest(`MoMo từ chối giao dịch: ${data.message || data.resultCode}`);
    }
    return data.payUrl;
  }

  private static async handleMomo(data: Record<string, unknown>) {
    if (!momoVerify(data)) return { status: 'invalid_signature' } as const;
    const order = await findOrderByTxnRef(String(data.orderId || ''));
    if (!order) return { status: 'not_found' } as const;

    const amount = Number(data.amount);
    if (order.totalAmount !== amount) return { status: 'invalid_amount', order } as const;

    if (String(data.resultCode) !== '0') {
      if (order.paymentStatus !== PaymentStatus.PAID) await markFailed(order.id);
      return { status: order.paymentStatus === PaymentStatus.PAID ? 'paid' : 'failed', order } as const;
    }
    const r = await markPaid(order.id, amount, 'momo', String(data.transId || data.orderId));
    if (r === 'invalid_amount') return { status: 'invalid_amount', order } as const;
    if (r === 'not_found') return { status: 'not_found' } as const;
    return { status: 'paid', order } as const;
  }

  /** IPN của MoMo (POST JSON). Trả về true nếu chữ ký hợp lệ. */
  static async momoIpn(body: Record<string, unknown>): Promise<boolean> {
    try {
      const r = await this.handleMomo(body);
      if (r.status === 'invalid_signature') logger.warn('MoMo IPN invalid signature');
      return r.status !== 'invalid_signature';
    } catch (err) {
      logger.error({ err }, 'MoMo IPN error');
      return false;
    }
  }

  static async momoVerifyReturn(query: Record<string, unknown>): Promise<PaymentResult> {
    const r = await this.handleMomo(query);
    if (r.status === 'invalid_signature') return { success: false, message: 'Chữ ký không hợp lệ. Giao dịch không được ghi nhận.' };
    if (r.status === 'not_found') return { success: false, message: 'Không tìm thấy đơn hàng.' };
    const base = { orderId: r.order.id, orderNumber: r.order.orderNumber };
    if (r.status === 'invalid_amount') return { ...base, success: false, message: 'Số tiền thanh toán không khớp với đơn hàng.' };
    if (r.status === 'paid') return { ...base, success: true, message: 'Thanh toán MoMo thành công!' };
    const code = String(query.resultCode ?? '');
    return {
      ...base,
      success: false,
      message: code === '1006' ? 'Bạn đã hủy giao dịch.' : `Thanh toán không thành công: ${String(query.message || code)}`,
    };
  }
}

// Xuất để viết test chữ ký
export const __test = { vnpSign, vnpSignData, vnpVerify, momoSign, momoVerify, buildTxnRef, vnpDate };
