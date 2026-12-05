import type { SupabaseClient } from '@supabase/supabase-js'
import { calculate, r2 } from '../../lib/kalkulator/calc'
import type { CalcInput, CalcResult, Cluster, FeeSettings } from '../../lib/kalkulator/types'
import { parseSaved } from './calcStorage'

export type SavedProduct = { id: string; name: string; input: CalcInput; cluster: Cluster; monthlyOrders: number | null; updatedAt: string }
export type NewProduct = { name: string; input: CalcInput; cluster: Cluster; monthlyOrders: number | null }

/** Klien Supabase (atau palsu dalam ujian). RLS menjaga akses: pengguna hanya nampak produk sendiri. */
export type Db = Pick<SupabaseClient, 'from'>
/** Storan ringkas (localStorage atau palsu dalam ujian). */
export type KV = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export const PENDING_KEY = 'mulashopee-kalkulator-pending'
const TABLE = 'saved_products'
const COLS = 'id, name, input, cluster, monthly_orders, updated_at'

type Row = { id: string; name: string; input: unknown; cluster: string; monthly_orders: number | null; updated_at: string }

const orders = (x: number | null | undefined) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? Math.min(1000000, Math.round(x)) : null)

function mapRow(r: Row): SavedProduct {
  // Guna pembaca simpanan kalkulator: isi medan yang tiada (cth. roas/msme dari versi lama) & sahkan kluster.
  const { input, cluster } = parseSaved(JSON.stringify({ input: r.input ?? {}, cluster: r.cluster }))
  return { id: r.id, name: r.name, input, cluster, monthlyOrders: orders(r.monthly_orders), updatedAt: r.updated_at }
}

function fail(error: unknown): never {
  const msg = (error as { message?: string } | null)?.message ?? ''
  if (msg.includes('Had 100 produk')) throw new Error('Had 100 produk tercapai. Padam produk lama dahulu.')
  throw new Error('Tidak dapat menyimpan. Cuba lagi sebentar.')
}

export async function listProducts(db: Db): Promise<SavedProduct[]> {
  const { data, error } = await db.from(TABLE).select(COLS).order('updated_at', { ascending: false })
  if (error) throw new Error('Tidak dapat memuatkan produk tersimpan.')
  return ((data ?? []) as Row[]).map(mapRow)
}

export async function saveProduct(db: Db, p: NewProduct): Promise<SavedProduct> {
  const row = { name: p.name.trim().slice(0, 80), input: p.input, cluster: p.cluster, monthly_orders: orders(p.monthlyOrders) }
  const { data, error } = await db.from(TABLE).insert(row).select(COLS).single()
  if (error || !data) fail(error)
  return mapRow(data as Row)
}

export async function updateProduct(db: Db, id: string, patch: Partial<NewProduct>): Promise<void> {
  const row: Record<string, unknown> = {}
  if (patch.name !== undefined) row.name = patch.name.trim().slice(0, 80)
  if (patch.input !== undefined) row.input = patch.input
  if (patch.cluster !== undefined) row.cluster = patch.cluster
  if ('monthlyOrders' in patch) row.monthly_orders = orders(patch.monthlyOrders)
  const { error } = await db.from(TABLE).update(row).eq('id', id)
  if (error) fail(error)
}

export async function deleteProduct(db: Db, id: string): Promise<void> {
  const { error } = await db.from(TABLE).delete().eq('id', id)
  if (error) throw new Error('Tidak dapat memadam. Cuba lagi.')
}

/** Laluan selepas log masuk: hanya laluan dalaman (satu "/"), selainnya ke Ruang Ahli. */
export function safeNext(next: string | null | undefined): string {
  // Tolak aksara kawalan (tab/baris baru dibuang oleh pelayar: "/\t/evil.com" → "//evil.com").
  if (!next || /[\u0000-\u001F\u007F]/.test(next) || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return '/ahli'
  return next
}

const store = (): KV | null => {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

export function readPending(kv: KV | null = store()): NewProduct | null {
  try {
    const raw = kv?.getItem(PENDING_KEY)
    if (!raw) return null
    const p = JSON.parse(raw) as Partial<NewProduct>
    if (!p || typeof p.name !== 'string' || !p.name.trim()) return null
    const { input, cluster } = parseSaved(JSON.stringify({ input: p.input ?? {}, cluster: p.cluster }))
    return { name: p.name, input, cluster, monthlyOrders: orders(p.monthlyOrders) }
  } catch {
    return null
  }
}

export function writePending(p: NewProduct, kv: KV | null = store()) {
  try {
    kv?.setItem(PENDING_KEY, JSON.stringify(p))
  } catch {
    /* storan disekat */
  }
}

export function clearPending(kv: KV | null = store()) {
  try {
    kv?.removeItem(PENDING_KEY)
  } catch {
    /* abaikan */
  }
}

let inflight: Promise<'saved' | 'none' | 'error'> | null = null

/** Selepas log masuk: simpan produk sementara (jika ada). Dibuang dari pelayar hanya bila berjaya. */
export function savePendingIfAny(db: Db, kv: KV | null = store()): Promise<'saved' | 'none' | 'error'> {
  if (inflight) return inflight
  const p = readPending(kv)
  if (!p) return Promise.resolve('none')
  inflight = saveProduct(db, p)
    .then(() => {
      clearPending(kv)
      return 'saved' as const
    })
    .catch(() => 'error' as const)
    .finally(() => {
      inflight = null
    })
  return inflight
}

export type ProductRow = { product: SavedProduct; result: CalcResult; monthly: number | null }

/** Susun ikut untung sebulan (menurun); produk tanpa pesanan sebulan di bawah, ikut nama. */
export function sortProducts(list: SavedProduct[], s: FeeSettings): ProductRow[] {
  return list
    .map((product) => {
      const result = calculate(product.input, s)
      const monthly = product.monthlyOrders ? r2(result.profit * product.monthlyOrders) : null
      return { product, result, monthly }
    })
    .sort((a, b) => {
      if (a.monthly !== null && b.monthly !== null) return b.monthly - a.monthly
      if (a.monthly !== null) return -1
      if (b.monthly !== null) return 1
      return a.product.name.localeCompare(b.product.name, 'ms')
    })
}
