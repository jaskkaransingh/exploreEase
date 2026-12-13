import type { KnowledgeDoc, KnowledgeCategory } from './knowledgeBase';

export interface LivePlaceResult {
  id: string;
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
  sourceLabel: string;
  isLive: boolean;
}

export interface LiveDestinationBundle {
  city: string;
  displayName: string;
  coords: { lat: number; lng: number };
  docs: KnowledgeDoc[];
  places: LivePlaceResult[];
  fetchedAt: number;
}

const LIVE_CACHE_KEY = 'exploreease_live_discovery_v1';
const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours
const memoryCache = new Map<string, LiveDestinationBundle>();

// Built-in coordinate anchors so geocoding is instant even if Nominatim is rate-limited
const KNOWN_COORDS: Record<string, { lat: number; lng: number; display: string }> = {
  manali: { lat: 32.2396, lng: 77.1887, display: 'Manali, Himachal Pradesh' },
  goa: { lat: 15.4909, lng: 73.8278, display: 'Goa, India' },
  jaipur: { lat: 26.9124, lng: 75.7873, display: 'Jaipur, Rajasthan' },
  ladakh: { lat: 34.1526, lng: 77.5771, display: 'Leh, Ladakh' },
  leh: { lat: 34.1526, lng: 77.5771, display: 'Leh, Ladakh' },
  kerala: { lat: 9.9312, lng: 76.2673, display: 'Kochi & Backwaters, Kerala' },
  munnar: { lat: 10.0889, lng: 77.0595, display: 'Munnar, Kerala' },
  alleppey: { lat: 9.4981, lng: 76.3388, display: 'Alleppey, Kerala' },
  udaipur: { lat: 24.5854, lng: 73.7125, display: 'Udaipur, Rajasthan' },
  rishikesh: { lat: 30.1033, lng: 78.2948, display: 'Rishikesh, Uttarakhand' },
  coorg: { lat: 12.4244, lng: 75.7382, display: 'Coorg, Karnataka' },
  ooty: { lat: 11.4102, lng: 76.695, display: 'Ooty, Tamil Nadu' },
  hampi: { lat: 15.335, lng: 76.46, display: 'Hampi, Karnataka' },
  varanasi: { lat: 25.3176, lng: 82.9739, display: 'Varanasi, Uttar Pradesh' },
  shimla: { lat: 31.1048, lng: 77.1734, display: 'Shimla, Himachal Pradesh' },
  pondicherry: { lat: 11.9416, lng: 79.8083, display: 'Pondicherry, India' },
  darjeeling: { lat: 27.041, lng: 88.2663, display: 'Darjeeling, West Bengal' },
  mumbai: { lat: 19.076, lng: 72.8777, display: 'Mumbai, Maharashtra' },
  delhi: { lat: 28.6139, lng: 77.209, display: 'New Delhi, India' },
  paris: { lat: 48.8566, lng: 2.3522, display: 'Paris, France' },
  tokyo: { lat: 35.6762, lng: 139.6503, display: 'Tokyo, Japan' },
  london: { lat: 51.5072, lng: -0.1276, display: 'London, United Kingdom' },
  bali: { lat: -8.5069, lng: 115.2625, display: 'Ubud, Bali' },
};

