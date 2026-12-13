import { useState, useEffect, useMemo, Component, type ReactNode } from "react"
import { useParams, useNavigate } from "react-router-dom"
import {
  Share2,
  Download,
  ArrowLeft,
  CloudRain,
  Sun,
  Cloud,
  MapPin,
  Loader2,
  Compass,
  Check,
  Sparkles,
  RefreshCw,
  ShieldAlert,
  Database,
  Trash2,
  Star,
} from "lucide-react"
import { useGoogleMaps } from '../services/maps'
import { GoogleMap, Marker } from '@react-google-maps/api'
import { darkCinematicMapStyle } from '../services/maps/styles'
import { useWeather } from '../services/weather'
import { useDestinationImage } from '../services/images'
import { getTripById, updateTrip, type TripData } from '../firebase/db'
import { remixTripDayWithRag, type GroundedItineraryItem } from '../services/rag/ragEngine'
import { geocodeDestination } from '../services/rag/liveDiscovery'
import { parseBudgetValue, retrieveKnowledge } from '../services/rag/vectorStore'
import ConciergeDrawer from '../components/rag/ConciergeDrawer'
import OutletDetailsModal from '../components/trip/OutletDetailsModal'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts'

const SAFE_CIRCLE_PATH = "M 0,0 m -7,0 a 7,7 0 1,0 14,0 a 7,7 0 1,0 -14,0";

class MapErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { hasError: boolean }> {
  constructor(props: { fallback: ReactNode; children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(err: unknown) {
    console.warn("TripDash Map Error handled:", err);
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function parseCostInr(costStr?: string, numericHint?: number): number {
  if (typeof numericHint === 'number' && !Number.isNaN(numericHint)) return numericHint;
  if (!costStr || costStr.toLowerCase().includes('free')) return 0;
  const digits = costStr.replace(/[^0-9]/g, '');
  return digits ? parseInt(digits, 10) : 0;
}

export default function TripDash() {
  const { tripId } = useParams()
  const navigate = useNavigate()
  const { isLoaded: isMapLoaded } = useGoogleMaps()

  const [trip, setTrip] = useState<TripData | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedDay, setSelectedDay] = useState("DAY 01")
  const [copied, setCopied] = useState(false)
  const [isConciergeOpen, setIsConciergeOpen] = useState(false)
  const [conciergePrompt, setConciergePrompt] = useState<string | undefined>(undefined)
  const [remixInput, setRemixInput] = useState("")
  const [remixStatus, setRemixStatus] = useState<string | null>(null)
  const [isRemixing, setIsRemixing] = useState(false)
  const [selectedOutlet, setSelectedOutlet] = useState<GroundedItineraryItem | null>(null)
  const [mapCenter, setMapCenter] = useState({ lat: 32.2396, lng: 77.1887 })

  useEffect(() => {
    const loadTrip = async () => {
      if (tripId) {
        const data = await getTripById(tripId)
        setTrip(data)
        if (data?.itinerary) {
          const days = Object.keys(data.itinerary).sort()
          if (days.length > 0) setSelectedDay(days[0])
        }
      }
      setLoading(false)
    }
    loadTrip()
  }, [tripId])

  useEffect(() => {
    let active = true;
    if (!trip?.destination) return;
    if (trip.coordinates) {
      setMapCenter(trip.coordinates);
      return;
    }
    const firstCoords = Object.values(trip.itinerary || {}).flat().find((i) => i.coords)?.coords;
    if (firstCoords) {
      setMapCenter(firstCoords);
      return;
    }
    geocodeDestination(trip.destination).then((geo) => {
      if (active) setMapCenter({ lat: geo.lat, lng: geo.lng });
    });
    return () => { active = false; };
  }, [trip?.destination, trip?.coordinates, trip?.itinerary]);

  const { data: weather, isLoading: isWeatherLoading } = useWeather(mapCenter.lat, mapCenter.lng)
  const { data: hotelImage } = useDestinationImage(
    trip?.hotel ? `${trip.hotel.name} hotel ${trip.destination}` : `luxury hotel ${trip?.destination || 'resort'}`
  )

  // Live RAG advisories for this destination
  const destinationAdvisories = useMemo(() => {
    if (!trip) return [];
    if (trip.ragSummary?.advisories && trip.ragSummary.advisories.length > 0) {
      return trip.ragSummary.advisories;
    }
    const advResults = retrieveKnowledge({
      query: `${trip.destination} permit altitude monsoon safety`,
      destination: trip.destination,
      categories: ['advisory', 'logistics'],
      topK: 2,
      includeUserTrips: false,
    });
    return advResults.map((r) => `${r.doc.title}: ${r.doc.content}`);
  }, [trip]);

  // Real computed spend breakdown across days
  const costAnalytics = useMemo(() => {
    if (!trip?.itinerary) return { totalActivitiesInr: 0, dayBreakdown: [], targetBudget: 30000 };
    const dayBreakdown = Object.keys(trip.itinerary)
      .sort()
      .map((day) => {
        const items = trip.itinerary?.[day] || [];
        const spend = items.reduce((acc, item) => acc + parseCostInr(item.estimatedCost, item.costInr), 0);
        return {
          day: day.replace('DAY ', 'D'),
          fullDay: day,
          spend,
          count: items.length,
        };
      });
    const totalActivitiesInr = dayBreakdown.reduce((sum, d) => sum + d.spend, 0);
    const targetBudget = parseBudgetValue(trip.budget) || 30000;
    return { totalActivitiesInr, dayBreakdown, targetBudget };
  }, [trip]);

  const handleRemixDay = async (instruction: string) => {
    if (!trip || !instruction.trim() || isRemixing) return;
    setIsRemixing(true);
    try {
      const { updatedItems, appliedSources } = await remixTripDayWithRag(trip, selectedDay, instruction);
      const nextItinerary = {
        ...(trip.itinerary || {}),
        [selectedDay]: updatedItems,
      };
      const updatedTrip = { ...trip, itinerary: nextItinerary };
      setTrip(updatedTrip);
      if (trip.id) {
        await updateTrip(trip.id, { itinerary: nextItinerary });
      }
      setRemixInput("");
      setRemixStatus(
        `Remixed ${selectedDay} with ${appliedSources.length} non-repeating RAG sources (${appliedSources.map((s) => s.id).join(', ')})`
      );
      setTimeout(() => setRemixStatus(null), 4000);
    } finally {
      setIsRemixing(false);
    }
  };

  const handleRemoveActivity = async (idxToRemove: number) => {
    if (!trip?.itinerary) return;
    const dayItems = trip.itinerary[selectedDay] || [];
    const nextDayItems = dayItems.filter((_, idx) => idx !== idxToRemove);
    const nextItinerary = { ...trip.itinerary, [selectedDay]: nextDayItems };
    setTrip({ ...trip, itinerary: nextItinerary });
    if (trip.id) {
      await updateTrip(trip.id, { itinerary: nextItinerary });
    }
  };

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleDownload = () => {
    window.print();
  };

  const handleEdit = () => {
    if (trip) {
      navigate(`/plan?dest=${encodeURIComponent(trip.destination)}`);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--color-brand-background)] flex items-center justify-center font-serif text-[var(--color-brand-charcoal-light)] flex-col gap-4">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--color-brand-accent)]" />
        <p className="text-xl tracking-tight">Curating your journey...</p>
      </div>
    )
  }

  if (!trip) {
    return (
      <div className="min-h-screen bg-[var(--color-brand-background)] flex items-center justify-center flex-col gap-4">
        <h1 className="text-3xl font-serif text-[var(--color-brand-charcoal)]">Journey Not Found</h1>
        <button onClick={() => navigate('/')} className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-charcoal-light)] hover:text-[var(--color-brand-accent)]">Go Home</button>
      </div>
    )
  }

  const daysAvailable = trip.itinerary ? Object.keys(trip.itinerary).sort() : []
  const currentItinerary = (trip.itinerary && trip.itinerary[selectedDay]) ? trip.itinerary[selectedDay] : []
  const totalDays = daysAvailable.length || 5
  const groundedCount = currentItinerary.filter((item) => item.sourceId).length

  return (
    <div className="min-h-screen bg-[var(--color-brand-background)] text-[var(--color-brand-charcoal)] font-sans">

      {/* TOP NAV / CONTEXT */}
      <header className="sticky top-0 z-40 bg-[var(--color-brand-background)]/90 backdrop-blur-md border-b border-[var(--color-brand-border)]">
        <div className="max-w-[1600px] mx-auto px-6 py-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex items-center gap-6">
            <button onClick={() => navigate('/trips')} className="text-[var(--color-brand-charcoal-light)] hover:text-[var(--color-brand-charcoal)] transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <div className="flex items-center gap-3 mb-1">
                <h1 className="text-xl font-serif tracking-tight">YOUR JOURNEY</h1>
                <span className="px-2.5 py-0.5 rounded-full bg-[var(--color-brand-accent)]/15 border border-[var(--color-brand-accent)]/30 text-[9px] font-mono font-bold text-[var(--color-brand-accent)] uppercase">
                  {trip.ragSummary?.mode === 'gemini-rag' ? 'Gemini AI + RAG' : 'Local Vector RAG'} ({groundedCount}/{currentItinerary.length} cited)
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-charcoal-light)]">
                <span className="text-[var(--color-brand-charcoal)]">{trip.destination.split(',')[0]}</span>
                <span className="w-1 h-1 bg-[var(--color-brand-border)] rounded-full"></span>
                <span>{trip.startDate} – {trip.endDate}</span>
                <span className="w-1 h-1 bg-[var(--color-brand-border)] rounded-full"></span>
                <span>{totalDays} Days · {trip.who}</span>
                <span className="w-1 h-1 bg-[var(--color-brand-border)] rounded-full"></span>
                <span className="text-[var(--color-brand-accent)]">{trip.budget} TARGET</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                setConciergePrompt(undefined);
                setIsConciergeOpen(true);
              }}
              className="px-4 py-2 rounded-full bg-[var(--color-brand-accent)] text-white text-[10px] font-bold tracking-[0.15em] uppercase hover:bg-[var(--color-brand-accent-light)] transition-colors flex items-center gap-1.5 shadow-md"
            >
              <Sparkles className="w-3.5 h-3.5" /> Ask RAG about Trip
            </button>
            <button 
              onClick={handleShare}
              className="hidden md:flex p-2 text-[var(--color-brand-charcoal-light)] hover:text-[var(--color-brand-charcoal)] transition-colors relative"
              title="Share Trip Link"
            >
              {copied ? <Check className="w-4 h-4 text-green-500" /> : <Share2 className="w-4 h-4" />}
              {copied && (
                <span className="absolute -bottom-8 left-1/2 -translate-x-1/2 bg-[var(--color-brand-charcoal)] text-[var(--color-brand-background)] text-[9px] font-bold tracking-wider uppercase px-2.5 py-1 rounded-full shadow-lg whitespace-nowrap z-50">
                  Link Copied!
                </span>
              )}
            </button>
            <button 
              onClick={handleDownload}
              className="hidden md:flex p-2 text-[var(--color-brand-charcoal-light)] hover:text-[var(--color-brand-charcoal)] transition-colors"
              title="Print / Save PDF Itinerary"
            >
              <Download className="w-4 h-4" />
            </button>
            <button 
              onClick={handleEdit}
              className="hidden md:flex px-5 py-2 bg-[var(--color-brand-surface)] border border-[var(--color-brand-border)] rounded-full text-[10px] font-bold tracking-[0.1em] uppercase hover:border-[var(--color-brand-charcoal-light)] transition-colors"
            >
              Re-plan
            </button>
          </div>
        </div>
      </header>

      {/* SPLIT LAYOUT */}
      <div className="flex flex-col lg:flex-row max-w-[1600px] mx-auto h-[calc(100vh-80px)]">

        {/* LEFT PANE: ITINERARY TIMELINE */}
        <div className="w-full lg:w-1/2 h-full overflow-y-auto px-6 py-10 hide-scrollbar" data-lenis-prevent="true">
          <div className="max-w-xl mx-auto">

            {/* Day Selector */}
            <div className="flex items-center gap-6 mb-10 overflow-x-auto pb-4 hide-scrollbar" data-lenis-prevent="true">
              {daysAvailable.map((day) => (
                <button 
                  key={day} 
                  onClick={() => setSelectedDay(day)}
                  className={`text-[11px] font-bold tracking-[0.15em] uppercase whitespace-nowrap transition-colors ${selectedDay === day ? 'text-[var(--color-brand-charcoal)] border-b border-[var(--color-brand-charcoal)] pb-1' : 'text-[var(--color-brand-charcoal-light)] hover:text-[var(--color-brand-charcoal)]'}`}
                >
                  {day}
                </button>
              ))}
            </div>

            {/* Weather Integration */}
            <div className="mb-8 border-l-2 border-[var(--color-brand-border)] pl-6 py-1 min-h-[3.5rem]">
              {isWeatherLoading ? (
                <div className="animate-pulse bg-[var(--color-brand-surface)] h-12 w-3/4 rounded"></div>
              ) : weather ? (
                <>
                  <div className="flex items-center gap-3 mb-1.5 text-[var(--color-brand-charcoal)]">
                    {(weather.condition || "").toLowerCase().includes('cloud') ? <Cloud className="w-5 h-5" /> : (weather.condition || "").toLowerCase().includes('rain') ? <CloudRain className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
                    <span className="text-[10px] font-bold tracking-[0.2em] uppercase">Today · {weather.temp}°C · {weather.condition}</span>
                  </div>
                  <p className="text-sm text-[var(--color-brand-charcoal-light)] font-serif italic">
                    {weather.recommendation} {weather.rainProbability}% chance of rain.
                  </p>
                </>
              ) : (
                <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-charcoal-light)]">Weather unavailable</span>
              )}
            </div>

            {/* Retrieved Field Advisories (RAG) */}
            {destinationAdvisories.length > 0 && (
              <div className="mb-10 p-4 rounded-2xl bg-[var(--color-brand-surface)]/70 border border-[var(--color-brand-accent)]/30">
                <div className="flex items-center gap-2 text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-accent)] mb-2">
                  <ShieldAlert className="w-3.5 h-3.5" /> RAG Field Advisory
                </div>
                <p className="text-xs text-[var(--color-brand-charcoal-light)] leading-relaxed">
                  {destinationAdvisories[0]}
                </p>
              </div>
            )}

            {/* Interactive RAG Day Remixer */}
            <div className="mb-12 p-4 rounded-2xl bg-[var(--color-brand-surface)]/40 border border-[var(--color-brand-border)]">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-[9px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-accent)] flex items-center gap-1.5">
                  <RefreshCw className="w-3 h-3" /> Remix {selectedDay} from RAG Knowledge Base
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 mb-3">
                {[
                  { label: 'Hidden Gems', q: 'hidden gem quiet sunrise nature' },
                  { label: 'Budget-Friendly', q: 'free affordable budget street food' },
                  { label: 'Food & Cafes', q: 'food cafe dining culinary local' },
                  { label: 'Cultural Slow Pace', q: 'culture heritage temple slow travel' },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => handleRemixDay(preset.q)}
                    className="px-3 py-1 rounded-full bg-[var(--color-brand-background)] border border-[var(--color-brand-border)] hover:border-[var(--color-brand-accent)] text-[9px] font-bold tracking-wider uppercase text-[var(--color-brand-charcoal-light)] hover:text-white transition-colors"
                  >
                    + {preset.label}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleRemixDay(remixInput);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={remixInput}
                  onChange={(e) => setRemixInput(e.target.value)}
                  placeholder={`Custom remix for ${selectedDay} (e.g. "rainy indoor cafes")`}
                  className="flex-1 bg-[var(--color-brand-background)] border border-[var(--color-brand-border)] rounded-full px-3.5 py-1.5 text-xs text-white focus:outline-none focus:border-[var(--color-brand-accent)]"
                />
                <button
                  type="submit"
                  disabled={!remixInput.trim() || isRemixing}
                  className="px-4 py-1.5 rounded-full bg-[var(--color-brand-charcoal)] text-[var(--color-brand-background)] text-[9px] font-bold tracking-wider uppercase disabled:opacity-40 flex items-center gap-1"
                >
                  {isRemixing ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                  {isRemixing ? 'Remixing...' : 'Remix'}
                </button>
              </form>
              {remixStatus && (
                <p className="mt-2 text-[10px] font-mono text-[var(--color-brand-accent)]">{remixStatus}</p>
              )}
            </div>

            {/* Itinerary Timeline */}
            <div className="relative border-l border-[var(--color-brand-border)] ml-3 space-y-12 pb-12">

              {selectedDay === "DAY 01" && trip.hotel && (
                <div
                  onClick={() =>
                    setSelectedOutlet({
                      time: 'Check-in',
                      title: trip.hotel!.name,
                      description: `Your primary stay in ${trip.destination}. Click to inspect Google Photos & Reviews.`,
                      location: trip.hotel!.location,
                      estimatedCost: 'Included / Stay',
                      sourceId: trip.hotel!.sourceId,
                    })
                  }
                  className="relative pl-10 group cursor-pointer"
                >
                  <div className="absolute left-[-5px] top-1 w-[9px] h-[9px] bg-[var(--color-brand-background)] border-2 border-[var(--color-brand-charcoal-light)] rounded-full group-hover:border-[var(--color-brand-accent)] group-hover:bg-[var(--color-brand-accent)] transition-all"></div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-accent)]">Check-in</span>
                      {trip.hotel.sourceId && (
                        <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-[var(--color-brand-surface)] border border-[var(--color-brand-border)] text-[var(--color-brand-charcoal-light)]">
                          {trip.hotel.sourceId}
                        </span>
                      )}
                    </div>
                    <span className="text-[9px] font-bold tracking-wider uppercase text-[var(--color-brand-accent)] opacity-80 group-hover:opacity-100 flex items-center gap-1">
                      <Star className="w-3 h-3" /> Photos & Reviews
                    </span>
                  </div>
                  <h3 className="text-2xl font-serif mb-1 group-hover:text-[var(--color-brand-accent)] transition-colors">{trip.hotel.name}</h3>
                  <p className="text-[var(--color-brand-charcoal-light)] text-[11px] font-bold tracking-[0.1em] uppercase mb-4 flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> {trip.hotel.location}
                  </p>
                  <div className="aspect-[16/7] overflow-hidden rounded-xl bg-[var(--color-brand-surface)] border border-transparent group-hover:border-[var(--color-brand-accent)]/40 transition-colors">
                    {hotelImage && <img src={hotelImage} alt={trip.hotel.name} onError={(e) => { e.currentTarget.src = "https://images.unsplash.com/photo-1542314831-c6a4d1429df4?auto=format&fit=crop&w=800&q=80" }} className="w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-700" />}
                  </div>
                </div>
              )}

              {currentItinerary.map((item, idx) => (
                <div
                  key={`${selectedDay}-${idx}`}
                  onClick={() => {
                    if (item.coords) setMapCenter(item.coords);
                    setSelectedOutlet(item);
                  }}
                  className="relative pl-10 group cursor-pointer rounded-2xl py-2 -my-2 pr-3 hover:bg-[var(--color-brand-surface)]/40 transition-colors"
                >
                  <div className="absolute left-[-5px] top-3 w-[9px] h-[9px] bg-[var(--color-brand-background)] border-2 border-[var(--color-brand-charcoal-light)] rounded-full group-hover:border-[var(--color-brand-accent)] group-hover:bg-[var(--color-brand-accent)] transition-all"></div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-charcoal-light)]">{item.time}</span>
                      {item.sourceId && (
                        <span className="inline-flex items-center gap-1 text-[9px] font-mono px-2 py-0.5 rounded-full bg-[var(--color-brand-accent)]/10 border border-[var(--color-brand-accent)]/30 text-[var(--color-brand-accent)]">
                          <Database className="w-2.5 h-2.5" /> {item.sourceId}
                          {item.matchPercent ? ` · ${item.matchPercent}%` : ''}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[9px] font-bold tracking-wider uppercase text-[var(--color-brand-accent)] opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                        <Star className="w-3 h-3" /> Photos & Reviews
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveActivity(idx);
                        }}
                        className="opacity-0 group-hover:opacity-100 text-[var(--color-brand-charcoal-lighter)] hover:text-red-400 transition-all p-1"
                        title="Remove from day"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <h3 className="text-2xl font-serif mb-1 group-hover:text-[var(--color-brand-accent)] transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-[var(--color-brand-charcoal-light)] text-sm font-medium mb-3 leading-relaxed">{item.description}</p>
                  <div className="flex flex-wrap items-center gap-3 text-[10px] font-bold tracking-[0.1em] uppercase text-[var(--color-brand-charcoal-lighter)]">
                    <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {item.location}</span>
                    <span className="w-1 h-1 bg-[var(--color-brand-border)] rounded-full"></span>
                    <span className="text-[var(--color-brand-charcoal)]">{item.estimatedCost}</span>
                    {item.sourceLabel && (
                      <>
                        <span className="w-1 h-1 bg-[var(--color-brand-border)] rounded-full"></span>
                        <span className="font-normal lowercase text-[var(--color-brand-accent)]">{item.sourceLabel}</span>
                      </>
                    )}
                  </div>
                </div>
              ))}

              {currentItinerary.length === 0 && (
                <div className="pl-10 text-[var(--color-brand-charcoal-light)] font-serif italic">
                  No activities in {selectedDay}. Use the RAG Remix bar above to populate grounded stops.
                </div>
              )}

            </div>

            {/* COMPUTED BUDGET & RECHARTS ANALYTICS */}
            <div className="mt-12 pt-12 border-t border-[var(--color-brand-border)]">
              <div className="flex items-end justify-between mb-6">
                <div>
                  <h2 className="text-[10px] font-bold tracking-[0.3em] uppercase text-[var(--color-brand-charcoal-light)] mb-2">
                    Computed Activity Spend
                  </h2>
                  <span className="text-3xl font-serif block">
                    ₹{costAnalytics.totalActivitiesInr.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-accent)] block">
                    Target: {trip.budget}
                  </span>
                  <span className="text-[10px] font-mono text-[var(--color-brand-charcoal-light)]">
                    {Math.round((costAnalytics.totalActivitiesInr / Math.max(1, costAnalytics.targetBudget)) * 100)}% allocated to activities
                  </span>
                </div>
              </div>

              {costAnalytics.dayBreakdown.length > 0 && (
                <div className="h-44 w-full bg-[var(--color-brand-surface)]/40 border border-[var(--color-brand-border)] rounded-2xl p-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={costAnalytics.dayBreakdown}>
                      <XAxis dataKey="day" stroke="#68736d" fontSize={10} tickLine={false} axisLine={false} />
                      <YAxis stroke="#68736d" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${v}`} />
                      <Tooltip
                        cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                        contentStyle={{
                          backgroundColor: '#151b18',
                          borderColor: '#232d29',
                          borderRadius: '12px',
                          fontSize: '11px',
                          color: '#f3f4f1',
                        }}
                        formatter={(value) => [`₹${Number(value ?? 0).toLocaleString('en-IN')}`, 'Estimated Spend']}
                      />
                      <Bar dataKey="spend" radius={[8, 8, 0, 0]}>
                        {costAnalytics.dayBreakdown.map((entry) => (
                          <Cell
                            key={entry.day}
                            fill={entry.fullDay === selectedDay ? '#5e8b70' : '#2c3833'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* TRIP DNA */}
            <div className="mt-14 pt-12 border-t border-[var(--color-brand-border)] pb-24">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-[10px] font-bold tracking-[0.3em] uppercase text-[var(--color-brand-charcoal-light)]">
                  Your Trip Vibes
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setConciergePrompt(`Suggest packing list and local tips for ${trip.destination} (${trip.who}, ${trip.vibes.join(', ')})`);
                    setIsConciergeOpen(true);
                  }}
                  className="text-[10px] font-bold tracking-wider uppercase text-[var(--color-brand-accent)] hover:underline"
                >
                  Generate Packing & Tips →
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {(trip.vibes || []).map((vibe) => (
                  <span
                    key={vibe}
                    className="px-4 py-2 rounded-full bg-[var(--color-brand-surface)] border border-[var(--color-brand-border)] text-[10px] font-bold tracking-[0.15em] uppercase text-[var(--color-brand-charcoal)]"
                  >
                    {vibe}
                  </span>
                ))}
              </div>
            </div>

          </div>
        </div>

        {/* RIGHT PANE: INTERACTIVE GOOGLE MAP */}
        <div className="hidden lg:block w-1/2 h-full bg-[#080d0f] relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-l from-transparent to-[var(--color-brand-background)] opacity-50 z-10 pointer-events-none"></div>

          {(() => {
            const radarFallback = (
              <div className="w-full h-full flex flex-col items-center justify-center relative p-8 bg-[radial-gradient(ellipse_at_center,#142027,#080d0f)] text-center overflow-hidden">
                <div className="absolute inset-0 opacity-15 bg-[linear-gradient(to_right,#5e8b70_1px,transparent_1px),linear-gradient(to_bottom,#5e8b70_1px,transparent_1px)] bg-[size:3rem_3rem]"></div>

                <div className="w-64 h-64 rounded-full border border-[var(--color-brand-accent)]/25 flex items-center justify-center relative animate-pulse mb-8 z-10">
                  <div className="w-48 h-48 rounded-full border border-white/10 flex items-center justify-center">
                    <div className="w-32 h-32 rounded-full border border-[var(--color-brand-accent)]/40 flex items-center justify-center">
                      <Compass className="w-10 h-10 text-[var(--color-brand-accent)] animate-spin-slow" />
                    </div>
                  </div>
                </div>

                <div className="relative z-20 max-w-sm">
                  <span className="text-[10px] font-bold tracking-[0.25em] uppercase text-[var(--color-brand-accent)] block mb-2">
                    Live Satellite Telemetry
                  </span>
                  <h3 className="text-3xl font-serif text-white mb-2">{trip.destination.split(',')[0]}</h3>
                  <p className="text-xs text-white/60 font-mono mb-6">
                    {mapCenter.lat.toFixed(4)}° N, {mapCenter.lng.toFixed(4)}° E · {selectedDay}
                  </p>

                  <div className="space-y-2 text-left bg-black/40 backdrop-blur-md p-4 rounded-2xl border border-white/10">
                    <span className="text-[9px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-accent)] block mb-2">Waypoints for {selectedDay}</span>
                    {currentItinerary.slice(0, 4).map((item, i) => (
                      <div key={i} className="flex items-center justify-between text-xs text-white/80 py-1 border-b border-white/5 last:border-0 gap-2">
                        <span className="font-mono text-white/50 text-[10px]">{item.time}</span>
                        <span className="truncate flex-1 font-medium">{item.title}</span>
                        <span className="text-[10px] text-[var(--color-brand-accent)]">{item.estimatedCost}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );

            return isMapLoaded ? (
              <MapErrorBoundary fallback={radarFallback}>
                <GoogleMap
                  mapContainerClassName="w-full h-full"
                  center={mapCenter}
                  zoom={12}
                  options={{
                    styles: darkCinematicMapStyle,
                    disableDefaultUI: true,
                    zoomControl: true,
                  }}
                >
                  <Marker
                    position={mapCenter}
                    icon={{
                      path: SAFE_CIRCLE_PATH,
                      scale: 10,
                      fillColor: "#5e8b70",
                      fillOpacity: 1,
                      strokeWeight: 3,
                      strokeColor: "#0a0f11",
                    }}
                  />

                  {currentItinerary.map((item, idx) => {
                    const offsets = [
                      { lat: 0.015, lng: 0.02 },
                      { lat: -0.02, lng: 0.015 },
                      { lat: 0.01, lng: -0.025 },
                      { lat: -0.015, lng: -0.01 }
                    ];
                    const pos = item.coords || {
                      lat: mapCenter.lat + offsets[idx % offsets.length].lat,
                      lng: mapCenter.lng + offsets[idx % offsets.length].lng
                    };
                    return (
                      <Marker
                        key={idx}
                        position={pos}
                        title={`${item.time} · ${item.title}`}
                        onClick={() => setSelectedOutlet(item)}
                        icon={{
                          path: SAFE_CIRCLE_PATH,
                          scale: selectedOutlet?.title === item.title ? 9 : 6,
                          fillColor: selectedOutlet?.title === item.title ? "#5e8b70" : "#e6e5e0",
                          fillOpacity: 1,
                          strokeWeight: 2,
                          strokeColor: selectedOutlet?.title === item.title ? "#ffffff" : "#5e8b70",
                        }}
                      />
                    );
                  })}
                </GoogleMap>
              </MapErrorBoundary>
            ) : radarFallback;
          })()}
        </div>

      </div>

      <ConciergeDrawer
        isOpen={isConciergeOpen}
        onClose={() => setIsConciergeOpen(false)}
        activeTrip={trip}
        initialPrompt={conciergePrompt}
      />

      <OutletDetailsModal
        item={selectedOutlet}
        destination={trip.destination}
        onClose={() => setSelectedOutlet(null)}
        onFocusCoords={(coords) => setMapCenter(coords)}
        onAskRag={(prompt) => {
          setConciergePrompt(prompt);
          setIsConciergeOpen(true);
        }}
      />
    </div>
  )
}
