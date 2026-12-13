import { GoogleGenAI } from '@google/genai';
import { retrieveKnowledge, parseBudgetValue, type RetrievalResult } from './vectorStore';
import { discoverDestinationKnowledge } from './liveDiscovery';
import type { TripData } from '../../firebase/db';

export interface ConciergeSource {
  id: string;
  title: string;
  destination: string;
  category: string;
  sourceLabel: string;
  matchPercent: number;
  snippet: string;
  estimatedCostLabel: string;
  coords?: { lat: number; lng: number };
  matchedTerms: string[];
}

export interface ConciergeResponse {
  answer: string;
  highlights: string[];
  sources: ConciergeSource[];
  mode: 'gemini-rag' | 'local-rag';
  latencyMs: number;
  suggestedPlan?: {
    destination: string;
    vibes: string[];
    budget: string;
  };
}

export interface GroundedItineraryItem {
  time: string;
  title: string;
  description: string;
  location: string;
  estimatedCost: string;
  costInr?: number;
  category?: string;
  sourceId?: string;
  sourceLabel?: string;
  matchPercent?: number;
  coords?: { lat: number; lng: number };
}

export interface GroundedTripResult {
  hotel: {
    name: string;
    location: string;
    sourceId?: string;
  };
  coordinates?: { lat: number; lng: number };
  itinerary: Record<string, GroundedItineraryItem[]>;
  ragSummary: {
    mode: 'gemini-rag' | 'local-rag';
    retrievedCount: number;
    advisories: string[];
    sources: ConciergeSource[];
  };
}

const GEMINI_KEY_STORAGE = 'exploreease_gemini_api_key';

export function getActiveGeminiKey(): string {
  const envKey = (import.meta.env.VITE_GEMINI_API_KEY || '').trim();
  if (envKey && envKey !== 'mock-key') return envKey;
  try {
    const stored = (localStorage.getItem(GEMINI_KEY_STORAGE) || '').trim();
    if (stored && stored !== 'mock-key') return stored;
  } catch {
    // Ignore storage errors
  }
  return '';
}

export function setRuntimeGeminiKey(key: string): void {
  try {
    const clean = key.trim();
    if (clean) {
      localStorage.setItem(GEMINI_KEY_STORAGE, clean);
    } else {
      localStorage.removeItem(GEMINI_KEY_STORAGE);
    }
  } catch {
    // Ignore storage errors
  }
}

function toConciergeSources(results: RetrievalResult[]): ConciergeSource[] {
  return results.map((r) => ({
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
  }));
}

function detectSuggestedPlan(question: string, results: RetrievalResult[]): ConciergeResponse['suggestedPlan'] {
  const topWithPlace = results.find((r) => r.doc.destination !== 'India General' && r.matchPercent >= 20);
  if (!topWithPlace) return undefined;

  const q = question.toLowerCase();
  const vibes = new Set<string>(topWithPlace.doc.vibes.slice(0, 2));
  if (q.includes('food') || q.includes('eat') || q.includes('cafe')) vibes.add('FOOD');
  if (q.includes('trek') || q.includes('adventure') || q.includes('rafting')) vibes.add('ADVENTURE');
  if (q.includes('slow') || q.includes('quiet') || q.includes('relax')) vibes.add('SLOW TRAVEL');
  if (q.includes('fort') || q.includes('culture') || q.includes('temple')) vibes.add('CULTURE');

  return {
    destination: topWithPlace.doc.destination,
    vibes: Array.from(vibes).slice(0, 3),
    budget: q.includes('budget') || q.includes('cheap') ? '₹20K' : '₹30K',
  };
}

function extractCityHint(question: string): string | null {
  const inMatch = question.match(/(?:in|to|for|about|visit)\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)/);
  if (inMatch?.[1]) return inMatch[1].trim();
  const words = question.replace(/[?!.,]/g, '').split(/\s+/);
  const capitalized = words.filter((w) => w.length > 3 && /^[A-Z][a-z]+$/.test(w));
  return capitalized[capitalized.length - 1] || null;
}

