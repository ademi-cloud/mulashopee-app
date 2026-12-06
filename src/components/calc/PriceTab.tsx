import { calculate, rm } from '../../../lib/kalkulator/calc'
import { priceFor } from '../../../lib/kalkulator/extras'
import type { CalcInput, FeeSettings } from '../../../lib/kalkulator/types'

export type Target = { kind: 'rm' | 'pct'; value: number }

export default function PriceTab({ input, settings, target, onTarget, onUsePrice }: {
  input: CalcInput
  settings: FeeSettings
  target: Target
  onTarget: (t: Target) => void
  onUsePrice: (price: number) => void
}) {
  const valid = Number.isFinite(target.value) && target.value >= 0
  const price = valid ? priceFor(target, input, settings) : null
  const r = price !== null ? calculate({ ...input, price }, settings) : null

  return (
    <div className="calc-receipt">
      <h3>Berapa saya patut jual?</h3>
      <p className="muted">
        Kalkulator kira terbalik: anda tetapkan untung yang dimahukan, ia cari <b>harga paling rendah</b> yang masih memberi untung itu
        selepas semua caj Shopee, kos barang dan kos iklan. Kos, baucar, pos dan program diambil dari butiran pesanan anda.
      </p>
      <div className="calc-seg">
        <button type="button" aria-pressed={target.kind === 'rm'} onClick={() => onTarget({ ...target, kind: 'rm' })}>Untung (RM)</button>
        <button type="button" aria-pressed={target.kind === 'pct'} onClick={() => onTarget({ ...target, kind: 'pct' })}>Margin (%)</button>
      </div>
      <div className="mt-sm">
        <label htmlFor="target">{target.kind === 'rm' ? 'Untung sasaran sepesanan (RM)' : 'Margin sasaran (% daripada harga jualan)'}</label>
        <input id="target" type="number" min="0" step={target.kind === 'rm' ? '0.5' : '1'} value={Number.isFinite(target.value) ? target.value : ''} onChange={(e) => onTarget({ ...target, value: e.target.value === '' ? NaN : Number(e.target.value) })} />
        <div className="calc-hint">
          {target.kind === 'rm'
            ? 'Untuk tahu untung tetap setiap pesanan. Cth: "saya nak untung RM10 setiap pesanan".'
            : 'Untuk banding produk berlainan harga. Cth: "setiap produk mesti untung sekurang-kurangnya 20% daripada harga jualan".'}
        </div>
      </div>
      {!valid ? null : price === null ? (
        <p className="alert error mt">Sasaran ini tidak dapat dicapai dengan kos dan caj semasa. Cuba sasaran yang lebih rendah, atau kurangkan kos dan baucar.</p>
      ) : (
        <div className="mt">
          <div className="calc-lbl">Harga seunit minimum</div>
          <div className="calc-big">{rm(price)}</div>
          {r && (
            <p className="muted">
              Pada harga ini: harga jualan {rm(r.selling)}, caj Shopee {rm(r.totalFees)}, untung bersih <b>{rm(r.profit)}</b>
              {r.marginPct !== null && ` (${Math.round(r.marginPct * 10) / 10}%)`}
              {r.adsCost > 0 && <>, termasuk kos iklan {rm(r.adsCost)}</>}.
            </p>
          )}
          <p className="muted calc-note">Jual pada harga ini atau lebih tinggi. Di bawah harga ini, untung kurang daripada sasaran. Tekan "Guna harga ini" untuk lihat pecahan penuh di tab Kira untung.</p>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => onUsePrice(price)}>Guna harga ini</button>
        </div>
      )}
    </div>
  )
}
