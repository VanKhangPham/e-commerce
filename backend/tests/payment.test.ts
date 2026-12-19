import crypto from 'crypto';
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { __test, PaymentService } from '../src/services/payment.service.js';
import { createApp } from '../src/app.js';

const { vnpSign, vnpSignData, vnpVerify, momoSign, momoVerify, buildTxnRef, vnpDate } = __test;
const app = createApp();

describe('VNPay', () => {
  it('chuỗi ký sắp xếp theo khoá và mã hoá khoảng trắng thành +', () => {
    expect(vnpSignData({ vnp_B: 'x y', vnp_A: 'a&b' })).toBe('vnp_A=a%26b&vnp_B=x+y');
  });

  it('chữ ký HMAC-SHA512 khớp với cách tính độc lập', () => {
    const params = { vnp_Amount: '1000000', vnp_TxnRef: 'ABC', vnp_OrderInfo: 'Thanh toan don hang' };
    const expected = crypto
      .createHmac('sha512', process.env.VNPAY_HASH_SECRET!)
      .update('vnp_Amount=1000000&vnp_OrderInfo=Thanh+toan+don+hang&vnp_TxnRef=ABC')
      .digest('hex');
    expect(vnpSign(params)).toBe(expected);
  });

  it('xác minh dữ liệu trả về: đúng chữ ký thì hợp lệ, sửa số tiền thì không', () => {
    const params = { vnp_Amount: '1000000', vnp_TxnRef: 'ABC', vnp_ResponseCode: '00' };
    const query = { ...params, vnp_SecureHash: vnpSign(params), vnp_SecureHashType: 'HmacSHA512', provider: 'vnpay' };
    expect(vnpVerify(query).valid).toBe(true);
    expect(vnpVerify({ ...query, vnp_Amount: '100' }).valid).toBe(false);
    expect(vnpVerify({ vnp_Amount: '1' }).valid).toBe(false);
  });

  it('ngày theo giờ Việt Nam', () => {
    expect(vnpDate(new Date('2026-12-18T17:30:05.000Z'))).toBe('20261219003005');
  });

  it('IPN sai chữ ký trả RspCode 97 (không chạm DB)', async () => {
    const res = await request(app).get('/api/payments/vnpay/ipn').query({ vnp_Amount: '100', vnp_SecureHash: 'deadbeef' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ RspCode: '97', Message: 'Invalid signature' });
  });
});

describe('MoMo', () => {
  const sample = {
    partnerCode: 'MOMOTEST',
    orderId: 'NOVA20261218AB12CD34TXYZ',
    requestId: 'NOVA20261218AB12CD34TXYZR',
    amount: 530000,
    orderInfo: 'Thanh toan don hang NOVA-20261218-AB12CD34',
    orderType: 'momo_wallet',
    transId: 4088878653,
    resultCode: 0,
    message: 'Thành công.',
    payType: 'qr',
    responseTime: 1766050000000,
    extraData: '',
  };
  const raw =
    `accessKey=${process.env.MOMO_ACCESS_KEY}&amount=${sample.amount}&extraData=&message=${sample.message}` +
    `&orderId=${sample.orderId}&orderInfo=${sample.orderInfo}&orderType=${sample.orderType}` +
    `&partnerCode=${sample.partnerCode}&payType=${sample.payType}&requestId=${sample.requestId}` +
    `&responseTime=${sample.responseTime}&resultCode=${sample.resultCode}&transId=${sample.transId}`;

  it('xác minh chữ ký IPN/redirect', () => {
    const signature = momoSign(raw);
    expect(momoVerify({ ...sample, signature })).toBe(true);
    expect(momoVerify({ ...sample, amount: 1000, signature })).toBe(false);
    expect(momoVerify(sample)).toBe(false);
  });

  it('IPN sai chữ ký trả 400', async () => {
    const res = await request(app).post('/api/payments/momo/ipn').send({ ...sample, signature: 'bad' });
    expect(res.status).toBe(400);
  });
});

describe('PaymentService', () => {
  it('mã giao dịch chỉ gồm chữ và số, suy ngược được mã đơn', () => {
    const ref = buildTxnRef('NOVA-20261218-AB12CD34');
    expect(ref).toMatch(/^NOVA20261218AB12CD34T[A-Z0-9]+$/);
  });

  it('nhận biết cổng đã cấu hình', () => {
    expect(PaymentService.isConfigured('vnpay')).toBe(true);
    expect(PaymentService.isConfigured('momo')).toBe(true);
  });

  it('tạo phiên thanh toán cần đăng nhập', async () => {
    const res = await request(app).post('/api/payments/2b1f6a43-7a35-4d5e-9b0f-1f2b3c4d5e6f/checkout');
    expect(res.status).toBe(401);
  });
});
