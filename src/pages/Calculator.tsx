import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Logo from '../components/Logo'
import InputPanel from '../components/calc/InputPanel'
import OtherFees, { type OtherState } from '../components/calc/OtherFees'
import PriceTab, { type Target } from '../components/calc/PriceTab'
import ProfitTab from '../components/calc/ProfitTab'
import ScpTab from '../components/calc/ScpTab'
import { useAuth } from '../lib/auth'
import { useFeeRates } from '../lib/feeRates'
import { supabase } from '../lib/supabase'
import { calculate } from '../../lib/kalkulator/calc'
import { DEFAULT_RATES, defaultRate } from '../../lib/kalkulator/defaults'
import { suggest } from '../../lib/kalkulator/extras'
import type { CalcInput, Cluster } from '../../lib/kalkulator/types'

const KEY = 'mulashopee-kalkulator'

type Saved = { input: CalcInput; cluster: Cluster; target: Target; other: OtherState; rateTouched: boolean }

const START: Saved = {
  input: { sellerType: 'mp', price: 49.9, qty: 1, voucher: 5, ship: 4.9, cogs: 20, pack: 1, ratePct: defaultRate(DEFAULT_RATES, 'mp', 'Fashion', false), scp: false, campaign: false, preorder: false, newSeller: false, exempt: false },
  cluster: 'Fashion',
  target: { kind: 'pct', value: 20 },
  other: { actual: 10.5, rebate: 4.5, returnFee: 6, withdrawals: 5 },
  rateTouched: false,
}

function load(): Saved {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return START
    const s = JSON.parse(raw) as Partial<Saved>
    return { ...START, ...s, input: { ...START.input, ...s.input }, other: { ...START.other, ...s.other }, target: { ...START.target, ...s.target } }
  } catch {
    return START
  }
}

const TABS = [
  { hash: '', label: 'Kira untung' },
  { hash: '#harga', label: 'Cari harga jual' },
  { hash: '#scp', label: 'Banding SCP' },
]

const SOURCES: [string, string][] = [
  ['Fees for Local Shopee Sellers', 'https://seller.shopee.com.my/edu/article/3503'],
  ['Marketplace Commission Fees', 'https://seller.shopee.com.my/edu/article/6799'],
  ["Shopee's Transaction Fee", 'https://seller.shopee.com.my/edu/article/16038'],
  ["Shopee's Service Fee", 'https://seller.shopee.com.my/edu/article/1094'],
  ['Unsuccessful Order Fee', 'https://seller.shopee.com.my/edu/article/5161'],
]