export async function askTravelConcierge(
  question: string,
  activeTrip?: TripData | null
): Promise<ConciergeResponse> {
  const t0 = performance.now();

  // Enrich vector store with live destination data if a destination is active or mentioned
  const cityToDiscover = activeTrip?.destination || extractCityHint(question);
  if (cityToDiscover) {
    try {
      await discoverDestinationKnowledge(cityToDiscover);
    } catch {
      // Non-fatal if offline
    }
  }

  const results = retrieveKnowledge({
    query: question,
    destination: activeTrip?.destination || cityToDiscover || undefined,
    vibes: activeTrip?.vibes,
    who: activeTrip?.who,
    budget: activeTrip?.budget,
    topK: 6,
    includeUserTrips: true,
  });

  const sources = toConciergeSources(results);
  const apiKey = getActiveGeminiKey();

  if (apiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const contextBlock = results
        .map(
          (r, i) =>
            `[${i + 1}] (${r.doc.id} · ${r.doc.sourceLabel} · Match ${r.matchPercent}%)\nTitle: ${r.doc.title}\nDestination: ${r.doc.destination} (${r.doc.region}) | Cost: ${r.doc.estimatedCostLabel}\nDetails: ${r.doc.content}`
        )
        .join('\n\n');

      const tripNote = activeTrip
        ? `\nActive User Trip Context: ${activeTrip.destination}, ${activeTrip.startDate}-${activeTrip.endDate}, ${activeTrip.who}, budget ${activeTrip.budget}.`
        : '';

      const prompt = `You are ExploreEase RAG Travel Concierge. Answer the user's question strictly grounded in the retrieved knowledge chunks below. Cite sources inline using [1], [2], etc. Keep the tone editorial, practical, and concise with bullet highlights and INR cost estimates where relevant.${tripNote}

RETRIEVED KNOWLEDGE:
${contextBlock}

USER QUESTION:
${question}`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: { temperature: 0.4 },
      });

      if (response.text) {
        const latencyMs = Math.round(performance.now() - t0);
        return {
          answer: response.text.trim(),
          highlights: results.slice(0, 3).map((r) => `${r.doc.title} (${r.doc.estimatedCostLabel})`),
          sources,
          mode: 'gemini-rag',
          latencyMs,
          suggestedPlan: detectSuggestedPlan(question, results),
        };
      }
    } catch (err) {
      console.warn('Gemini RAG call failed, falling back to Local RAG synthesizer:', err);
    }
  }

  const topDocs = results.slice(0, 4);
  const lead = topDocs[0];
  const advisories = results.filter((r) => r.doc.category === 'advisory' || r.doc.category === 'logistics');
  const stays = results.filter((r) => r.doc.category === 'stay');
  const experiences = results.filter((r) => r.doc.category !== 'advisory' && r.doc.category !== 'logistics' && r.doc.category !== 'stay');

  const lines: string[] = [];

  if (!lead || lead.matchPercent < 10) {
    lines.push(
      `I searched the ExploreEase Knowledge Vault and live geographic sources for "${question}", and found limited exact records. Try adding custom destination notes in the Knowledge Vault tab or planning a trip directly.`
    );
  } else {
    const destFocus = lead.doc.destination === 'India General' ? 'across your travel query' : `for ${lead.doc.destination}`;
    lines.push(
      `Based on ${results.length} retrieved field-guide & live geographic chunks ${destFocus}:`
    );

    if (experiences.length > 0) {
      lines.push('');
      experiences.slice(0, 3).forEach((r) => {
        const idx = results.indexOf(r) + 1;
        const timing = r.doc.bestTime ? ` · Best at ${r.doc.bestTime}` : '';
        lines.push(
          `• **${r.doc.title}** (${r.doc.estimatedCostLabel}${timing}) [${idx}]: ${r.doc.content}`
        );
      });
    }

    if (stays.length > 0) {
      const stayIdx = results.indexOf(stays[0]) + 1;
      lines.push(
        `\n**Recommended Stay** [${stayIdx}]: ${stays[0].doc.title} in ${stays[0].doc.region} (${stays[0].doc.estimatedCostLabel}).`
      );
    }

    if (advisories.length > 0) {
      const advIdx = results.indexOf(advisories[0]) + 1;
      lines.push(`\n**Field Advisory** [${advIdx}]: ${advisories[0].doc.content}`);
    }
  }

  const latencyMs = Math.max(12, Math.round(performance.now() - t0));

  return {
    answer: lines.join('\n'),
    highlights: topDocs.map((r) => `${r.doc.title} (${r.doc.estimatedCostLabel})`),
    sources,
    mode: 'local-rag',
    latencyMs,
    suggestedPlan: detectSuggestedPlan(question, results),
  };
}

