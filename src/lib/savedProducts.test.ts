import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '../../lib/kalkulator/defaults'
import { clearPending, listProducts, sortProducts, type SavedProduct, readPending, safeNext, savePendingIfAny, saveProduct, updateProduct, writePending, PENDING_KEY, type Db, type KV } from './savedProducts'
import { START } from './calcStorage'

const memory = (): KV & { map: Map<string, string> } => {
  const map = new Map<string, string>()
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) }
}

type Call = { table: string; op: string; arg?: unknown }
function fakeDb(result: { data: unknown; error: unknown }, calls: Call[] = []): Db {
  const chain = (table: string, op: string, arg?: unknown) => {
    calls.push({ table, op, arg })
    const p = Promise.resolve(result)
    const c: Record<string, unknown> = {
      select: () => c, order: () => c, eq: () => c, single: () => c,
      then: (a: (v: unknown) => unknown, b: (e: unknown) => unknown) => p.then(a, b),
    }
    return c
  }
  return {
    from: (table: string) => ({
      select: (cols: string) => chain(table, 'select', cols),
      insert: (row: unknown) => chain(table, 'insert', row),
      update: (row: unknown) => chain(table, 'update', row),
      delete: () => chain(table, 'delete'),
    }),
  } as unknown as Db
}

const row = { id: 'p1', name: 'Baju', input: { price: 50 }, cluster: 'Fashion', monthly_orders: 200, updated_at: '2026-12-05T00:00:00Z' }

describe('safeNext', () => {
  it('safeNext rejects external targets', () => {
    for (const bad of ['/\t/evil.com', '/\n/evil.com', '//evil.com', 'https://x', 'javascript:alert(1)', '/\\evil.com', '', null, 'kalkulator'])
      expect(safeNext(bad)).toBe('/ahli')
    expect(safeNext('/kalkulator')).toBe('/kalkulator')
    expect(safeNext('/kalkulator/produk')).toBe('/kalkulator/produk')
  })
})

describe('saved products', () => {
  it('saveProduct maps to snake_case row', async () => {
    const calls: Call[] = []
    const p = await saveProduct(fakeDb({ data: row, error: null }, calls), { name: ' Baju ', input: START.input, cluster: 'Fashion', monthlyOrders: NaN })
    expect(calls[0]).toEqual({ table: 'saved_products', op: 'insert', arg: { name: 'Baju', input: START.input, cluster: 'Fashion', monthly_orders: null } })
    expect(p.id).toBe('p1')
    expect(p.monthlyOrders).toBe(200)
  })

  it('listProducts maps rows and fills missing input fields', async () => {
    const [p] = await listProducts(fakeDb({ data: [{ ...row, input: { price: 50, cogs: null }, cluster: 'Bogus', monthly_orders: null }], error: null }))
    expect(p.input.price).toBe(50)
    expect(p.input.roas).toBe(0)
    expect(p.input.msme).toBe(false)
    expect(p.input.sellerType).toBe('mp')
    expect(Number.isNaN(p.input.cogs)).toBe(true)
    expect(p.cluster).toBe(START.cluster)
    expect(p.monthlyOrders).toBeNull()
  })

  it('saveProduct turns the 100 limit into a friendly message', async () => {
    await expect(saveProduct(fakeDb({ data: null, error: { message: 'Had 100 produk' } }), { name: 'x', input: START.input, cluster: 'Fashion', monthlyOrders: null }))
      .rejects.toThrow(/100 produk/)
  })
})

describe('pending product', () => {
  const pending = { name: 'Baju', input: START.input, cluster: 'Fashion' as const, monthlyOrders: null }

  it('pending product is removed only after a successful save', async () => {
    const kv = memory()
    writePending(pending, kv)
    expect(readPending(kv)?.name).toBe('Baju')
    expect((await savePendingIfAny(fakeDb({ data: null, error: { message: 'network' } }), kv)).status).toBe('error')
    expect(readPending(kv)).not.toBeNull()
    const calls: Call[] = []
    expect((await savePendingIfAny(fakeDb({ data: row, error: null }, calls), kv, { retry: true })).status).toBe('saved')
    expect(readPending(kv)).toBeNull()
    expect(calls.filter((c) => c.op === 'insert')).toHaveLength(1)
    expect((await savePendingIfAny(fakeDb({ data: row, error: null }), kv)).status).toBe('none')
  })

  it('concurrent calls save the pending product once', async () => {
    const kv = memory()
    writePending(pending, kv)
    const calls: Call[] = []
    const db = fakeDb({ data: row, error: null }, calls)
    const r = await Promise.all([savePendingIfAny(db, kv), savePendingIfAny(db, kv)])
    expect(r.map((x) => x.status)).toContain('saved')
    expect(calls.filter((c) => c.op === 'insert')).toHaveLength(1)
  })

  it('corrupted pending is ignored and cleared', () => {
    const kv = memory()
    kv.setItem(PENDING_KEY, '{oops')
    expect(readPending(kv)).toBeNull()
    clearPending(kv)
    expect(kv.map.size).toBe(0)
  })
})

