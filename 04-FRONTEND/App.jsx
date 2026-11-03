import { Suspense, lazy, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import Navbar from './Components/Navbar.jsx'
import FloatingMiniTimer from './Components/FloatingMiniTimer.jsx'
import CookieConsent from './Components/CookieConsent.jsx'
import ErrorBoundary from './Components/ErrorBoundary.jsx'
import { ToastProvider } from './Components/ui/Toast.jsx'
import { useUserStore } from './State/userStore.js'
import { api } from './State/api.js'
import { reconcileProgression, recoverActiveSession } from './State/serverSync.js'
import { useThemeStore, applyTheme, applyAccent } from './State/themeStore.js'
import { evaluateOnHydration } from './State/rewardPipeline.js'

// Eager — small, always needed.
import AuthPage from './Pages/AuthPage.jsx'

// Lazy — route-split for performance (esp. the 3D forest). The landing page is
// kept but no longer the entry — the product opens on Login for a fresh start.
const HomePage = lazy(() => import('./Pages/HomePage.jsx'))
const DashboardPage = lazy(() => import('./Pages/DashboardPage.jsx'))
const SessionPage = lazy(() => import('./Pages/SessionPage.jsx'))
const ForestPage = lazy(() => import('./Pages/ForestPage.jsx'))
const ShopPage = lazy(() => import('./Pages/ShopPage.jsx'))
const StatisticsPage = lazy(() => import('./Pages/StatisticsPage.jsx'))
const AccountPage = lazy(() => import('./Pages/AccountPage.jsx'))
const SettingsPage = lazy(() => import('./Pages/SettingsPage.jsx'))
const RankedPage = lazy(() => import('./Pages/RankedPage.jsx'))
const ChatbotPage = lazy(() => import('./Pages/ChatbotPage.jsx'))
const FaqPage = lazy(() => import('./Pages/FaqPage.jsx'))
const AboutPage = lazy(() => import('./Pages/AboutPage.jsx'))
const PrivacyPage = lazy(() => import('./Pages/PrivacyPage.jsx'))
const NotFoundPage = lazy(() => import('./Pages/NotFoundPage.jsx'))
const GoalsPage = lazy(() => import('./Pages/GoalsPage.jsx'))
const RoadmapPage = lazy(() => import('./Pages/RoadmapPage.jsx'))


// The root redirects by auth state — the app opens on the Login page for new
// users (login-first), and straight to the Dashboard for signed-in users. The
// landing page lives at /home (accessible from Login/About) rather than as the
// default entry.
const NO_NAV = ['/login', '/home']

function PageFallback() {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-600/20 border-t-brand-600" />
    </div>
  )
}

function ProtectedRoute({ children }) {
  const location = useLocation()
  // Reactive: subscribing here means signing out instantly re-renders the
  // guard and bounces to /login, instead of leaving a dead protected page.
  const signedIn = useUserStore((s) => s.isAuthenticated)
  if (!signedIn) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }
  return children
}

/** Root: login-first for guests, dashboard for signed-in users. */
function RootRedirect() {
  const signedIn = useUserStore((s) => s.isAuthenticated)
  return signedIn ? <Navigate to="/dashboard" replace /> : <Navigate to="/login" replace />
}

function Shell() {
  const location = useLocation()
  const showNavbar = !NO_NAV.includes(location.pathname)
  const resolvedMode = useThemeStore((s) => s.resolvedMode)
  const accentHex = useThemeStore((s) => s.accentHex)
  const initTheme = useThemeStore((s) => s.initTheme)    // Initialize theme on mount + listen for OS dark mode changes.
  useEffect(() => {
    try {
      const cleanup = initTheme?.()
      return cleanup
    } catch (err) {
      // A corrupt persisted theme must never blank the whole app.
      console.error('[theme] initTheme failed', err)
      return undefined
    }
  }, [initTheme])

  // Apply theme class + accent color whenever they change.
    useEffect(() => { applyTheme(resolvedMode) }, [resolvedMode])
    useEffect(() => { applyAccent(accentHex) }, [accentHex])

    // On first mount, evaluate achievements against any pre-existing store
    // state (e.g. a user who already crossed a threshold before this feature
    // shipped). Idempotent — safe to call once. Legacy persisted shapes can
    // throw; degrade to "no achievements" instead of a white screen.
    useEffect(() => {
      try {
        evaluateOnHydration()
      } catch (err) {
        console.error('[achievements] hydration evaluation failed', err)
      }
    }, [])

    // Bootstrap the CSRF cookie for every visitor. The backend issues it on any
    // response, so one health ping arms double-submit protection before the
    // first mutation (login/register). Fire-and-forget; never blocks the UI.
    useEffect(() => { api.health().catch(() => {}) }, [])

    // Reconcile progression with the backend whenever we are signed in (and on
    // boot for a remembered session), then recover any session the server
    // already knows about so a page refresh never loses a running timer.
    const signedIn = useUserStore((s) => s.isAuthenticated)
    useEffect(() => {
      if (!signedIn) return
      reconcileProgression().then((linked) => { if (linked) recoverActiveSession() })
    }, [signedIn])

  return (
      <ToastProvider>
      <div className="min-h-screen bg-canvas">
        {/* The navbar is app chrome, not page content: a crash here must not
            take the whole document down, so it gets its own boundary and the
            rest of the shell keeps rendering. */}
        {showNavbar && <ErrorBoundary><Navbar /></ErrorBoundary>}
        <main>
        <Suspense fallback={<PageFallback />}>
                  <ErrorBoundary>
                    <Routes>
            {/* Public / entry */}
            <Route path="/" element={<RootRedirect />} />
            <Route path="/login" element={<AuthPage />} />
            <Route path="/home" element={<HomePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/faqs" element={<FaqPage />} />

            {/* Protected — user must be authenticated */}
            <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
            <Route path="/session" element={<ProtectedRoute><SessionPage /></ProtectedRoute>} />
            <Route path="/forest" element={<ProtectedRoute><ForestPage /></ProtectedRoute>} />
            <Route path="/shop" element={<ProtectedRoute><ShopPage /></ProtectedRoute>} />
            <Route path="/statistics" element={<ProtectedRoute><StatisticsPage /></ProtectedRoute>} />
            <Route path="/account" element={<ProtectedRoute><AccountPage /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
            <Route path="/ranked" element={<ProtectedRoute><RankedPage /></ProtectedRoute>} />
            <Route path="/chat" element={<ProtectedRoute><ChatbotPage /></ProtectedRoute>} />
            <Route path="/goals" element={<ProtectedRoute><GoalsPage /></ProtectedRoute>} />
            <Route path="/roadmap/:goalId" element={<ProtectedRoute><RoadmapPage /></ProtectedRoute>} />


            <Route path="*" element={<NotFoundPage />} />
                      </Routes>
                      </ErrorBoundary>
                    </Suspense>
      </main>
      {/* Global "mini popup" focus timer — visible on every page during a session */}
      <FloatingMiniTimer />
      <CookieConsent />
      </div>
      </ToastProvider>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      {/* Last-resort boundary around the entire shell (including its
          bootstrap effects): anything thrown while mounting a route or the
          chrome now lands on the ErrorBoundary recovery screen instead of
          silently unmounting the whole document (a blank white site). */}
      <ErrorBoundary>
        <Shell />
      </ErrorBoundary>
    </BrowserRouter>
  )
}