import { GoogleGenAI, Type } from '@google/genai';
import { retrieveKnowledge } from '../rag/vectorStore';
import { discoverDestinationKnowledge } from '../rag/liveDiscovery';
import {
  generateGroundedItinerary,
  getActiveGeminiKey,
  type ConciergeSource,
  type GroundedItineraryItem,
} from '../rag/ragEngine';

export type ItineraryItem = GroundedItineraryItem;

export interface GeneratedTrip {
  hotel: {
    name: string;
    location: string;
    sourceId?: string;
  };
  coordinates?: { lat: number; lng: number };
  itinerary: Record<string, ItineraryItem[]>;
  ragSummary?: {
    mode: 'gemini-rag' | 'local-rag';
    retrievedCount: number;
    advisories: string[];
    sources: ConciergeSource[];
  };
}

// Gemini responseSchema (OpenAPI 3.0 subset) requires concrete array/object properties — avoid additionalProperties
const tripSchema = {
  type: Type.OBJECT,
  properties: {
    hotel: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING, description: 'Recommended hotel or stay name inside the destination' },
        location: { type: Type.STRING, description: 'Neighborhood and city address' },
      },
      required: ['name', 'location'],
    },
    days: {
      type: Type.ARRAY,
      description: 'Ordered list of itinerary days from DAY 01 to the final day.',
      items: {
        type: Type.OBJECT,
        properties: {
          day: { type: Type.STRING, description: "Exact format 'DAY 01', 'DAY 02', etc." },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                time: { type: Type.STRING, description: "24h start time, e.g. '09:00'" },
                title: { type: Type.STRING, description: 'Specific place, landmark, restaurant, or activity name' },
                description: { type: Type.STRING, description: 'Concise 1-2 sentence insider recommendation' },
                location: { type: Type.STRING, description: 'Exact neighborhood/landmark address within destination' },
                estimatedCost: { type: Type.STRING, description: "INR string like '₹800' or 'Free'" },
                costInr: { type: Type.NUMBER, description: 'Numeric cost in INR (0 if Free)' },
                lat: { type: Type.NUMBER, description: 'Approximate latitude of this stop' },
                lng: { type: Type.NUMBER, description: 'Approximate longitude of this stop' },
                sourceId: { type: Type.STRING, description: 'Optional sourceId from retrieved context if used' },
              },
              required: ['time', 'title', 'description', 'location', 'estimatedCost', 'costInr'],
            },
          },
        },
        required: ['day', 'items'],
      },
    },
  },
  required: ['hotel', 'days'],
};

interface RawGeminiDayResponse {
  hotel: { name: string; location: string };
  days: Array<{
    day: string;
    items: Array<{
      time: string;
      title: string;
      description: string;
      location: string;
      estimatedCost: string;
      costInr?: number;
      lat?: number;
      lng?: number;
      sourceId?: string;
    }>;
  }>;
}

