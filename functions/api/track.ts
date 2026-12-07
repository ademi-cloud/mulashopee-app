// Rekod acara tanpa nama untuk Dashboard Corong (lawatan, mengira, simpan, kongsi).
// Tiada IP / user agent disimpan. Satu baris sehari bagi (pelawat, acara, halaman).
import { parseTrack, readBounded, sameOrigin, MAX_TRACK_BYTES } from '../../lib/corong/track'
import { serviceHeaders } from '../../lib/panduan/supabase'

interface Env {
  SUPABASE_URL: string
  SUPABASE_SERVICE_ROLE_KEY: string
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request.headers, request.url)) return new Response(null, { status: 403 })
  const len = Number(request.headers.get('content-length') ?? '0')
  if (len > MAX_TRACK_BYTES) return new Response(null, { status: 413 })
  const text = await readBounded(request.body, MAX_TRACK_BYTES)
  if (text === null) return new Response(null, { status: 413 })
  const parsed = parseTrack(text)
  if (!parsed.ok) return new Response(null, { status: parsed.status })
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return new Response(null, { status: 204 })
  try {
    const res = await fetch(`${env.SUPABASE_URL}/rest/v1/site_events?on_conflict=visitor_id,event,page,day`, {
      method: 'POST',
      headers: { ...serviceHeaders(env), 'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: JSON.stringify(parsed.row),
    })
    if (!res.ok) console.error('track: supabase', res.status, (await res.text()).slice(0, 300))
  } catch (e) {
    console.error('track: fetch', String(e))
  }
  return new Response(null, { status: 204 })
}
