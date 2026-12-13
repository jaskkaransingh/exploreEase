import { CURATED_KNOWLEDGE_BASE, getUserVaultDocs, type KnowledgeDoc } from './knowledgeBase';
import { getAllCachedLiveDocs } from './liveDiscovery';
import type { TripData } from '../../firebase/db';

export interface RetrievalQueryOptions {
  query: string;
  destination?: string;
  vibes?: string[];
  who?: string;
  budget?: string;
  topK?: number;
  categories?: KnowledgeDoc['category'][];
  includeUserTrips?: boolean;
}

export interface RetrievalResult {
  doc: KnowledgeDoc;
  score: number;
  matchPercent: number;
  matchedTerms: string[];
  vectorBreakdown: {
    lexical: number;
    semantic: number;
    metadata: number;
  };
}

// Domain semantic expansion clusters so conceptual queries match relevant docs without external embedding APIs
const SEMANTIC_CONCEPTS: Record<string, string[]> = {
  mountain: ['alpine', 'himalayan', 'peak', 'snow', 'valley', 'pass', 'ridge', 'trek', 'altitude', 'manali', 'ladakh', 'leh', 'munnar', 'ooty', 'coorg'],
  beach: ['coastal', 'sea', 'ocean', 'shack', 'kayak', 'island', 'sunset', 'sand', 'goa', 'palolem', 'ferry'],
  heritage: ['fort', 'palace', 'temple', 'monastery', 'stupa', 'haveli', 'history', 'royal', 'unesco', 'architecture', 'ruins', 'jaipur', 'udaipur', 'hampi', 'varanasi'],
  food: ['eat', 'cafe', 'dining', 'cuisine', 'seafood', 'trout', 'pizza', 'thali', 'sadhya', 'coffee', 'chai', 'street', 'lunch', 'dinner', 'restaurant'],
  slow: ['quiet', 'peaceful', 'mist', 'sunrise', 'meditation', 'ayurvedic', 'tea', 'walk', 'backwater', 'houseboat', 'morning', 'hidden'],
  adventure: ['paragliding', 'rafting', 'jeep', 'trek', 'cycling', 'pass', 'rapids', '4x4', 'kayaking', 'camel', 'boulder'],
  budget: ['cheap', 'affordable', 'free', 'cost', 'inr', 'price', 'under', 'save', 'hostel', 'homestay', 'benchmark'],
  luxury: ['boutique', 'palace', 'resort', 'spa', 'private', 'yacht', 'heritage', 'sanctuary'],
  safety: ['permit', 'altitude', 'acclimatization', 'monsoon', 'rain', 'weather', 'season', 'winter', 'protocol', 'advisory'],
  couple: ['romantic', 'sunset', 'candlelit', 'boat', 'private', 'terrace', 'boutique'],
  nightlife: ['acoustic', 'market', 'cocktails', 'lounge', 'live', 'music', 'evening'],
  art: ['murals', 'gallery', 'craft', 'pottery', 'textiles', 'architecture', 'studio', 'fresco'],
};

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'for', 'to', 'of', 'in', 'on', 'with', 'at', 'by', 'is', 'are',
  'was', 'were', 'what', 'where', 'when', 'how', 'can', 'i', 'me', 'my', 'you', 'we', 'trip', 'travel',
  'plan', 'best', 'good', 'places', 'visit', 'things', 'do', 'give', 'tell', 'about',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9₹\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t));
}

function expandWithConcepts(tokens: string[]): Map<string, number> {
  const weights = new Map<string, number>();
  for (const token of tokens) {
    weights.set(token, (weights.get(token) || 0) + 1.0);
    for (const [concept, members] of Object.entries(SEMANTIC_CONCEPTS)) {
      if (token === concept || members.includes(token)) {
        weights.set(concept, Math.max(weights.get(concept) || 0, 0.75));
        for (const m of members) {
          if (m !== token) {
            weights.set(m, Math.max(weights.get(m) || 0, 0.35));
          }
        }
      }
    }
  }
  return weights;
}

function charTrigrams(text: string): Set<string> {
  const cleaned = text.toLowerCase().replace(/[^a-z0-9]/g, ' ');
  const grams = new Set<string>();
  for (let i = 0; i <= cleaned.length - 3; i++) {
    grams.add(cleaned.slice(i, i + 3));
  }
  return grams;
}

function trigramSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const g of a) {
    if (b.has(g)) intersection++;
  }
  return intersection / Math.sqrt(a.size * b.size);
}

export function parseBudgetValue(budget?: string): number | null {
  if (!budget) return null;
  const cleaned = budget.toUpperCase().replace(/[₹,\s]/g, '');
  const numMatch = cleaned.match(/(\d+(?:\.\d+)?)/);
  if (!numMatch) return null;
  const num = parseFloat(numMatch[1]);
  if (cleaned.includes('K')) return num * 1000;
  return num;
}

function getSavedTripDocs(): KnowledgeDoc[] {
  try {
    const raw = localStorage.getItem('demo_trips');
    if (!raw) return [];
    const trips = JSON.parse(raw) as (TripData & { id?: string })[];
    if (!Array.isArray(trips)) return [];

    return trips.map((trip, idx) => {
      const daySummaries = trip.itinerary
        ? Object.entries(trip.itinerary)
            .slice(0, 3)
            .map(([day, items]) => `${day}: ${items.map((i) => i.title).join(', ')}`)
            .join(' | ')
        : '';
      return {
        id: `TRIP-${trip.id || idx}`,
        title: `Saved Trip: ${trip.destination}`,
        destination: trip.destination.split(',')[0].trim(),
        region: trip.destination,
        category: 'saved_trip',
        estimatedCostInr: parseBudgetValue(trip.budget) || 30000,
        estimatedCostLabel: trip.budget || 'Custom',
        vibes: trip.vibes || [],
        suitableFor: trip.who ? [trip.who] : ['SOLO'],
        content: `User's saved trip to ${trip.destination} (${trip.startDate || 'Flexible'} – ${trip.endDate || 'Flexible'}) for ${trip.who}, budget ${trip.budget}. Hotel: ${trip.hotel?.name || 'Custom stay'}. ${daySummaries}`,
        sourceLabel: 'Your Saved Trips Memory',
      };
    });
  } catch {
    return [];
  }
}

