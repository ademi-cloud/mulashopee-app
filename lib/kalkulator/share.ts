import { rm } from './calc'
import type { CalcResult } from './types'

/** Mesej kongsi: caj Shopee sahaja + pautan kalkulator. Tiada kos, untung, margin atau kos iklan seller. */
export function shareMessage(r: CalcResult, origin: string): string {
  const pct = (r.feePct ?? 0).toFixed(1)
  return `Shopee potong ${rm(r.totalFees)} (${pct}%) untuk jualan ${rm(r.selling)} saya 😮 Kira caj produk anda percuma di Mula Shopee: ${origin}/kalkulator?ref=wa`
}

export const whatsappUrl = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`
