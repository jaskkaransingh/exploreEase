export interface OutletReview {
  authorName: string;
  authorPhotoUrl?: string;
  rating: number;
  relativeTime: string;
  text: string;
}

export interface OutletPlaceDetails {
  name: string;
  formattedAddress: string;
  rating?: number;
  userRatingsTotal?: number;
  isOpenNow?: boolean;
  weekdayText?: string[];
  photos: string[];
  reviews: OutletReview[];
  googleMapsUrl: string;
  websiteUrl?: string;
  coords?: { lat: number; lng: number };
  source: 'google-places' | 'unsplash-fallback';
}

const detailsCache = new Map<string, OutletPlaceDetails>();

async function fetchUnsplashPhotos(query: string, count = 5): Promise<string[]> {
  const key = (import.meta.env.VITE_UNSPLASH_ACCESS_KEY || '').trim();
  if (!key) return [];
  try {
    const res = await fetch(
      `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=${count}&orientation=landscape&client_id=${key}`
    );
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data?.results)) return [];
    return data.results
      .map((r: { urls?: { regular?: string; small?: string } }) => r.urls?.regular || r.urls?.small)
      .filter((u: unknown): u is string => typeof u === 'string' && u.length > 0);
  } catch {
    return [];
  }
}

async function fetchClassicGooglePlaces(
  query: string,
  biasCoords?: { lat: number; lng: number }
): Promise<OutletPlaceDetails | null> {
  const g = (window as unknown as { google?: typeof google }).google;
  if (!g?.maps?.places?.PlacesService) return null;

  const container = document.createElement('div');
  const service = new g.maps.places.PlacesService(container);

  const searchResult = await new Promise<google.maps.places.PlaceResult | null>((resolve) => {
    const req: google.maps.places.TextSearchRequest = {
      query,
      ...(biasCoords ? { location: new g.maps.LatLng(biasCoords.lat, biasCoords.lng), radius: 25000 } : {}),
    };
    service.textSearch(req, (results, status) => {
      if (status === g.maps.places.PlacesServiceStatus.OK && results && results.length > 0) {
        resolve(results[0]);
      } else {
        resolve(null);
      }
    });
  });

  if (!searchResult?.place_id) return null;

  const detailResult = await new Promise<google.maps.places.PlaceResult | null>((resolve) => {
    service.getDetails(
      {
        placeId: searchResult.place_id!,
        fields: [
          'name',
          'formatted_address',
          'rating',
          'user_ratings_total',
          'reviews',
          'photos',
          'opening_hours',
          'url',
          'website',
          'geometry',
        ],
      },
      (place, status) => {
        if (status === g.maps.places.PlacesServiceStatus.OK && place) {
          resolve(place);
        } else {
          resolve(null);
        }
      }
    );
  });

  const target = detailResult || searchResult;
  const photos = (target.photos || [])
    .slice(0, 6)
    .map((p) => {
      try {
        return p.getUrl({ maxWidth: 960, maxHeight: 640 });
      } catch {
        return '';
      }
    })
    .filter(Boolean);

  const reviews: OutletReview[] = (target.reviews || []).map((r) => ({
    authorName: r.author_name || 'Google Reviewer',
    authorPhotoUrl: r.profile_photo_url,
    rating: r.rating || 5,
    relativeTime: r.relative_time_description || '',
    text: r.text || '',
  }));

  const loc = target.geometry?.location;
  const coords = loc ? { lat: loc.lat(), lng: loc.lng() } : biasCoords;

  return {
    name: target.name || query,
    formattedAddress: target.formatted_address || '',
    rating: target.rating,
    userRatingsTotal: target.user_ratings_total,
    isOpenNow: target.opening_hours?.isOpen?.(),
    weekdayText: target.opening_hours?.weekday_text,
    photos,
    reviews,
    googleMapsUrl:
      target.url ||
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`,
    websiteUrl: target.website,
    coords,
    source: 'google-places',
  };
}

interface NewPlacesPlaceLike {
  displayName?: string;
  formattedAddress?: string;
  rating?: number;
  userRatingCount?: number;
  googleMapsURI?: string;
  websiteURI?: string;
  location?: { lat: () => number; lng: () => number };
  photos?: Array<{ getURI: (opts: { maxWidth: number; maxHeight?: number }) => string }>;
  reviews?: Array<{
    authorAttribution?: { displayName?: string; photoURI?: string };
    rating?: number;
    relativePublishTimeDescription?: string;
    text?: string;
  }>;
  fetchFields: (opts: { fields: string[] }) => Promise<void>;
}

async function fetchNewGooglePlaces(
  query: string,
  biasCoords?: { lat: number; lng: number }
): Promise<OutletPlaceDetails | null> {
  const g = (window as unknown as {
    google?: {
      maps?: {
        places?: {
          Place?: {
            searchByText?: (req: Record<string, unknown>) => Promise<{ places: NewPlacesPlaceLike[] }>;
          };
        };
      };
    };
  }).google;

  const PlaceClass = g?.maps?.places?.Place;
  if (!PlaceClass?.searchByText) return null;

  try {
    const { places } = await PlaceClass.searchByText({
      textQuery: query,
      fields: ['displayName', 'formattedAddress', 'location', 'rating', 'userRatingCount', 'googleMapsURI', 'websiteURI', 'photos', 'reviews'],
      ...(biasCoords
        ? { locationBias: { center: biasCoords, radius: 25000 } }
        : {}),
      maxResultCount: 1,
    });

    if (!places || places.length === 0) return null;
    const place = places[0];

    const photos = (place.photos || [])
      .slice(0, 6)
      .map((p) => {
        try {
          return p.getURI({ maxWidth: 960, maxHeight: 640 });
        } catch {
          return '';
        }
      })
      .filter(Boolean);

    const reviews: OutletReview[] = (place.reviews || []).map((r) => ({
      authorName: r.authorAttribution?.displayName || 'Google Reviewer',
      authorPhotoUrl: r.authorAttribution?.photoURI,
      rating: r.rating || 5,
      relativeTime: r.relativePublishTimeDescription || '',
      text: r.text || '',
    }));

    const coords = place.location
      ? { lat: place.location.lat(), lng: place.location.lng() }
      : biasCoords;

    return {
      name: place.displayName || query,
      formattedAddress: place.formattedAddress || '',
      rating: place.rating,
      userRatingsTotal: place.userRatingCount,
      photos,
      reviews,
      googleMapsUrl:
        place.googleMapsURI ||
        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`,
      websiteUrl: place.websiteURI,
      coords,
      source: 'google-places',
    };
  } catch {
    return null;
  }
}