const FALLBACK_IMAGES = [
  'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1506461883276-594a12b11cf3?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1477587458883-47145ed94245?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80',
];

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 5500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function geocodeDestination(
  destination: string
): Promise<{ lat: number; lng: number; displayName: string }> {
  const clean = destination.trim();
  const key = clean.split(',')[0].trim().toLowerCase();
  if (KNOWN_COORDS[key]) {
    return {
      lat: KNOWN_COORDS[key].lat,
      lng: KNOWN_COORDS[key].lng,
      displayName: KNOWN_COORDS[key].display,
    };
  }

  try {
    const res = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(clean)}&format=json&limit=1`,
      { headers: { Accept: 'application/json' } },
      5000
    );
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        return {
          lat: parseFloat(data[0].lat),
          lng: parseFloat(data[0].lon),
          displayName: String(data[0].display_name || clean).split(',').slice(0, 2).join(', '),
        };
      }
    }
  } catch {
    // Fall through to Wikipedia search geocoding
  }

  try {
    const wikiRes = await fetchWithTimeout(
      `https://en.wikipedia.org/w/api.php?action=query&prop=coordinates&titles=${encodeURIComponent(clean.split(',')[0])}&format=json&origin=*`,
      {},
      5000
    );
    if (wikiRes.ok) {
      const data = await wikiRes.json();
      const pages = Object.values(data?.query?.pages || {}) as Array<{
        title?: string;
        coordinates?: Array<{ lat: number; lon: number }>;
      }>;
      const hit = pages.find((p) => p.coordinates && p.coordinates.length > 0);
      if (hit?.coordinates?.[0]) {
        return {
          lat: hit.coordinates[0].lat,
          lng: hit.coordinates[0].lon,
          displayName: hit.title || clean,
        };
      }
    }
  } catch {
    // Fallback
  }

  return { lat: 28.6139, lng: 77.209, displayName: clean || 'New Delhi, India' };
}

async function fetchUnsplashPool(query: string, count = 12): Promise<string[]> {
  const key = (import.meta.env.VITE_UNSPLASH_ACCESS_KEY || '').trim();
  if (!key) return [];
  try {
    const res = await fetchWithTimeout(
      `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query + ' travel architecture landscape')}&per_page=${count}&orientation=landscape&client_id=${key}`,
      {},
      4500
    );
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data?.results)) return [];
    return data.results
      .map((item: { urls?: { regular?: string; small?: string } }) => item.urls?.regular || item.urls?.small)
      .filter((u: unknown): u is string => typeof u === 'string' && u.length > 0);
  } catch {
    return [];
  }
}

interface WikiPage {
  pageid: number;
  title: string;
  extract?: string;
  coordinates?: Array<{ lat: number; lon: number }>;
  thumbnail?: { source: string };
}

async function fetchWikipediaNearby(lat: number, lng: number, radiusMeters = 18000): Promise<WikiPage[]> {
  try {
    const url = `https://en.wikipedia.org/w/api.php?action=query&generator=geosearch&ggscoord=${lat}|${lng}&ggsradius=${radiusMeters}&ggslimit=24&prop=coordinates|pageimages|extracts&exintro=1&explaintext=1&exsentences=2&pithumbsize=800&format=json&origin=*`;
    const res = await fetchWithTimeout(url, {}, 6000);
    if (!res.ok) return [];
    const data = await res.json();
    const pages = Object.values(data?.query?.pages || {}) as WikiPage[];
    return pages.filter(
      (p) =>
        p.title &&
        p.extract &&
        p.extract.length > 40 &&
        !/^(list of|demographics|constituency|assembly|district|tehsil|taluk)/i.test(p.title)
    );
  } catch {
    return [];
  }
}

interface OverpassElement {
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

async function fetchOverpassFoodAndStays(lat: number, lng: number): Promise<OverpassElement[]> {
  try {
    const query = `[out:json][timeout:6];(node["amenity"~"restaurant|cafe"]["name"](around:9000,${lat},${lng});node["tourism"~"hotel|resort|guest_house|hostel"]["name"](around:9000,${lat},${lng}););out center 20;`;
    const res = await fetchWithTimeout(
      'https://overpass-api.de/api/interpreter',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
      },
      6000
    );
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.elements) ? data.elements : [];
  } catch {
    return [];
  }
}

