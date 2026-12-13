import { useQuery } from '@tanstack/react-query';

export const getDestinationImageSync = (query: string): string => {
  if (!query) return "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?q=80&w=2940&auto=format&fit=crop";
  const q = query.toLowerCase();

  if (q.includes('manali') || q.includes('himachal')) return "https://images.unsplash.com/photo-1542314831-c6a4d1429df4?q=80&w=2940&auto=format&fit=crop";
  if (q.includes('goa') || q.includes('beach')) return "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=80&w=2946&auto=format&fit=crop";
  if (q.includes('jaipur') || q.includes('rajasthan')) return "https://images.unsplash.com/photo-1447752875215-b2761acb3c5d?q=80&w=2940&auto=format&fit=crop";
  if (q.includes('kerala') || q.includes('munnar')) return "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?q=80&w=2832&auto=format&fit=crop";
  if (q.includes('zurich') || q.includes('alps') || q.includes('swiss')) return "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=800&q=80";
  if (q.includes('bali') || q.includes('ubud')) return "https://images.unsplash.com/photo-1537996194471-e657df975ab4?q=80&w=2838&auto=format&fit=crop";

  const fallbacks = [
    "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?q=80&w=2940&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?q=80&w=2940&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1504150558240-1b48d5334c50?q=80&w=2940&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1488085061387-422e29b40080?q=80&w=2940&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?q=80&w=2940&auto=format&fit=crop",
  ];

  let hash = 0;
  for (let i = 0; i < query.length; i++) {
    hash = query.charCodeAt(i) + ((hash << 5) - hash);
  }
  return fallbacks[Math.abs(hash) % fallbacks.length];
};

const fetchImage = async (query: string): Promise<string> => {
  const key = (import.meta.env.VITE_UNSPLASH_ACCESS_KEY || '').trim();
  if (key) {
    try {
      const res = await fetch(
        `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=1&orientation=landscape&client_id=${key}`
      );
      if (res.ok) {
        const data = await res.json();
        const url = data?.results?.[0]?.urls?.regular;
        if (typeof url === 'string' && url.length > 0) return url;
      }
    } catch {
      // Fallback below
    }
  }
  return getDestinationImageSync(query);
};

export const useDestinationImage = (query: string) => {
  return useQuery({
    queryKey: ['destinationImage', query],
    queryFn: () => fetchImage(query),
    enabled: !!query,
    staleTime: 1000 * 60 * 30,
  });
};
