import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { captureRef, pageOf } from '../../lib/corong/ref'
import { track } from '../lib/track'

/** Tangkap ?ref= (sumber pertama) dan rekod lawatan setiap kali halaman bertukar. */
export default function Tracker() {
  const { pathname, search } = useLocation()
  useEffect(() => {
    try {
      captureRef(window.localStorage, search)
    } catch {
      /* storan disekat */
    }
    if (pathname === '/admin' || pathname.startsWith('/admin/')) return
    track('visit', pageOf(pathname))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname])
  return null
}