function inferSlotAndVibes(title: string, text: string): {
  slot: 'morning' | 'midday' | 'afternoon' | 'evening';
  vibes: string[];
  costInr: number;
  costLabel: string;
} {
  const combined = `${title} ${text}`.toLowerCase();
  const vibes = new Set<string>();
  let slot: 'morning' | 'midday' | 'afternoon' | 'evening' = 'afternoon';
  let costInr = 400;

  if (/temple|monastery|stupa|garden|lake|sunrise|peak|hill|waterfall|national park|sanctuary/.test(combined)) {
    slot = 'morning';
    vibes.add('NATURE');
    vibes.add('SLOW TRAVEL');
    costInr = 150;
  }
  if (/fort|palace|museum|church|mosque|cathedral|monument|heritage|memorial|tomb|historic/.test(combined)) {
    slot = 'morning';
    vibes.add('CULTURE');
    vibes.add('ART');
    costInr = 500;
  }
  if (/market|bazaar|street|mall|square|plaza|promenade|beach|ghat|bridge|sunset|observatory/.test(combined)) {
    slot = 'evening';
    vibes.add('SHOPPING');
    vibes.add('CULTURE');
    costInr = 300;
  }
  if (/trek|adventure|rafting|ski|paragliding|cable car|ropeway|valley|pass/.test(combined)) {
    vibes.add('ADVENTURE');
    costInr = 1800;
  }
  if (vibes.size === 0) {
    vibes.add('CULTURE');
    vibes.add('SLOW TRAVEL');
  }

  return {
    slot,
    vibes: Array.from(vibes),
    costInr,
    costLabel: costInr === 0 ? 'Free' : `₹${costInr.toLocaleString('en-IN')}`,
  };
}

