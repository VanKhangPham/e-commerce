import type { Order } from '@/types'
import { formatCurrency } from './formatCurrency'
import { getCarrierName } from './shipping'

export interface InvoiceStoreInfo {
  storeName: string
  address: string
  hotline: string
  email: string
}

const paymentLabels: Record<string, string> = {
  cod: 'Thanh toán khi nhận hàng (COD)',
  banking: 'Chuyển khoản ngân hàng',
  momo: 'Ví MoMo',
  vnpay: 'VNPay',
}

const esc = (v: unknown) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

/** Tạo HTML hoá đơn (đã escape mọi dữ liệu người dùng nhập) */
export function buildInvoiceHtml(order: Order, store: InvoiceStoreInfo): string {
  const a = order.shippingAddress
  const date = new Date(order.createdAt).toLocaleString('vi-VN')
  const rows = order.items
    .map(
      (it, i) => `<tr>
        <td>${i + 1}</td>
        <td>${esc(it.productName)}${it.selectedVariantName ? `<br><small>${esc(it.selectedVariantName)}</small>` : ''}</td>
        <td class="r">${it.quantity}</td>
        <td class="r">${formatCurrency(it.price)}</td>
        <td class="r">${formatCurrency(it.totalPrice)}</td>
      </tr>`
    )
    .join('')

  return `<!DOCTYPE html>
<html lang="vi"><head><meta charset="utf-8"><title>Hoá đơn #${esc(order.orderNumber)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #111; margin: 32px; font-size: 13px; }
  h1 { font-size: 20px; margin: 0; }
  .head { display: flex; justify-content: space-between; border-bottom: 2px solid #111; padding-bottom: 12px; margin-bottom: 16px; }
  .muted { color: #555; }
  .grid { display: flex; gap: 24px; margin-bottom: 16px; }
  .grid > div { flex: 1; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { border: 1px solid #ccc; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: #f3f3f3; }
  .r { text-align: right; }
  .totals { margin-top: 12px; margin-left: auto; width: 320px; }
  .totals div { display: flex; justify-content: space-between; padding: 3px 0; }
  .totals .grand { font-weight: bold; font-size: 15px; border-top: 1px solid #111; padding-top: 6px; }
  .foot { margin-top: 40px; text-align: center; color: #555; font-size: 12px; }
  @media print { body { margin: 12mm; } }
</style></head>
<body>
  <div class="head">
    <div>
      <h1>${esc(store.storeName)}</h1>
      <div class="muted">${esc(store.address)}</div>
      <div class="muted">Hotline: ${esc(store.hotline)} · ${esc(store.email)}</div>
    </div>
    <div style="text-align:right">
      <h1>HOÁ ĐƠN BÁN HÀNG</h1>
      <div>Mã đơn: <b>#${esc(order.orderNumber)}</b></div>
      <div class="muted">Ngày đặt: ${esc(date)}</div>
    </div>
  </div>
  <div class="grid">
    <div>
      <b>Người nhận</b><br>
      ${esc(a.fullName)} - ${esc(a.phone)}<br>
      ${esc(a.addressDetail)}, ${esc(a.ward)}, ${esc(a.district)}, ${esc(a.province)}
      ${order.note ? `<br><i>Ghi chú: ${esc(order.note)}</i>` : ''}
    </div>
    <div>
      <b>Thanh toán</b><br>
      ${esc(paymentLabels[order.paymentMethod] || order.paymentMethod)}<br>
      Trạng thái: ${order.paymentStatus === 'paid' ? 'Đã thanh toán' : 'Chưa thanh toán'}
      ${order.trackingCode ? `<br><b>Vận chuyển:</b> ${esc(getCarrierName(order.shippingCarrier))} - ${esc(order.trackingCode)}` : ''}
    </div>
  </div>
  <table>
    <thead><tr><th>#</th><th>Sản phẩm</th><th class="r">SL</th><th class="r">Đơn giá</th><th class="r">Thành tiền</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="totals">
    <div><span>Tạm tính</span><span>${formatCurrency(order.subtotal)}</span></div>
    <div><span>Phí vận chuyển</span><span>${order.shippingFee === 0 ? 'Miễn phí' : formatCurrency(order.shippingFee)}</span></div>
    ${order.discountAmount > 0 ? `<div><span>Giảm giá${order.couponCode ? ` (${esc(order.couponCode)})` : ''}</span><span>-${formatCurrency(order.discountAmount)}</span></div>` : ''}
    <div class="grand"><span>Tổng cộng</span><span>${formatCurrency(order.totalAmount)}</span></div>
  </div>
  <div class="foot">Cảm ơn quý khách đã mua sắm tại ${esc(store.storeName)}!</div>
</body></html>`
}

/** Mở cửa sổ in hoá đơn. Trả về false nếu trình duyệt chặn popup. */
export function printInvoice(order: Order, store: InvoiceStoreInfo): boolean {
  const win = window.open('', '_blank', 'width=820,height=900')
  if (!win) return false
  win.document.open()
  win.document.write(buildInvoiceHtml(order, store))
  win.document.close()
  win.focus()
  // Đợi trình duyệt dựng xong trang rồi mới in (chỉ in một lần)
  let printed = false
  const doPrint = () => {
    if (printed || win.closed) return
    printed = true
    win.print()
  }
  win.onload = doPrint
  setTimeout(doPrint, 400)
  return true
}
