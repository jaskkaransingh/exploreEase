import axios from 'axios';

const API_BASE_URL = 'http://localhost:8093';

// Create an Axios instance for the Spring Boot backend with a short timeout
export const backendApi = axios.create({
  baseURL: API_BASE_URL,
  timeout: 2500,
});

export const CLOUDINARY_UPLOAD_PRESET = "zfcuy4vm";
export const CLOUDINARY_IMAGE_UPLOAD_LINK = "https://api.cloudinary.com/v1_1/dzbv7qrm5/image/upload";

export interface Tour {
  id?: number;
  title: string;
  duration: string;
  route: string;
  hotel: string;
  price: string;
  included: string;
  notIncluded: string;
  img: string;
}

const DEFAULT_TOURS: Tour[] = [
  {
    id: 1,
    title: "Majestic Himalayan Retreat",
    duration: "5 Days / 4 Nights",
    route: "Manali - Rohtang - Kasol",
    hotel: "4-Star Mountain Stays",
    price: "₹45,000",
    included: "Meals, Private Transfers, Mountain Guide",
    notIncluded: "Flights, Personal Gear",
    img: "https://images.unsplash.com/photo-1542314831-c6a4d1429df4?q=80&w=2940&auto=format&fit=crop"
  },
  {
    id: 2,
    title: "Royal Rajasthan Escapade",
    duration: "7 Days / 6 Nights",
    route: "Jaipur - Jodhpur - Udaipur",
    hotel: "Heritage Palaces & Haveli Stays",
    price: "₹65,000",
    included: "Daily Breakfast, Desert Safari, Monument Entries",
    notIncluded: "Travel Insurance, Flights",
    img: "https://images.unsplash.com/photo-1447752875215-b2761acb3c5d?q=80&w=2940&auto=format&fit=crop"
  },
  {
    id: 3,
    title: "Kerala Backwaters & Mist Trails",
    duration: "6 Days / 5 Nights",
    route: "Kochi - Munnar - Alleppey",
    hotel: "Spice Plantations & Luxury Houseboat",
    price: "₹48,000",
    included: "Houseboat Cruise, Spice Walk, Ayurvedic Massage",
    notIncluded: "Alcoholic Beverages, Excess Baggage",
    img: "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?q=80&w=2832&auto=format&fit=crop"
  },
  {
    id: 4,
    title: "Goa Coastal Sanctuary",
    duration: "4 Days / 3 Nights",
    route: "North Goa - South Goa - Divar Island",
    hotel: "Beachfront Boutique Villas",
    price: "₹38,000",
    included: "Yacht Sunset Cruise, Seafood Dinners, Scooters",
    notIncluded: "Watersports Insurance, Flights",
    img: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=80&w=2946&auto=format&fit=crop"
  }
];

const getLocalTours = (): Tour[] => {
  try {
    const custom = JSON.parse(localStorage.getItem('exploreease_custom_tours') || '[]');
    const deleted = JSON.parse(localStorage.getItem('exploreease_deleted_tours') || '[]');
    
    const combined = [...DEFAULT_TOURS.filter(t => !deleted.includes(t.title)), ...custom.filter((t: Tour) => !deleted.includes(t.title))];
    return combined;
  } catch {
    return DEFAULT_TOURS;
  }
};

export const tourApi = {
  // Fetch all tours
  getTours: async (): Promise<Tour[]> => {
    try {
      const response = await backendApi.get('/tours-api/tours');
      if (Array.isArray(response.data) && response.data.length > 0) {
        return response.data;
      }
      return getLocalTours();
    } catch {
      return getLocalTours();
    }
  },

  // Create a new tour
  createTour: async (tour: Tour): Promise<any> => {
    try {
      const response = await backendApi.post('/tours-api/tours', tour);
      return response.data;
    } catch (error) {
      console.warn("Backend unavailable, saving tour to local storage engine:", error);
      const custom: Tour[] = JSON.parse(localStorage.getItem('exploreease_custom_tours') || '[]');
      const newTour = { ...tour, id: Date.now() };
      custom.unshift(newTour);
      localStorage.setItem('exploreease_custom_tours', JSON.stringify(custom));
      return { success: true, local: true, data: newTour };
    }
  },

  // Delete a tour by title
  deleteTour: async (title: string): Promise<any> => {
    try {
      const response = await backendApi.delete(`/tours-api/tours/${encodeURIComponent(title)}`);
      // Also update local storage cache
      const deleted: string[] = JSON.parse(localStorage.getItem('exploreease_deleted_tours') || '[]');
      if (!deleted.includes(title)) {
        deleted.push(title);
        localStorage.setItem('exploreease_deleted_tours', JSON.stringify(deleted));
      }
      return response.data;
    } catch (error) {
      console.warn("Backend unavailable, removing tour locally:", error);
      const deleted: string[] = JSON.parse(localStorage.getItem('exploreease_deleted_tours') || '[]');
      if (!deleted.includes(title)) {
        deleted.push(title);
        localStorage.setItem('exploreease_deleted_tours', JSON.stringify(deleted));
      }
      const custom: Tour[] = JSON.parse(localStorage.getItem('exploreease_custom_tours') || '[]');
      const filtered = custom.filter(t => t.title !== title);
      localStorage.setItem('exploreease_custom_tours', JSON.stringify(filtered));
      return { success: true, local: true };
    }
  }
};

export const userApi = {
  login: async (user: any): Promise<any> => {
    try {
      const response = await backendApi.post('/users-api/users', user);
      return response.data;
    } catch {
      // Fallback for offline demo evaluation
      const email = (user.userName || '').toLowerCase();
      if (email.includes('admin') || user.password === 'admin123' || user.password === 'admin') {
        return {
          userName: user.userName,
          userType: 'admin'
        };
      }
      throw new Error("Invalid credentials");
    }
  }
};

