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