export async function generateGroundedItinerary(
  destination: string,
  days: number,
  who: string,
  budget: string,
  vibes: string[]
): Promise<GroundedTripResult> {
  // 1. Live Discovery: populate real attractions, cafes & hotels for ANY city
  const liveBundle = await discoverDestinationKnowledge(destination);
  const cityLabel = liveBundle.city || destination.split(',')[0].trim() || 'Destination';

  const query = `${destination} ${cityLabel} ${who} ${budget} ${vibes.join(' ')} attractions food stays hidden gems`;
  const retrieved = retrieveKnowledge({
    query,
    destination: cityLabel,
    vibes,
    who,
    budget,
    topK: Math.max(24, days * 5),
    includeUserTrips: false,
  });

  const destToken = cityLabel.toLowerCase();
  const destMatched = retrieved.filter(
    (r) =>
      r.doc.destination.toLowerCase().includes(destToken) ||
      destToken.includes(r.doc.destination.toLowerCase()) ||
      r.doc.region.toLowerCase().includes(destToken)
  );

  const advisories = retrieved
    .filter((r) => r.doc.category === 'advisory' || r.doc.category === 'logistics')
    .map((r) => `${r.doc.title}: ${r.doc.content}`);

  const stayCandidate =
    destMatched.find((r) => r.doc.category === 'stay') ||
    liveBundle.docs.find((d) => d.category === 'stay');

  const numericBudget = parseBudgetValue(budget) || 30000;

  const hotel = stayCandidate
    ? {
        name: 'doc' in stayCandidate ? stayCandidate.doc.title : stayCandidate.title,
        location: 'doc' in stayCandidate ? stayCandidate.doc.region : stayCandidate.region,
        sourceId: 'doc' in stayCandidate ? stayCandidate.doc.id : stayCandidate.id,
      }
    : {
        name: numericBudget <= 20000 ? `Boutique Heritage Homestay, ${cityLabel}` : `The ${cityLabel} Sanctuary & Suites`,
        location: liveBundle.displayName || `${cityLabel} Center`,
      };

  // Combine ranked RAG chunks + remaining live chunks so multi-day trips NEVER repeat items
  const candidatePool: RetrievalResult[] = [];
  const seenTitles = new Set<string>();

  const pushUnique = (item: RetrievalResult) => {
    const key = item.doc.title.trim().toLowerCase();
    if (seenTitles.has(key)) return;
    if (item.doc.category === 'stay' || item.doc.category === 'advisory' || item.doc.category === 'logistics') return;
    seenTitles.add(key);
    candidatePool.push(item);
  };

  destMatched.forEach(pushUnique);
  liveBundle.docs.forEach((doc) =>
    pushUnique({
      doc,
      score: 0.65,
      matchPercent: 72,
      matchedTerms: [cityLabel],
      vectorBreakdown: { lexical: 65, semantic: 70, metadata: 80 },
    })
  );

  const slotConfigs: Array<{
    slot: 'morning' | 'midday' | 'afternoon' | 'evening';
    times: string[];
  }> = [
    { slot: 'morning', times: ['08:30', '09:00', '08:00'] },
    { slot: 'midday', times: ['12:30', '13:00', '12:45'] },
    { slot: 'afternoon', times: ['15:30', '16:00', '15:00'] },
    { slot: 'evening', times: ['18:30', '19:00', '18:00'] },
  ];

  const usedAcrossTrip = new Set<string>();
  const itinerary: Record<string, GroundedItineraryItem[]> = {};

  // Distinct fallback themes so even if an obscure town has < 4*days POIs, nothing ever repeats!
  const adaptiveThemes = [
    { title: `${cityLabel} Old Quarter Architectural Walk`, category: 'experience', cost: 200, time: '09:00', desc: `Self-guided morning stroll through historic streets, local shrines, and morning markets in ${cityLabel}.` },
    { title: `${cityLabel} Regional Thali & Street Tasting`, category: 'food', cost: 700, time: '13:00', desc: `Explore family-run eateries and regional specialties popular with ${cityLabel} locals.` },
    { title: `${cityLabel} Artisan Craft & Textile Lane`, category: 'hidden_gem', cost: 900, time: '16:00', desc: `Discover independent craft workshops, galleries, and souvenir ateliers around ${cityLabel}.` },
    { title: `${cityLabel} Golden Hour Panorama & Chai`, category: 'experience', cost: 350, time: '18:30', desc: `Unwind at an elevated viewpoint or waterfront promenade watching sunset over ${cityLabel}.` },
    { title: `${cityLabel} Botanical & Park Morning Trail`, category: 'experience', cost: 150, time: '08:30', desc: `Fresh morning walk along tree-lined avenues and neighborhood parks in ${cityLabel}.` },
    { title: `${cityLabel} Specialty Coffee & Bookshop Stop`, category: 'food', cost: 600, time: '12:30', desc: `Slow midday break with artisanal coffee, bakery treats, and regional travel reads.` },
    { title: `${cityLabel} Neighborhood Photo Walk`, category: 'hidden_gem', cost: 0, time: '15:30', desc: `Capture candid street life, murals, and hidden courtyards beyond the main tourist strip.` },
    { title: `${cityLabel} Live Acoustic & Dinner Spot`, category: 'food', cost: 1400, time: '19:30', desc: `Evening dining featuring regional comfort dishes in a relaxed ${who.toLowerCase()}-friendly setting.` },
  ];
  let adaptiveCursor = 0;

  for (let d = 1; d <= days; d++) {
    const dayKey = `DAY ${String(d).padStart(2, '0')}`;
    const dayItems: GroundedItineraryItem[] = [];

    for (const cfg of slotConfigs) {
      // Pick best unused chunk matching this time slot (or food for midday)
      let matchIdx = candidatePool.findIndex(
        (r) =>
          !usedAcrossTrip.has(r.doc.title.toLowerCase()) &&
          (r.doc.slotPreference === cfg.slot || (cfg.slot === 'midday' && r.doc.category === 'food'))
      );

      if (matchIdx === -1) {
        matchIdx = candidatePool.findIndex((r) => !usedAcrossTrip.has(r.doc.title.toLowerCase()));
      }

      if (matchIdx !== -1) {
        const picked = candidatePool.splice(matchIdx, 1)[0];
        usedAcrossTrip.add(picked.doc.title.toLowerCase());
        dayItems.push({
          time: picked.doc.bestTime?.split('–')[0].trim() || cfg.times[(d - 1) % cfg.times.length],
          title: picked.doc.title,
          description: picked.doc.content,
          location: picked.doc.region,
          estimatedCost: picked.doc.estimatedCostLabel,
          costInr: picked.doc.estimatedCostInr,
          category: picked.doc.category,
          sourceId: picked.doc.id,
          sourceLabel: picked.doc.sourceLabel,
          matchPercent: picked.matchPercent,
          coords: picked.doc.coords,
        });
      } else if (adaptiveCursor < adaptiveThemes.length) {
        const theme = adaptiveThemes[adaptiveCursor++];
        usedAcrossTrip.add(theme.title.toLowerCase());
        dayItems.push({
          time: theme.time,
          title: theme.title,
          description: theme.desc,
          location: liveBundle.displayName || cityLabel,
          estimatedCost: theme.cost === 0 ? 'Free' : `₹${theme.cost.toLocaleString('en-IN')}`,
          costInr: theme.cost,
          category: theme.category,
          sourceLabel: `Adaptive Day ${d} Synthesis`,
          coords: {
            lat: liveBundle.coords.lat + (adaptiveCursor - 4) * 0.008,
            lng: liveBundle.coords.lng + ((adaptiveCursor % 3) - 1) * 0.009,
          },
        });
      }
    }

    dayItems.sort((a, b) => a.time.localeCompare(b.time));
    itinerary[dayKey] = dayItems;
  }

  return {
    hotel,
    coordinates: liveBundle.coords,
    itinerary,
    ragSummary: {
      mode: 'local-rag',
      retrievedCount: destMatched.length + liveBundle.docs.length,
      advisories,
      sources: toConciergeSources(destMatched.slice(0, 6)),
    },
  };
}

