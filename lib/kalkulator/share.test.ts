import { describe, expect, it } from 'vitest'
import { calculate, rm } from './calc'
import { DEFAULT_SETTINGS } from './defaults'
import { shareMessage, whatsappUrl } from './share'
import type { CalcInput } from './types'

const input: CalcInput = {
  sellerType: 'mp', price: 49.9, qty: 1, voucher: 5, ship: 4.9, cogs: 20, pack: 1, ratePct: 15.5,
  scp: false, campaign: false, preorder: false, newSeller: false, exempt: false, msme: false, roas: 8,
}

describe('shareMessage', () => {
  it('message has fees and link only', () => {
    const r = calculate(input, DEFAULT_SETTINGS)
    const m = shareMessage(r, 'https://mulashopee-app.pages.dev')
    expect(m).toBe(`Shopee potong ${rm(r.totalFees)} (${r.feePct!.toFixed(1)}%) untuk jualan ${rm(r.selling)} saya. Kira caj produk anda percuma di Mula Shopee: https://mulashopee-app.pages.dev/kalkulator?ref=wa`)
  })

  it('message never contains cost, profit, margin or ads', () => {
    const r = calculate(input, DEFAULT_SETTINGS)
    const m = shareMessage(r, 'https://x.test').toLowerCase()
    for (const w of ['untung', 'kos', 'margin', 'iklan', 'roas', 'payout']) expect(m).not.toContain(w)
    for (const v of [r.profit, r.cost, r.adsCost, r.payout]) expect(m).not.toContain(rm(v).toLowerCase())
  })

  it('message has no emoji (WhatsApp shows them as broken characters)', () => {
    const m = shareMessage(calculate(input, DEFAULT_SETTINGS), 'https://x.test')
    expect(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}]/u.test(m)).toBe(false)
  })

  it('zero selling does not break', () => {
    const r = calculate({ ...input, price: 0, voucher: 0 }, DEFAULT_SETTINGS)
    expect(shareMessage(r, 'https://x.test')).toContain('(0.0%)')
  })

  it('whatsapp url encodes the text', () => {
    expect(whatsappUrl('a b&c 😮')).toBe('https://wa.me/?text=a%20b%26c%20%F0%9F%98%AE')
  })
})
