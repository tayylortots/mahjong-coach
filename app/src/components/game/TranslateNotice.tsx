import { useEffect, useState } from 'react'
import { X } from 'lucide-react'

/**
 * Browser translation (Chrome/Google, Edge/Microsoft) rewrites the page's text. That garbles tile
 * names and can break the app, which already shows English beside every Chinese label. When we see
 * a translator's marks, show a small notice at the top right. It is marked translate="no" so it
 * stays readable, and once closed it stays closed for this visit.
 */
function translated(): boolean {
  const html = document.documentElement
  if (html.classList.contains('translated-ltr') || html.classList.contains('translated-rtl')) return true // Chrome / Google Translate
  if (html.lang && !html.lang.toLowerCase().startsWith('en')) return true // a translator switched the page language
  // Google wraps translated text in <font> tags; Microsoft Translator tags text with _msttexthash.
  return !!document.querySelector('font[style*="vertical-align: inherit"], [_msttexthash]')
}

const KEY = 'mj-translate-notice-closed'

export function TranslateNotice() {
  const [show, setShow] = useState(false)
  const [closed, setClosed] = useState(() => { try { return sessionStorage.getItem(KEY) === '1' } catch { return false } })

  useEffect(() => {
    if (closed) return
    let queued = 0
    const run = () => { queued = 0; if (translated()) setShow(true) }
    const check = () => { if (!queued) queued = requestAnimationFrame(run) } // at most once a frame
    run()
    // Translators run after the page loads, so keep watching for their changes.
    const mo = new MutationObserver(check)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'lang'] })
    const body = new MutationObserver(check)
    body.observe(document.body, { childList: true, subtree: true })
    return () => { mo.disconnect(); body.disconnect(); cancelAnimationFrame(queued) }
  }, [closed])

  if (!show || closed) return null
  const close = () => { setClosed(true); try { sessionStorage.setItem(KEY, '1') } catch { /* private mode */ } }
  return (
    <div translate="no" className="notranslate msg-in fixed top-3 right-3 z-[60] flex max-w-[min(340px,calc(100vw-24px))] items-start gap-3 sign bg-card p-3 shadow-lg" role="status">
      <span className="seal size-8 shrink-0 font-zh text-sm font-bold" aria-hidden>譯</span>
      <p className="text-sm">
        <b className="font-semibold">Please turn off translation</b> for the best experience. Every label already has English, and translation can garble the tiles.
      </p>
      <button type="button" onClick={close} aria-label="Close"
        className="-m-2 grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-hk-green/10 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hk-red">
        <X className="size-4" />
      </button>
    </div>
  )
}
