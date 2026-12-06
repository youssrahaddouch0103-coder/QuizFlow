import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { office } from './lib/embed'
import { initTheme } from './lib/theme'
import { initLang } from './lib/i18n'
import Root from './Root'

initTheme()
initLang()
if (/^\/office(?:\/|$)/.test(window.location.pathname)) void office()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
