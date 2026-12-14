import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { Analytics } from '@vercel/analytics/react'
import { TileSpecimen } from './components/game/TileSpecimen'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {new URLSearchParams(location.search).has('specimen') ? <TileSpecimen /> : <App />}
    {/* Vercel Web Analytics: page views only (no cookies). Only on the real site, not inside the claude.ai
        preview (an iframe) or when running locally, where there is nothing to send it to. */}
    {window.top === window && !/^(localhost|127\.)/.test(location.hostname) && <Analytics />}
  </StrictMode>,
)

// Let the loading screen in index.html know the app is on screen.
requestAnimationFrame(() => (window as unknown as { __mjBootDone?: () => void }).__mjBootDone?.())
