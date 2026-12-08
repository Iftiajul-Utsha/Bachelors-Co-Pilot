import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { AppShell } from '@/components/app-shell'
import { Sculpture } from '@/components/sculpture'
import { Spinner } from '@/components/ui/spinner'
import { useAuth } from '@/providers/auth'
import { MessProvider, useMess } from '@/providers/mess'

// Each screen is its own chunk; all are warmed up once the shell is idle so navigation never waits.
const load = {
  dashboard: () => import('@/pages/dashboard-page').then((m) => ({ default: m.DashboardPage })),
  meals: () => import('@/pages/meals-page').then((m) => ({ default: m.MealsPage })),
  costing: () => import('@/pages/costing-page').then((m) => ({ default: m.CostingPage })),
  report: () => import('@/pages/report-page').then((m) => ({ default: m.ReportPage })),
  settings: () => import('@/pages/settings-page').then((m) => ({ default: m.SettingsPage })),
  activity: () => import('@/pages/activity-page').then((m) => ({ default: m.ActivityPage })),
  auth: () => import('@/pages/auth-page').then((m) => ({ default: m.AuthPage })),
  welcome: () => import('@/pages/welcome-page').then((m) => ({ default: m.WelcomePage })),
  forgot: () => import('@/pages/password-pages').then((m) => ({ default: m.ForgotPasswordPage })),
  reset: () => import('@/pages/password-pages').then((m) => ({ default: m.ResetPasswordPage })),
}
const DashboardPage = lazy(load.dashboard)
const MealsPage = lazy(load.meals)
const CostingPage = lazy(load.costing)
const ReportPage = lazy(load.report)
const SettingsPage = lazy(load.settings)
const ActivityPage = lazy(load.activity)
const AuthPage = lazy(load.auth)
const WelcomePage = lazy(load.welcome)
const ForgotPasswordPage = lazy(load.forgot)
const ResetPasswordPage = lazy(load.reset)

function FullScreenSpinner() {
  return (
    <div className="flex min-h-svh items-center justify-center" role="status" aria-label="Loading">
      <Spinner className="size-5" />
    </div>
  )
}

function PaneFallback() {
  return (
    <div className="flex flex-1 items-center justify-center py-24" role="status" aria-label="Loading">
      <Spinner className="size-5 text-muted-foreground" />
    </div>
  )
}

export default function App() {
  const { session, loading, recovering } = useAuth()

  return (
    <>
      <Sculpture />
      <Suspense fallback={<FullScreenSpinner />}>
        {loading ? (
          <FullScreenSpinner />
        ) : !session ? (
          <Routes>
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="*" element={<AuthPage />} />
          </Routes>
        ) : recovering ? (
          <ResetPasswordPage />
        ) : (
          <MessProvider>
            <SignedInRoutes />
          </MessProvider>
        )}
      </Suspense>
    </>
  )
}

function SignedInRoutes() {
  const { current, loading } = useMess()

  useEffect(() => {
    if (!current) return
    const warm = () => [load.dashboard, load.meals, load.costing, load.report, load.settings, load.activity].forEach((f) => void f())
    // Safari has no requestIdleCallback; fall back to a short timeout.
    const idle = typeof requestIdleCallback === 'function'
    const id = idle ? requestIdleCallback(warm) : setTimeout(warm, 800)
    return () => (idle ? cancelIdleCallback(id as number) : clearTimeout(id))
  }, [current])

  if (loading) return <FullScreenSpinner />

  return (
    <Routes>
      <Route path="/welcome" element={<WelcomePage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      {current ? (
        <Route element={<AppShell />}>
          <Route index element={<Suspense fallback={<PaneFallback />}><DashboardPage /></Suspense>} />
          <Route path="/meals" element={<Suspense fallback={<PaneFallback />}><MealsPage /></Suspense>} />
          <Route path="/costing" element={<Suspense fallback={<PaneFallback />}><CostingPage /></Suspense>} />
          <Route path="/report" element={<Suspense fallback={<PaneFallback />}><ReportPage /></Suspense>} />
          <Route path="/settings" element={<Suspense fallback={<PaneFallback />}><SettingsPage /></Suspense>} />
          <Route path="/activity" element={<Suspense fallback={<PaneFallback />}><ActivityPage /></Suspense>} />
          <Route path="/money" element={<Navigate to="/costing" replace />} />
          <Route path="/mess" element={<Navigate to="/settings" replace />} />
          <Route path="/more" element={<Navigate to="/settings" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      ) : (
        <Route path="*" element={<Navigate to="/welcome" replace />} />
      )}
    </Routes>
  )
}