export async function fetchOutletPlaceDetails(
  title: string,
  location: string,
  destination: string,
  coords?: { lat: number; lng: number }
): Promise<OutletPlaceDetails> {
  const searchQuery = `${title} ${location || destination}`.trim();
  const cacheKey = searchQuery.toLowerCase();
  const cached = detailsCache.get(cacheKey);
  if (cached) return cached;

  let result: OutletPlaceDetails | null = null;

  try {
    result = await fetchClassicGooglePlaces(searchQuery, coords);
    if (!result) {
      result = await fetchNewGooglePlaces(searchQuery, coords);
    }
  } catch {
    result = null;
  }

  // If Google Places succeeded but had zero photos, top up with Unsplash
  if (result) {
    if (result.photos.length === 0) {
      result.photos = await fetchUnsplashPhotos(`${title} ${destination}`, 4);
    }
    detailsCache.set(cacheKey, result);
    return result;
  }

  // Fallback when Places API isn't enabled on the Maps key or offline
  const fallbackPhotos = await fetchUnsplashPhotos(`${title} ${destination}`, 5);
  const fallback: OutletPlaceDetails = {
    name: title,
    formattedAddress: location || destination,
    photos: fallbackPhotos,
    reviews: [],
    googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(searchQuery)}`,
    coords,
    source: 'unsplash-fallback',
  };
  detailsCache.set(cacheKey, fallback);
  return fallback;
}
