import React, { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

const SITE_NAME = 'NOVA Commerce'
const DEFAULT_DESCRIPTION =
  'NOVA Commerce - Thế giới công nghệ chính hãng: điện thoại, laptop, tai nghe, phụ kiện. Giao hàng toàn quốc, bảo hành 12 tháng.'
const SITE_URL = ((import.meta.env.VITE_SITE_URL as string | undefined) || window.location.origin).replace(/\/$/, '')

interface SeoProps {
  title?: string
  description?: string
  image?: string
  type?: 'website' | 'article' | 'product'
  /** Trang không nên xuất hiện trên Google (giỏ hàng, tài khoản, so sánh...) */
  noindex?: boolean
  /** Dữ liệu cấu trúc schema.org (Product, Article, BreadcrumbList...) */
  jsonLd?: Record<string, unknown> | Record<string, unknown>[]
}

/**
 * Thẻ SEO cho từng trang. React 19 tự đưa <title>, <meta>, <link> lên <head>,
 * nên không cần thư viện như react-helmet.
 */
export const Seo: React.FC<SeoProps> = ({ title, description, image, type = 'website', noindex, jsonLd }) => {
  const { pathname } = useLocation()
  const fullTitle = title ? `${title} | ${SITE_NAME}` : `${SITE_NAME} - Thế Giới Công Nghệ Chính Hãng`
  const desc = (description || DEFAULT_DESCRIPTION).slice(0, 160)
  const url = `${SITE_URL}${pathname}`

  // index.html có sẵn <title> và vài thẻ meta mặc định (cho crawler không chạy JS).
  // Gỡ các thẻ meta mặc định để không trùng, và đồng bộ document.title
  // vì trình duyệt luôn dùng thẻ <title> đầu tiên trong <head>.
  useEffect(() => {
    document.querySelectorAll('head [data-default-seo]').forEach((el) => el.remove())
  }, [])
  useEffect(() => {
    document.title = fullTitle
  }, [fullTitle])

  return (
    <>
      <title>{fullTitle}</title>
      <meta name="description" content={desc} />
      <link rel="canonical" href={url} />
      {noindex && <meta name="robots" content="noindex, nofollow" />}

      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:type" content={type} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={desc} />
      <meta property="og:url" content={url} />
      {image && <meta property="og:image" content={image} />}
      <meta name="twitter:card" content={image ? 'summary_large_image' : 'summary'} />

      {jsonLd && (
        <script
          type="application/ld+json"
          // JSON.stringify an toàn ở đây; thay "<" để không thể đóng thẻ script
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        />
      )}
    </>
  )
}