export const generateItinerary = async (
  destination: string,
  days: number,
  who: string,
  budget: string,
  vibes: string[]
): Promise<GeneratedTrip> => {
  const safeDays = Math.min(10, Math.max(1, days || 3));
  const apiKey = getActiveGeminiKey();

  if (!apiKey) {
    return generateGroundedItinerary(destination, safeDays, who, budget, vibes);
  }

  // Enrich vector store with live landmarks, restaurants & hotels first
  const liveBundle = await discoverDestinationKnowledge(destination);

  const retrieved = retrieveKnowledge({
    query: `${destination} ${who} ${budget} ${vibes.join(' ')}`,
    destination: liveBundle.city || destination,
    vibes,
    who,
    budget,
    topK: Math.max(18, safeDays * 4),
    includeUserTrips: false,
  });

  const ai = new GoogleGenAI({ apiKey });
  const retrievedContext = retrieved
    .map(
      (r) =>
        `[${r.doc.id}] (${r.doc.category} · ${r.doc.sourceLabel}) ${r.doc.title} | ${r.doc.region} | Cost: ${r.doc.estimatedCostLabel} | Coords: ${r.doc.coords ? `${r.doc.coords.lat.toFixed(4)},${r.doc.coords.lng.toFixed(4)}` : 'N/A'}\nSummary: ${r.doc.content}`
    )
    .join('\n\n');

  const prompt = `You are an expert travel planner using Retrieval-Augmented Generation (RAG).
Create an accurate, realistic, non-repeating ${safeDays}-day itinerary strictly for "${destination}" (center coords: ${liveBundle.coords.lat.toFixed(4)}, ${liveBundle.coords.lng.toFixed(4)}).
Travelers: ${who || 'Travelers'}.
Total Trip Budget: ${budget || '₹30K'}.
Preferred Vibes: ${vibes.length ? vibes.join(', ') : 'Balanced Culture, Food & Nature'}.

RETRIEVED LOCAL KNOWLEDGE & LIVE PLACES (prioritize these real places and cite their sourceId when used, and supplement with real well-known places in ${destination} so nothing repeats):
${retrievedContext}

STRICT RULES:
1. Generate EXACTLY ${safeDays} days labeled "DAY 01" through "DAY ${String(safeDays).padStart(2, '0')}".
2. Every day must have 3 to 4 geographically logical stops ordered chronologically (e.g. 08:30, 12:30, 15:30, 19:00) including real local meals/cafes and attractions.
3. NEVER repeat the same attraction, cafe, or restaurant across any days.
4. Every place and hotel MUST actually exist in or immediately around ${destination}. Do NOT include places from unrelated cities.
5. Costs must be realistic in INR (₹) and fit within the ${budget || '₹30K'} budget tier.`;

  const modelsToTry = ['gemini-2.5-flash', 'gemini-2.0-flash'];

  for (const modelName of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: tripSchema,
          temperature: 0.6,
        },
      });

      if (!response.text) throw new Error('Empty response from Gemini');

      const raw = JSON.parse(response.text) as RawGeminiDayResponse;
      const itinerary: Record<string, ItineraryItem[]> = {};
      const docById = new Map(retrieved.map((r) => [r.doc.id, r]));
      const seenTitles = new Set<string>();

      (raw.days || []).slice(0, safeDays).forEach((dayObj, idx) => {
        const normalizedDayKey = `DAY ${String(idx + 1).padStart(2, '0')}`;
        const items: ItineraryItem[] = [];

        for (const item of dayObj.items || []) {
          const titleKey = (item.title || '').trim().toLowerCase();
          if (!titleKey || seenTitles.has(titleKey)) continue;
          seenTitles.add(titleKey);

          const matched =
            (item.sourceId && docById.get(item.sourceId)) ||
            retrieved.find((r) => titleKey.includes(r.doc.title.toLowerCase().slice(0, 12)));

          const coords =
            matched?.doc.coords ||
            (typeof item.lat === 'number' && typeof item.lng === 'number' && item.lat !== 0
              ? { lat: item.lat, lng: item.lng }
              : undefined);

          items.push({
            time: item.time || '09:00',
            title: item.title,
            description: item.description,
            location: item.location,
            estimatedCost: item.estimatedCost || '₹500',
            costInr: typeof item.costInr === 'number' ? item.costInr : undefined,
            sourceId: matched?.doc.id || item.sourceId || `GEMINI-${idx + 1}`,
            sourceLabel: matched?.doc.sourceLabel || `Gemini (${modelName}) + RAG`,
            matchPercent: matched?.matchPercent,
            category: matched?.doc.category,
            coords,
          });
        }

        items.sort((a, b) => a.time.localeCompare(b.time));
        itinerary[normalizedDayKey] = items;
      });

      if (Object.keys(itinerary).length === 0) {
        throw new Error('Gemini returned zero days');
      }

      return {
        hotel: raw.hotel,
        coordinates: liveBundle.coords,
        itinerary,
        ragSummary: {
          mode: 'gemini-rag',
          retrievedCount: retrieved.length,
          advisories: retrieved
            .filter((r) => r.doc.category === 'advisory' || r.doc.category === 'logistics')
            .map((r) => `${r.doc.title}: ${r.doc.content}`),
          sources: retrieved.slice(0, 6).map((r) => ({
            id: r.doc.id,
            title: r.doc.title,
            destination: r.doc.destination,
            category: r.doc.category,
            sourceLabel: r.doc.sourceLabel,
            matchPercent: r.matchPercent,
            snippet: r.doc.content,
            estimatedCostLabel: r.doc.estimatedCostLabel,
            coords: r.doc.coords,
            matchedTerms: r.matchedTerms,
          })),
        },
      };
    } catch (error) {
      console.warn(`Gemini model ${modelName} failed:`, error);
    }
  }

  console.error('All Gemini models failed, falling back to local RAG synthesizer.');
  return generateGroundedItinerary(destination, safeDays, who, budget, vibes);
};
