import type { ConciergeSource, GroundedItineraryItem } from '../services/rag/ragEngine';

export interface TripData {
  id?: string;
  userId: string;
  destination: string;
  startDate?: string;
  endDate?: string;
  who: string;
  budget: string;
  vibes: string[];
  createdAt: string;
  coordinates?: { lat: number; lng: number };
  hotel?: { name: string; location: string; sourceId?: string };
  itinerary?: Record<string, GroundedItineraryItem[]>;
  ragSummary?: {
    mode: 'gemini-rag' | 'local-rag';
    retrievedCount: number;
    advisories: string[];
    sources: ConciergeSource[];
  };
}

const DEFAULT_DEMO_TRIPS: (TripData & { id: string })[] = [
  {
    id: 'demo',
    userId: 'demo-user',
    destination: 'Ladakh, Jammu & Kashmir',
    startDate: '15 Oct',
    endDate: '20 Oct',
    who: 'FRIENDS',
    budget: '₹50K',
    vibes: ['NATURE', 'ADVENTURE', 'SLOW TRAVEL'],
    createdAt: new Date().toISOString(),
    hotel: {
      name: 'The Grand Dragon Ladakh',
      location: 'Old Road Sheynam, Leh, Ladakh',
      sourceId: 'KB-LAD-01',
    },
    ragSummary: {
      mode: 'local-rag',
      retrievedCount: 6,
      advisories: [
        'Ladakh Altitude & Inner Line Permit Protocol: Mandatory 24–48 hours of low-exertion rest in Leh before crossing 4,000m passes. Obtain Inner Line Permits for Nubra and Pangong.',
      ],
      sources: [],
    },
    itinerary: {
      'DAY 01': [
        {
          time: '09:00',
          title: 'Leh Acclimatization & Shanti Stupa',
          description: 'Gradual morning walk up to the pristine white stupa overlooking Leh valley.',
          location: 'Shanti Stupa, Leh',
          estimatedCost: 'Free',
          costInr: 0,
          category: 'experience',
          sourceId: 'KB-LAD-02',
          sourceLabel: 'Field Guide · Leh Landmarks',
          coords: { lat: 34.1643, lng: 77.5849 },
        },
        {
          time: '13:00',
          title: 'Tibetan Kitchen Lunch',
          description: 'Authentic thukpa and momos in the heart of Leh bazaar.',
          location: 'Main Bazaar, Leh',
          estimatedCost: '₹800',
          costInr: 800,
          category: 'food',
          sourceId: 'KB-LAD-03',
          sourceLabel: 'Field Guide · Ladakh Culinary',
          coords: { lat: 34.165, lng: 77.5835 },
        },
        {
          time: '16:00',
          title: 'Leh Palace Exploration',
          description: 'Wander through the historic 17th-century former royal palace.',
          location: 'Namgyal Hill, Leh',
          estimatedCost: '₹300',
          costInr: 300,
          category: 'experience',
          sourceLabel: 'Field Guide · Leh Landmarks',
          coords: { lat: 34.166, lng: 77.5861 },
        },
        {
          time: '19:30',
          title: 'Star Gazing Dinner',
          description: 'Rooftop dining with clear Himalayan night skies.',
          location: 'Bon Appetit, Leh',
          estimatedCost: '₹1,800',
          costInr: 1800,
          category: 'food',
          sourceLabel: 'Field Guide · Ladakh Culinary',
          coords: { lat: 34.1601, lng: 77.5802 },
        },
      ],
      'DAY 02': [
        {
          time: '08:30',
          title: 'Nubra Valley via Khardung La',
          description: "Conquer the world's highest motorable pass heading into Nubra sand dunes.",
          location: 'Khardung La Pass',
          estimatedCost: '₹2,500',
          costInr: 2500,
          category: 'experience',
          sourceId: 'KB-LAD-04',
          sourceLabel: 'Field Guide · High Passes',
          coords: { lat: 34.2787, lng: 77.6047 },
        },
        {
          time: '14:00',
          title: 'Diskit Monastery & Giant Buddha',
          description: 'Visit the oldest and largest Buddhist monastery in Nubra.',
          location: 'Diskit, Nubra',
          estimatedCost: '₹200',
          costInr: 200,
          category: 'experience',
          sourceLabel: 'Field Guide · High Passes',
          coords: { lat: 34.5444, lng: 77.5597 },
        },
        {
          time: '17:00',
          title: 'Hunder Sand Dunes & Camel Safari',
          description: 'Ride double-humped Bactrian camels along white sand dunes against snow peaks.',
          location: 'Hunder Desert',
          estimatedCost: '₹1,200',
          costInr: 1200,
          category: 'hidden_gem',
          sourceId: 'KB-LAD-04',
          sourceLabel: 'Field Guide · High Passes',
          coords: { lat: 34.5851, lng: 77.4697 },
        },
      ],
      'DAY 03': [
        {
          time: '09:00',
          title: 'Pangong Tso Blue Waters',
          description: 'Spectacular high-altitude saltwater lake shifting shades from turquoise to sapphire.',
          location: 'Pangong Lake, Spangmik',
          estimatedCost: '₹3,000',
          costInr: 3000,
          category: 'hidden_gem',
          sourceId: 'KB-LAD-05',
          sourceLabel: 'Field Guide · Ladakh Lakes',
          coords: { lat: 33.7595, lng: 78.6674 },
        },
        {
          time: '14:30',
          title: 'Lakeside Campfire & Kashmiri Kahwa',
          description: 'Unwind by the shoreline sipping warm spiced saffron tea.',
          location: 'Spangmik Eco Resort',
          estimatedCost: '₹600',
          costInr: 600,
          category: 'food',
          sourceId: 'KB-LAD-05',
          sourceLabel: 'Field Guide · Ladakh Lakes',
          coords: { lat: 33.748, lng: 78.651 },
        },
        {
          time: '20:00',
          title: 'Milky Way Photography',
          description: 'High-contrast astro-photography under zero light pollution.',
          location: 'Pangong Shore',
          estimatedCost: 'Free',
          costInr: 0,
          category: 'experience',
          sourceId: 'KB-LAD-05',
          sourceLabel: 'Field Guide · Ladakh Lakes',
          coords: { lat: 33.751, lng: 78.662 },
        },
      ],
    },
  },
  {
    id: 'demo-manali',
    userId: 'demo-user',
    destination: 'Manali, Himachal Pradesh',
    startDate: '12 Sep',
    endDate: '16 Sep',
    who: 'COUPLE',
    budget: '₹35K',
    vibes: ['NATURE', 'ADVENTURE', 'FOOD'],
    createdAt: new Date().toISOString(),
    hotel: {
      name: 'The Himalayan Resort & Spa',
      location: 'Hadimba Road, Manali',
      sourceId: 'KB-MAN-01',
    },
    itinerary: {
      'DAY 01': [
        {
          time: '09:30',
          title: 'Hadimba Devi Temple Morning',
          description: 'Cedar forest walk and ancient pagoda wooden architecture.',
          location: 'Dhungri Forest, Manali',
          estimatedCost: 'Free',
          costInr: 0,
          category: 'experience',
          sourceId: 'KB-MAN-02',
          sourceLabel: 'Field Guide · Manali Heritage',
          coords: { lat: 32.2484, lng: 77.1806 },
        },
        {
          time: '13:00',
          title: "Johnson's Cafe Trout Lunch",
          description: 'Wood-fired dining and local Himachal fresh trout.',
          location: 'Circuit House Rd, Old Manali',
          estimatedCost: '₹1,500',
          costInr: 1500,
          category: 'food',
          sourceId: 'KB-MAN-03',
          sourceLabel: 'Field Guide · Manali Dining',
          coords: { lat: 32.2468, lng: 77.182 },
        },
        {
          time: '16:30',
          title: 'Old Manali Hippie Trail',
          description: 'Artisan bakeries, live acoustic music, and handicraft boutiques.',
          location: 'Old Manali Village',
          estimatedCost: '₹1,000',
          costInr: 1000,
          category: 'experience',
          sourceId: 'KB-MAN-06',
          sourceLabel: 'Field Guide · Old Manali',
          coords: { lat: 32.2571, lng: 77.1755 },
        },
      ],
      'DAY 02': [
        {
          time: '08:00',
          title: 'Solang Valley Paragliding',
          description: 'High adrenaline tandem flight over snow-capped valleys.',
          location: 'Solang Valley',
          estimatedCost: '₹3,500',
          costInr: 3500,
          category: 'experience',
          sourceId: 'KB-MAN-04',
          sourceLabel: 'Field Guide · Himachal Adventure',
          coords: { lat: 32.316, lng: 77.157 },
        },
        {
          time: '13:30',
          title: 'Atal Tunnel & Sissu Waterfall',
          description: 'Drive into Lahaul valley to witness the thunderous Sissu falls.',
          location: 'Sissu, Lahaul',
          estimatedCost: '₹1,200',
          costInr: 1200,
          category: 'hidden_gem',
          sourceId: 'KB-MAN-05',
          sourceLabel: 'Field Guide · Lahaul Excursion',
          coords: { lat: 32.4789, lng: 77.1296 },
        },
      ],
    },
  },
];

