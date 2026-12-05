import type { SupabaseClient } from '@supabase/supabase-js'
import { calculate, r2 } from '../../lib/kalkulator/calc'
import type { CalcInput, CalcResult, Cluster, FeeSettings } from '../../lib/kalkulator/types'
import { parseSaved } from './calcStorage'

/** Pilihan B yang disimpan bersama produk (dari tab Banding). */
export type SavedCompare = { aLabel: string; bLabel: string; bInput: CalcInput; bCluster: Cluster; ordersB: number | null }
export type SavedProduct = { id: string; name: string; input: CalcInput; cluster: Cluster; monthlyOrders: number | null; updatedAt: string; compare?: SavedCompare | null }
export type NewProduct = { name: string; input: CalcInput; cluster: Cluster; monthlyOrders: number | null; compare?: SavedCompare | null }

/** Klien Supabase (atau palsu dalam ujian). RLS menjaga akses: pengguna hanya nampak produk sendiri. */
export type Db = Pick<SupabaseClient, 'from'>
/** Storan ringkas (localStorage atau palsu dalam ujian). */
export type KV = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export const PENDING_KEY = 'mulashopee-kalkulator-pending'
const TABLE = 'saved_products'
const COLS_OLD: string = 'id, name, input, cluster, monthly_orders, updated_at'
// Lajur `compare` (migrasi 0007). Jika belum dijalankan, baca tanpa lajur itu.
const COLS: string = `${COLS_OLD}, compare`

type Row = { id: string; name: string; input: unknown; cluster: string; monthly_orders: number | null; updated_at: string; compare?: unknown }

const missingCompare = (error: unknown) => /compare/.test((error as { message?: string } | null)?.message ?? '')

const orders = (x: number | null | undefined) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? Math.min(1000000, Math.round(x)) : null)

// Guna pembaca simpanan kalkulator: isi medan yang tiada (cth. roas/msme dari versi lama) & sahkan kluster.
const readInput = (input: unknown, cluster: unknown) => parseSaved(JSON.stringify({ input: input ?? {}, cluster }))

function mapCompare(c: unknown): SavedCompare | null {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return null
  const o = c as Record<string, unknown>
  const { input, cluster } = readInput(o.bInput, o.bCluster)
  const label = (v: unknown, d: string) => (typeof v === 'string' && v.trim() ? v.slice(0, 80) : d)
  return { aLabel: label(o.aLabel, 'A'), bLabel: label(o.bLabel, 'B'), bInput: input, bCluster: cluster, ordersB: orders(o.ordersB as number) }
}

function mapRow(r: Row): SavedProduct {
  const { input, cluster } = readInput(r.input, r.cluster)
  return { id: r.id, name: r.name, input, cluster, monthlyOrders: orders(r.monthly_orders), updatedAt: r.updated_at, compare: mapCompare(r.compare) }
}

function fail(error: unknown): never {
  const msg = (error as { message?: string } | null)?.message ?? ''
  if (msg.includes('Had 100 produk')) throw new Error('Had 100 produk tercapai. Padam produk lama dahulu.')
  throw new Error('Tidak dapat menyimpan. Cuba lagi sebentar.')
}

export async function listProducts(db: Db): Promise<SavedProduct[]> {
  const read = (cols: string) => db.from(TABLE).select(cols).order('updated_at', { ascending: false })
  let { data, error } = await read(COLS)
  if (error && missingCompare(error)) ({ data, error } = await read(COLS_OLD))
  if (error) throw new Error('Tidak dapat memuatkan produk tersimpan.')
  return ((data ?? []) as unknown as Row[]).map(mapRow)
}

export async function saveProduct(db: Db, p: NewProduct): Promise<SavedProduct> {
  const row: Record<string, unknown> = { name: p.name.trim().slice(0, 80), input: p.input, cluster: p.cluster, monthly_orders: orders(p.monthlyOrders) }
  if (p.compare) row.compare = { ...p.compare, ordersB: orders(p.compare.ordersB) }
  const { data, error } = await db.from(TABLE).insert(row).select(p.compare ? COLS : COLS_OLD).single()
  if (error && p.compare && missingCompare(error)) throw new Error('Simpan banding belum aktif: database perlu dikemas kini (migrasi 0007).')
  if (error || !data) fail(error)
  return mapRow(data as unknown as Row)
}

