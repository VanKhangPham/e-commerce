import { OrderStatus } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { getKeyFromPublicUrl } from './storage.service.js';

export class ReviewService {
  // 1. Get approved reviews for a product
  static async getProductReviews(productId: string) {
    const reviews = await prisma.review.findMany({
      where: {
        productId,
        approved: true,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return reviews.map((r) => ({
      id: r.id,
      productId: r.productId,
      userId: r.userId,
      userName: r.user.name,
      userAvatar: r.user.avatar,
      rating: r.rating,
      comment: r.comment,
      images: r.images,
      approved: r.approved,
      orderVerified: r.orderVerified,
      createdAt: r.createdAt,
    }));
  }

  // 1b. Người dùng có được đánh giá sản phẩm này không?
  static async getEligibility(userId: string, productId: string) {
    const [deliveredOrder, existing] = await Promise.all([
      prisma.order.findFirst({
        where: { userId, orderStatus: OrderStatus.DELIVERED, items: { some: { productId } } },
        select: { id: true },
      }),
      prisma.review.findFirst({ where: { userId, productId }, select: { id: true } }),
    ]);
    return {
      canReview: Boolean(deliveredOrder) && !existing,
      hasPurchased: Boolean(deliveredOrder),
      hasReviewed: Boolean(existing),
    };
  }

  // 2. Create Review (Customer) - checks purchase verification
  static async createReview(
    userId: string,
    data: { productId: string; rating: number; comment: string; images?: string[] }
  ) {
    const product = await prisma.product.findUnique({
      where: { id: data.productId },
    });

    if (!product) {
      throw ApiError.notFound('Không tìm thấy sản phẩm');
    }

    // Check if user has purchased this product
    const deliveredOrder = await prisma.order.findFirst({
      where: {
        userId,
        orderStatus: OrderStatus.DELIVERED,
        items: {
          some: { productId: data.productId },
        },
      },
    });

    // Chỉ khách đã nhận hàng mới được đánh giá, tránh đánh giá ảo
    if (!deliveredOrder) {
      throw ApiError.forbidden('Bạn chỉ có thể đánh giá sản phẩm sau khi đã mua và nhận hàng thành công');
    }

    const existingReview = await prisma.review.findFirst({
      where: { userId, productId: data.productId },
      select: { id: true },
    });
    if (existingReview) {
      throw ApiError.conflict('Bạn đã đánh giá sản phẩm này rồi. Bạn có thể chỉnh sửa đánh giá cũ');
    }

    // Ảnh chỉ được lấy từ kho lưu trữ của hệ thống (đã upload qua /reviews/upload)
    const images = (data.images || []).filter((url) => getKeyFromPublicUrl(url)?.startsWith('reviews/'));
    if (images.length !== (data.images || []).length) {
      throw ApiError.badRequest('Ảnh đánh giá không hợp lệ');
    }

    // Đánh giá có ảnh cần quản trị viên duyệt trước khi hiển thị
    const needsModeration = images.length > 0;

    const review = await prisma.review.create({
      data: {
        productId: data.productId,
        userId,
        rating: data.rating,
        comment: data.comment,
        images,
        approved: !needsModeration,
        orderVerified: true,
      },
      include: {
        user: { select: { id: true, name: true, avatar: true } },
      },
    });

    // Update product average rating & review count
    const stats = await prisma.review.aggregate({
      where: { productId: data.productId, approved: true },
      _avg: { rating: true },
      _count: { rating: true },
    });

    await prisma.product.update({
      where: { id: data.productId },
      data: {
        rating: stats._avg.rating ? Math.round(stats._avg.rating * 10) / 10 : 5.0,
        reviewCount: stats._count.rating,
      },
    });

    return {
      id: review.id,
      productId: review.productId,
      userId: review.userId,
      userName: review.user.name,
      userAvatar: review.user.avatar,
      rating: review.rating,
      comment: review.comment,
      images: review.images,
      approved: review.approved,
      orderVerified: review.orderVerified,
      createdAt: review.createdAt,
    };
  }

  // 3. Update my review
  static async updateReview(
    userId: string,
    reviewId: string,
    data: { rating?: number; comment?: string }
  ) {
    const review = await prisma.review.findFirst({
      where: { id: reviewId, userId },
    });

    if (!review) {
      throw ApiError.notFound('Không tìm thấy đánh giá của bạn');
    }

    const updated = await prisma.review.update({
      where: { id: reviewId },
      data,
      include: {
        user: { select: { id: true, name: true, avatar: true } },
      },
    });

    if (data.rating) {
      const stats = await prisma.review.aggregate({
        where: { productId: review.productId, approved: true },
        _avg: { rating: true },
      });
      await prisma.product.update({
        where: { id: review.productId },
        data: {
          rating: stats._avg.rating ? Math.round(stats._avg.rating * 10) / 10 : 5.0,
        },
      });
    }

    return updated;
  }

  // 4. Delete my review
  static async deleteReview(userId: string, reviewId: string) {
    const review = await prisma.review.findFirst({
      where: { id: reviewId, userId },
    });

    if (!review) {
      throw ApiError.notFound('Không tìm thấy đánh giá cần xóa');
    }

    await prisma.review.delete({
      where: { id: reviewId },
    });

    // Update product rating and count
    const stats = await prisma.review.aggregate({
      where: { productId: review.productId, approved: true },
      _avg: { rating: true },
      _count: { rating: true },
    });

    await prisma.product.update({
      where: { id: review.productId },
      data: {
        rating: stats._avg.rating ? Math.round(stats._avg.rating * 10) / 10 : 5.0,
        reviewCount: stats._count.rating,
      },
    });

    return { message: 'Đã xóa đánh giá thành công' };
  }
}
