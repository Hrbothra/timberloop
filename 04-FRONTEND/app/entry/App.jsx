import { Suspense, lazy, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import Navbar from '../src/Components/Navbar.jsx'
import FloatingMiniTimer from '../src/Components/FloatingMiniTimer.jsx'
import CommandPalette from '../src/Components/CommandPalette.jsx'
import ErrorBoundary from '../src/Components/ErrorBoundary.jsx'
import RoadmapGenerationBanner from '../src/Components/goals/RoadmapGenerationBanner.jsx'
import CookieNotice from '../src/Components/CookieNotice.jsx'
import { ToastProvider } from '../src/Components/ui/Toast.jsx'
import { useUserStore } from '../src/State/userStore.js'
import { useSessionStore } from '../src/State/sessionStore.js'
import { api } from '../src/State/api.js'
import { reconcileProgression, recoverActiveSession } from '../src/State/serverSync.js'
import { useThemeStore, applyTheme, applyAccent } from '../src/State/themeStore.js'
import { evaluateOnHydration } from '../src/State/rewardPipeline.js'

// Eager — small, always needed.
import AuthPage from '../src/Pages/AuthPage.jsx'

// Lazy — route-split for performance (esp. the 3D forest). The landing page is
// kept but no longer the entry — the product opens on Login for a fresh start.
const HomePage = lazy(() => import('../src/Pages/HomePage.jsx'))
const DashboardPage = lazy(() => import('../src/Pages/DashboardPage.jsx'))
const SessionPage = lazy(() => import('../src/Pages/SessionPage.jsx'))
const MiniSessionPage = lazy(() => import('../src/Pages/MiniSessionPage.jsx'))
const ForestPage = lazy(() => import('../src/Pages/ForestPage.jsx'))
const ShopPage = lazy(() => import('../src/Pages/ShopPage.jsx'))
const StatisticsPage = lazy(() => import('../src/Pages/StatisticsPage.jsx'))
const AccountPage = lazy(() => import('../src/Pages/AccountPage.jsx'))
const SettingsPage = lazy(() => import('../src/Pages/SettingsPage.jsx'))
const RankedPage = lazy(() => import('../src/Pages/RankedPage.jsx'))
const ChatbotPage = lazy(() => import('../src/Pages/ChatbotPage.jsx'))
const FaqPage = lazy(() => import('../src/Pages/FaqPage.jsx'))
const AboutPage = lazy(() => import('../src/Pages/AboutPage.jsx'))
const AuthActionPage = lazy(() => import('../src/Pages/AuthActionPage.jsx'))
const PrivacyPage = lazy(() => import('../src/Pages/PrivacyPage.jsx'))
const NotFoundPage = lazy(() => import('../src/Pages/NotFoundPage.jsx'))
const GoalsPage = lazy(() => import('../src/Pages/GoalsPage.jsx'))
const RoadmapPage = lazy(() => import('../src/Pages/RoadmapPage.jsx'))
const AdminPage = lazy(() => import('../src/Pages/AdminPage.jsx'))
const MeditationPage = lazy(() => import('../src/Pages/MeditationPage.jsx'))
const MindGamesPage = lazy(() => import('../src/Pages/MindGamesPage.jsx'))
const LearnPage = lazy(() => import('../src/Pages/LearnPage.jsx'))


// The root redirects by auth state — the app opens on the Login page for new
// users (login-first), and straight to the Dashboard for signed-in users. The
// landing page lives at /home (accessible from Login/About) rather than as the
// default entry.
const NO_NAV = ['/login', '/home', '/auth/email-action', '/session/mini']

function PageFallback() {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <div className="h-24 w-64 animate-pulse rounded-[18px] bg-surface2" />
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
  const sessionStatus = useSessionStore((s) => s.status)
  const miniTimerVisible = (sessionStatus === 'running' || sessionStatus === 'paused') && !location.pathname.startsWith('/session') && location.pathname !== '/dashboard'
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
        <a href="#main-content" className="skip-link">Skip to content</a>
        <div className={showNavbar ? 'tl-shell' : undefined}>
        {showNavbar && <ErrorBoundary><Navbar /></ErrorBoundary>}
        <main id="main-content" tabIndex={-1} key={location.pathname} className={`tl-shell__main route-enter${miniTimerVisible ? ' pb-28' : ''}`}>
        <Suspense fallback={<PageFallback />}>
                  <ErrorBoundary>
                    <Routes>
            {/* Public / entry */}
            <Route path="/" element={<RootRedirect />} />
            <Route path="/login" element={<AuthPage />} />
            <Route path="/auth/email-action" element={<AuthActionPage />} />
            <Route path="/home" element={<HomePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/faqs" element={<FaqPage />} />

            {/* Protected — user must be authenticated */}
            <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
            <Route path="/session" element={<ProtectedRoute><SessionPage /></ProtectedRoute>} />
            <Route path="/session/mini" element={<ProtectedRoute><MiniSessionPage /></ProtectedRoute>} />
            <Route path="/forest" element={<ProtectedRoute><ForestPage /></ProtectedRoute>} />
            <Route path="/shop" element={<ProtectedRoute><ShopPage /></ProtectedRoute>} />
            <Route path="/statistics" element={<ProtectedRoute><StatisticsPage /></ProtectedRoute>} />
            <Route path="/account" element={<ProtectedRoute><AccountPage /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
            <Route path="/ranked" element={<ProtectedRoute><RankedPage /></ProtectedRoute>} />
            <Route path="/chat" element={<ProtectedRoute><ChatbotPage /></ProtectedRoute>} />
            <Route path="/goals" element={<ProtectedRoute><GoalsPage /></ProtectedRoute>} />
            <Route path="/roadmap/:goalId" element={<ProtectedRoute><RoadmapPage /></ProtectedRoute>} />
            <Route path="/meditation" element={<ProtectedRoute><MeditationPage /></ProtectedRoute>} />
            <Route path="/games" element={<ProtectedRoute><MindGamesPage /></ProtectedRoute>} />
            <Route path="/learn" element={<LearnPage />} />
            <Route path="/admin" element={<ProtectedRoute><AdminPage /></ProtectedRoute>} />


            <Route path="*" element={<NotFoundPage />} />
                      </Routes>
                      </ErrorBoundary>
                    </Suspense>
      </main>
        </div>
      {/* Global "mini popup" focus timer — visible on every page during a session */}
      <FloatingMiniTimer />
      <CommandPalette />
      <RoadmapGenerationBanner />
      <CookieNotice />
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
