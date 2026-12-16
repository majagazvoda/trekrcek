import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/index.css'
import { I18nProvider } from './i18n/context'
import ErrorBoundary from './components/ErrorBoundary'
import App from './App.tsx'

// When a new version has been downloaded and takes over, reload once so the
// new version shows straight away instead of on the next launch.
if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
  let reloading = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return
    reloading = true
    window.location.reload()
  })
  // Check for a new version every time the app is opened
  navigator.serviceWorker.getRegistration().then((reg) => reg?.update()).catch(() => {})
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <I18nProvider>
        <App />
      </I18nProvider>
    </ErrorBoundary>
  </StrictMode>,
)