export default function Calculator() {
  const { session } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const fee = useFeeRates(supabase)
  const [state, setState] = useState<Saved>(load)
  const tab = TABS.some((t) => t.hash === location.hash) ? location.hash : ''

  useEffect(() => {
    document.title = 'Kalkulator Caj Shopee — Mula Shopee'
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      /* storan penuh / disekat: abaikan */
    }
  }, [state])

  const settings = fee?.settings
  const rates = fee?.rates ?? DEFAULT_RATES

  // Bila kadar dari database tiba, kemas kini kadar anggaran jika pengguna belum menaipnya sendiri.
  useEffect(() => {
    if (!fee || state.rateTouched) return
    setState((s) => ({ ...s, input: { ...s.input, ratePct: defaultRate(fee.rates, s.input.sellerType, s.cluster, s.input.scp) } }))
  }, [fee]) // eslint-disable-line react-hooks/exhaustive-deps

  const result = useMemo(() => (settings ? calculate(state.input, settings) : null), [state.input, settings])
  const tips = useMemo(() => (result && settings ? suggest(result, state.input, settings) : []), [result, state.input, settings])

  const patch = (p: Partial<CalcInput>) =>
    setState((s) => ({ ...s, input: { ...s.input, ...p }, rateTouched: s.rateTouched || 'ratePct' in p }))
  const rateContext = (p: { sellerType?: CalcInput['sellerType']; cluster?: Cluster; scp?: boolean }) =>
    setState((s) => {
      const sellerType = p.sellerType ?? s.input.sellerType
      const cluster = p.cluster ?? s.cluster
      const scp = p.scp ?? s.input.scp
      return {
        ...s,
        cluster,
        rateTouched: false,
        input: { ...s.input, sellerType, scp, campaign: scp ? s.input.campaign : false, newSeller: sellerType === 'mp' ? s.input.newSeller : false, ratePct: defaultRate(rates, sellerType, cluster, scp) },
      }
    })
  const goTab = (hash: string) => {
    navigate({ hash }, { replace: true })
    document.getElementById('calc-result')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const reviewed = settings ? new Date(`${settings.reviewedOn}T00:00:00`).toLocaleDateString('ms-MY', { day: 'numeric', month: 'long', year: 'numeric' }) : ''

  return (
    <div className="calc-page">
      <header className="landing-nav container">
        <Logo />
        {session ? <Link to="/ahli" className="btn btn-outline btn-sm">Ruang Ahli</Link> : <Link to="/login" className="btn btn-outline btn-sm">Log masuk</Link>}
      </header>

      <section className="container calc-hero">
        <span className="pill">Alat percuma Mula Shopee</span>
        <h1>Kalkulator Caj Shopee</h1>
        <p className="lead">Kira berapa Shopee potong setiap pesanan, berapa untung bersih anda, dan berapa harga jual yang masih untung.</p>
      </section>

      <main className="container calc-main">
        <InputPanel input={state.input} cluster={state.cluster} onChange={patch} onRateContext={rateContext} />
        <div id="calc-result" className="card calc-side">
          <nav className="calc-tabs" aria-label="Pilihan kalkulator">
            {TABS.map((t) => (
              <button key={t.label} type="button" className={`tab${tab === t.hash ? ' active' : ''}`} onClick={() => goTab(t.hash)}>{t.label}</button>
            ))}
          </nav>
          {!result || !settings ? (
            <p className="muted">Memuatkan kadar…</p>
          ) : tab === '#harga' ? (
            <PriceTab input={state.input} settings={settings} target={state.target} onTarget={(target) => setState((s) => ({ ...s, target }))} onUsePrice={(price) => { patch({ price }); goTab('') }} />
          ) : tab === '#scp' ? (
            <ScpTab input={state.input} settings={settings} rates={rates} cluster={state.cluster} onCampaign={(campaign) => patch({ campaign })} />
          ) : (
            <ProfitTab r={result} suggestions={tips} onTab={goTab} />
          )}
        </div>
      </main>

      {settings && (
        <div className="container">
          <OtherFees s={settings} state={state.other} onChange={(p) => setState((s) => ({ ...s, other: { ...s.other, ...p } }))} />
        </div>
      )}

      <section className="container calc-cta">
        <div className="card upsell">
          <div>
            <b>Mahu jual dengan lebih untung?</b>
            <span className="muted block">Daftar percuma untuk panduan langkah demi langkah: listing, harga, promosi dan urus pesanan.</span>
          </div>
          <Link className="btn btn-primary btn-sm" to={session ? '/ahli/panduan' : '/login?daftar=1'}>{session ? 'Buka panduan' : 'Daftar percuma'}</Link>
        </div>
      </section>

      <footer className="container footer muted calc-footer">
        <p>
          <b>Kadar disemak: {reviewed}.</b> Anggaran sahaja. Bukan alat rasmi Shopee. Kadar komisen sebenar ikut sub-kategori;
          semak di Seller Centre &gt; My Income. Shopee boleh mengubah kadar pada bila-bila masa.
        </p>
        {fee?.fallback && <p>Kadar terkini tidak dapat dimuatkan; kalkulator menggunakan kadar simpanan.</p>}
        <p>
          Sumber:{' '}
          {SOURCES.map(([label, href], i) => (
            <span key={href}>{i > 0 && ' · '}<a href={href} target="_blank" rel="noreferrer">{label}</a></span>
          ))}
        </p>
      </footer>
    </div>
  )
}