export async function updateProduct(db: Db, id: string, patch: Partial<NewProduct>): Promise<boolean> {
  const row: Record<string, unknown> = {}
  if (patch.name !== undefined) row.name = patch.name.trim().slice(0, 80)
  if (patch.input !== undefined) row.input = patch.input
  if (patch.cluster !== undefined) row.cluster = patch.cluster
  if ('monthlyOrders' in patch) row.monthly_orders = orders(patch.monthlyOrders)
  if (patch.compare !== undefined) row.compare = patch.compare ? { ...patch.compare, ordersB: orders(patch.compare.ordersB) } : null
  const { data, error } = await db.from(TABLE).update(row).eq('id', id).select('id')
  if (error) fail(error)
  // RLS: produk yang sudah dipadam (atau bukan milik pengguna) → tiada baris dikemas kini.
  return Array.isArray(data) && data.length > 0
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

/** Produk sementara. `failed` = cubaan simpan automatik gagal (tidak dicuba semula sendiri). */
export type PendingProduct = NewProduct & { failed?: string }

export function readPending(kv: KV | null = store()): PendingProduct | null {
  try {
    const raw = kv?.getItem(PENDING_KEY)
    if (!raw) return null
    const p = JSON.parse(raw) as Partial<PendingProduct>
    if (!p || typeof p.name !== 'string' || !p.name.trim()) return null
    const { input, cluster } = parseSaved(JSON.stringify({ input: p.input ?? {}, cluster: p.cluster }))
    const out: PendingProduct = { name: p.name, input, cluster, monthlyOrders: orders(p.monthlyOrders), compare: mapCompare(p.compare) }
    if (typeof p.failed === 'string' && p.failed) out.failed = p.failed
    return out
  } catch {
    return null
  }
}

export function writePending(p: PendingProduct, kv: KV | null = store()) {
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

export type PendingResult = { status: 'saved' | 'none' | 'error' | 'held'; message?: string }

let inflight: Promise<PendingResult> | null = null

/**
 * Selepas log masuk: simpan produk sementara (jika ada). Dibuang dari pelayar hanya bila berjaya.
 * Jika gagal, sebab disimpan dan tidak dicuba semula secara automatik ('held') sehingga pengguna tekan Cuba lagi (`retry`).
 */
export function savePendingIfAny(db: Db, kv: KV | null = store(), opts: { retry?: boolean } = {}): Promise<PendingResult> {
  if (inflight) return inflight
  const p = readPending(kv)
  if (!p) return Promise.resolve({ status: 'none' })
  if (p.failed && !opts.retry) return Promise.resolve({ status: 'held', message: p.failed })
  const { failed: _, ...product } = p
  inflight = saveProduct(db, product)
    .then((): PendingResult => {
      clearPending(kv)
      return { status: 'saved' }
    })
    .catch((e: Error): PendingResult => {
      writePending({ ...product, failed: e.message }, kv)
      return { status: 'error', message: e.message }
    })
    .finally(() => {
      inflight = null
    })
  return inflight
}

export type ProductRow = {
  product: SavedProduct
  result: CalcResult
  monthly: number | null
  /** Pilihan B (rekod banding sahaja). */
  b: { result: CalcResult; monthly: number | null } | null
  /** Untung sebulan terbaik (A atau B) — untuk susunan. */
  best: number | null
}

/** Susun ikut untung sebulan terbaik (menurun); tanpa pesanan sebulan di bawah, ikut nama. */
export function sortProducts(list: SavedProduct[], s: FeeSettings): ProductRow[] {
  return list
    .map((product) => {
      const result = calculate(product.input, s)
      const monthly = product.monthlyOrders ? r2(result.profit * product.monthlyOrders) : null
      let b: ProductRow['b'] = null
      if (product.compare) {
        const rb = calculate(product.compare.bInput, s)
        b = { result: rb, monthly: product.compare.ordersB ? r2(rb.profit * product.compare.ordersB) : null }
      }
      const known = [monthly, b?.monthly ?? null].filter((x): x is number => x !== null)
      return { product, result, monthly, b, best: known.length ? Math.max(...known) : null }
    })
    .sort((a, b) => {
      if (a.best !== null && b.best !== null) return b.best - a.best
      if (a.best !== null) return -1
      if (b.best !== null) return 1
      return a.product.name.localeCompare(b.product.name, 'ms')
    })
}
