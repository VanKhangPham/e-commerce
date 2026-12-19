/** Đơn vị vận chuyển phổ biến tại Việt Nam và link tra cứu vận đơn */
export interface ShippingCarrier {
  id: string
  name: string
  trackingUrl?: (code: string) => string
}

export const SHIPPING_CARRIERS: ShippingCarrier[] = [
  { id: 'GHN', name: 'Giao Hàng Nhanh (GHN)', trackingUrl: (c) => `https://donhang.ghn.vn/?order_code=${encodeURIComponent(c)}` },
  { id: 'GHTK', name: 'Giao Hàng Tiết Kiệm (GHTK)', trackingUrl: (c) => `https://i.ghtk.vn/${encodeURIComponent(c)}` },
  { id: 'VTP', name: 'Viettel Post', trackingUrl: (c) => `https://viettelpost.com.vn/tra-cuu-hanh-trinh-don/?code=${encodeURIComponent(c)}` },
  { id: 'VNPOST', name: 'VNPost', trackingUrl: (c) => `https://vnpost.vn/vi-vn/dinh-vi/buu-pham?key=${encodeURIComponent(c)}` },
  { id: 'JT', name: 'J&T Express', trackingUrl: (c) => `https://jtexpress.vn/vi/tracking?type=track&billcode=${encodeURIComponent(c)}` },
  { id: 'SPX', name: 'SPX Express', trackingUrl: (c) => `https://spx.vn/track?${encodeURIComponent(c)}` },
  { id: 'NINJAVAN', name: 'Ninja Van', trackingUrl: (c) => `https://www.ninjavan.co/vi-vn/tracking?id=${encodeURIComponent(c)}` },
  { id: 'NOVA', name: 'NOVA tự giao' },
]

/** carrier có thể là id (GHN) hoặc tên tự nhập */
export function getCarrierName(carrier?: string | null): string {
  if (!carrier) return ''
  return SHIPPING_CARRIERS.find((c) => c.id === carrier)?.name || carrier
}

export function getTrackingUrl(carrier?: string | null, code?: string | null): string | null {
  if (!carrier || !code) return null
  const found = SHIPPING_CARRIERS.find((c) => c.id === carrier)
  return found?.trackingUrl ? found.trackingUrl(code) : null
}
