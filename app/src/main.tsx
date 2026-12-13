import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { TileSpecimen } from './components/game/TileSpecimen'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {new URLSearchParams(location.search).has('specimen') ? <TileSpecimen /> : <App />}
  </StrictMode>,
)

// Let the loading screen in index.html know the app is on screen.
requestAnimationFrame(() => (window as unknown as { __mjBootDone?: () => void }).__mjBootDone?.())
