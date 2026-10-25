import { useJsApiLoader } from '@react-google-maps/api';

// A constant array to prevent re-renders according to react-google-maps docs
const LIBRARIES: ("places" | "drawing" | "geometry" | "visualization")[] = ['places'];

export const useGoogleMaps = () => {
  const { isLoaded, loadError } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '',
    libraries: LIBRARIES
  });

  return { isLoaded, loadError };
};
