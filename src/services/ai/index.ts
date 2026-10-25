import { GoogleGenAI, Type } from '@google/genai';

export interface ItineraryItem {
  time: string;
  title: string;
  description: string;
  location: string;
  estimatedCost: string;
}

export interface GeneratedTrip {
  hotel: {
    name: string;
    location: string;
  };
  itinerary: Record<string, ItineraryItem[]>;
}

// Ensure the schema perfectly matches what we want Gemini to return
const tripSchema = {
  type: Type.OBJECT,
  properties: {
    hotel: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        location: { type: Type.STRING },
      },
      required: ['name', 'location'],
    },
    itinerary: {
      type: Type.OBJECT,
      description: "A dictionary where the key is the day (e.g. 'DAY 01') and the value is an array of activities.",
      additionalProperties: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            time: { type: Type.STRING, description: "Time in 24h format, e.g. '09:00'" },
            title: { type: Type.STRING },
            description: { type: Type.STRING },
            location: { type: Type.STRING },
            estimatedCost: { type: Type.STRING, description: "e.g. '₹500' or 'Free'" },
          },
          required: ['time', 'title', 'description', 'location', 'estimatedCost'],
        },
      },
    },
  },
  required: ['hotel', 'itinerary'],
};

export const generateItinerary = async (
  destination: string,
  days: number,
  who: string,
  budget: string,
  vibes: string[]
): Promise<GeneratedTrip> => {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;

  if (!apiKey || apiKey === 'mock-key' || apiKey === '') {
    console.warn("No valid Gemini API key found. Using smart fallback mock generator.");
    return generateSmartMock(destination, days, who, budget, vibes);
  }

  const ai = new GoogleGenAI({ apiKey });
  
  const prompt = `You are an expert travel planner. Create a ${days}-day itinerary for a trip to ${destination}. 
  The travelers are: ${who}. Their overall budget is: ${budget}. 
  They want a trip focused on: ${vibes.join(", ")}.
  Make sure all locations are within ${destination}. Provide varied activities each day (Adventure, Culture, Food, Nature).
  
  Provide a highly curated, editorial-style itinerary. Return ONLY the JSON object.
  CRITICAL RULE: The keys inside the "itinerary" object MUST exactly match the format "DAY 01", "DAY 02", "DAY 03", etc. Do not use "Day 1" or similar.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: tripSchema,
        temperature: 0.7
      }
    });

    if (!response.text) throw new Error("No text returned from Gemini");
    
    const data = JSON.parse(response.text) as GeneratedTrip;
    return data;
  } catch (error) {
    console.error("Gemini Generation Error:", error);
    return generateSmartMock(destination, days, who, budget, vibes);
  }
};

// Destination-aware and vibe-aware intelligent itinerary generator
function generateSmartMock(
  destination: string, 
  numDays: number, 
  who: string = "FRIENDS", 
  budget: string = "₹30K", 
  vibes: string[] = ["NATURE", "ADVENTURE"]
): GeneratedTrip {
  const city = destination.split(',')[0].trim() || "Destinations";
  const q = destination.toLowerCase();
  const itinerary: Record<string, ItineraryItem[]> = {};

  const budgetTier = budget.includes('10K') || budget.includes('20K') ? 'Boutique Heritage' : 'Taj Royal';
  const vibeTag = vibes.length > 0 ? vibes.slice(0, 2).join(' & ') : 'Scenic';
  let hotelName = `${budgetTier} ${city} ${vibeTag} Retreat`;
  let hotelLocation = `${city} Cultural Quarter (${who} edition · ${budget} budget)`;

  // Custom activity sets based on geography
  let activityPool: ItineraryItem[][] = [];

  if (q.includes('goa') || q.includes('beach')) {
    hotelName = `The Leela Beach Resort & Spa, ${city}`;
    hotelLocation = "Beach Road, South Goa";
    activityPool = [
      [
        { time: "08:30", title: "Sunrise Coast Walk & Yoga", description: "Peaceful morning ocean breeze and meditation along golden sands.", location: "Palolem Beach", estimatedCost: "Free" },
        { time: "12:30", title: "Fresh Catch Seafood Lunch", description: "Grilled butter garlic prawns and coconut fish curry at a rustic beach shack.", location: "Fisherman's Wharf", estimatedCost: "₹1,400" },
        { time: "15:30", title: "Old Goa Portuguese Architecture", description: "Walk through UNESCO world heritage churches and cobblestone lanes of Fontainhas.", location: "Fontainhas Latin Quarter", estimatedCost: "Free" },
        { time: "18:30", title: "Sunset Catamaran Cruise", description: "Breathtaking cruise across Mandovi river with chilled cocktails and music.", location: "Mandovi Marina", estimatedCost: "₹2,200" }
      ],
      [
        { time: "09:00", title: "Water Sports & Jet Skiing", description: "Adrenaline ride across open Arabian Sea waters with trained instructors.", location: "Calangute Watersports Cove", estimatedCost: "₹2,500" },
        { time: "13:30", title: "Organic Spice Farm Tour & Feast", description: "Guided tour through aromatic vanilla, pepper, and cardamom groves followed by Goan thali.", location: "Sahakari Spice Farm", estimatedCost: "₹1,100" },
        { time: "17:00", title: "Chapora Fort Cliff Sunset", description: "Panoramic cliffside views where the river flows into the endless sea.", location: "Chapora Fort", estimatedCost: "Free" },
        { time: "20:30", title: "Night Market & Live Acoustic Bands", description: "Boutique artisan stalls, handmade jewelry, and open-air acoustic indie music.", location: "Arpora Night Market", estimatedCost: "₹1,800" }
      ]
    ];
  } else if (q.includes('manali') || q.includes('himachal') || q.includes('shimla') || q.includes('mountain') || q.includes('ladakh')) {
    hotelName = `The Himalayan Pine & Cedar Sanctuary, ${city}`;
    hotelLocation = `Hadimba Heights, ${city}`;
    activityPool = [
      [
        { time: "08:30", title: "Alpine Cedar Forest Trail", description: "Crisp pine air morning trek through thousand-year-old Deodar groves.", location: "Dhungri Pine Sanctuary", estimatedCost: "Free" },
        { time: "12:30", title: "Local Trout & Woodfired Pizza Lunch", description: "Freshly prepared river trout and apple cider overlooking roaring streams.", location: "Old Manali Riverside Cafe", estimatedCost: "₹1,300" },
        { time: "15:30", title: "Mountain Village Art Walk", description: "Visit traditional stone and timber houses and explore local handloom weavers.", location: "Vashisht Heritage Village", estimatedCost: "₹500" },
        { time: "19:00", title: "Stargazing & Bonfire Dinner", description: "Cozy open-fire barbecue under crystalline Himalayan constellations.", location: "Valley View Terrace", estimatedCost: "₹2,000" }
      ],
      [
        { time: "08:00", title: "Solang Valley Tandem Paragliding", description: "Soar high above snow-capped peaks and glaciers with certified pilots.", location: "Solang Adventure Ridge", estimatedCost: "₹3,500" },
        { time: "13:00", title: "High Altitude Pass Expedition", description: "Scenic alpine pass drive offering 360-degree views of glaciated summits.", location: "Atal Mountain Pass", estimatedCost: "₹1,800" },
        { time: "16:30", title: "Natural Sulphur Thermal Springs", description: "Rejuvenate tired muscles in sacred natural thermal mineral baths.", location: "Vashisht Hot Springs", estimatedCost: "Free" },
        { time: "20:00", title: "Himachali Dham Traditional Dinner", description: "Authentic celebratory feast cooked in copper cauldrons with madra and babru.", location: "Kullu Folk Dining", estimatedCost: "₹1,500" }
      ]
    ];
  } else if (q.includes('kerala') || q.includes('munnar') || q.includes('alleppey') || q.includes('kochi')) {
    hotelName = `Spice Plantation & Backwater Villas, ${city}`;
    hotelLocation = `Emerald Valley, ${city}`;
    activityPool = [
      [
        { time: "08:30", title: "Misty Tea Plantation Walk", description: "Rolling emerald tea carpet hills with morning mist and fresh cardamom aroma.", location: "Kolukkumalai Tea Estate", estimatedCost: "₹400" },
        { time: "13:00", title: "Traditional Kerala Sadhya Lunch", description: "Grand 24-dish vegetarian feast served on fresh banana leaf.", location: "Grand Malabar House", estimatedCost: "₹800" },
        { time: "15:30", title: "Ayurvedic Herbal Therapy", description: "Rejuvenating full-body abhyanga massage with medicinal warm herbal oils.", location: "Kottakkal Arya Vaidya Spa", estimatedCost: "₹2,500" },
        { time: "18:30", title: "Kathakali Classical Theatre & Kalaripayattu", description: "Ancient martial arts performance and classical drama with elaborate makeup.", location: "Kerala Cultural Theatre", estimatedCost: "₹600" }
      ],
      [
        { time: "09:30", title: "Alleppey Houseboat Day Cruise", description: "Glide gently through palm-fringed canals, lotus lakes, and village hamlets.", location: "Vembanad Lake Backwaters", estimatedCost: "₹4,000" },
        { time: "13:30", title: "Karimeen Pollichathu Fisherman Lunch", description: "Pearl spot fish marinated in shallots and red chili, roasted in banana leaf.", location: "Canalside Thattukada", estimatedCost: "₹1,200" },
        { time: "17:00", title: "Chinese Fishing Nets at Sunset", description: "Iconic cantilevered shore nets silhouetted against crimson horizon.", location: "Fort Kochi Promenade", estimatedCost: "Free" }
      ]
    ];
  } else {
    // Universal high-end curated itinerary
    hotelName = `The Heritage ${city} Palace & Luxury Suites`;
    hotelLocation = `${city} City Center`;
    activityPool = [
      [
        { time: "09:00", title: `Historic ${city} Discovery Tour`, description: `Uncover the heritage, famous monuments, and rich stories of ancient ${city}.`, location: `${city} Old Town`, estimatedCost: "₹800" },
        { time: "12:30", title: "Artisan Culinary Experience", description: "Savor chef-curated regional specialty dishes and seasonal delights.", location: "The Royal Dining Room", estimatedCost: "₹1,500" },
        { time: "15:30", title: "Boutique Craft & Spice Market", description: `Shop rare handicrafts, textiles, and local treasures from native artisans of ${city}.`, location: `${city} Central Bazaar`, estimatedCost: "₹2,000" },
        { time: "19:30", title: "Skyline Sunset Dinner", description: "Scenic rooftop dining with curated wine and local delicacies.", location: "Skyline Vista Restaurant", estimatedCost: "₹2,800" }
      ],
      [
        { time: "08:30", title: "Morning Nature Walk & Viewpoint", description: `Panoramic sunrise vistas overlooking the picturesque valleys of ${city}.`, location: `${city} Sunrise Point`, estimatedCost: "Free" },
        { time: "12:00", title: "Street Food Safari", description: "Guided tour through legendary culinary stalls known for secret generational recipes.", location: "Heritage Food Street", estimatedCost: "₹600" },
        { time: "15:00", title: `${city} Royal Fort & Museum`, description: "Step inside magnificent royal courtyards and private art collections.", location: `Grand ${city} Citadel`, estimatedCost: "₹1,000" },
        { time: "20:00", title: "Cultural Music & Dance Evening", description: "Immerse in classical performing arts, folk melodies, and traditional hospitality.", location: "Civic Arts Auditorium", estimatedCost: "₹1,500" }
      ]
    ];
  }

  for (let i = 1; i <= numDays; i++) {
    const dayKey = `DAY ${String(i).padStart(2, '0')}`;
    itinerary[dayKey] = activityPool[(i - 1) % activityPool.length];
  }

  return {
    hotel: {
      name: hotelName,
      location: hotelLocation
    },
    itinerary
  };
}
