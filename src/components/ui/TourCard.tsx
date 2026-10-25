import React from 'react';
import { Trash2, MapPin, Clock, Check, X, Hotel, CreditCard, Mail } from 'lucide-react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import type { Tour } from '../../services/api';

interface TourCardProps {
  tour: Tour;
  isAdmin: boolean;
  onDelete?: (title: string) => void;
}

const TourCard: React.FC<TourCardProps> = ({ tour, isAdmin, onDelete }) => {
  const navigate = useNavigate();

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      whileHover={{ y: -5 }}
      className="group flex flex-col md:flex-row bg-[var(--color-brand-surface)]/60 backdrop-blur-md rounded-3xl overflow-hidden border border-[var(--color-brand-border)] hover:border-[var(--color-brand-charcoal)]/20 transition-all duration-300 shadow-sm hover:shadow-xl"
    >
      {/* Image Section */}
      <div className="w-full md:w-2/5 h-64 md:h-auto overflow-hidden relative">
        <img 
          src={tour.img} 
          alt={tour.title} 
          onError={(e) => { e.currentTarget.src = "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=800&q=80" }}
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent md:hidden" />
      </div>

      {/* Content Section */}
      <div className="w-full md:w-3/5 p-6 md:p-8 flex flex-col justify-between relative">
        {isAdmin && onDelete && (
          <button 
            onClick={() => tour.title && onDelete(tour.title)}
            className="absolute top-6 right-6 p-2 rounded-full bg-red-50 text-red-500 hover:bg-red-500 hover:text-white transition-colors z-10"
            title="Delete Tour"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}

        <div className="flex-1">
          <h3 className="text-2xl md:text-3xl font-serif text-[var(--color-brand-charcoal)] mb-6 pr-8">
            {tour.title}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
            <div className="flex items-start gap-3">
              <Clock className="w-4 h-4 text-[var(--color-brand-accent)] mt-0.5 shrink-0" />
              <div>
                <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-charcoal-light)] block">Duration</span>
                <span className="text-sm font-medium text-[var(--color-brand-charcoal)]">{tour.duration}</span>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[var(--color-brand-accent)] mt-0.5 shrink-0" />
              <div>
                <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-charcoal-light)] block">Route</span>
                <span className="text-sm font-medium text-[var(--color-brand-charcoal)]">{tour.route}</span>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Hotel className="w-4 h-4 text-[var(--color-brand-accent)] mt-0.5 shrink-0" />
              <div>
                <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-charcoal-light)] block">Hotel</span>
                <span className="text-sm font-medium text-[var(--color-brand-charcoal)]">{tour.hotel}</span>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <CreditCard className="w-4 h-4 text-[var(--color-brand-accent)] mt-0.5 shrink-0" />
              <div>
                <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-charcoal-light)] block">Price</span>
                <span className="text-sm font-bold text-[var(--color-brand-charcoal)]">{tour.price}</span>
              </div>
            </div>
          </div>

          <div className="space-y-3 mb-8 bg-[var(--color-brand-background)]/50 p-4 rounded-xl">
            <div className="flex items-start gap-3">
              <Check className="w-4 h-4 text-green-600 mt-0.5 shrink-0" />
              <div>
                <span className="text-xs font-bold uppercase text-[var(--color-brand-charcoal-light)] block mb-0.5">Included</span>
                <span className="text-sm text-[var(--color-brand-charcoal)]">{tour.included}</span>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <X className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
              <div>
                <span className="text-xs font-bold uppercase text-[var(--color-brand-charcoal-light)] block mb-0.5">Not Included</span>
                <span className="text-sm text-[var(--color-brand-charcoal)]">{tour.notIncluded}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4 mt-auto pt-4 border-t border-[var(--color-brand-border)]">
          <button 
            onClick={() => navigate(`/plan?dest=${encodeURIComponent(tour.route || tour.title)}`)}
            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-full bg-[var(--color-brand-charcoal)] text-[var(--color-brand-background)] text-[11px] font-bold tracking-[0.15em] uppercase hover:bg-[var(--color-brand-accent)] transition-colors"
          >
            <Mail className="w-4 h-4" /> Book Now
          </button>
        </div>
      </div>
    </motion.div>
  );
};

export default TourCard;
