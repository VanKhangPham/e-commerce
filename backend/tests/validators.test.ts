import { describe, expect, it } from 'vitest';
import { changePasswordSchema, socialLoginSchema } from '../src/validators/auth.validator.js';
import { updateOrderStatusSchema } from '../src/validators/order.validator.js';
import { createStaffSchema, stockSubscribeSchema } from '../src/validators/backoffice.validator.js';

describe('validators', () => {
  it('đổi mật khẩu: mật khẩu hiện tại có thể bỏ trống (tài khoản mạng xã hội)', () => {
    const r = changePasswordSchema.safeParse({ newPassword: 'abcdef' });
    expect(r.success).toBe(true);
    expect(r.success && r.data.currentPassword).toBe('');
  });

  it('cập nhật đơn: chuỗi rỗng ở mã vận đơn thành null', () => {
    const r = updateOrderStatusSchema.safeParse({ status: 'SHIPPING', shippingCarrier: ' GHN ', trackingCode: '' });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.shippingCarrier).toBe('GHN');
      expect(r.data.trackingCode).toBeNull();
    }
  });

  it('cập nhật đơn: từ chối trạng thái lạ', () => {
    expect(updateOrderStatusSchema.safeParse({ status: 'LOST' }).success).toBe(false);
  });

  it('tạo nhân viên: mật khẩu tối thiểu 8 ký tự', () => {
    expect(createStaffSchema.safeParse({ name: 'Nhân viên A', email: 'a@example.com', password: '1234567' }).success).toBe(false);
  });

  it('đăng ký báo có hàng cần email hợp lệ', () => {
    expect(stockSubscribeSchema.safeParse({ email: 'khong-phai-email' }).success).toBe(false);
    expect(stockSubscribeSchema.safeParse({ email: 'a@example.com' }).success).toBe(true);
  });

  it('đăng nhập mạng xã hội cần credential', () => {
    expect(socialLoginSchema.safeParse({}).success).toBe(false);
  });
});
