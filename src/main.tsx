import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import './index.css'
import { setupAutoUpdate } from './lib/pwa'
import { startSyncController } from './sync/controller'

setupAutoUpdate()
startSyncController()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
