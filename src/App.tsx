import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router'

import { AppLayout } from '@/components/layout/app-layout'
import { ThemeProvider } from '@/components/theme/theme-provider'
import { Toaster } from '@/components/ui/sonner'
import { HomePage } from '@/pages/home-page'
import { NotFoundPage } from '@/pages/not-found-page'

const BookingPage = lazy(() =>
  import('@/pages/booking-page').then((module) => ({
    default: module.BookingPage,
  })),
)

const OwnerPage = lazy(() =>
  import('@/pages/owner-page').then((module) => ({
    default: module.OwnerPage,
  })),
)

function PageFallback() {
  return (
    <div className="py-20 text-center text-muted-foreground">Загрузка…</div>
  )
}

function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<HomePage />} />
            <Route
              path="book/:meetingTypeId"
              element={
                <Suspense fallback={<PageFallback />}>
                  <BookingPage />
                </Suspense>
              }
            />
            <Route
              path="owner"
              element={
                <Suspense fallback={<PageFallback />}>
                  <OwnerPage />
                </Suspense>
              }
            />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
      <Toaster position="bottom-right" />
    </ThemeProvider>
  )
}

export default App
