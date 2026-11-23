import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import TaichanApp from './TaichanApp.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <TaichanApp />
  </StrictMode>,
)
