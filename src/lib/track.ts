// Rekod acara tanpa nama ke /api/track (Dashboard Corong). Senyap & tidak menyekat UI.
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

const defaultSend: Send = (url, body) => {
  const blob = new Blob([body], { type: 'application/json' })
  if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function' && navigator.sendBeacon(url, blob)) return
  void fetch(url, { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true }).catch(() => {})
}

export function currentRef(kv: KV | null = defaultKv()): string {
  return kv ? currentRefFrom(kv) : 'terus'
}

export function track(event: TrackEvent, page: Page, deps: { kv?: KV; send?: Send } = {}): void {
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
    const body = JSON.stringify({ visitor_id: visitorId(kv, uuid), event, page, ref: currentRefFrom(kv) })
    ;(deps.send ?? defaultSend)('/api/track', body)
  } catch {
    /* rekod tidak boleh merosakkan app */
  }
}