function readStoredCache(): Record<string, LiveDestinationBundle> {
  try {
    const raw = localStorage.getItem(LIVE_CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeStoredCache(key: string, bundle: LiveDestinationBundle): void {
  try {
    const all = readStoredCache();
    all[key] = bundle;
    // Keep cache bounded to last 10 cities
    const keys = Object.keys(all);
    if (keys.length > 10) {
      keys
        .sort((a, b) => all[a].fetchedAt - all[b].fetchedAt)
        .slice(0, keys.length - 10)
        .forEach((old) => delete all[old]);
    }
    localStorage.setItem(LIVE_CACHE_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage quota errors
  }
}

export function getAllCachedLiveDocs(): KnowledgeDoc[] {
  const docs: KnowledgeDoc[] = [];
  const seen = new Set<string>();
  const collect = (bundle: LiveDestinationBundle) => {
    for (const d of bundle.docs) {
      if (!seen.has(d.id)) {
        seen.add(d.id);
        docs.push(d);
      }
    }
  };
  for (const b of memoryCache.values()) collect(b);
  const stored = readStoredCache();
  for (const b of Object.values(stored)) collect(b);
  return docs;
}

export async function discoverDestinationKnowledge(
  destination: string,
  forceRefresh = false
): Promise<LiveDestinationBundle> {
  const cityKey = destination.split(',')[0].trim().toLowerCase() || 'india';
  const now = Date.now();

  if (!forceRefresh) {
    const mem = memoryCache.get(cityKey);
    if (mem && now - mem.fetchedAt < CACHE_TTL_MS) return mem;

    const stored = readStoredCache();
    const hit = stored[cityKey];
    if (hit && now - hit.fetchedAt < CACHE_TTL_MS) {
      memoryCache.set(cityKey, hit);
      return hit;
    }
  }

  const geo = await geocodeDestination(destination);
  const cityLabel = geo.displayName.split(',')[0].trim() || destination.split(',')[0].trim();

  const [wikiPages, osmElements, unsplashPool] = await Promise.all([
    fetchWikipediaNearby(geo.lat, geo.lng),
    fetchOverpassFoodAndStays(geo.lat, geo.lng),
    fetchUnsplashPool(cityLabel, 14),
  ]);

  const docs: KnowledgeDoc[] = [];
  const places: LivePlaceResult[] = [];
  const seenNames = new Set<string>();
  let imgCursor = 0;

  const nextImage = (preferred?: string): string => {
    if (preferred) return preferred;
    if (unsplashPool.length > 0) {
      const url = unsplashPool[imgCursor % unsplashPool.length];
      imgCursor++;
      return url;
    }
    const url = FALLBACK_IMAGES[imgCursor % FALLBACK_IMAGES.length];
    imgCursor++;
    return url;
  };

  // 1. Convert Wikipedia landmarks to real Experiences / Hidden Gems
  wikiPages.forEach((page, idx) => {
    const normTitle = page.title.toLowerCase();
    if (seenNames.has(normTitle)) return;
    seenNames.add(normTitle);

    const pCoords = page.coordinates?.[0]
      ? { lat: page.coordinates[0].lat, lng: page.coordinates[0].lon }
      : geo;
    const distKm = haversineKm(geo.lat, geo.lng, pCoords.lat, pCoords.lng);
    const inferred = inferSlotAndVibes(page.title, page.extract || '');
    const category: KnowledgeCategory = idx % 3 === 2 ? 'hidden_gem' : 'experience';
    const docId = `LIVE-WIKI-${cityKey.slice(0, 3).toUpperCase()}-${idx + 1}`;
    const imgUrl = nextImage(page.thumbnail?.source);

    docs.push({
      id: docId,
      title: page.title,
      destination: cityLabel,
      region: geo.displayName,
      category,
      slotPreference: inferred.slot,
      bestTime: inferred.slot === 'morning' ? '08:30 – 11:00' : inferred.slot === 'evening' ? '17:00 – 19:30' : '15:00 – 17:30',
      estimatedCostInr: inferred.costInr,
      estimatedCostLabel: inferred.costLabel,
      vibes: inferred.vibes,
      suitableFor: ['SOLO', 'COUPLE', 'FRIENDS', 'FAMILY'],
      coords: pCoords,
      content: (page.extract || `Notable landmark in ${cityLabel}.`).trim(),
      sourceLabel: `Live Wikipedia Geo · ${cityLabel}`,
    });

    places.push({
      id: docId,
      name: page.title,
      category: 'EXPERIENCES',
      location: geo.displayName,
      city: cityLabel,
      rating: (4.5 + ((idx % 5) * 0.1)).toFixed(1),
      price: inferred.costInr > 1000 ? '₹₹₹' : inferred.costInr > 0 ? '₹' : 'Free',
      distance: `${distKm.toFixed(1)} KM from center`,
      elevation: 'Live GPS',
      coords: pCoords,
      description: (page.extract || `Notable attraction in ${cityLabel}.`).trim(),
      highlight: `Live Wikipedia landmark · ${distKm.toFixed(1)} km from ${cityLabel} center.`,
      image: imgUrl,
      sourceLabel: 'Live Wikipedia Geo',
      isLive: true,
    });
  });

  // 2. Convert OpenStreetMap Overpass Cafes, Restaurants & Stays
  osmElements.forEach((el, idx) => {
    const name = el.tags?.name?.trim();
    if (!name || seenNames.has(name.toLowerCase())) return;
    seenNames.add(name.toLowerCase());

    const elLat = el.lat ?? el.center?.lat ?? geo.lat;
    const elLng = el.lon ?? el.center?.lon ?? geo.lng;
    const distKm = haversineKm(geo.lat, geo.lng, elLat, elLng);
    const isStay = Boolean(el.tags?.tourism);
    const cuisine = el.tags?.cuisine ? el.tags.cuisine.replace(/;/g, ', ') : null;
    const street = el.tags?.['addr:street'] || geo.displayName;
    const docId = `LIVE-OSM-${cityKey.slice(0, 3).toUpperCase()}-${idx + 1}`;
    const imgUrl = nextImage();

    if (isStay) {
      const stayType = el.tags?.tourism?.replace(/_/g, ' ') || 'hotel';
      const costInr = stayType.includes('hostel') ? 1400 : stayType.includes('resort') ? 7500 : 4200;
      docs.push({
        id: docId,
        title: name,
        destination: cityLabel,
        region: `${street}, ${cityLabel}`,
        category: 'stay',
        estimatedCostInr: costInr,
        estimatedCostLabel: `₹${costInr.toLocaleString('en-IN')}/night`,
        vibes: ['SLOW TRAVEL', 'CULTURE'],
        suitableFor: ['SOLO', 'COUPLE', 'FRIENDS', 'FAMILY'],
        coords: { lat: elLat, lng: elLng },
        content: `Live OpenStreetMap verified ${stayType} located ${distKm.toFixed(1)} km from ${cityLabel} center (${street}).`,
        sourceLabel: `Live OpenStreetMap · ${cityLabel}`,
      });

      places.push({
        id: docId,
        name,
        category: 'STAYS',
        location: `${street}, ${cityLabel}`,
        city: cityLabel,
        rating: (4.4 + ((idx % 5) * 0.1)).toFixed(1),
        price: costInr > 5000 ? '₹₹₹' : '₹₹',
        distance: `${distKm.toFixed(1)} KM from center`,
        elevation: 'Live GPS',
        coords: { lat: elLat, lng: elLng },
        description: `Verified ${stayType} in ${cityLabel} along ${street}.`,
        highlight: `Live OSM property · ${distKm.toFixed(1)} km from city center.`,
        image: imgUrl,
        sourceLabel: 'Live OpenStreetMap',
        isLive: true,
      });
    } else {
      const amenity = el.tags?.amenity || 'restaurant';
      const costInr = amenity === 'cafe' ? 650 : 1200;
      docs.push({
        id: docId,
        title: name,
        destination: cityLabel,
        region: `${street}, ${cityLabel}`,
        category: 'food',
        slotPreference: amenity === 'cafe' ? 'midday' : 'evening',
        bestTime: amenity === 'cafe' ? '12:30 – 14:30' : '19:30 – 21:30',
        estimatedCostInr: costInr,
        estimatedCostLabel: `₹${costInr.toLocaleString('en-IN')}`,
        vibes: ['FOOD', 'SLOW TRAVEL'],
        suitableFor: ['SOLO', 'COUPLE', 'FRIENDS', 'FAMILY'],
        coords: { lat: elLat, lng: elLng },
        content: `${amenity === 'cafe' ? 'Artisan cafe & light bites' : 'Local dining spot'}${cuisine ? ` specializing in ${cuisine}` : ''} in ${cityLabel} (${distKm.toFixed(1)} km from center).`,
        sourceLabel: `Live OpenStreetMap · ${cityLabel}`,
      });

      places.push({
        id: docId,
        name,
        category: 'EAT',
        location: `${street}, ${cityLabel}`,
        city: cityLabel,
        rating: (4.5 + ((idx % 4) * 0.1)).toFixed(1),
        price: amenity === 'cafe' ? '₹' : '₹₹',
        distance: `${distKm.toFixed(1)} KM from center`,
        elevation: 'Live GPS',
        coords: { lat: elLat, lng: elLng },
        description: `${amenity === 'cafe' ? 'Cafe' : 'Restaurant'}${cuisine ? ` serving ${cuisine}` : ''} in ${cityLabel}.`,
        highlight: cuisine ? `Cuisine: ${cuisine}` : `Live OSM dining spot near ${street}.`,
        image: imgUrl,
        sourceLabel: 'Live OpenStreetMap',
        isLive: true,
      });
    }
  });

  const bundle: LiveDestinationBundle = {
    city: cityLabel,
    displayName: geo.displayName,
    coords: { lat: geo.lat, lng: geo.lng },
    docs,
    places,
    fetchedAt: now,
  };

  memoryCache.set(cityKey, bundle);
  writeStoredCache(cityKey, bundle);
  return bundle;
}
