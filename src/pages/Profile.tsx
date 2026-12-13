import { useState, useEffect, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import { Settings, LogOut, Heart, ChevronRight, User, Database, Compass } from "lucide-react"
import { useAuth, logOut } from "../firebase/auth"
import { getUserTrips, type TripData } from "../firebase/db"
import { getUserVaultDocs } from "../services/rag/knowledgeBase"
import AuthModal from "../components/ui/AuthModal"

const SAVED_PLACES_CATALOG = [
  { id: 1, name: "Johnson's Cafe & Bar", type: "EAT", location: "Old Manali", img: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?q=80&w=2874&auto=format&fit=crop" },
  { id: 2, name: "The Himalayan Pine Resort", type: "STAY", location: "Hadimba Road", img: "https://images.unsplash.com/photo-1566073771259-6a8506099945?q=80&w=2940&auto=format&fit=crop" },
  { id: 3, name: "Solang Valley Paragliding", type: "EXPERIENCE", location: "Solang Valley", img: "https://images.unsplash.com/photo-1542314831-c6a4d1429df4?q=80&w=2940&auto=format&fit=crop" },
  { id: 4, name: "Fisherman's Wharf Goa", type: "EAT", location: "South Goa", img: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=80&w=2946&auto=format&fit=crop" },
  { id: 5, name: "Ahilya Fort Heritage", type: "STAY", location: "Maheshwar", img: "https://images.unsplash.com/photo-1599661046289-e31897846e41?q=80&w=2754&auto=format&fit=crop" },
  { id: 6, name: "Alleppey Luxury Houseboat", type: "EXPERIENCE", location: "Vembanad, Kerala", img: "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?q=80&w=2832&auto=format&fit=crop" },
  { id: 7, name: "Bar Palladio Jaipur", type: "EAT", location: "Jaipur", img: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?q=80&w=2940&auto=format&fit=crop" },
  { id: 8, name: "Shanti Stupa Sunrise", type: "EXPERIENCE", location: "Leh, Ladakh", img: "https://images.unsplash.com/photo-1542332213-9b5a5a3fad35?q=80&w=2940&auto=format&fit=crop" },
];

export default function Profile() {
  const navigate = useNavigate()
  const { currentUser, loading } = useAuth()
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false)
  const [trips, setTrips] = useState<(TripData & { id: string })[]>([])

  useEffect(() => {
    getUserTrips(currentUser?.uid || "demo-user").then(setTrips)
  }, [currentUser])

  const savedPlaceIds: number[] = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('exploreease_saved_places') || '[1, 3]')
    } catch {
      return [1, 3]
    }
  }, [])

  const savedPlaces = useMemo(
    () => SAVED_PLACES_CATALOG.filter((p) => savedPlaceIds.includes(p.id)),
    [savedPlaceIds]
  )

  const vaultCount = useMemo(() => getUserVaultDocs().length, [])

  // Compute dynamic Travel DNA from user's real planned trips
  const travelDna = useMemo(() => {
    const counts: Record<string, number> = {
      NATURE: 25,
      'SLOW TRAVEL': 20,
      FOOD: 15,
      CULTURE: 15,
      ADVENTURE: 15,
    }
    trips.forEach((t) => {
      (t.vibes || []).forEach((v) => {
        const key = v.toUpperCase()
        counts[key] = (counts[key] || 10) + 28
      })
    })
    const maxVal = Math.max(...Object.values(counts), 1)
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([label, raw]) => ({
        label,
        val: Math.min(98, Math.round((raw / maxVal) * 92)),
      }))
  }, [trips])

  if (loading) {
    return <div className="min-h-screen bg-[var(--color-brand-background)] flex items-center justify-center font-serif text-[var(--color-brand-charcoal-light)]">Loading your story...</div>
  }

  return (
    <div className="min-h-screen bg-[var(--color-brand-background)] text-[var(--color-brand-charcoal)] font-sans pt-32 pb-40">
      <div className="max-w-[1000px] mx-auto px-6 md:px-12">

        {/* Header & Identity */}
        <div className="mb-20 flex flex-col md:flex-row items-center md:items-start gap-10 text-center md:text-left">
          <div className="w-28 h-28 rounded-full overflow-hidden bg-[var(--color-brand-surface)] border-2 border-[var(--color-brand-border)] shrink-0">
            {currentUser?.photoURL ? (
              <img src={currentUser.photoURL} alt="Profile" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-4xl font-serif text-[var(--color-brand-charcoal-light)] bg-gradient-to-br from-[var(--color-brand-surface-light)] to-[var(--color-brand-surface)]">
                {currentUser?.displayName?.charAt(0) || currentUser?.email?.charAt(0) || <User className="w-10 h-10" />}
              </div>
            )}
          </div>
          <div className="flex-1">
            <span className="text-[10px] font-bold tracking-[0.25em] uppercase text-[var(--color-brand-accent)] block mb-2">
              {currentUser ? 'Authenticated Explorer' : 'Explorer Demo Profile'}
            </span>
            <h1 className="text-4xl md:text-5xl font-serif tracking-tight mb-2">Your travel story.</h1>
            <p className="text-[var(--color-brand-charcoal-light)] text-base mb-6">
              {currentUser ? (currentUser.displayName || currentUser.email) : `${trips.length} planned trips · ${savedPlaces.length} saved places · ${vaultCount} RAG vault notes`}
            </p>

            <div className="flex flex-wrap gap-3 justify-center md:justify-start">
              <button
                onClick={() => navigate('/concierge')}
                className="px-6 py-2.5 rounded-full bg-[var(--color-brand-accent)] text-white text-[10px] font-bold tracking-[0.15em] uppercase hover:bg-[var(--color-brand-accent-light)] transition-colors flex items-center gap-2"
              >
                <Database className="w-3.5 h-3.5" /> RAG Knowledge Vault ({vaultCount})
              </button>
              {currentUser ? (
                <button
                  onClick={logOut}
                  className="px-6 py-2.5 rounded-full border border-[var(--color-brand-border)] text-[10px] font-bold tracking-[0.1em] uppercase hover:bg-[var(--color-brand-surface)] text-[var(--color-brand-accent)] transition-colors flex items-center gap-2"
                >
                  <LogOut className="w-3 h-3" /> Log Out
                </button>
              ) : (
                <button
                  onClick={() => setIsAuthModalOpen(true)}
                  className="px-6 py-2.5 rounded-full border border-[var(--color-brand-border)] text-[10px] font-bold tracking-[0.1em] uppercase hover:bg-[var(--color-brand-surface)] transition-colors flex items-center gap-2"
                >
                  <Settings className="w-3 h-3" /> Sign In to Sync
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-16">

          {/* LEFT: DYNAMIC TRAVEL DNA */}
          <div className="md:col-span-5">
            <h2 className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-charcoal-light)] mb-6 border-b border-[var(--color-brand-border)] pb-4">
              Computed Travel DNA
            </h2>
            <p className="text-sm font-serif italic text-[var(--color-brand-charcoal-light)] mb-8 text-balance">
              Dynamically calculated from your {trips.length} planned journeys and saved destinations, used to personalize RAG retrieval.
            </p>

            <div className="space-y-6">
              {travelDna.map((dna) => (
                <div key={dna.label} className="group">
                  <div className="flex justify-between items-center text-[11px] font-bold tracking-[0.15em] uppercase mb-2">
                    <span className="text-[var(--color-brand-charcoal)]">{dna.label}</span>
                    <span className="text-[var(--color-brand-charcoal-light)]">{dna.val}%</span>
                  </div>
                  <div className="h-1 bg-[var(--color-brand-surface)] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[var(--color-brand-accent)] transition-all duration-500"
                      style={{ width: `${dna.val}%` }}
                    ></div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* RIGHT: SAVED PLACES & QUICK LINKS */}
          <div className="md:col-span-7 flex flex-col gap-12">
            <div>
              <div className="flex justify-between items-center mb-6 border-b border-[var(--color-brand-border)] pb-4">
                <h2 className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-charcoal-light)]">
                  Saved Places ({savedPlaces.length})
                </h2>
                <button
                  onClick={() => navigate('/places?saved=1')}
                  className="text-[10px] font-bold tracking-[0.1em] uppercase hover:text-[var(--color-brand-accent)] transition-colors flex items-center gap-1"
                >
                  View All <ChevronRight className="w-3 h-3" />
                </button>
              </div>

              {savedPlaces.length === 0 ? (
                <div className="p-8 rounded-2xl border border-dashed border-[var(--color-brand-border)] text-center text-sm text-[var(--color-brand-charcoal-light)]">
                  No saved places yet. Explore the directory to bookmark spots.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4">
                  {savedPlaces.slice(0, 4).map((place) => (
                    <div
                      key={place.id}
                      onClick={() => navigate(`/places?place=${place.id}`)}
                      className="group cursor-pointer"
                    >
                      <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[var(--color-brand-surface)] mb-3 relative">
                        <div className="absolute top-2 right-2 p-1.5 bg-[var(--color-brand-background)]/60 backdrop-blur-sm rounded-full z-10">
                          <Heart className="w-3 h-3 fill-current text-red-500" />
                        </div>
                        <img src={place.img} alt={place.name} className="w-full h-full object-cover opacity-80 group-hover:scale-105 group-hover:opacity-100 transition-all duration-700" />
                      </div>
                      <h3 className="text-base font-serif mb-1 group-hover:text-[var(--color-brand-accent)] transition-colors">{place.name}</h3>
                      <span className="text-[9px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-charcoal-light)]">{place.type} · {place.location}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-3 border-t border-[var(--color-brand-border)] pt-6">
              {[
                { label: 'My Planned Journeys', to: '/trips' },
                { label: 'RAG Concierge & Knowledge Vault', to: '/concierge' },
                { label: 'Plan a New Trip', to: '/plan' },
              ].map((link) => (
                <button
                  key={link.label}
                  onClick={() => navigate(link.to)}
                  className="flex justify-between items-center py-3.5 border-b border-[var(--color-brand-border)]/50 hover:border-[var(--color-brand-charcoal-light)] transition-colors group"
                >
                  <span className="text-[11px] font-bold tracking-[0.15em] uppercase text-[var(--color-brand-charcoal)] group-hover:text-[var(--color-brand-accent)] transition-colors flex items-center gap-2">
                    <Compass className="w-3.5 h-3.5 text-[var(--color-brand-accent)]" /> {link.label}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[var(--color-brand-charcoal-light)] group-hover:translate-x-1 transition-transform" />
                </button>
              ))}
            </div>
          </div>

        </div>
      </div>

      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
    </div>
  )
}
