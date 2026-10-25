import { useQuery } from '@tanstack/react-query';

export interface WeatherContext {
  temp: number;
  condition: string;
  rainProbability: number;
  recommendation: string;
}

const fetchWeather = async (lat: number, lon: number): Promise<WeatherContext> => {
  const apiKey = (import.meta.env.VITE_OPENWEATHER_API_KEY || '').trim();
  
  if (apiKey) {
    try {
      const res = await fetch(
        `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric`
      );
      if (res.ok) {
        const data = await res.json();
        const temp = Math.round(data.main?.temp ?? 22);
        const mainCond = data.weather?.[0]?.main || 'Clear';
        const description = data.weather?.[0]?.description || 'clear sky';
        const humidity = data.main?.humidity ?? 40;
        const rainProbability = data.rain ? 75 : (humidity > 70 ? 40 : 10);
        
        let recommendation = "Great weather for outdoor exploration.";
        const condLower = mainCond.toLowerCase();
        if (condLower.includes('rain') || condLower.includes('drizzle')) {
          recommendation = "Pack a light rain jacket or umbrella for daytime visits.";
        } else if (condLower.includes('cloud')) {
          recommendation = "Comfortable overcast skies, ideal for scenic photography.";
        } else if (condLower.includes('clear')) {
          recommendation = "Sunny skies ahead! Remember sunglasses and sunscreen.";
        } else if (condLower.includes('snow')) {
          recommendation = "Chilly and snowy! Bundle up with warm winter layers.";
        }
        
        return {
          temp,
          condition: mainCond.charAt(0).toUpperCase() + mainCond.slice(1) + ` (${description})`,
          rainProbability,
          recommendation,
        };
      }
    } catch (err) {
      console.warn("OpenWeather API call failed, using graceful fallback:", err);
    }
  }

  // Graceful fallback for demo
  return {
    temp: 22,
    condition: 'Pleasant & Clear',
    rainProbability: 10,
    recommendation: 'Perfect weather for exploring local sights and walking tours.'
  };
};

export const useWeather = (lat: number | undefined, lon: number | undefined) => {
  return useQuery({
    queryKey: ['weather', lat, lon],
    queryFn: () => fetchWeather(lat!, lon!),
    enabled: lat !== undefined && lon !== undefined,
    staleTime: 1000 * 60 * 10,
  });
};