export async function remixTripDayWithRag(
  trip: TripData,
  dayKey: string,
  instruction: string
): Promise<{ updatedItems: GroundedItineraryItem[]; appliedSources: ConciergeSource[] }> {
  // Ensure live discovery is warm for this destination
  const liveBundle = await discoverDestinationKnowledge(trip.destination);

  // Exclude items already used on ALL days so remixing never repeats another day's activity
  const usedTitles = new Set<string>();
  Object.values(trip.itinerary || {}).forEach((items) => {
    items.forEach((i) => usedTitles.add(i.title.trim().toLowerCase()));
  });

  const results = retrieveKnowledge({
    query: `${trip.destination} ${instruction}`,
    destination: trip.destination,
    vibes: trip.vibes,
    who: trip.who,
    budget: trip.budget,
    topK: 18,
    includeUserTrips: false,
  });

  const destToken = trip.destination.split(',')[0].trim().toLowerCase();
  const candidates = results.filter(
    (r) =>
      r.doc.category !== 'stay' &&
      r.doc.category !== 'advisory' &&
      r.doc.category !== 'logistics' &&
      !usedTitles.has(r.doc.title.trim().toLowerCase()) &&
      (r.doc.destination.toLowerCase().includes(destToken) || destToken.includes(r.doc.destination.toLowerCase()))
  );

  // Also check liveBundle directly if vector topK filtered any out
  const pool = [...candidates];
  if (pool.length < 3) {
    liveBundle.docs.forEach((d) => {
      if (
        d.category !== 'stay' &&
        !usedTitles.has(d.title.trim().toLowerCase()) &&
        !pool.some((p) => p.doc.title.toLowerCase() === d.title.toLowerCase())
      ) {
        pool.push({
          doc: d,
          score: 0.6,
          matchPercent: 68,
          matchedTerms: [liveBundle.city],
          vectorBreakdown: { lexical: 60, semantic: 65, metadata: 75 },
        });
      }
    });
  }

  // Fallback to same-destination items not on *this* day if all unique items were exhausted
  const currentDayTitles = new Set((trip.itinerary?.[dayKey] || []).map((i) => i.title.trim().toLowerCase()));
  const finalPool =
    pool.length >= 2
      ? pool
      : results.filter(
          (r) =>
            r.doc.category !== 'stay' &&
            r.doc.category !== 'advisory' &&
            !currentDayTitles.has(r.doc.title.trim().toLowerCase())
        );

  const chosen = finalPool.slice(0, 3);
  const times = ['09:00', '13:15', '17:30'];

  const updatedItems: GroundedItineraryItem[] = chosen.map((r, idx) => ({
    time: r.doc.bestTime?.split('–')[0].trim() || times[idx % times.length],
    title: r.doc.title,
    description: r.doc.content,
    location: r.doc.region,
    estimatedCost: r.doc.estimatedCostLabel,
    costInr: r.doc.estimatedCostInr,
    category: r.doc.category,
    sourceId: r.doc.id,
    sourceLabel: r.doc.sourceLabel,
    matchPercent: r.matchPercent,
    coords: r.doc.coords,
  }));

  updatedItems.sort((a, b) => a.time.localeCompare(b.time));

  return {
    updatedItems,
    appliedSources: toConciergeSources(chosen),
  };
}
