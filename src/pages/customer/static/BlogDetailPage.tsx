import React, { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Calendar, Clock, ArrowLeft, Share2, ShoppingBag, ArrowRight } from 'lucide-react'
import { formatDate } from '@/utils'
import { useToastStore } from '@/store'
import { contentService, HttpError, type BlogPost } from '@/services'
import { Seo } from '@/components/seo/Seo'

export const BlogDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>()
  const { showToast } = useToastStore()

  const [post, setPost] = useState<BlogPost | null>(null)
  const [relatedPosts, setRelatedPosts] = useState<BlogPost[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'not-found' | 'error'>('loading')

  useEffect(() => {
    if (!slug) return
    let cancelled = false
    setStatus('loading')
    window.scrollTo({ top: 0, behavior: 'smooth' })

    contentService
      .getBlogPost(slug)
      .then(async (data) => {
        if (cancelled) return
        setPost(data)
        setStatus('ready')
        // Bài liên quan: ưu tiên cùng danh mục, thiếu thì lấy bài khác
        const all = await contentService.getBlogPosts({ limit: 20 }).catch(() => [])
        if (cancelled) return
        const others = all.filter((p) => p.slug !== data.slug)
        const sameCat = others.filter((p) => p.category === data.category)
        setRelatedPosts([...sameCat, ...others.filter((p) => p.category !== data.category)].slice(0, 3))
      })
      .catch((err) => {
        if (cancelled) return
        setStatus(err instanceof HttpError && err.statusCode === 404 ? 'not-found' : 'error')
      })

    return () => {
      cancelled = true
    }
  }, [slug])

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      showToast('Đã sao chép liên kết bài viết vào bộ nhớ tạm', 'info')
    } catch {
      showToast('Không thể sao chép liên kết', 'error')
    }
  }

  if (status === 'loading') {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6 animate-pulse" aria-busy="true">
        <div className="h-4 w-1/3 bg-slate-100 rounded" />
        <div className="h-10 w-full bg-slate-100 rounded" />
        <div className="aspect-video bg-slate-100 rounded-3xl" />
        <div className="space-y-3">
          <div className="h-4 bg-slate-100 rounded" />
          <div className="h-4 bg-slate-100 rounded" />
          <div className="h-4 w-2/3 bg-slate-100 rounded" />
        </div>
      </div>
    )
  }

  if (status !== 'ready' || !post) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-black text-slate-900">
          {status === 'not-found' ? 'Không tìm thấy bài viết' : 'Không tải được bài viết'}
        </h1>
        <p className="text-sm text-slate-500">
          {status === 'not-found'
            ? 'Bài viết có thể đã bị gỡ hoặc đường dẫn không chính xác.'
            : 'Đã có lỗi khi kết nối máy chủ. Vui lòng thử lại sau.'}
        </p>
        <Link
          to="/tin-tuc"
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Về trang tin tức</span>
        </Link>
      </div>
    )
  }

  // Nội dung lưu dạng văn bản thuần; mỗi đoạn cách nhau bằng dòng trống
  const paragraphs = post.content
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10 animate-in fade-in duration-200">
      <Seo
        title={post.title}
        description={post.excerpt}
        image={post.coverImage}
        type="article"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: post.title,
          image: post.coverImage ? [post.coverImage] : undefined,
          datePublished: post.publishedAt,
          author: { '@type': 'Person', name: post.authorName },
          publisher: { '@type': 'Organization', name: 'NOVA Commerce' },
        }}
      />
      {/* Breadcrumb & Navigation */}
      <div className="flex items-center justify-between">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-slate-400">
          <Link to="/" className="hover:text-slate-700">Trang chủ</Link>
          <span>/</span>
          <Link to="/tin-tuc" className="hover:text-slate-700">Tin tức công nghệ</Link>
          <span>/</span>
          <span className="text-slate-900 font-semibold truncate max-w-xs">{post.categoryName}</span>
        </nav>

        <button
          onClick={handleShare}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 text-xs font-semibold transition-colors"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>Chia sẻ</span>
        </button>
      </div>

      {/* Article Header */}
      <header className="space-y-4">
        <span className="px-3 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 inline-block uppercase tracking-wider">
          {post.categoryName}
        </span>

        <h1 className="text-2xl sm:text-4xl font-black text-slate-900 leading-tight">{post.title}</h1>

        <div className="flex flex-wrap items-center justify-between gap-4 py-4 border-y border-slate-100 text-xs text-slate-500">
          <div className="flex items-center gap-3">
            {post.authorAvatar && (
              <img
                src={post.authorAvatar}
                alt={post.authorName}
                className="w-10 h-10 rounded-full object-cover ring-2 ring-slate-100"
              />
            )}
            <div>
              <p className="font-bold text-slate-900">{post.authorName}</p>
              <span className="text-[11px] text-slate-400">Biên tập viên NOVA</span>
            </div>
          </div>

          <div className="flex items-center gap-3 text-[11px]">
            <span className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span>{formatDate(post.publishedAt, true)}</span>
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>{post.readTime}</span>
            </span>
          </div>
        </div>
      </header>

      {/* Featured Cover Image */}
      <div className="rounded-3xl overflow-hidden aspect-video bg-slate-100 shadow-md">
        <img src={post.coverImage} alt={post.title} className="w-full h-full object-cover" />
      </div>

      {/* Article Body */}
      <article className="space-y-6 text-sm sm:text-base text-slate-700 leading-relaxed font-sans">
        <p className="font-semibold text-slate-900 text-base sm:text-lg leading-relaxed">{post.excerpt}</p>

        {paragraphs.map((para, i) => (
          <p key={i} className="whitespace-pre-line">
            {para}
          </p>
        ))}

        {/* In-article Product CTA */}
        <div className="p-6 bg-gradient-to-r from-slate-900 to-indigo-950 text-white rounded-3xl flex flex-col sm:flex-row items-center justify-between gap-4 my-8 shadow-xl">
          <div className="space-y-1 text-center sm:text-left">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-indigo-400">
              Sản phẩm có sẵn tại NOVA
            </span>
            <p className="text-base font-black">Khám phá sản phẩm chính hãng, bảo hành 12 tháng</p>
            <p className="text-xs text-slate-300">Giao hàng toàn quốc, hỗ trợ trả góp 0%.</p>
          </div>
          <Link
            to="/san-pham"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white text-slate-950 font-bold text-xs hover:bg-slate-100 transition-colors whitespace-nowrap shadow-md"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Xem sản phẩm</span>
          </Link>
        </div>
      </article>

      {/* Related Posts */}
      {relatedPosts.length > 0 && (
        <section className="pt-8 border-t border-slate-200 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black text-slate-900">Bài Viết Liên Quan</h2>
            <Link to="/tin-tuc" className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1">
              <span>Xem tất cả bài viết</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {relatedPosts.map((rel) => (
              <Link
                key={rel.id}
                to={`/tin-tuc/${rel.slug}`}
                className="group p-4 bg-white rounded-2xl border border-slate-200/80 hover:border-slate-300 hover:shadow-md transition-all space-y-2.5"
              >
                <div className="aspect-video rounded-xl overflow-hidden bg-slate-100">
                  <img
                    src={rel.coverImage}
                    alt={rel.title}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <h3 className="text-xs font-bold text-slate-900 group-hover:text-indigo-600 transition-colors line-clamp-2">
                  {rel.title}
                </h3>
                <span className="text-[10px] text-slate-400 block">{formatDate(rel.publishedAt)}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="pt-4 text-center">
        <Link
          to="/tin-tuc"
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại trang danh sách bài viết</span>
        </Link>
      </div>
    </div>
  )
}
