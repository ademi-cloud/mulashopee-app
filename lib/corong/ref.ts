/** Sumber (ref) & pengenalan pelawat tanpa nama untuk Dashboard Corong. */

export type KV = { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }
export type Page = 'kalkulator' | 'landing' | 'login' | 'panduan' | 'lain'
export type TrackEvent = 'visit' | 'calc_use' | 'save' | 'share_wa'

export const PAGES: readonly Page[] = ['kalkulator', 'landing', 'login', 'panduan', 'lain']
export const EVENTS: readonly TrackEvent[] = ['visit', 'calc_use', 'save', 'share_wa']

export const REF_KEY = 'mulashopee-ref'
export const VISITOR_KEY = 'mulashopee-visitor'
export const NO_TRACK_KEY = 'mulashopee-no-track'
export const DIRECT = 'terus'

const REF_RE = /^[a-z0-9_-]{1,30}$/
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export function normalizeRef(raw: string | null | undefined): string | null {
  const v = (raw ?? '').trim().toLowerCase()
  return REF_RE.test(v) ? v : null
}

export function pageOf(pathname: string): Page {
  if (pathname === '/') return 'landing'
  if (pathname === '/kalkulator' || pathname.startsWith('/kalkulator/')) return 'kalkulator'
  if (pathname === '/login') return 'login'
  if (pathname === '/ahli/panduan' || pathname.startsWith('/ahli/panduan/')) return 'panduan'
  return 'lain'
}

const get = (kv: KV, k: string) => {
  try {
    return kv.getItem(k)
  } catch {
    return null
  }
}
const set = (kv: KV, k: string, v: string) => {
  try {
    kv.setItem(k, v)
  } catch {
    /* storan disekat */
  }
}

/** Sumber pertama: simpan ref sah dari URL hanya jika belum ada. Pulangkan sumber tersimpan atau 'terus'. */
export function captureRef(kv: KV, search: string): string {
  const saved = normalizeRef(get(kv, REF_KEY))
  if (saved) return saved
  const fromUrl = normalizeRef(new URLSearchParams(search).get('ref'))
  if (!fromUrl) return DIRECT
  set(kv, REF_KEY, fromUrl)
  return fromUrl
}

export function currentRefFrom(kv: KV): string {
  return normalizeRef(get(kv, REF_KEY)) ?? DIRECT
}

/** Nombor rawak pelayar (bukan data peribadi). */
export function visitorId(kv: KV, uuid: () => string): string {
  const saved = get(kv, VISITOR_KEY)
  if (saved && UUID_RE.test(saved)) return saved
  const id = uuid()
  set(kv, VISITOR_KEY, id)
  return id
}
