import { Request, Response, NextFunction } from 'express';
import { Role } from '@prisma/client';
import { ApiError } from '../utils/ApiError.js';

export const requireRole = (...roles: Role[]) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Vui lòng đăng nhập'));
    }

    if (!roles.includes(req.user.role)) {
      return next(
        ApiError.forbidden(
          roles.includes('STAFF')
            ? 'Bạn không có quyền truy cập trang quản trị'
            : 'Chỉ Quản trị viên mới được thực hiện thao tác này'
        )
      );
    }

    next();
  };
};