describe('sortProducts', () => {
  const mk = (id: string, name: string, price: number, monthlyOrders: number | null): SavedProduct =>
    ({ id, name, input: { ...START.input, price, voucher: 0 }, cluster: 'Fashion', monthlyOrders, updatedAt: '' })

  it('sortProducts puts monthly profit first and blanks last', () => {
    const list = [mk('1', 'Zip', 60, null), mk('2', 'Baju', 50, 10), mk('3', 'Abaya', 80, null), mk('4', 'Tudung', 50, 100), mk('5', 'Kosong', 50, 0)]
    const r = sortProducts(list, DEFAULT_SETTINGS)
    expect(r.map((x) => x.product.id)).toEqual(['4', '2', '3', '5', '1'])
    expect(r[0].monthly).toBeCloseTo(r[0].result.profit * 100, 2)
    expect(r[3].monthly).toBeNull()
  })

  it('old saved input opens with defaults', async () => {
    const old = { sellerType: 'mp', price: 30, qty: 1, voucher: 0, ship: 0, cogs: 10, pack: 0, ratePct: 15.5, scp: false, preorder: false, newSeller: false, exempt: false }
    const [p] = await listProducts(fakeDb({ data: [{ ...row, input: old }], error: null }))
    expect(p.input.roas).toBe(0)
    expect(p.input.msme).toBe(false)
    expect(p.input.campaign).toBe(false)
    const [s] = sortProducts([p], DEFAULT_SETTINGS)
    expect(Number.isFinite(s.result.profit)).toBe(true)
  })
})

describe('saved comparisons', () => {
  const B = { aLabel: 'Marketplace', bLabel: 'Shopee Mall', bInput: { ...START.input, sellerType: 'mall' as const, ratePct: 18 }, bCluster: 'Fashion' as const, ordersB: 220 }

  it('saveProduct stores the comparison', async () => {
    const calls: Call[] = []
    await saveProduct(fakeDb({ data: { ...row, compare: B }, error: null }, calls), { name: 'Banding Mall', input: START.input, cluster: 'Fashion', monthlyOrders: 200, compare: B })
    expect((calls[0].arg as { compare: unknown }).compare).toEqual(B)
  })

  it('plain product does not send a compare field', async () => {
    const calls: Call[] = []
    await saveProduct(fakeDb({ data: row, error: null }, calls), { name: 'x', input: START.input, cluster: 'Fashion', monthlyOrders: null })
    expect(calls[0].arg).not.toHaveProperty('compare')
  })

  it('listProducts maps a saved comparison and fills old fields', async () => {
    const [p] = await listProducts(fakeDb({ data: [{ ...row, compare: { ...B, bInput: { price: 60 }, bCluster: 'Bogus', ordersB: -1 } }], error: null }))
    expect(p.compare?.bLabel).toBe('Shopee Mall')
    expect(p.compare?.bInput.price).toBe(60)
    expect(p.compare?.bInput.roas).toBe(0)
    expect(p.compare?.bCluster).toBe(START.cluster)
    expect(p.compare?.ordersB).toBeNull()
  })

  it('broken compare value is ignored', async () => {
    const [p] = await listProducts(fakeDb({ data: [{ ...row, compare: 'oops' }], error: null }))
    expect(p.compare).toBeNull()
  })

  it('listProducts still works before migration 0007 (no compare column)', async () => {
    let n = 0
    const db = {
      from: () => ({
        select: (cols: string) => {
          n++
          const res = cols.includes('compare') ? { data: null, error: { message: 'column saved_products.compare does not exist' } } : { data: [row], error: null }
          const c: Record<string, unknown> = { order: () => c, then: (a: (v: unknown) => unknown) => Promise.resolve(res).then(a) }
          return c
        },
      }),
    } as unknown as Db
    const list = await listProducts(db)
    expect(list).toHaveLength(1)
    expect(list[0].compare).toBeNull()
    expect(n).toBe(2)
  })

  it('sortProducts uses the better monthly profit of a comparison', () => {
    const mk = (id: string, monthlyOrders: number | null, compare: SavedProduct['compare'] = null): SavedProduct =>
      ({ id, name: id, input: { ...START.input, price: 50, voucher: 0 }, cluster: 'Fashion', monthlyOrders, updatedAt: '', compare })
    const r = sortProducts([mk('plain', 100), mk('cmp', 10, { ...B, bInput: { ...START.input, price: 50, voucher: 0 }, ordersB: 1000 })], DEFAULT_SETTINGS)
    expect(r[0].product.id).toBe('cmp')
    expect(r[0].b?.monthly).toBeCloseTo(r[0].b!.result.profit * 1000, 2)
  })
})

describe('pending failure', () => {
  const pending = { name: 'Baju', input: START.input, cluster: 'Fashion' as const, monthlyOrders: null }

  it('failure gives the real reason and is not retried automatically', async () => {
    const kv = memory()
    writePending(pending, kv)
    const r = await savePendingIfAny(fakeDb({ data: null, error: { message: 'Had 100 produk' } }), kv)
    expect(r).toEqual({ status: 'error', message: 'Had 100 produk tercapai. Padam produk lama dahulu.' })
    const calls: Call[] = []
    const again = await savePendingIfAny(fakeDb({ data: row, error: null }, calls), kv)
    expect(again.status).toBe('held')
    expect(again.message).toMatch(/100 produk/)
    expect(calls).toHaveLength(0)
    expect(readPending(kv)?.name).toBe('Baju')
  })
})

describe('updateProduct', () => {
  it('updateProduct reports whether the product still exists', async () => {
    const calls: Call[] = []
    expect(await updateProduct(fakeDb({ data: [{ id: 'p1' }], error: null }, calls), 'p1', { input: START.input, cluster: 'Fashion', monthlyOrders: 5 })).toBe(true)
    expect(calls[0]).toMatchObject({ op: 'update', arg: { input: START.input, cluster: 'Fashion', monthly_orders: 5 } })
    expect(await updateProduct(fakeDb({ data: [], error: null }), 'gone', { monthlyOrders: 5 })).toBe(false)
  })

  it('compare is left alone unless given', async () => {
    const calls: Call[] = []
    await updateProduct(fakeDb({ data: [{ id: 'p1' }], error: null }, calls), 'p1', { monthlyOrders: 5 })
    expect(calls[0].arg).not.toHaveProperty('compare')
  })
})
