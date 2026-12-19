import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import { PaymentService } from '../services/payment.service.js';

export class PaymentController {
  // Khách tạo phiên thanh toán VNPay/MoMo cho đơn của mình
  static createCheckout = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) throw ApiError.unauthorized();
    const data = await PaymentService.createCheckout(req.user.id, req.params.id, req.ip);
    return ApiResponse.success({ res, data });
  });

  // Trang kết quả gọi để kiểm chữ ký và hiển thị trạng thái
  static vnpayVerify = asyncHandler(async (req: Request, res: Response) => {
    const data = await PaymentService.vnpayVerifyReturn(req.query as Record<string, unknown>);
    return ApiResponse.success({ res, data });
  });

  static momoVerify = asyncHandler(async (req: Request, res: Response) => {
    const data = await PaymentService.momoVerifyReturn(req.query as Record<string, unknown>);
    return ApiResponse.success({ res, data });
  });

  // IPN VNPay: GET, phải trả 200 + {RspCode, Message}
  static vnpayIpn = async (req: Request, res: Response) => {
    const result = await PaymentService.vnpayIpn(req.query as Record<string, unknown>);
    res.status(200).json(result);
  };

  // IPN MoMo: POST JSON, MoMo chỉ cần HTTP 204
  static momoIpn = async (req: Request, res: Response) => {
    const ok = await PaymentService.momoIpn((req.body || {}) as Record<string, unknown>);
    res.status(ok ? 204 : 400).end();
  };
}