const getStoredTrips = (): (TripData & { id: string })[] => {
  try {
    const raw = localStorage.getItem('demo_trips');
    if (!raw) {
      localStorage.setItem('demo_trips', JSON.stringify(DEFAULT_DEMO_TRIPS));
      return DEFAULT_DEMO_TRIPS;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem('demo_trips', JSON.stringify(DEFAULT_DEMO_TRIPS));
      return DEFAULT_DEMO_TRIPS;
    }
    return parsed;
  } catch {
    return DEFAULT_DEMO_TRIPS;
  }
};

export const saveTrip = async (tripData: Omit<TripData, 'createdAt'>): Promise<string> => {
  const id = 'demo-trip-' + Date.now();
  const newTrip: TripData & { id: string } = {
    ...tripData,
    createdAt: new Date().toISOString(),
    id,
  };
  const trips = getStoredTrips();
  trips.push(newTrip);
  localStorage.setItem('demo_trips', JSON.stringify(trips));
  return id;
};

export const updateTrip = async (tripId: string, patch: Partial<TripData>): Promise<TripData & { id: string } | null> => {
  const trips = getStoredTrips();
  const idx = trips.findIndex((t) => t.id === tripId);
  if (idx === -1) return null;
  trips[idx] = { ...trips[idx], ...patch };
  localStorage.setItem('demo_trips', JSON.stringify(trips));
  return trips[idx];
};

export const getUserTrips = async (userId: string): Promise<(TripData & { id: string })[]> => {
  const trips = getStoredTrips();
  return trips.filter((t) => t.userId === userId || userId === 'demo-user').reverse();
};

export const getTripById = async (tripId: string): Promise<(TripData & { id: string }) | null> => {
  const trips = getStoredTrips();
  const trip = trips.find((t) => t.id === tripId);
  if (trip) return trip;

  if (tripId === 'demo') {
    return DEFAULT_DEMO_TRIPS[0];
  }
  return null;
};

export const deleteTrip = async (tripId: string): Promise<boolean> => {
  const trips = getStoredTrips();
  const filtered = trips.filter((t) => t.id !== tripId);
  localStorage.setItem('demo_trips', JSON.stringify(filtered));
  return true;
};
