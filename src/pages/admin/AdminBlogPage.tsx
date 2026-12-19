import React, { useCallback, useEffect, useState } from 'react'
import { Plus, Pencil, Trash2, Search, X, Upload, Star, ExternalLink } from 'lucide-react'
import { Link } from 'react-router-dom'
import { backofficeService, type BlogPayload, type BlogPost } from '@/services'
import { useAuthStore, useToastStore } from '@/store'
import { formatDate } from '@/utils'

const CATEGORY_PRESETS = [
  { id: 'danh-gia', name: 'Đánh Giá Sản Phẩm' },
  { id: 'tin-tuc', name: 'Tin Công Nghệ' },
  { id: 'tu-van', name: 'Tư Vấn Mua Sắm' },
  { id: 'thu-thuat', name: 'Thủ Thuật & Mẹo Hay' },
]

const emptyForm: BlogPayload = {
  title: '',
  slug: '',
  excerpt: '',
  content: '',
  category: CATEGORY_PRESETS[0].id,
  categoryName: CATEGORY_PRESETS[0].name,
  coverImage: '',
  authorName: '',
  authorAvatar: '',
  readTime: '',
  isFeatured: false,
}

const inputCls =
  'w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900'

export const AdminBlogPage: React.FC = () => {
  const { showToast } = useToastStore()
  const { currentUser, role } = useAuthStore()
  const isAdmin = role === 'admin'

  const [posts, setPosts] = useState<BlogPost[]>([])
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [editing, setEditing] = useState<BlogPost | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState<BlogPayload>(emptyForm)
  const [isSaving, setIsSaving] = useState(false)
  const [isUploading, setIsUploading] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 350)
    return () => clearTimeout(t)
  }, [search])

  const load = useCallback(async () => {
    setIsLoading(true)
    try {
      setPosts((await backofficeService.getBlogPosts({ search: debounced })).items)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không tải được bài viết', 'error')
    } finally {
      setIsLoading(false)
    }
  }, [debounced, showToast])

  useEffect(() => {
    void load()
  }, [load])

  const openCreate = () => {
    setEditing(null)
    setForm({ ...emptyForm, authorName: currentUser?.name || '' })
    setShowForm(true)
  }

  const openEdit = (post: BlogPost) => {
    setEditing(post)
    setForm({
      title: post.title,
      slug: post.slug,
      excerpt: post.excerpt,
      content: post.content,
      category: post.category,
      categoryName: post.categoryName,
      coverImage: post.coverImage,
      authorName: post.authorName,
      authorAvatar: post.authorAvatar || '',
      readTime: post.readTime,
      isFeatured: Boolean(post.isFeatured),
    })
    setShowForm(true)
  }

  const handleUpload = async (file?: File) => {
    if (!file) return
    setIsUploading(true)
    try {
      const url = await backofficeService.uploadBlogImage(file)
      setForm((f) => ({ ...f, coverImage: url }))
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Tải ảnh thất bại', 'error')
    } finally {
      setIsUploading(false)
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    const payload: BlogPayload = {
      ...form,
      slug: form.slug?.trim() || undefined,
      authorAvatar: form.authorAvatar || null,
      readTime: form.readTime?.trim() || undefined,
    } as BlogPayload
    try {
      if (editing) {
        await backofficeService.updateBlogPost(editing.id, payload)
        showToast('Đã cập nhật bài viết', 'success')
      } else {
        await backofficeService.createBlogPost(payload)
        showToast('Đã đăng bài viết', 'success')
      }
      setShowForm(false)
      void load()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lưu bài viết thất bại', 'error')
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async (post: BlogPost) => {
    if (!window.confirm(`Xóa bài viết "${post.title}"? Thao tác không thể hoàn tác.`)) return
    try {
      await backofficeService.deleteBlogPost(post.id)
      showToast('Đã xóa bài viết', 'success')
      void load()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Xóa thất bại', 'error')
    }
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Bài Viết & Tin Tức</h1>
          <p className="text-xs text-slate-500 mt-1">Quản lý nội dung trang Tin tức</p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
        >
          <Plus className="w-4 h-4" />
          Viết bài mới
        </button>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 relative">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm theo tiêu đề..." className={`${inputCls} pl-9`} />
          <Search className="w-4 h-4 text-slate-400 absolute left-7 top-1/2 -translate-y-1/2" />
        </div>
        <ul className="divide-y divide-slate-100">
          {isLoading ? (
            <li className="p-10 text-center text-xs text-slate-400">Đang tải...</li>
          ) : posts.length === 0 ? (
            <li className="p-10 text-center text-xs text-slate-400">Chưa có bài viết</li>
          ) : (
            posts.map((post) => (
              <li key={post.id} className="flex items-center gap-4 p-4 hover:bg-slate-50">
                <img src={post.coverImage} alt="" className="w-20 h-14 rounded-xl object-cover bg-slate-100 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-bold text-slate-900 truncate">{post.title}</p>
                    {post.isFeatured && <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400 flex-shrink-0" />}
                  </div>
                  <p className="text-[11px] text-slate-500 truncate">{post.excerpt}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {post.categoryName} · {post.authorName} · {formatDate(post.publishedAt)}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Link
                    to={`/tin-tuc/${post.slug}`}
                    target="_blank"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-white"
                    title="Xem trên website"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </Link>
                  <button onClick={() => openEdit(post)} className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-white" title="Sửa">
                    <Pencil className="w-4 h-4" />
                  </button>
                  {isAdmin && (
                    <button onClick={() => handleDelete(post)} className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-white" title="Xóa">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </li>
            ))
          )}
        </ul>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-start justify-center p-4" role="dialog" aria-modal="true">
          <div onClick={() => setShowForm(false)} className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" />
          <form onSubmit={handleSave} className="relative w-full max-w-3xl bg-white rounded-3xl shadow-2xl p-6 space-y-4 z-10 my-8 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">{editing ? 'Sửa bài viết' : 'Viết bài mới'}</h3>
              <button type="button" onClick={() => setShowForm(false)} className="p-1.5 text-slate-400 hover:text-slate-700" aria-label="Đóng">
                <X className="w-5 h-5" />
              </button>
            </div>

            <label className="block space-y-1">
              <span className="font-bold text-slate-700">Tiêu đề *</span>
              <input required minLength={5} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputCls} />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1">
                <span className="font-bold text-slate-700">Đường dẫn (slug)</span>
                <input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="Để trống để tự tạo từ tiêu đề" className={inputCls} />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-slate-700">Danh mục *</span>
                <select
                  value={form.category}
                  onChange={(e) => {
                    const cat = CATEGORY_PRESETS.find((c) => c.id === e.target.value)
                    setForm({ ...form, category: e.target.value, categoryName: cat?.name || form.categoryName })
                  }}
                  className={inputCls}
                >
                  {CATEGORY_PRESETS.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                  {!CATEGORY_PRESETS.some((c) => c.id === form.category) && (
                    <option value={form.category}>{form.categoryName}</option>
                  )}
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="font-bold text-slate-700">Tóm tắt *</span>
              <textarea required minLength={10} maxLength={500} rows={2} value={form.excerpt} onChange={(e) => setForm({ ...form, excerpt: e.target.value })} className={inputCls} />
            </label>

            <label className="block space-y-1">
              <span className="font-bold text-slate-700">Nội dung * <span className="font-normal text-slate-400">(mỗi đoạn cách nhau một dòng trống)</span></span>
              <textarea required minLength={50} rows={12} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} className={`${inputCls} font-mono leading-relaxed`} />
            </label>

            <div className="space-y-1">
              <span className="font-bold text-slate-700 block">Ảnh bìa *</span>
              <div className="flex gap-3 items-start">
                {form.coverImage && <img src={form.coverImage} alt="" className="w-32 h-20 object-cover rounded-xl bg-slate-100" />}
                <div className="flex-1 space-y-2">
                  <input required type="url" value={form.coverImage} onChange={(e) => setForm({ ...form, coverImage: e.target.value })} placeholder="https://..." className={inputCls} />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 hover:bg-slate-50 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {isUploading ? 'Đang tải...' : 'Tải ảnh lên'}
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => handleUpload(e.target.files?.[0])} />
                  </label>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block space-y-1">
                <span className="font-bold text-slate-700">Tác giả *</span>
                <input required minLength={2} value={form.authorName} onChange={(e) => setForm({ ...form, authorName: e.target.value })} className={inputCls} />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-slate-700">Ảnh tác giả (URL)</span>
                <input type="url" value={form.authorAvatar || ''} onChange={(e) => setForm({ ...form, authorAvatar: e.target.value })} className={inputCls} />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-slate-700">Thời gian đọc</span>
                <input value={form.readTime} onChange={(e) => setForm({ ...form, readTime: e.target.value })} placeholder="Tự tính nếu để trống" className={inputCls} />
              </label>
            </div>

            <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
              <input type="checkbox" checked={Boolean(form.isFeatured)} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} className="w-4 h-4" />
              Bài viết tiêu điểm (hiển thị nổi bật đầu trang Tin tức)
            </label>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2.5 rounded-xl border border-slate-200 font-bold text-slate-700 hover:bg-slate-50">
                Hủy
              </button>
              <button type="submit" disabled={isSaving || isUploading} className="px-6 py-2.5 rounded-xl bg-slate-900 text-white font-bold hover:bg-slate-800 disabled:opacity-50">
                {isSaving ? 'Đang lưu...' : editing ? 'Lưu thay đổi' : 'Đăng bài'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
