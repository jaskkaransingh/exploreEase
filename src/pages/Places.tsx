import { useState, useEffect, Component, type ReactNode } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { 
  Search, 
  MapPin, 
  Star, 
  Heart, 
  Plus, 
  Compass, 
  Map as MapIcon, 
  ListFilter, 
  ExternalLink, 
  Cloud, 
  CloudRain, 
  Sun, 
  Eye, 
  Navigation,
  Sparkles,
  Share2,
  Check,
  Loader2,
  RefreshCw,
  Globe
} from "lucide-react"
import { useGoogleMaps } from '../services/maps'
import { GoogleMap, Marker } from '@react-google-maps/api'
import { darkCinematicMapStyle } from '../services/maps/styles'
import { useWeather } from '../services/weather'
import { discoverDestinationKnowledge } from '../services/rag/liveDiscovery'

// Safe Error Boundary to prevent any Google Maps script exception from breaking the view
class MapErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { hasError: boolean }> {
  constructor(props: { fallback: ReactNode; children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error: any) {
    console.warn("Google Maps encountered an issue, gracefully rendering interactive view:", error);
  }
  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export interface PlaceItem {
  id: string | number;
  name: string;
  category: 'STAYS' | 'EAT' | 'EXPERIENCES';
  location: string;
  city: string;
  rating: string;
  price: string;
  distance: string;
  elevation: string;
  coords: { lat: number; lng: number };
  description: string;
  highlight: string;
  image: string;
  isLive?: boolean;
  sourceLabel?: string;
}

const PLACES_DATA: PlaceItem[] = [
  {
    id: 1,
    name: "Johnson's Cafe & Bar",
    category: "EAT",
    location: "Old Manali, Himachal Pradesh",
    city: "Manali",
    rating: "4.8",
    price: "₹₹",
    distance: "1.2 KM from center",
    elevation: "2,050m",
    coords: { lat: 32.2468, lng: 77.1820 },
    description: "Legendary wood-fired oven pizzas and fresh Himalayan river trout served on garden terraces surrounded by pine woods.",
    highlight: "Famous for wood-fired apple pie and trout meunière.",
    image: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?q=80&w=2874&auto=format&fit=crop"
  },
  {
    id: 2,
    name: "The Himalayan Pine Resort",
    category: "STAYS",
    location: "Hadimba Road, Manali",
    city: "Manali",
    rating: "4.9",
    price: "₹₹₹",
    distance: "2.5 KM from center",
    elevation: "2,180m",
    coords: { lat: 32.2440, lng: 77.1850 },
    description: "Castellated Victorian boutique castle nestled inside apple orchards, featuring antique fireplaces and panoramic glacier views.",
    highlight: "Private stone balconies overlooking Rohtang snow peaks.",
    image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?q=80&w=2940&auto=format&fit=crop"
  },
  {
    id: 3,
    name: "Solang Valley Paragliding",
    category: "EXPERIENCES",
    location: "Solang Valley, Himachal Pradesh",
    city: "Manali",
    rating: "4.9",
    price: "₹₹",
    distance: "14 KM from center",
    elevation: "2,560m",
    coords: { lat: 32.3160, lng: 77.1570 },
    description: "High-altitude tandem thermal soaring above snowy alpine meadows and the Beas river gorge with certified pilots.",
    highlight: "Tandem flights reaching 3,000 meters above sea level.",
    image: "https://images.unsplash.com/photo-1542314831-c6a4d1429df4?q=80&w=2940&auto=format&fit=crop"
  },
  {
    id: 4,
    name: "Fisherman's Wharf Goa",
    category: "EAT",
    location: "Cavelossim, South Goa",
    city: "Goa",
    rating: "4.7",
    price: "₹₹",
    distance: "0.8 KM from beach",
    elevation: "15m",
    coords: { lat: 15.1764, lng: 73.9431 },
    description: "Riverside seafood dining featuring peri-peri crab, Goan prawn curry, and sunset views over the serene Sal river.",
    highlight: "Fresh morning catch prepared with traditional feni glaze.",
    image: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=80&w=2946&auto=format&fit=crop"
  },
  {
    id: 5,
    name: "Ahilya Fort Heritage",
    category: "STAYS",
    location: "Maheshwar, Madhya Pradesh",
    city: "Heritage",
    rating: "4.9",
    price: "₹₹₹₹",
    distance: "Overlooking river",
    elevation: "165m",
    coords: { lat: 22.1763, lng: 75.5861 },
    description: "Over 250 years old riverside fort perched high above the sacred Narmada, featuring royal courtyards and private ghat access.",
    highlight: "Candlelit dinners on the bastion ramparts at dusk.",
    image: "https://images.unsplash.com/photo-1599661046289-e31897846e41?q=80&w=2754&auto=format&fit=crop"
  },
  {
    id: 6,
    name: "Alleppey Luxury Houseboat Cruise",
    category: "EXPERIENCES",
    location: "Vembanad Backwaters, Kerala",
    city: "Kerala",
    rating: "4.9",
    price: "₹₹₹",
    distance: "Punnamada Jetty",
    elevation: "2m",
    coords: { lat: 9.4981, lng: 76.3388 },
    description: "Private wooden kettuvallam cruise through emerald palm corridors with personal chef cooking Karimeen Pollichathu onboard.",
    highlight: "Overnight anchor under starlit backwater lagoons.",
    image: "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?q=80&w=2832&auto=format&fit=crop"
  },
  {
    id: 7,
    name: "Bar Palladio Jaipur",
    category: "EAT",
    location: "Kanota Bagh, Jaipur, Rajasthan",
    city: "Jaipur",
    rating: "4.8",
    price: "₹₹₹",
    distance: "1.5 KM from center",
    elevation: "430m",
    coords: { lat: 26.9015, lng: 75.8207 },
    description: "Opulent electric-blue Italian lounge and dining pavilion situated inside historic palace gardens under wandering peacocks.",
    highlight: "Signature saffron cocktails and handmade gnocchi.",
    image: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?q=80&w=2940&auto=format&fit=crop"
  },
  {
    id: 8,
    name: "Shanti Stupa Sunrise Meditation",
    category: "EXPERIENCES",
    location: "Changshen, Leh, Ladakh",
    city: "Ladakh",
    rating: "4.9",
    price: "Free",
    distance: "3 KM from Leh market",
    elevation: "3,609m",
    coords: { lat: 34.1643, lng: 77.5849 },
    description: "White-domed Buddhist stupa providing 360-degree sunrise panoramas across the snow-capped Zanskar range and Leh valley.",
    highlight: "Monks chanting at dawn with sunrise illumination on Namgyal Tsemo.",
    image: "https://images.unsplash.com/photo-1542332213-9b5a5a3fad35?q=80&w=2940&auto=format&fit=crop"
  }
];

export default function Places() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [activeCity, setActiveCity] = useState('ALL');
  const [savedOnly, setSavedOnly] = useState(() => searchParams.get('saved') === '1');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | number>(1);
  const [rightPaneView, setRightPaneView] = useState<'preview' | 'map' | 'radar'>('preview');
  const [mobileView, setMobileView] = useState<'list' | 'detail'>('list');
  const [copiedLink, setCopiedLink] = useState(false);
  const [livePlaces, setLivePlaces] = useState<PlaceItem[]>([]);
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [discoveredCities, setDiscoveredCities] = useState<string[]>([]);

  useEffect(() => {
    setSavedOnly(searchParams.get('saved') === '1');
    const placeParam = searchParams.get('place');
    if (placeParam) {
      const numId = Number(placeParam);
      setSelectedPlaceId(!Number.isNaN(numId) ? numId : placeParam);
    }
  }, [searchParams]);

  const { isLoaded: isMapLoaded, loadError } = useGoogleMaps();

  // Saved places persistence
  const [savedPlaces, setSavedPlaces] = useState<(string | number)[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('exploreease_saved_places') || '[1, 3]');
    } catch {
      return [1, 3];
    }
  });

  const toggleSavePlace = (placeId: string | number) => {
    setSavedPlaces(prev => {
      const updated = prev.includes(placeId) ? prev.filter(id => id !== placeId) : [...prev, placeId];
      localStorage.setItem('exploreease_saved_places', JSON.stringify(updated));
      return updated;
    });
  };

  const allPlaces: PlaceItem[] = (() => {
    const merged = [...livePlaces, ...PLACES_DATA];
    const seen = new Set<string>();
    return merged.filter((p) => {
      const k = p.name.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  })();

  const handleDiscoverCity = async (cityName: string, forceRefresh = false) => {
    const target = cityName.trim();
    if (!target || target === 'ALL' || isDiscovering) return;
    setIsDiscovering(true);
    try {
      const bundle = await discoverDestinationKnowledge(target, forceRefresh);
      if (bundle.places.length > 0) {
        setLivePlaces((prev) => {
          const combined = [...bundle.places, ...prev];
          const seen = new Set<string>();
          return combined.filter((item) => {
            const key = `${item.city.toLowerCase()}::${item.name.toLowerCase()}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          });
        });
        setDiscoveredCities((prev) =>
          prev.includes(bundle.city) ? prev : [...prev, bundle.city]
        );
        setSelectedPlaceId(bundle.places[0].id);
      }
    } finally {
      setIsDiscovering(false);
    }
  };

  const handleSelectCity = (city: string) => {
    setActiveCity(city);
    if (city !== 'ALL') {
      const countForCity = allPlaces.filter((p) => p.city.toLowerCase() === city.toLowerCase()).length;
      if (countForCity < 3) {
        handleDiscoverCity(city);
      }
    }
  };

  const categories = ['ALL', 'STAYS', 'EAT', 'EXPERIENCES'];
  const cities = Array.from(
    new Set([
      'ALL',
      'Manali',
      'Goa',
      'Jaipur',
      'Kerala',
      'Ladakh',
      'Udaipur',
      'Rishikesh',
      'Coorg',
      'Shimla',
      'Varanasi',
      'Hampi',
      ...discoveredCities,
    ])
  );

  const filteredPlaces = allPlaces.filter(place => {
    const matchesCategory = activeCategory === 'ALL' || place.category === activeCategory;
    const matchesCity =
      activeCity === 'ALL' ||
      place.city.toLowerCase().includes(activeCity.toLowerCase()) ||
      place.location.toLowerCase().includes(activeCity.toLowerCase());
    const matchesSaved = !savedOnly || savedPlaces.includes(place.id);
    const query = searchQuery.trim().toLowerCase();
    const matchesSearch = !query || 
      place.name.toLowerCase().includes(query) || 
      place.location.toLowerCase().includes(query) ||
      place.description.toLowerCase().includes(query) ||
      place.city.toLowerCase().includes(query);
    return matchesCategory && matchesCity && matchesSaved && matchesSearch;
  });

  // Selected place object
  const activePlace = filteredPlaces.find(p => p.id === selectedPlaceId) || filteredPlaces[0] || allPlaces[0];
  const isSaved = savedPlaces.includes(activePlace.id);

  // Live weather for the active place
  const { data: weatherData } = useWeather(activePlace.coords.lat, activePlace.coords.lng);

  // Copy shareable link
  const handleShare = () => {
    navigator.clipboard.writeText(`${window.location.origin}/places?place=${activePlace.id}`);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // Google Maps availability check
  const isGoogleAvailable = typeof window !== 'undefined' && !!(window as any).google?.maps;
  const canRenderGoogleMap = isMapLoaded && !loadError && isGoogleAvailable;

  return (
    <div className="min-h-screen bg-[var(--color-brand-background)] text-[var(--color-brand-charcoal)] font-sans pt-24 pb-20 flex flex-col">
      
      {/* Mobile View Switcher */}
      <div className="lg:hidden sticky top-20 z-30 flex items-center justify-center gap-3 px-6 py-3 border-b border-[var(--color-brand-border)] bg-[var(--color-brand-surface)]/90 backdrop-blur-md">
        <button 
          onClick={() => setMobileView('list')}
          className={`flex items-center gap-2 px-5 py-2 rounded-full text-[10px] font-bold tracking-wider uppercase transition-colors ${
            mobileView === 'list' 
              ? 'bg-[var(--color-brand-charcoal)] text-white' 
              : 'text-[var(--color-brand-charcoal-light)]'
          }`}
        >
          <ListFilter className="w-3.5 h-3.5" /> Places ({filteredPlaces.length})
        </button>
        <button 
          onClick={() => setMobileView('detail')}
          className={`flex items-center gap-2 px-5 py-2 rounded-full text-[10px] font-bold tracking-wider uppercase transition-colors ${
            mobileView === 'detail' 
              ? 'bg-[var(--color-brand-charcoal)] text-white' 
              : 'text-[var(--color-brand-charcoal-light)]'
          }`}
        >
          <Eye className="w-3.5 h-3.5" /> Command Center
        </button>
      </div>

      {/* Main Container */}
      <div className="max-w-[1600px] w-full mx-auto px-4 md:px-8 lg:px-12 flex-1">
        
        <div className="flex flex-col lg:flex-row gap-8 lg:gap-10 items-start">
          
          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
              LEFT PANE: PLACES DIRECTORY
              ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          <div className={`w-full lg:w-7/12 ${mobileView === 'detail' ? 'hidden lg:block' : 'block'}`}>
            
            {/* Header */}
            <div className="mb-8 pt-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="w-2 h-2 rounded-full bg-[var(--color-brand-accent)] animate-pulse"></span>
                <span className="text-[10px] font-bold tracking-[0.25em] uppercase text-[var(--color-brand-accent)]">
                  ExploreEase Directory · {filteredPlaces.length} Destinations
                </span>
              </div>
              <h1 className="text-4xl md:text-5xl font-serif tracking-tight mb-3">
                Places worth<br className="hidden sm:inline" /> the detour.
              </h1>
              <p className="text-[var(--color-brand-charcoal-light)] text-sm md:text-base max-w-xl">
                Discover hand-picked boutique hotels, secluded dining tables, and iconic experiences across India. Select any destination to inspect live telemetry.
              </p>
            </div>

            {/* Controls Bar */}
            <div className="flex flex-col gap-4 mb-8 bg-[var(--color-brand-surface)]/60 p-4 md:p-5 rounded-2xl border border-[var(--color-brand-border)]">
              
              {/* Search Bar + Live Global Discovery */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (searchQuery.trim()) {
                    setActiveCity('ALL');
                    handleDiscoverCity(searchQuery.trim(), true);
                  }
                }}
                className="flex flex-col sm:flex-row gap-2 w-full"
              >
                <div className="relative flex-1">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--color-brand-charcoal-light)] w-4 h-4" />
                  <input 
                    type="text" 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search or enter ANY city (e.g. Shimla, Udaipur, Tokyo, Paris)..." 
                    className="w-full bg-[var(--color-brand-background)] border border-[var(--color-brand-border)] rounded-full text-[var(--color-brand-charcoal)] py-3 pl-11 pr-14 focus:outline-none focus:border-[var(--color-brand-accent)] transition-colors placeholder:text-[var(--color-brand-charcoal-light)] text-xs font-medium"
                  />
                  {searchQuery && (
                    <button 
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-[var(--color-brand-charcoal-light)] hover:text-white"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={isDiscovering || (!searchQuery.trim() && activeCity === 'ALL')}
                  onClick={() => {
                    if (!searchQuery.trim() && activeCity !== 'ALL') {
                      handleDiscoverCity(activeCity, true);
                    }
                  }}
                  className="px-5 py-3 rounded-full bg-[var(--color-brand-accent)] text-white text-[10px] font-bold tracking-[0.15em] uppercase hover:bg-[var(--color-brand-accent-light)] disabled:opacity-40 transition-colors flex items-center justify-center gap-2 shrink-0"
                >
                  {isDiscovering ? (
                    <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Fetching Live...</>
                  ) : (
                    <><Globe className="w-3.5 h-3.5" /> {searchQuery.trim() ? `Discover "${searchQuery.trim()}"` : 'Refresh Live'}</>
                  )}
                </button>
              </form>

              {/* Filters */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                
                {/* Category Filter */}
                <div className="flex gap-1.5 overflow-x-auto pb-1 hide-scrollbar" data-lenis-prevent="true">
                  {categories.map(cat => (
                    <button 
                      key={cat}
                      onClick={() => setActiveCategory(cat)}
                      className={`px-3.5 py-1.5 rounded-full text-[9px] font-bold tracking-[0.15em] uppercase whitespace-nowrap transition-all border ${
                        activeCategory === cat 
                          ? 'bg-[var(--color-brand-charcoal)] text-[var(--color-brand-background)] border-[var(--color-brand-charcoal)] shadow-sm' 
                          : 'bg-[var(--color-brand-background)] text-[var(--color-brand-charcoal-light)] border-[var(--color-brand-border)] hover:border-[var(--color-brand-charcoal-light)]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                  <button
                    onClick={() => setSavedOnly(!savedOnly)}
                    className={`px-3.5 py-1.5 rounded-full text-[9px] font-bold tracking-[0.15em] uppercase whitespace-nowrap transition-all border flex items-center gap-1 ${
                      savedOnly
                        ? 'bg-red-500/20 text-red-300 border-red-500/40'
                        : 'bg-[var(--color-brand-background)] text-[var(--color-brand-charcoal-light)] border-[var(--color-brand-border)] hover:border-red-400/50'
                    }`}
                  >
                    <Heart className={`w-3 h-3 ${savedOnly ? 'fill-current' : ''}`} /> Saved ({savedPlaces.length})
                  </button>
                </div>

                {/* City Filter */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 hide-scrollbar" data-lenis-prevent="true">
                  <span className="text-[9px] font-bold uppercase tracking-widest text-[var(--color-brand-charcoal-light)] shrink-0 mr-1">Region:</span>
                  {cities.map(city => (
                    <button 
                      key={city}
                      onClick={() => handleSelectCity(city)}
                      className={`px-2.5 py-1 rounded-full text-[9px] font-semibold tracking-wider uppercase whitespace-nowrap transition-colors ${
                        activeCity === city 
                          ? 'bg-[var(--color-brand-accent)] text-white' 
                          : 'bg-[var(--color-brand-background)] text-[var(--color-brand-charcoal-light)] hover:text-[var(--color-brand-charcoal)] border border-[var(--color-brand-border)]'
                      }`}
                    >
                      {city}
                    </button>
                  ))}
                  {activeCity !== 'ALL' && (
                    <button
                      type="button"
                      onClick={() => handleDiscoverCity(activeCity, true)}
                      disabled={isDiscovering}
                      className="px-2.5 py-1 rounded-full border border-[var(--color-brand-accent)]/40 text-[9px] font-bold uppercase text-[var(--color-brand-accent)] hover:bg-[var(--color-brand-accent)]/10 flex items-center gap-1 shrink-0"
                      title={`Fetch fresh live places for ${activeCity}`}
                    >
                      <RefreshCw className={`w-2.5 h-2.5 ${isDiscovering ? 'animate-spin' : ''}`} /> Live
                    </button>
                  )}
                </div>

              </div>

            </div>

            {/* List of Places */}
            {filteredPlaces.length === 0 ? (
              <div className="py-20 text-center border border-dashed border-[var(--color-brand-border)] rounded-3xl bg-[var(--color-brand-surface)]/30 px-6">
                <Compass className={`w-10 h-10 text-[var(--color-brand-accent)] mx-auto mb-3 ${isDiscovering ? 'animate-spin' : 'opacity-60'}`} />
                <p className="font-serif text-xl text-[var(--color-brand-charcoal)] mb-2">
                  {isDiscovering ? 'Discovering live attractions, restaurants & stays...' : 'No cached places matched locally'}
                </p>
                <p className="text-xs text-[var(--color-brand-charcoal-light)] mb-5">
                  Fetch real-time landmarks, cafes, and hotels from Wikipedia, OpenStreetMap & Unsplash.
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  {(searchQuery.trim() || activeCity !== 'ALL') && !isDiscovering && (
                    <button
                      type="button"
                      onClick={() => handleDiscoverCity(searchQuery.trim() || activeCity, true)}
                      className="px-5 py-2.5 rounded-full bg-[var(--color-brand-accent)] text-white text-[10px] font-bold tracking-widest uppercase hover:bg-[var(--color-brand-accent-light)] transition-colors flex items-center gap-1.5"
                    >
                      <Globe className="w-3.5 h-3.5" /> Fetch Live for "{searchQuery.trim() || activeCity}"
                    </button>
                  )}
                  <button 
                    onClick={() => { setSearchQuery(''); setActiveCategory('ALL'); setActiveCity('ALL'); setSavedOnly(false); }}
                    className="px-5 py-2.5 rounded-full bg-[var(--color-brand-charcoal)] text-[var(--color-brand-background)] text-[10px] font-bold tracking-widest uppercase hover:bg-[var(--color-brand-accent)] hover:text-white transition-colors"
                  >
                    Reset All Filters
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 pb-12" data-lenis-prevent="true">
                {filteredPlaces.map(place => {
                  const placeIsSaved = savedPlaces.includes(place.id);
                  const isSelected = selectedPlaceId === place.id;
                  
                  return (
                    <div 
                      key={place.id} 
                      onClick={() => {
                        setSelectedPlaceId(place.id);
                        if (window.innerWidth < 1024) {
                          setMobileView('detail');
                        }
                      }}
                      className={`group cursor-pointer border rounded-2xl p-4 md:p-5 transition-all duration-300 relative overflow-hidden flex flex-col sm:flex-row gap-5 ${
                        isSelected 
                          ? 'bg-[var(--color-brand-surface)] border-[var(--color-brand-charcoal)] shadow-lg ring-1 ring-[var(--color-brand-charcoal)]/10 scale-[1.005]' 
                          : 'bg-[var(--color-brand-surface)]/40 hover:bg-[var(--color-brand-surface)] border-[var(--color-brand-border)] hover:border-[var(--color-brand-charcoal-light)]/40'
                      }`}
                    >
                      {/* Active Indicator bar */}
                      {isSelected && (
                        <div className="absolute top-0 left-0 bottom-0 w-1.5 bg-[var(--color-brand-accent)]"></div>
                      )}

                      {/* Image Thumbnail */}
                      <div className="w-full sm:w-48 aspect-[4/3] sm:aspect-square rounded-xl overflow-hidden bg-black/10 shrink-0 relative">
                        <img 
                          src={place.image} 
                          alt={place.name} 
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" 
                          onError={(e) => {
                            e.currentTarget.src = "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?q=80&w=800&auto=format&fit=crop";
                          }}
                        />
                        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-full bg-black/70 backdrop-blur-md text-white text-[8px] font-bold tracking-wider uppercase">
                            {place.category}
                          </span>
                          {place.isLive && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-600/90 backdrop-blur-md text-white text-[8px] font-bold tracking-wider uppercase">
                              LIVE
                            </span>
                          )}
                        </div>
                        <div className="absolute bottom-2.5 right-2.5">
                          <span className="px-2 py-0.5 rounded-full bg-black/70 backdrop-blur-md text-white/90 text-[8px] font-mono">
                            {place.elevation}
                          </span>
                        </div>
                      </div>
                      
                      {/* Details */}
                      <div className="flex-1 flex flex-col justify-between py-0.5">
                        <div>
                          <div className="flex justify-between items-start mb-1.5">
                            <span className="text-[9px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-accent)] flex items-center gap-1.5">
                              <MapPin className="w-3 h-3" /> {place.city} · {place.distance}
                            </span>
                            <button 
                              type="button"
                              onClick={(e) => { e.stopPropagation(); toggleSavePlace(place.id); }}
                              className={`p-1.5 rounded-full transition-colors ${
                                placeIsSaved 
                                  ? 'text-red-500 fill-red-500 bg-red-50' 
                                  : 'text-[var(--color-brand-charcoal-light)] hover:text-red-500 hover:bg-black/5'
                              }`}
                              title={placeIsSaved ? "Saved to Profile" : "Save place"}
                            >
                              <Heart className={`w-4 h-4 ${placeIsSaved ? 'fill-current' : ''}`} />
                            </button>
                          </div>

                          <h3 className="text-xl md:text-2xl font-serif text-[var(--color-brand-charcoal)] mb-1.5 group-hover:text-[var(--color-brand-accent)] transition-colors">
                            {place.name}
                          </h3>
                          <p className="text-xs text-[var(--color-brand-charcoal-light)] line-clamp-2 mb-3 leading-relaxed">
                            {place.description}
                          </p>
                        </div>

                        <div>
                          {/* Tags */}
                          <div className="flex items-center gap-3 text-[10px] font-bold tracking-[0.1em] uppercase text-[var(--color-brand-charcoal-lighter)] mb-4">
                            <span className="flex items-center gap-1 text-[var(--color-brand-charcoal)]">
                              <Star className="w-3.5 h-3.5 fill-current text-amber-500" /> {place.rating}
                            </span>
                            <span className="w-1 h-1 bg-[var(--color-brand-border)] rounded-full"></span>
                            <span className="text-[var(--color-brand-charcoal)]">{place.price}</span>
                            <span className="w-1 h-1 bg-[var(--color-brand-border)] rounded-full"></span>
                            <span className="font-mono text-[9px] text-[var(--color-brand-charcoal-light)]">
                              {place.coords.lat.toFixed(2)}°N, {place.coords.lng.toFixed(2)}°E
                            </span>
                          </div>

                          {/* Quick Actions */}
                          <div className="flex items-center gap-2 pt-2 border-t border-[var(--color-brand-border)]/50">
                            <button 
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedPlaceId(place.id);
                                if (window.innerWidth < 1024) setMobileView('detail');
                              }}
                              className={`px-4 py-2 rounded-full text-[9px] font-bold tracking-[0.1em] uppercase transition-colors flex items-center gap-1.5 ${
                                isSelected 
                                  ? 'bg-[var(--color-brand-charcoal)] text-white' 
                                  : 'border border-[var(--color-brand-border)] text-[var(--color-brand-charcoal)] hover:border-black'
                              }`}
                            >
                              <Eye className="w-3 h-3" /> Inspect Telemetry
                            </button>
                            <button 
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/plan?dest=${encodeURIComponent(place.location)}`);
                              }}
                              className="px-4 py-2 bg-[var(--color-brand-accent)] text-white rounded-full text-[9px] font-bold tracking-[0.1em] uppercase hover:bg-black transition-colors flex items-center gap-1 shadow-sm ml-auto"
                            >
                              <Plus className="w-3 h-3" /> Plan Trip
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

          </div>

          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
              RIGHT PANE: LIVE COMMAND CENTER
              ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          <div 
            className={`w-full lg:w-5/12 lg:sticky lg:top-24 lg:h-[calc(100vh-7.5rem)] rounded-3xl bg-[#0b1013] text-white border border-white/10 shadow-2xl flex flex-col overflow-hidden relative ${
              mobileView === 'list' ? 'hidden lg:flex' : 'flex'
            }`}
          >
            {/* Ambient Background Gradient */}
            <div className="absolute inset-0 bg-gradient-to-b from-[var(--color-brand-accent)]/10 via-transparent to-black pointer-events-none"></div>

            {/* Top Navigation & Status Bar */}
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between shrink-0 bg-black/40 backdrop-blur-md relative z-10">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                </span>
                <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/90">
                  Command Center
                </span>
              </div>

              {/* View Switcher Tabs */}
              <div className="flex items-center gap-1 bg-white/5 p-1 rounded-full border border-white/10">
                <button 
                  onClick={() => setRightPaneView('preview')}
                  className={`px-3 py-1 rounded-full text-[9px] font-bold tracking-wider uppercase transition-all flex items-center gap-1 ${
                    rightPaneView === 'preview' 
                      ? 'bg-[var(--color-brand-accent)] text-white shadow-sm' 
                      : 'text-white/60 hover:text-white'
                  }`}
                >
                  <Eye className="w-3 h-3" /> Spotlight
                </button>
                <button 
                  onClick={() => setRightPaneView('map')}
                  className={`px-3 py-1 rounded-full text-[9px] font-bold tracking-wider uppercase transition-all flex items-center gap-1 ${
                    rightPaneView === 'map' 
                      ? 'bg-[var(--color-brand-accent)] text-white shadow-sm' 
                      : 'text-white/60 hover:text-white'
                  }`}
                >
                  <MapIcon className="w-3 h-3" /> Live Map
                </button>
                <button 
                  onClick={() => setRightPaneView('radar')}
                  className={`px-3 py-1 rounded-full text-[9px] font-bold tracking-wider uppercase transition-all flex items-center gap-1 ${
                    rightPaneView === 'radar' 
                      ? 'bg-[var(--color-brand-accent)] text-white shadow-sm' 
                      : 'text-white/60 hover:text-white'
                  }`}
                >
                  <Compass className="w-3 h-3" /> Radar HUD
                </button>
              </div>
            </div>

            {/* TAB CONTENT */}
            <div className="flex-1 overflow-y-auto relative z-10 hide-scrollbar flex flex-col" data-lenis-prevent="true">
              
              {/* 1. SPOTLIGHT PREVIEW VIEW */}
              {rightPaneView === 'preview' && (
                <div className="p-6 flex flex-col justify-between flex-1 space-y-6">
                  
                  {/* Hero Photo Card */}
                  <div className="relative aspect-[16/10] rounded-2xl overflow-hidden border border-white/10 shadow-lg group">
                    <img 
                      src={activePlace.image} 
                      alt={activePlace.name} 
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"></div>
                    
                    {/* Top Badges */}
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
                      <span className="px-3 py-1 rounded-full bg-black/60 backdrop-blur-md text-[9px] font-bold tracking-widest uppercase border border-white/20 text-[var(--color-brand-accent)]">
                        {activePlace.category} · {activePlace.city}
                      </span>
                      <button 
                        onClick={() => toggleSavePlace(activePlace.id)}
                        className={`p-2 rounded-full backdrop-blur-md border border-white/20 transition-all ${
                          isSaved ? 'bg-red-500/80 text-white' : 'bg-black/60 text-white/80 hover:text-red-400'
                        }`}
                        title={isSaved ? "Saved" : "Save destination"}
                      >
                        <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                      </button>
                    </div>

                    {/* Bottom Info inside hero */}
                    <div className="absolute bottom-3 left-3 right-3">
                      <div className="flex items-center gap-2 text-amber-400 text-xs font-bold mb-1">
                        <Star className="w-3.5 h-3.5 fill-current" />
                        <span>{activePlace.rating} Verified Rating</span>
                        <span className="text-white/40">·</span>
                        <span className="text-white/80">{activePlace.price}</span>
                      </div>
                      <h2 className="text-2xl font-serif text-white tracking-tight">{activePlace.name}</h2>
                    </div>
                  </div>

                  {/* Live Weather Widget for this destination */}
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-4 backdrop-blur-md">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[9px] font-bold tracking-[0.2em] uppercase text-white/50 flex items-center gap-1.5">
                        <Sun className="w-3 h-3 text-amber-400" /> Regional Microclimate
                      </span>
                      {weatherData && (
                        <span className="text-xs font-mono font-bold text-[var(--color-brand-accent)]">
                          {weatherData.temp}°C
                        </span>
                      )}
                    </div>
                    {weatherData ? (
                      <div>
                        <div className="flex items-center gap-2 text-sm text-white font-medium mb-1">
                          {weatherData.condition.toLowerCase().includes('rain') ? (
                            <CloudRain className="w-4 h-4 text-blue-400" />
                          ) : (
                            <Cloud className="w-4 h-4 text-white/70" />
                          )}
                          <span>{weatherData.condition}</span>
                          <span className="text-xs text-white/40 font-mono">({weatherData.rainProbability}% precip)</span>
                        </div>
                        <p className="text-xs text-white/70 italic font-serif">
                          "{weatherData.recommendation}"
                        </p>
                      </div>
                    ) : (
                      <div className="animate-pulse flex items-center gap-2 text-xs text-white/50">
                        <Compass className="w-3.5 h-3.5 animate-spin" /> Fetching live satellite weather...
                      </div>
                    )}
                  </div>

                  {/* GPS & Spatial Telemetry Readout */}
                  <div className="bg-black/50 border border-white/10 rounded-2xl p-4 font-mono">
                    <span className="text-[9px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-accent)] block mb-2">
                      GPS Spatial Coordinates
                    </span>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <span className="text-white/40 text-[10px] block">LATITUDE</span>
                        <span className="text-white font-medium">{activePlace.coords.lat.toFixed(5)}° N</span>
                      </div>
                      <div>
                        <span className="text-white/40 text-[10px] block">LONGITUDE</span>
                        <span className="text-white font-medium">{activePlace.coords.lng.toFixed(5)}° E</span>
                      </div>
                      <div>
                        <span className="text-white/40 text-[10px] block">ELEVATION</span>
                        <span className="text-white font-medium">{activePlace.elevation}</span>
                      </div>
                      <div>
                        <span className="text-white/40 text-[10px] block">PROXIMITY</span>
                        <span className="text-white font-medium">{activePlace.distance}</span>
                      </div>
                    </div>
                  </div>

                  {/* Curated Insider Tip */}
                  <div className="bg-[var(--color-brand-accent)]/10 border border-[var(--color-brand-accent)]/30 rounded-2xl p-4">
                    <div className="flex items-center gap-2 text-[10px] font-bold tracking-[0.15em] uppercase text-[var(--color-brand-accent)] mb-1">
                      <Sparkles className="w-3.5 h-3.5" /> Curators' Highlight
                    </div>
                    <p className="text-xs text-white/80 leading-relaxed font-sans">
                      {activePlace.highlight}
                    </p>
                  </div>

                  {/* Action Buttons */}
                  <div className="space-y-2 pt-2">
                    <button 
                      onClick={() => navigate(`/plan?dest=${encodeURIComponent(activePlace.location)}`)}
                      className="w-full py-3.5 bg-[var(--color-brand-accent)] hover:bg-emerald-600 text-white font-bold text-[10px] tracking-[0.2em] uppercase rounded-full transition-all shadow-lg shadow-[var(--color-brand-accent)]/20 flex items-center justify-center gap-2"
                    >
                      <Navigation className="w-3.5 h-3.5" /> Generate Custom Itinerary Here
                    </button>

                    <div className="flex gap-2">
                      <a 
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(activePlace.name + ' ' + activePlace.location)}`}
                        target="_blank" 
                        rel="noreferrer"
                        className="flex-1 py-2.5 bg-white/5 hover:bg-white/10 text-white/90 border border-white/15 font-semibold text-[9px] tracking-wider uppercase rounded-full transition-colors flex items-center justify-center gap-1.5"
                      >
                        <ExternalLink className="w-3 h-3" /> Open in Maps
                      </a>
                      <button 
                        onClick={handleShare}
                        className="flex-1 py-2.5 bg-white/5 hover:bg-white/10 text-white/90 border border-white/15 font-semibold text-[9px] tracking-wider uppercase rounded-full transition-colors flex items-center justify-center gap-1.5"
                      >
                        {copiedLink ? <Check className="w-3 h-3 text-emerald-400" /> : <Share2 className="w-3 h-3" />}
                        {copiedLink ? "Link Copied!" : "Share Place"}
                      </button>
                    </div>
                  </div>

                </div>
              )}

              {/* 2. INTERACTIVE MAP VIEW */}
              {rightPaneView === 'map' && (
                <div className="w-full h-full min-h-[460px] flex flex-col relative">
                  
                  {/* Map Canvas */}
                  <div className="flex-1 relative w-full h-full min-h-[400px]">
                    {canRenderGoogleMap ? (
                      <MapErrorBoundary fallback={(
                        <iframe
                          title="Interactive OpenStreetMap"
                          width="100%"
                          height="100%"
                          style={{ border: 0, minHeight: '400px' }}
                          src={`https://www.openstreetmap.org/export/embed.html?bbox=${activePlace.coords.lng - 0.04}%2C${activePlace.coords.lat - 0.03}%2C${activePlace.coords.lng + 0.04}%2C${activePlace.coords.lat + 0.03}&layer=mapnik&marker=${activePlace.coords.lat}%2C${activePlace.coords.lng}`}
                          className="w-full h-full filter brightness-[0.85] contrast-[1.1] invert-[0.92] hue-rotate-[180deg]"
                        />
                      )}>
                        <GoogleMap
                          mapContainerClassName="w-full h-full min-h-[400px]"
                          center={activePlace.coords}
                          zoom={13}
                          options={{
                            styles: darkCinematicMapStyle,
                            disableDefaultUI: true,
                            zoomControl: true,
                          }}
                        >
                          {filteredPlaces.map(place => (
                            <Marker 
                              key={place.id}
                              position={place.coords}
                              onClick={() => setSelectedPlaceId(place.id)}
                              icon={{
                                path: "M 0,0 m -7,0 a 7,7 0 1,0 14,0 a 7,7 0 1,0 -14,0",
                                scale: selectedPlaceId === place.id ? 1.4 : 1.0,
                                fillColor: selectedPlaceId === place.id ? '#5e8b70' : '#e6e1d6',
                                fillOpacity: 1,
                                strokeWeight: 2,
                                strokeColor: "#0a0f11",
                              }}
                              label={{
                                text: place.name.split(' ')[0],
                                color: "#ffffff",
                                fontSize: "10px",
                              }}
                            />
                          ))}
                        </GoogleMap>
                      </MapErrorBoundary>
                    ) : (
                      /* High-reliability OpenStreetMap embed styled for cinematic dark theme */
                      <iframe
                        title="Interactive OpenStreetMap"
                        width="100%"
                        height="100%"
                        style={{ border: 0, minHeight: '400px' }}
                        src={`https://www.openstreetmap.org/export/embed.html?bbox=${activePlace.coords.lng - 0.04}%2C${activePlace.coords.lat - 0.03}%2C${activePlace.coords.lng + 0.04}%2C${activePlace.coords.lat + 0.03}&layer=mapnik&marker=${activePlace.coords.lat}%2C${activePlace.coords.lng}`}
                        className="w-full h-full filter brightness-[0.85] contrast-[1.1] invert-[0.92] hue-rotate-[180deg]"
                      />
                    )}

                    {/* Floating Map Overlay Card */}
                    <div className="absolute bottom-4 left-4 right-4 bg-black/80 backdrop-blur-md p-4 rounded-2xl border border-white/15 z-20 shadow-2xl flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-[9px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-accent)] block truncate">
                          {activePlace.city} · {activePlace.distance}
                        </span>
                        <h4 className="text-sm font-serif text-white truncate font-medium">{activePlace.name}</h4>
                        <span className="text-[10px] text-white/50 font-mono">
                          {activePlace.coords.lat.toFixed(4)}°N, {activePlace.coords.lng.toFixed(4)}°E
                        </span>
                      </div>
                      <button 
                        onClick={() => navigate(`/plan?dest=${encodeURIComponent(activePlace.location)}`)}
                        className="px-4 py-2 bg-[var(--color-brand-accent)] hover:bg-emerald-600 text-white font-bold text-[9px] tracking-wider uppercase rounded-full shrink-0 shadow-md transition-colors"
                      >
                        Plan Trip
                      </button>
                    </div>
                  </div>

                </div>
              )}

              {/* 3. RADAR HUD VIEW */}
              {rightPaneView === 'radar' && (
                <div className="w-full h-full min-h-[460px] flex flex-col items-center justify-center p-8 bg-[radial-gradient(ellipse_at_center,#142027,#080d0f)] text-center relative overflow-hidden">
                  
                  {/* Grid Lines */}
                  <div className="absolute inset-0 opacity-15 bg-[linear-gradient(to_right,#5e8b70_1px,transparent_1px),linear-gradient(to_bottom,#5e8b70_1px,transparent_1px)] bg-[size:3rem_3rem]"></div>
                  
                  {/* Animated Radar Rings */}
                  <div className="w-64 h-64 rounded-full border border-[var(--color-brand-accent)]/25 flex items-center justify-center relative animate-pulse mb-6 z-10">
                    {/* Outer distance ring */}
                    <div className="absolute -top-3 text-[8px] font-mono text-[var(--color-brand-accent)]/60">25 KM RANGE</div>
                    <div className="w-48 h-48 rounded-full border border-white/10 flex items-center justify-center relative">
                      <div className="absolute -top-3 text-[8px] font-mono text-white/40">10 KM</div>
                      <div className="w-32 h-32 rounded-full border border-[var(--color-brand-accent)]/40 flex items-center justify-center relative">
                        <div className="absolute -top-3 text-[8px] font-mono text-[var(--color-brand-accent)]/60">5 KM</div>
                        <Compass className="w-10 h-10 text-[var(--color-brand-accent)] animate-spin-slow" />
                      </div>
                    </div>
                  </div>

                  {/* Telemetry Display */}
                  <div className="relative z-20 max-w-sm">
                    <span className="text-[10px] font-bold tracking-[0.25em] uppercase text-[var(--color-brand-accent)] block mb-1">
                      Satellite Radar Lock
                    </span>
                    <h3 className="text-2xl font-serif text-white mb-2">{activePlace.name}</h3>
                    <p className="text-xs text-white/60 font-mono mb-6">
                      LAT {activePlace.coords.lat.toFixed(4)}° N · LNG {activePlace.coords.lng.toFixed(4)}° E · {activePlace.elevation}
                    </p>

                    <div className="flex flex-wrap gap-2 justify-center mb-6">
                      {filteredPlaces.slice(0, 5).map(p => (
                        <button 
                          key={p.id}
                          onClick={() => setSelectedPlaceId(p.id)}
                          className={`px-3 py-1.5 rounded-full text-[9px] font-bold tracking-wider uppercase border transition-all ${
                            selectedPlaceId === p.id 
                              ? 'bg-[var(--color-brand-accent)] text-white border-[var(--color-brand-accent)] shadow-md' 
                              : 'border-white/20 text-white/70 hover:border-white'
                          }`}
                        >
                          {p.name.split(' ')[0]}
                        </button>
                      ))}
                    </div>

                    <button 
                      onClick={() => navigate(`/plan?dest=${encodeURIComponent(activePlace.location)}`)}
                      className="px-6 py-2.5 rounded-full bg-[var(--color-brand-accent)] text-white text-[10px] font-bold tracking-widest uppercase hover:bg-white hover:text-black transition-colors shadow-lg"
                    >
                      Plan Trip to {activePlace.city}
                    </button>
                  </div>

                </div>
              )}

            </div>

            {/* Bottom Quick Destination Thumbnails */}
            <div className="px-5 py-3 border-t border-white/10 bg-black/60 backdrop-blur-md shrink-0 relative z-10 flex items-center gap-3 overflow-x-auto hide-scrollbar" data-lenis-prevent="true">
              <span className="text-[8px] font-bold uppercase tracking-widest text-white/40 shrink-0">QUICK SELECT:</span>
              {filteredPlaces.map(p => (
                <button
                  key={p.id}
                  onClick={() => setSelectedPlaceId(p.id)}
                  className={`flex items-center gap-2 px-2.5 py-1 rounded-full text-[9px] font-semibold tracking-wider uppercase shrink-0 transition-all border ${
                    selectedPlaceId === p.id 
                      ? 'bg-[var(--color-brand-accent)]/30 border-[var(--color-brand-accent)] text-white' 
                      : 'border-white/10 text-white/60 hover:text-white hover:border-white/30'
                  }`}
                >
                  <img src={p.image} alt={p.name} className="w-3.5 h-3.5 rounded-full object-cover" />
                  <span className="truncate max-w-[90px]">{p.name.split(' ')[0]}</span>
                </button>
              ))}
            </div>

          </div>

        </div>

      </div>
    </div>
  );
}
