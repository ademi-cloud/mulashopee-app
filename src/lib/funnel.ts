// Data Dashboard Corong (RPC funnel_summary, admin sahaja).
export type Period = '7d' | '30d' | 'month'
export const PERIODS: { id: Period; label: string }[] = [
  { id: '7d', label: '7 hari' },
  { id: '30d', label: '30 hari' },
  { id: 'month', label: 'Bulan ini' },
]

export type Stages = { visitors: number; signups: number; readers: number; paid: number; coaching: number }
export type SourceRow = Stages & { ref: string }
export type FunnelData = {
  stages: Stages
  by_source: SourceRow[]
  calc: { calc_use: number; save: number; share_wa: number; pages: Partial<Record<'kalkulator' | 'landing' | 'login' | 'panduan' | 'lain', number>> }
  top_guides: { id: number; title: string; readers: number }[]
}

type RpcClient = { rpc: (name: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }> }

/** Tarikh hari ini di Malaysia (UTC+8, tiada waktu jimat siang), format YYYY-MM-DD. */
export function todayMyt(now: Date = new Date()): string {
  return new Date(now.getTime() + 8 * 3600_000).toISOString().slice(0, 10)
}

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function periodRange(p: Period, today: string): { from: string; to: string } {
  if (p === 'month') return { from: `${today.slice(0, 7)}-01`, to: today }
  return { from: addDays(today, p === '7d' ? -6 : -29), to: today }
}

export function conversionPct(cur: number, prev: number): string {
  if (!(prev > 0)) return '–'
  return `${((cur / prev) * 100).toFixed(1)}%`
}

export async function loadFunnel(client: RpcClient, p: Period, today: string = todayMyt()): Promise<FunnelData> {
  const { from, to } = periodRange(p, today)
  const { data, error } = await client.rpc('funnel_summary', { p_from: from, p_to: to })
  if (error) throw new Error(error.message)
  return data as FunnelData
}

const ORDER: (keyof Stages)[] = ['visitors', 'signups', 'readers', 'paid', 'coaching']
/** Ada langkah yang lebih besar daripada langkah sebelumnya (peratus > 100%)? */
export function hasOver100(s: Stages): boolean {
  return ORDER.some((k, i) => i > 0 && (s[ORDER[i - 1]] ?? 0) > 0 && (s[k] ?? 0) > (s[ORDER[i - 1]] ?? 0))
}
