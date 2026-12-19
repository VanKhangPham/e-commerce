import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const databaseUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error('Thiếu DATABASE_URL hoặc DIRECT_URL trong môi trường.');
}

const prisma = new PrismaClient({
  datasources: { db: { url: databaseUrl } },
});
const productCount = 200;
const applyChanges = process.argv.includes('--apply');

const catalogProfiles = [
  {
    match: /dien-thoai|tablet|phone/i,
    names: ['Smartphone NOVA S', 'Tablet NOVA T', 'Smartphone NOVA Air'],
    basePrice: 3_900_000,
    priceRange: 24_000_000,
    thumbnail:
      'https://images.unsplash.com/photo-1695048133142-1a20484d2569?q=80&w=600&auto=format&fit=crop',
  },
  {
    match: /laptop|may-tinh|computer/i,
    names: ['Laptop NOVA Book', 'Laptop NOVA Pro', 'Máy tính NOVA Work'],
    basePrice: 8_900_000,
    priceRange: 46_000_000,
    thumbnail:
      'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?q=80&w=600&auto=format&fit=crop',
  },
  {
    match: /am-thanh|tai-nghe|audio|sound/i,
    names: ['Tai nghe NOVA Pods', 'Loa NOVA Sound', 'Tai nghe NOVA Studio'],
    basePrice: 390_000,
    priceRange: 8_000_000,
    thumbnail:
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=600&auto=format&fit=crop',
  },
  {
    match: /dong-ho|watch/i,
    names: ['Đồng hồ NOVA Watch', 'Vòng đeo NOVA Fit'],
    basePrice: 790_000,
    priceRange: 12_000_000,
    thumbnail:
      'https://images.unsplash.com/photo-1523275335684-37898b6baf30?q=80&w=600&auto=format&fit=crop',
  },
  {
    match: /phu-kien|accessor/i,
    names: ['Sạc NOVA Charge', 'Bàn phím NOVA Key', 'Phụ kiện NOVA Link'],
    basePrice: 99_000,
    priceRange: 4_000_000,
    thumbnail:
      'https://images.unsplash.com/photo-1583394838336-acd977736f90?q=80&w=600&auto=format&fit=crop',
  },
];

async function main() {
  const categories = await prisma.category.findMany({
    select: { id: true, name: true, slug: true },
    orderBy: { slug: 'asc' },
  });

  if (categories.length === 0) {
    throw new Error('Không có danh mục sản phẩm. Hãy tạo danh mục trước khi chạy script.');
  }

  const databaseHost = new URL(databaseUrl).hostname;
  const products = Array.from({ length: productCount }, (_, index) => {
    const serial = index + 1;
    const category = categories[index % categories.length];
    const profile = catalogProfiles.find((item) => item.match.test(category.slug)) ?? {
      names: [`Sản phẩm NOVA ${category.name}`],
      basePrice: 199_000,
      priceRange: 10_000_000,
      thumbnail:
        'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?q=80&w=600&auto=format&fit=crop',
    };
    const price = profile.basePrice + ((serial * 137_000) % profile.priceRange);
    const originalPrice = price + Math.round(price * (0.05 + (serial % 11) / 100));
    const title = profile.names[index % profile.names.length];
    const suffix = String(serial).padStart(3, '0');

    return {
      name: `${title} Demo ${suffix}`,
      slug: `nova-demo-${category.slug}-${suffix}`,
      price,
      originalPrice,
      discountPercentage: Math.round(((originalPrice - price) / originalPrice) * 100),
      stock: 5 + ((serial * 17) % 96),
      soldCount: 0,
      thumbnail: profile.thumbnail,
      categoryId: category.id,
      brand: 'NOVA Demo',
      shortDescription: `Sản phẩm dữ liệu mẫu thuộc danh mục ${category.name}.`,
      description:
        `Đây là sản phẩm demo được tạo tự động để kiểm thử catalog NOVA Commerce. ` +
        `Thông tin, giá bán và tồn kho là dữ liệu minh họa, không đại diện cho hàng hóa thực tế. ` +
        `Danh mục: ${category.name}.`,
      tags: ['demo', 'NOVA', category.name],
    };
  });

  const existingProducts = await prisma.product.count();
  const existingSlugs = await prisma.product.count({
    where: { slug: { in: products.map((product) => product.slug) } },
  });

  console.log(`Database host: ${databaseHost}`);
  console.log(`Danh mục hiện có: ${categories.length}`);
  console.log(`Sản phẩm hiện có: ${existingProducts}`);
  console.log(`Sản phẩm demo dự kiến thêm: ${productCount - existingSlugs} / ${productCount}`);
  console.log(`Mẫu: ${products[0].name} (${categories[0].name})`);

  if (!applyChanges) {
    console.log('Chế độ preview; chưa ghi dữ liệu. Thêm --apply để tạo sản phẩm.');
    return;
  }

  const result = await prisma.product.createMany({
    data: products,
    skipDuplicates: true,
  });

  console.log(`Đã thêm ${result.count} sản phẩm demo.`);
  console.log(`Tổng số sản phẩm hiện tại: ${await prisma.product.count()}`);
}

main()
  .catch((error: unknown) => {
    console.error('Không thể tạo sản phẩm demo:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