export function getAllIndexedDocs(includeUserTrips = true): KnowledgeDoc[] {
  const userNotes = getUserVaultDocs();
  const liveDocs = getAllCachedLiveDocs();
  const tripDocs = includeUserTrips ? getSavedTripDocs() : [];
  const merged = [...userNotes, ...CURATED_KNOWLEDGE_BASE, ...liveDocs, ...tripDocs];
  const seen = new Set<string>();
  return merged.filter((doc) => {
    const key = `${doc.id}::${doc.title.toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function retrieveKnowledge(options: RetrievalQueryOptions): RetrievalResult[] {
  const {
    query,
    destination = '',
    vibes = [],
    who = '',
    budget = '',
    topK = 6,
    categories,
    includeUserTrips = true,
  } = options;

  let docs = getAllIndexedDocs(includeUserTrips);
  if (categories && categories.length > 0) {
    docs = docs.filter((d) => categories.includes(d.category));
  }

  const combinedQueryText = [query, destination, ...vibes, who].filter(Boolean).join(' ');
  const queryTokens = tokenize(combinedQueryText);
  const expandedQuery = expandWithConcepts(queryTokens);
  const queryTrigrams = charTrigrams(combinedQueryText);
  const destLower = destination.toLowerCase().trim();
  const numericBudget = parseBudgetValue(budget);

  // Build IDF across corpus
  const docTokensList = docs.map((doc) => {
    const rawText = `${doc.title} ${doc.destination} ${doc.region} ${doc.category} ${doc.vibes.join(' ')} ${doc.content}`;
    return tokenize(rawText);
  });

  const df = new Map<string, number>();
  for (const tokens of docTokensList) {
    const unique = new Set(tokens);
    for (const t of unique) {
      df.set(t, (df.get(t) || 0) + 1);
    }
  }
  const N = Math.max(docs.length, 1);

  const scored: RetrievalResult[] = docs.map((doc, idx) => {
    const docTokens = docTokensList[idx];
    const docTf = new Map<string, number>();
    for (const t of docTokens) {
      docTf.set(t, (docTf.get(t) || 0) + 1);
    }

    // 1. Lexical TF-IDF overlap
    let lexicalRaw = 0;
    const matchedSet = new Set<string>();
    for (const qTok of queryTokens) {
      const tf = docTf.get(qTok) || 0;
      if (tf > 0) {
        const idf = Math.log(1 + N / (1 + (df.get(qTok) || 0)));
        lexicalRaw += (1 + Math.log(tf)) * idf;
        matchedSet.add(qTok);
      }
    }
    const lexicalScore = Math.min(1, lexicalRaw / Math.max(3.5, queryTokens.length * 1.4));

    // 2. Semantic concept + character trigram similarity
    let conceptHits = 0;
    for (const [term, weight] of expandedQuery.entries()) {
      if (docTf.has(term)) {
        conceptHits += weight;
      }
    }
    const conceptNorm = Math.min(1, conceptHits / Math.max(3, expandedQuery.size * 0.45));
    const docTrigrams = charTrigrams(`${doc.title} ${doc.destination} ${doc.content}`);
    const fuzzySim = trigramSimilarity(queryTrigrams, docTrigrams);
    const semanticScore = Math.min(1, conceptNorm * 0.72 + fuzzySim * 0.45);

    // 3. Metadata affinity (destination, vibes, traveler group, budget)
    let metadataScore = 0;
    const docDestLower = doc.destination.toLowerCase();
    const docRegionLower = doc.region.toLowerCase();
    const qLower = combinedQueryText.toLowerCase();

    if (destLower && (destLower.includes(docDestLower) || docDestLower.includes(destLower.split(',')[0].trim()))) {
      metadataScore += 0.55;
      matchedSet.add(doc.destination);
    } else if (qLower.includes(docDestLower) || docRegionLower.split(',').some((part) => part.trim().length > 2 && qLower.includes(part.trim()))) {
      metadataScore += 0.45;
      matchedSet.add(doc.destination);
    } else if (doc.destination === 'India General') {
      metadataScore += 0.12;
    }

    if (vibes.length > 0) {
      const vibeOverlap = vibes.filter((v) => doc.vibes.includes(v.toUpperCase())).length;
      metadataScore += Math.min(0.25, vibeOverlap * 0.12);
    }

    if (who && doc.suitableFor.includes(who.toUpperCase())) {
      metadataScore += 0.12;
    }

    if (numericBudget !== null && doc.estimatedCostInr > 0) {
      // Softly penalize luxury stays if user picked low budget
      if (numericBudget <= 15000 && doc.estimatedCostInr > 5000) {
        metadataScore -= 0.18;
      } else if (doc.estimatedCostInr <= numericBudget * 0.25) {
        metadataScore += 0.08;
      }
    }

    if (doc.isUserAdded) {
      // Give slight boost to user's own uploaded knowledge vault notes when relevant
      if (lexicalScore > 0.08 || semanticScore > 0.15) {
        metadataScore += 0.12;
      }
    }

    const clampedMeta = Math.max(0, Math.min(1, metadataScore));
    const finalScore = Math.min(
      0.99,
      lexicalScore * 0.42 + semanticScore * 0.30 + clampedMeta * 0.28
    );

    return {
      doc,
      score: finalScore,
      matchPercent: Math.round(finalScore * 100),
      matchedTerms: Array.from(matchedSet).slice(0, 5),
      vectorBreakdown: {
        lexical: Math.round(lexicalScore * 100),
        semantic: Math.round(semanticScore * 100),
        metadata: Math.round(clampedMeta * 100),
      },
    };
  });

  // Sort by relevance score, then apply lightweight MMR diversity so one category doesn't crowd everything
  scored.sort((a, b) => b.score - a.score);

  const selected: RetrievalResult[] = [];
  const remaining = [...scored];

  while (selected.length < topK && remaining.length > 0) {
    let bestIdx = 0;
    let bestMmr = -Infinity;

    for (let i = 0; i < Math.min(remaining.length, 15); i++) {
      const cand = remaining[i];
      let maxRedundancy = 0;
      for (const chosen of selected) {
        const sameDest = cand.doc.destination === chosen.doc.destination ? 0.15 : 0;
        const sameCat = cand.doc.category === chosen.doc.category ? 0.12 : 0;
        maxRedundancy = Math.max(maxRedundancy, sameDest + sameCat);
      }
      const mmrScore = cand.score - 0.22 * maxRedundancy;
      if (mmrScore > bestMmr) {
        bestMmr = mmrScore;
        bestIdx = i;
      }
    }

    const [picked] = remaining.splice(bestIdx, 1);
    if (picked.score > 0.05 || selected.length < 3) {
      selected.push(picked);
    } else {
      break;
    }
  }

  return selected;
}
