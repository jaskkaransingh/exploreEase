import { useState, useEffect, Component, type ReactNode } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { Share2, Download, ArrowLeft, CloudRain, Sun, Cloud, MapPin, Loader2, Compass, Check } from "lucide-react"
import { useGoogleMaps } from '../services/maps'
import { GoogleMap, Marker } from '@react-google-maps/api'
import { darkCinematicMapStyle } from '../services/maps/styles'
import { useWeather } from '../services/weather'
import { useDestinationImage } from '../services/images'
import { getTripById } from '../firebase/db'
import type { TripData } from '../firebase/db'

const SAFE_CIRCLE_PATH = "M 0,0 m -7,0 a 7,7 0 1,0 14,0 a 7,7 0 1,0 -14,0";

class MapErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { hasError: boolean }> {
  constructor(props: { fallback: ReactNode; children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(err: any) {
    console.warn("TripDash Map Error handled:", err);
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export default function TripDash() {
  const { tripId } = useParams()
  const navigate = useNavigate()
  const { isLoaded: isMapLoaded } = useGoogleMaps()
  
  const [trip, setTrip] = useState<TripData | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedDay, setSelectedDay] = useState("DAY 01")
  
  // Coordinates for map center
  const [mapCenter, setMapCenter] = useState({ lat: 32.2396, lng: 77.1887 })

  // Fetch Trip Data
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

  // State for actions
  const [copied, setCopied] = useState(false)

  // Geocode the destination as soon as trip data is available
  useEffect(() => {
    if (trip?.destination) {
      const dest = (trip.destination || "").toLowerCase();
      if (dest.includes('manali')) setMapCenter({ lat: 32.2396, lng: 77.1887 });
      else if (dest.includes('goa')) setMapCenter({ lat: 15.2993, lng: 74.1240 });
      else if (dest.includes('jaipur')) setMapCenter({ lat: 26.9124, lng: 75.7873 });
      else if (dest.includes('ladakh') || dest.includes('leh')) setMapCenter({ lat: 34.1526, lng: 77.5771 });
      else if (dest.includes('kerala') || dest.includes('munnar') || dest.includes('alleppey')) setMapCenter({ lat: 9.9312, lng: 76.2673 });
      else if (dest.includes('udaipur')) setMapCenter({ lat: 24.5854, lng: 73.7125 });
      else if (dest.includes('paris')) setMapCenter({ lat: 48.8566, lng: 2.3522 });
      else if (dest.includes('tokyo')) setMapCenter({ lat: 35.6762, lng: 139.6503 });
      else if (dest.includes('swiss') || dest.includes('zurich')) setMapCenter({ lat: 47.3769, lng: 8.5417 });
      else setMapCenter({ lat: 28.6139, lng: 77.2090 });
    }
  }, [trip?.destination]);

  // Weather & Images
  const { data: weather, isLoading: isWeatherLoading } = useWeather(mapCenter.lat, mapCenter.lng)
  const { data: hotelImage } = useDestinationImage(trip?.hotel ? `${trip.hotel.name} hotel ${trip.destination}` : `luxury hotel ${trip?.destination || 'resort'}`)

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

  return (
    <div className="min-h-screen bg-[var(--color-brand-background)] text-[var(--color-brand-charcoal)] font-sans">
      
      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          TOP NAV / CONTEXT
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <header className="sticky top-0 z-40 bg-[var(--color-brand-background)]/90 backdrop-blur-md border-b border-[var(--color-brand-border)]">
        <div className="max-w-[1600px] mx-auto px-6 py-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex items-center gap-6">
            <button onClick={() => navigate('/trips')} className="text-[var(--color-brand-charcoal-light)] hover:text-[var(--color-brand-charcoal)] transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-xl font-serif tracking-tight mb-1">YOUR JOURNEY</h1>
              <div className="flex flex-wrap items-center gap-4 text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-charcoal-light)]">
                <span className="text-[var(--color-brand-charcoal)]">{trip.destination.split(',')[0]}</span>
                <span className="w-1 h-1 bg-[var(--color-brand-border)] rounded-full"></span>
                <span>{trip.startDate} – {trip.endDate}</span>
                <span className="w-1 h-1 bg-[var(--color-brand-border)] rounded-full"></span>
                <span>{totalDays} Days · {trip.who}</span>
                <span className="w-1 h-1 bg-[var(--color-brand-border)] rounded-full"></span>
                <span className="text-[var(--color-brand-accent)]">{trip.budget} EST.</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-4 hidden md:flex">
            <button 
              onClick={handleShare}
              className="p-2 text-[var(--color-brand-charcoal-light)] hover:text-[var(--color-brand-charcoal)] transition-colors relative"
              title="Share Trip Link"
            >
              {copied ? <Check className="w-4 h-4 text-green-600" /> : <Share2 className="w-4 h-4" />}
              {copied && (
                <span className="absolute -bottom-8 left-1/2 -translate-x-1/2 bg-[var(--color-brand-charcoal)] text-white text-[9px] font-bold tracking-wider uppercase px-2.5 py-1 rounded-full shadow-lg whitespace-nowrap z-50">
                  Link Copied!
                </span>
              )}
            </button>
            <button 
              onClick={handleDownload}
              className="p-2 text-[var(--color-brand-charcoal-light)] hover:text-[var(--color-brand-charcoal)] transition-colors"
              title="Print / Save PDF Itinerary"
            >
              <Download className="w-4 h-4" />
            </button>
            <button 
              onClick={handleEdit}
              className="px-5 py-2 bg-[var(--color-brand-surface)] border border-[var(--color-brand-border)] rounded-full text-[10px] font-bold tracking-[0.1em] uppercase hover:border-[var(--color-brand-charcoal-light)] transition-colors"
            >
              Edit Trip
            </button>
          </div>
        </div>
      </header>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          SPLIT LAYOUT
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <div className="flex flex-col lg:flex-row max-w-[1600px] mx-auto h-[calc(100vh-80px)]">
        
        {/* LEFT PANE: ITINERARY TIMELINE */}
        <div className="w-full lg:w-1/2 h-full overflow-y-auto px-6 py-12 hide-scrollbar" data-lenis-prevent="true">
          
          <div className="max-w-xl mx-auto">
            {/* Day Selector */}
            <div className="flex items-center gap-6 mb-16 overflow-x-auto pb-4 hide-scrollbar" data-lenis-prevent="true">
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

            {/* Weather Integration (Live) */}
            <div className="mb-16 border-l-2 border-[var(--color-brand-border)] pl-6 py-1 min-h-[4rem]">
              {isWeatherLoading ? (
                <div className="animate-pulse bg-[var(--color-brand-surface)] h-12 w-3/4 rounded"></div>
              ) : weather ? (
                <>
                  <div className="flex items-center gap-3 mb-2 text-[var(--color-brand-charcoal)]">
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

            {/* Itinerary Timeline */}
            <div className="relative border-l border-[var(--color-brand-border)] ml-3 space-y-16 pb-16">
              
              {/* Hotel Block (Always show on Day 1 for context) */}
              {selectedDay === "DAY 01" && trip.hotel && (
                <div className="relative pl-10 group">
                  <div className="absolute left-[-5px] top-1 w-[9px] h-[9px] bg-[var(--color-brand-background)] border-2 border-[var(--color-brand-charcoal-light)] rounded-full group-hover:border-[var(--color-brand-accent)] group-hover:bg-[var(--color-brand-accent)] transition-all"></div>
                  <div className="mb-2">
                    <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-accent)]">Check-in</span>
                  </div>
                  <h3 className="text-2xl font-serif mb-1">{trip.hotel.name}</h3>
                  <p className="text-[var(--color-brand-charcoal-light)] text-[11px] font-bold tracking-[0.1em] uppercase mb-4 flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> {trip.hotel.location}
                  </p>
                  <div className="aspect-[16/7] overflow-hidden rounded-xl bg-[var(--color-brand-surface)]">
                    {hotelImage && <img src={hotelImage} alt={trip.hotel.name} onError={(e) => { e.currentTarget.src = "https://images.unsplash.com/photo-1542314831-c6a4d1429df4?auto=format&fit=crop&w=800&q=80" }} className="w-full h-full object-cover opacity-80" />}
                  </div>
                </div>
              )}

              {/* Dynamic Activities */}
              {currentItinerary.map((item, idx) => (
                <div key={idx} className="relative pl-10 group">
                  <div className="absolute left-[-5px] top-1 w-[9px] h-[9px] bg-[var(--color-brand-background)] border-2 border-[var(--color-brand-charcoal-light)] rounded-full group-hover:border-[var(--color-brand-charcoal)] transition-all"></div>
                  <div className="mb-2">
                    <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-charcoal-light)]">{item.time}</span>
                  </div>
                  <h3 className="text-2xl font-serif mb-1">{item.title}</h3>
                  <p className="text-[var(--color-brand-charcoal-light)] text-sm font-medium mb-3">{item.description}</p>
                  <div className="flex items-center gap-4 text-[10px] font-bold tracking-[0.1em] uppercase text-[var(--color-brand-charcoal-lighter)]">
                    <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {item.location}</span>
                    <span className="w-1 h-1 bg-[var(--color-brand-border)] rounded-full"></span>
                    <span>{item.estimatedCost}</span>
                  </div>
                </div>
              ))}

              {currentItinerary.length === 0 && selectedDay !== "DAY 01" && (
                <div className="pl-10 text-[var(--color-brand-charcoal-light)] font-serif italic">
                  No activities planned for this day yet.
                </div>
              )}

            </div>

            {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
                TRIP DNA & BUDGET
                ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
            <div className="mt-24 pt-16 border-t border-[var(--color-brand-border)]">
              <h2 className="text-[10px] font-bold tracking-[0.3em] uppercase text-[var(--color-brand-charcoal-light)] mb-10">Your Trip DNA</h2>
              <div className="space-y-6 max-w-sm">
                {(trip.vibes || []).map(vibe => (
                  <div key={vibe} className="flex justify-between items-center text-[11px] font-bold tracking-[0.15em] uppercase">
                    <span className="text-[var(--color-brand-charcoal)]">{vibe}</span>
                    <span className="text-[var(--color-brand-charcoal-light)]">100%</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-20 pt-16 border-t border-[var(--color-brand-border)] pb-24">
              <h2 className="text-[10px] font-bold tracking-[0.3em] uppercase text-[var(--color-brand-charcoal-light)] mb-10">The Numbers</h2>
              <div className="mb-10">
                <span className="text-4xl font-serif block mb-1">{trip.budget}</span>
                <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-accent)]">Estimated Budget</span>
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
                  
                  {/* Active Waypoints */}
                  <div className="space-y-2 text-left bg-black/40 backdrop-blur-md p-4 rounded-2xl border border-white/10">
                    <span className="text-[9px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-accent)] block mb-2">Waypoints for {selectedDay}</span>
                    {currentItinerary.slice(0, 3).map((item, i) => (
                      <div key={i} className="flex items-center justify-between text-xs text-white/80 py-1 border-b border-white/5 last:border-0">
                        <span className="font-mono text-white/50 text-[10px]">{item.time}</span>
                        <span className="truncate max-w-[180px] font-medium">{item.title}</span>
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
                  
                  {/* Activity Markers for Current Day */}
                  {currentItinerary.map((_, idx) => {
                    const offsets = [
                      { lat: 0.015, lng: 0.02 },
                      { lat: -0.02, lng: 0.015 },
                      { lat: 0.01, lng: -0.025 },
                      { lat: -0.015, lng: -0.01 }
                    ];
                    const pos = { 
                      lat: mapCenter.lat + offsets[idx % offsets.length].lat, 
                      lng: mapCenter.lng + offsets[idx % offsets.length].lng 
                    };
                    return (
                      <Marker 
                        key={idx}
                        position={pos}
                        icon={{
                          path: SAFE_CIRCLE_PATH,
                          scale: 6,
                          fillColor: "#e6e5e0",
                          fillOpacity: 1,
                          strokeWeight: 2,
                          strokeColor: "#5e8b70",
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
    </div>
  )
}
