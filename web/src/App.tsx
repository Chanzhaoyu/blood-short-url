import { lazy, Suspense, type ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"

import { getToken } from "@/lib/auth"
import { I18nProvider, useI18n } from "@/lib/i18n"

const AdminPage = lazy(() => import("@/pages/AdminPage"))
const DocsPage = lazy(() => import("@/pages/DocsPage"))
const LoginPage = lazy(() => import("@/pages/LoginPage"))

const queryClient = new QueryClient()

function RequireAuth({ children }: { children: ReactNode }) {
  if (!getToken()) {
    return <Navigate to="/admin/login" replace />
  }
  return children
}

function RouteFallback() {
  const { t } = useI18n()
  return (
    <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
      {t("loading")}
    </div>
  )
}

export default function App() {
  return (
    <I18nProvider>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/admin/login" element={<LoginPage />} />
              <Route
                path="/admin"
                element={
                  <RequireAuth>
                    <AdminPage />
                  </RequireAuth>
                }
              />
              <Route path="/docs" element={<DocsPage />} />
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </QueryClientProvider>
    </I18nProvider>
  )
}
