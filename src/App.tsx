import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom"
import { useEffect, useRef, type MutableRefObject } from "react"
import Lenis from "lenis"
import "lenis/dist/lenis.css" // Standard css required for lenis 1.1+ (though sometimes not strictly needed depending on version, it's good practice. I'll omit it if it fails, actually Lenis v1 works without it for basic setup, but let's just stick to standard JS integration)

import Navbar from "./components/layout/Navbar"
import Landing from "./pages/Landing"
import Plan from "./pages/Plan"
import Explore from "./pages/Explore"
import TripDash from "./pages/TripDash"
import Places from "./pages/Places"
import Trips from "./pages/Trips"
import Profile from "./pages/Profile"
import Tours from "./pages/Tours"
import ManageTours from "./pages/ManageTours"
import Login from "./pages/Login"
import Concierge from "./pages/Concierge"
import Footer from "./components/layout/Footer"
import MobileNav from "./components/layout/MobileNav"
import { GlobalConciergeTrigger } from "./components/rag/ConciergeDrawer"
import { AuthProvider } from "./contexts/AuthContext"

function ScrollToTop({ lenisRef }: { lenisRef: MutableRefObject<Lenis | null> }) {
  const { pathname, search } = useLocation()

  useEffect(() => {
    // Reset both Lenis internal scroll state and native window scroll immediately
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true, force: true })
    }
    window.scrollTo(0, 0)
    document.documentElement.scrollTop = 0
    document.body.scrollTop = 0
  }, [pathname, search, lenisRef])

  return null
}

function App() {
  const lenisRef = useRef<Lenis | null>(null)

  useEffect(() => {
    const lenis = new Lenis({
      lerp: 0.05, // Lower value means smoother, more "floaty" scroll (default is 0.1)
      wheelMultiplier: 1,
      smoothWheel: true,
    })
    lenisRef.current = lenis

    let rafId = 0
    function raf(time: number) {
      lenis.raf(time)
      rafId = requestAnimationFrame(raf)
    }

    rafId = requestAnimationFrame(raf)

    return () => {
      cancelAnimationFrame(rafId)
      lenis.destroy()
      lenisRef.current = null
    }
  }, [])

  return (
    <AuthProvider>
      <BrowserRouter>
        <ScrollToTop lenisRef={lenisRef} />
        <div className="min-h-screen flex flex-col bg-[var(--color-brand-background)] text-[var(--color-brand-charcoal)]">
          <Navbar />
          <main className="flex-1 flex flex-col relative">
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/plan" element={<Plan />} />
              <Route path="/explore" element={<Explore />} />
              <Route path="/trip/:tripId" element={<TripDash />} />
              <Route path="/places" element={<Places />} />
              <Route path="/trips" element={<Trips />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/tours" element={<Tours />} />
              <Route path="/manage-tours" element={<ManageTours />} />
              <Route path="/concierge" element={<Concierge />} />
              <Route path="/login" element={<Login />} />
              {/* Fallback route */}
              <Route path="*" element={<div className="p-24 text-center text-2xl font-serif">404 - Page not found</div>} />
            </Routes>
          </main>
          <MobileNav />
          <GlobalConciergeTrigger />
          <Footer />
        </div>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
