import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Logo from '../components/Logo'
import InputPanel from '../components/calc/InputPanel'
import OtherFees from '../components/calc/OtherFees'
import CompareTab from '../components/calc/CompareTab'
import SaveProduct from '../components/calc/SaveProduct'
import PriceTab from '../components/calc/PriceTab'
import ProfitTab from '../components/calc/ProfitTab'
import { useAuth } from '../lib/auth'
import { useFeeRates } from '../lib/feeRates'
import { supabase } from '../lib/supabase'
import { calculate } from '../../lib/kalkulator/calc'
import { DEFAULT_RATES, DEFAULT_SETTINGS, defaultRate } from '../../lib/kalkulator/defaults'
import { suggest } from '../../lib/kalkulator/extras'
import type { Scenario } from '../../lib/kalkulator/compare'
import type { CalcInput, Cluster } from '../../lib/kalkulator/types'
import { clearPending, listProducts, savePendingIfAny, type SavedCompare, type SavedProduct } from '../lib/savedProducts'
import { parseSaved, START, STORAGE_KEY, type Saved } from '../lib/calcStorage'
import { track } from '../lib/track'

function load(): Saved {
  try {
    return parseSaved(localStorage.getItem(STORAGE_KEY))
  } catch {
    return START
  }
}

const TABS = [
  { hash: '', label: 'Kira untung' },
  { hash: '#harga', label: 'Cari harga jual' },
  { hash: '#banding', label: 'Banding' },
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
  const [saved, setSaved] = useState<SavedProduct[] | null>(null)
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null)
  const pendingRun = useRef<ReturnType<typeof savePendingIfAny> | null>(null)
  // Dari halaman Produk saya: Buka (muat produk) atau Banding (jadi Senario B).
  const nav = location.state as { load?: SavedProduct; compareWith?: SavedProduct } | null
  const [initialB] = useState<Scenario | undefined>(() => {
    if (nav?.compareWith) return { label: nav.compareWith.name, input: nav.compareWith.input, cluster: nav.compareWith.cluster }
    const c = nav?.load?.compare
    return c ? { label: c.bLabel, input: c.bInput, cluster: c.bCluster } : undefined
  })
  const [initialALabel] = useState(() => nav?.load?.compare?.aLabel)
  const [current, setCurrent] = useState<Omit<SavedCompare, 'ordersB'> | null>(null)
  // Produk yang dibuka dari Produk saya (untuk "Kemas kini").
  const [opened, setOpened] = useState<{ id: string; name: string } | null>(() => (nav?.load ? { id: nav.load.id, name: nav.load.name } : null))
  useEffect(() => {
    if (!nav?.load && !nav?.compareWith) return
    const { load, compareWith } = nav
    if (load) setState((s) => ({ ...s, input: load.input, cluster: load.cluster, ordersA: load.monthlyOrders ?? NaN, ordersB: load.compare ? load.compare.ordersB ?? NaN : s.ordersB, rateTouched: true }))
    if (compareWith) setState((s) => ({ ...s, ordersB: compareWith.monthlyOrders ?? NaN }))
    navigate({ hash: location.hash }, { replace: true, state: null })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const hash = location.hash === '#scp' ? '#banding' : location.hash // pautan lama
  const tab = TABS.some((t) => t.hash === hash) ? hash : ''

  useEffect(() => {
    document.title = 'Kalkulator Caj Shopee — Mula Shopee'
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      /* storan penuh / disekat: abaikan */
    }
  }, [state])

  // Log masuk: simpan produk sementara (dari sebelum daftar) sekali, kemudian muat senarai produk.
  const userId = session?.user.id
  useEffect(() => {
    if (!userId) {
      setSaved(null)
      return
    }
    let live = true
    ;(async () => {
      // Satu cubaan sahaja walaupun kesan ini berjalan dua kali (StrictMode); semua larian menunggu hasil yang sama.
      pendingRun.current ??= savePendingIfAny(supabase)
      showPending(await pendingRun.current)
      const list = await listProducts(supabase).catch(() => [])
      if (live) setSaved(list)
    })()
    return () => {
      live = false
    }
  }, [userId])

  function showPending(r: Awaited<ReturnType<typeof savePendingIfAny>>) {
    if (r.status === 'saved') setNotice({ type: 'ok', text: 'Produk disimpan.' })
    if (r.status === 'error' || r.status === 'held') setNotice({ type: 'error', text: `Produk sebelum daftar belum disimpan: ${r.message ?? 'cuba lagi sebentar.'}` })
  }
  async function retryPending() {
    setNotice(null)
    const r = await savePendingIfAny(supabase, undefined, { retry: true })
    showPending(r)
    if (r.status === 'saved') setSaved(await listProducts(supabase).catch(() => saved))
  }
  const loginNext = `/login?next=${encodeURIComponent('/kalkulator' + (location.hash === '#scp' ? '#banding' : location.hash))}`

  // Kira terus dengan kadar simpanan; tukar kepada kadar database bila tiba.
  const settings = fee?.settings ?? DEFAULT_SETTINGS
  const rates = fee?.rates ?? DEFAULT_RATES

  // Bila kadar dari database tiba, kemas kini kadar anggaran jika pengguna belum menaipnya sendiri.
  useEffect(() => {
    if (!fee || state.rateTouched) return
    setState((s) => ({ ...s, input: { ...s.input, ratePct: defaultRate(fee.rates, s.input.sellerType, s.cluster, s.input.scp) } }))
  }, [fee]) // eslint-disable-line react-hooks/exhaustive-deps

  const result = useMemo(() => (settings ? calculate(state.input, settings) : null), [state.input, settings])
  const tips = useMemo(() => (result && settings ? suggest(result, state.input, settings) : []), [result, state.input, settings])

  const used = useRef(false)
  const markUse = () => {
    if (used.current) return
    used.current = true
    track('calc_use', 'kalkulator')
  }
  const patch = (p: Partial<CalcInput>) => {
    markUse()
    setState((s) => ({ ...s, input: { ...s.input, ...p }, rateTouched: s.rateTouched || 'ratePct' in p }))
  }
  const rateContext = (p: { sellerType?: CalcInput['sellerType']; cluster?: Cluster; scp?: boolean }) => {
    markUse()
    setState((s) => {
      const sellerType = p.sellerType ?? s.input.sellerType
      const cluster = p.cluster ?? s.cluster
      const scp = p.scp ?? s.input.scp
      return {
        ...s,
        cluster,
        rateTouched: false,
        input: { ...s.input, sellerType, scp, campaign: scp ? s.input.campaign : false, newSeller: sellerType === 'mp' ? s.input.newSeller : false, msme: sellerType === 'mp' && scp ? s.input.msme : false, ratePct: defaultRate(rates, sellerType, cluster, scp) },
      }
    })
  }
  const goTab = (hash: string) => {
    navigate({ hash }, { replace: true })
    document.getElementById('calc-result')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const reviewed = settings ? new Date(`${settings.reviewedOn}T00:00:00`).toLocaleDateString('ms-MY', { day: 'numeric', month: 'long', year: 'numeric' }) : ''

  return (
    <div
      className="calc-page"
      onChangeCapture={(e) => {
        // Mana-mana input kalkulator (termasuk tab Harga & Banding) dikira sebagai "mengira"; nama produk tidak.
        if ((e.target as HTMLElement).id !== 'save-name') markUse()
      }}
    >
      <header className="landing-nav container">
        <Logo />
        {session ? (
          <span className="calc-nav">
            <Link to="/kalkulator/produk" className="btn btn-outline btn-sm">Produk saya</Link>
            <Link to="/ahli" className="btn btn-outline btn-sm">Ruang Ahli</Link>
          </span>
        ) : (
          <Link to={loginNext} className="btn btn-outline btn-sm">Log masuk</Link>
        )}
      </header>

      <section className="container calc-hero">
        <span className="pill">Alat percuma Mula Shopee</span>
        <h1>Kalkulator Caj Shopee</h1>
        <p className="lead">Kira berapa Shopee potong setiap pesanan, berapa untung bersih anda, dan berapa harga jual yang masih untung.</p>
      </section>

      {notice && (
        <div className="container">
          <div className={`alert ${notice.type} calc-notice`} role="status">
            {notice.text}{' '}
            {notice.type === 'ok' ? (
              <Link to="/kalkulator/produk">Produk saya →</Link>
            ) : (
              <span className="calc-notice-actions">
                <button type="button" className="btn-link" onClick={retryPending}>Cuba lagi</button>
                <button type="button" className="btn-link" onClick={() => { clearPending(); setNotice(null) }}>Buang</button>
              </span>
            )}
          </div>
        </div>
      )}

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
          ) : tab === '#banding' ? (
            <CompareTab
              a={{ label: 'Produk semasa', input: state.input, cluster: state.cluster }}
              rates={rates}
              settings={settings}
              saved={session ? saved : null}
              savedLoading={!!session && saved === null}
              loginTo={loginNext}
              initialB={initialB}
              initialALabel={initialALabel}
              onCurrent={setCurrent}
              ordersA={state.ordersA}
              ordersB={state.ordersB}
              onOrders={(p) => setState((s) => ({ ...s, ...p }))}
              onCampaign={(campaign) => patch({ campaign })}
            />
          ) : (
            <ProfitTab r={result} roas={state.input.roas} suggestions={tips} onTab={goTab} />
          )}
          <SaveProduct input={state.input} cluster={state.cluster} monthlyOrders={state.ordersA} opened={session ? opened : null} loginNext={loginNext}
            onUpdated={(p) => setSaved((l) => l && l.map((x) => (x.id === p.id ? { ...x, ...p } : x)))}
            onOpened={setOpened}
            compare={tab === '#banding' && current ? { ...current, ordersB: Number.isFinite(state.ordersB) ? state.ordersB : null } : null} loggedIn={!!session} onSaved={(p) => setSaved((l) => [p, ...(l ?? [])])} />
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
