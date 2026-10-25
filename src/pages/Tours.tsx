import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Compass } from 'lucide-react';
import TourCard from '../components/ui/TourCard';
import { tourApi, type Tour } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

const Tours: React.FC = () => {
  const [tours, setTours] = useState<Tour[]>([]);
  const [loading, setLoading] = useState(true);
  const { userType } = useAuth();
  const isAdmin = userType === 'admin';

  const fetchTours = async () => {
    try {
      setLoading(true);
      const data = await tourApi.getTours();
      setTours(data);
    } catch (error) {
      console.error("Failed to load tours:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTours();
  }, []);

  const handleDelete = async (title: string) => {
    if (window.confirm(`Are you sure you want to delete the tour: ${title}?`)) {
      try {
        await tourApi.deleteTour(title);
        setTours(tours.filter(t => t.title !== title));
      } catch (error) {
        alert("Failed to delete tour.");
      }
    }
  };

  return (
    <div className="min-h-screen pt-24 pb-16 px-6 md:px-12 max-w-[1400px] mx-auto w-full">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-16 gap-6">
        <div>
          <span className="text-[10px] font-bold tracking-[0.3em] uppercase text-[var(--color-brand-accent)] block mb-4">
            Curated Journeys
          </span>
          <h1 className="text-4xl md:text-5xl font-serif text-[var(--color-brand-charcoal)]">
            Available Tours
          </h1>
        </div>

        {isAdmin && (
          <Link 
            to="/manage-tours"
            className="flex items-center gap-2 px-6 py-3 rounded-full bg-[var(--color-brand-charcoal)] text-[var(--color-brand-background)] text-[11px] font-bold tracking-[0.15em] uppercase hover:bg-[var(--color-brand-accent)] transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" /> Add Tour
          </Link>
        )}
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-32 opacity-50">
          <Compass className="w-12 h-12 text-[var(--color-brand-charcoal)] animate-spin-slow mb-4" />
          <p className="text-[12px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-charcoal)]">Loading Tours...</p>
        </div>
      ) : tours.length === 0 ? (
        <div className="text-center py-32 bg-[var(--color-brand-surface)]/40 rounded-3xl border border-[var(--color-brand-border)]">
          <p className="text-xl font-serif text-[var(--color-brand-charcoal-light)]">No tours available at the moment.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 md:gap-12">
          {tours.map((tour, index) => (
            <TourCard 
              key={tour.id || index} 
              tour={tour} 
              isAdmin={isAdmin} 
              onDelete={handleDelete} 
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default Tours;
