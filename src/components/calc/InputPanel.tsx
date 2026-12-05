import type { CalcInput, Cluster } from '../../../lib/kalkulator/types'
import { CLUSTERS } from '../../../lib/kalkulator/types'

type Props = {
  input: CalcInput
  cluster: Cluster
  onChange: (patch: Partial<CalcInput>) => void
  onRateContext: (patch: { sellerType?: CalcInput['sellerType']; cluster?: Cluster; scp?: boolean }) => void
}

function Num({ id, label, value, hint, step = '0.01', onValue }: { id: string; label: string; value: number; hint?: string; step?: string; onValue: (v: number) => void }) {
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <input id={id} type="number" min="0" step={step} inputMode="decimal" value={Number.isFinite(value) ? value : ''} onChange={(e) => onValue(e.target.value === '' ? NaN : Number(e.target.value))} />
      {hint && <div className="calc-hint">{hint}</div>}
    </div>
  )
}

function Toggle({ checked, title, note, onToggle }: { checked: boolean; title: string; note: string; onToggle: (v: boolean) => void }) {
  return (
    <label className="calc-toggle">
      <input type="checkbox" checked={checked} onChange={(e) => onToggle(e.target.checked)} />
      <span aria-hidden />
      <div>
        <b>{title}</b>
        <small>{note}</small>
      </div>
    </label>
  )
}

export default function InputPanel({ input, cluster, onChange, onRateContext }: Props) {
  return (
    <section className="card calc-panel" aria-label="Butiran pesanan">
      <fieldset>
        <legend>Jenis kedai</legend>
        <div className="calc-seg">
          {(['mp', 'mall'] as const).map((t) => (
            <button key={t} type="button" aria-pressed={input.sellerType === t} onClick={() => onRateContext({ sellerType: t })}>
              {t === 'mp' ? 'Marketplace' : 'Shopee Mall'}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>Pesanan</legend>
        <div className="calc-grid">
          <Num id="price" label="Harga seunit (RM)" value={input.price} hint="Selepas diskaun produk oleh seller" onValue={(price) => onChange({ price })} />
          <Num id="qty" label="Kuantiti" value={input.qty} step="1" onValue={(qty) => onChange({ qty })} />
          <Num id="voucher" label="Baucar seller (RM)" value={input.voucher} hint="Baucar yang ditanggung seller sahaja" onValue={(voucher) => onChange({ voucher })} />
          <Num id="ship" label="Caj pos dibayar pembeli (RM)" value={input.ship} hint="Masuk dalam asas fi transaksi" onValue={(ship) => onChange({ ship })} />
          <Num id="cogs" label="Kos barang seunit (RM)" value={input.cogs} hint="Untuk kira untung" onValue={(cogs) => onChange({ cogs })} />
          <Num id="pack" label="Kos lain sepesanan (RM)" value={input.pack} hint="Pembungkusan, label, dll." onValue={(pack) => onChange({ pack })} />
        </div>
      </fieldset>

      <fieldset>
        <legend>Iklan</legend>
        <div className="calc-grid">
          <Num id="roas" label="ROAS Shopee Ads (pilihan)" value={input.roas ? input.roas : NaN} step="0.1" hint="Dari Seller Centre > Shopee Ads. Cth: ROAS 8 = kos iklan 12.5% jualan" onValue={(roas) => onChange({ roas })} />
        </div>
      </fieldset>

      <fieldset>
        <legend>Komisen</legend>
        <div className="calc-grid">
          <div>
            <label htmlFor="cluster">Kluster kategori</label>
            <select id="cluster" value={cluster} onChange={(e) => onRateContext({ cluster: e.target.value as Cluster })}>
              {CLUSTERS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <Num id="rate" label="Kadar komisen (% sebelum SST)" value={input.ratePct} step="0.1" hint="Anggaran diisi ikut kluster — tukar kepada kadar sub-kategori anda jika tahu" onValue={(ratePct) => onChange({ ratePct })} />
        </div>
      </fieldset>

      <fieldset>
        <legend>Program &amp; status</legend>
        <div className="calc-toggles">
          <Toggle checked={input.scp} title="Sertai Shopee Cashback Programme (SCP)" note="Fi servis tambahan; kadar komisen SCP biasanya lebih rendah" onToggle={(scp) => onRateContext({ scp })} />
          {input.scp && <Toggle checked={input.campaign} title="Hari kempen" note="Fi SCP lebih tinggi pada hari kempen" onToggle={(campaign) => onChange({ campaign })} />}
          {input.scp && input.sellerType === 'mp' && <Toggle checked={!!input.msme} title="Seller MSME" note="≤ 200 pesanan dan GMV ≤ RM3,000 bulan lepas — diskaun fi SCP" onToggle={(msme) => onChange({ msme })} />}
          <Toggle checked={input.preorder} title="Item pre-order" note="Fi servis pre-order dikenakan" onToggle={(preorder) => onChange({ preorder })} />
          {input.sellerType === 'mp' && <Toggle checked={input.newSeller} title="Seller baru, komisen belum dikenakan" note="Sehingga produk pertama melebihi 120 hari atau 200 pesanan selesai" onToggle={(newSeller) => onChange({ newSeller })} />}
          <Toggle checked={input.exempt} title="Barang keperluan dikecualikan" note="Cth: beras, minyak, gula, tepung, telur. Jika dikurangkan (bukan dikecualikan), masukkan kadar sebenar di atas" onToggle={(exempt) => onChange({ exempt })} />
        </div>
      </fieldset>
    </section>
  )
}
