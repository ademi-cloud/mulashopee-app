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
