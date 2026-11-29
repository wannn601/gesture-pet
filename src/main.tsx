import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'

// The main manager window is code-split so the transparent pet window never
// loads its (opaque) stylesheet.
const MainApp = lazy(() => import('./main/MainApp'))

const isMainWindow = new URLSearchParams(window.location.search).get('window') === 'main'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isMainWindow ? (
      <Suspense fallback={null}>
        <MainApp />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
)
