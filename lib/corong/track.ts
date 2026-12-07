import { DIRECT, EVENTS, PAGES, UUID_RE, normalizeRef, type Page, type TrackEvent } from './ref'

export type TrackRow = { visitor_id: string; event: TrackEvent; page: Page; ref: string }
export const MAX_TRACK_BYTES = 1024

/** Sahkan badan POST /api/track. Hanya medan yang dikenali disimpan. */
export function parseTrack(text: string): { ok: true; row: TrackRow } | { ok: false; status: 400 | 413 } {
  if (new TextEncoder().encode(text).length > MAX_TRACK_BYTES) return { ok: false, status: 413 }
  let o: unknown
  try {
    o = JSON.parse(text)
  } catch {
    return { ok: false, status: 400 }
  }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return { ok: false, status: 400 }
  const b = o as Record<string, unknown>
  const visitor = typeof b.visitor_id === 'string' ? b.visitor_id.toLowerCase() : ''
  if (!UUID_RE.test(visitor)) return { ok: false, status: 400 }
  if (!EVENTS.includes(b.event as TrackEvent) || !PAGES.includes(b.page as Page)) return { ok: false, status: 400 }
  const ref = normalizeRef(typeof b.ref === 'string' ? b.ref : null) ?? DIRECT
  return { ok: true, row: { visitor_id: visitor, event: b.event as TrackEvent, page: b.page as Page, ref } }
}

/** Tolak permintaan pelayar dari laman lain (Sec-Fetch-Site / Origin). Tidak menghalang curl — had kadar Cloudflare untuk itu. */
export function sameOrigin(headers: { get(name: string): string | null }, url: string): boolean {
  const site = headers.get('sec-fetch-site')
  if (site && site !== 'same-origin') return false
  const origin = headers.get('origin')
  if (origin && origin !== new URL(url).origin) return false
  return true
}

/** Baca badan permintaan sehingga `max` bait sahaja. Lebih → null (dan berhenti membaca). */
export async function readBounded(body: ReadableStream<Uint8Array> | null, max: number): Promise<string | null> {
  if (!body) return ''
  const reader = body.getReader()
  const parts: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > max) {
      void reader.cancel().catch(() => {})
      return null
    }
    parts.push(value)
  }
  const all = new Uint8Array(size)
  let o = 0
  for (const p of parts) {
    all.set(p, o)
    o += p.byteLength
  }
  return new TextDecoder().decode(all)
}
