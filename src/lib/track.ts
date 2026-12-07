// Rekod acara tanpa nama ke /api/track (Dashboard Corong). Senyap & tidak menyekat UI.
import { todayMyt } from './funnel'
import { NO_TRACK_KEY, currentRefFrom, visitorId, type KV, type Page, type TrackEvent } from '../../lib/corong/ref'

type Send = (url: string, body: string) => void

function defaultKv(): KV | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function uuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = new Uint8Array(16)
  crypto.getRandomValues(b)
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

type BeaconNav = { sendBeacon?: (url: string, data: Blob) => boolean }

/** sendBeacon jika boleh; jika ia menolak atau melempar ralat (pelayar lama), guna fetch keepalive. */
export function makeSend(nav: BeaconNav | undefined, fetcher: typeof fetch): Send {
  return (url, body) => {
    try {
      if (nav && typeof nav.sendBeacon === 'function' && nav.sendBeacon(url, new Blob([body], { type: 'text/plain' }))) return
    } catch {
      /* jatuh ke fetch */
    }
    try {
      void fetcher(url, { method: 'POST', body, headers: { 'Content-Type': 'text/plain' }, keepalive: true }).catch(() => {})
    } catch {
      /* abaikan */
    }
  }
}

const defaultSend: Send = (url, body) =>
  makeSend(typeof navigator !== 'undefined' ? (navigator as BeaconNav) : undefined, fetch)(url, body)

const SENT_KEY = 'mulashopee-sent'

/** Pelayar hanya hantar setiap (acara, halaman) sekali sehari (waktu Malaysia) — jimat panggilan Function. */
function firstToday(kv: KV, key: string, day: string): boolean {
  let state: { day?: string; keys?: string[] } = {}
  try {
    state = JSON.parse(kv.getItem(SENT_KEY) ?? '{}') ?? {}
  } catch {
    state = {}
  }
  const keys = state.day === day && Array.isArray(state.keys) ? state.keys : []
  if (keys.includes(key)) return false
  try {
    kv.setItem(SENT_KEY, JSON.stringify({ day, keys: [...keys, key] }))
  } catch {
    /* storan disekat: tetap hantar */
  }
  return true
}

export function currentRef(kv: KV | null = defaultKv()): string {
  return kv ? currentRefFrom(kv) : 'terus'
}

export function track(event: TrackEvent, page: Page, deps: { kv?: KV; send?: Send; now?: Date } = {}): void {
  try {
    const kv = deps.kv ?? defaultKv()
    if (!kv) return
    let noTrack: string | null = null
    try {
      noTrack = kv.getItem(NO_TRACK_KEY)
    } catch {
      /* storan disekat */
    }
    if (noTrack) return
    if (!firstToday(kv, `${event}|${page}`, todayMyt(deps.now))) return
    const body = JSON.stringify({ visitor_id: visitorId(kv, uuid), event, page, ref: currentRefFrom(kv) })
    ;(deps.send ?? defaultSend)('/api/track', body)
  } catch {
    /* rekod tidak boleh merosakkan app */
  }
}
