import { useEffect, useState } from 'react';
import {
  X,
  Star,
  MapPin,
  ExternalLink,
  Globe,
  Clock,
  Loader2,
  Camera,
  MessageSquareQuote,
  Sparkles,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  fetchOutletPlaceDetails,
  type OutletPlaceDetails,
} from '../../services/maps/placeDetails';
import type { GroundedItineraryItem } from '../../services/rag/ragEngine';

interface OutletDetailsModalProps {
  item: GroundedItineraryItem | null;
  destination: string;
  onClose: () => void;
  onAskRag?: (prompt: string) => void;
  onFocusCoords?: (coords: { lat: number; lng: number }) => void;
}

export default function OutletDetailsModal({
  item,
  destination,
  onClose,
  onAskRag,
  onFocusCoords,
}: OutletDetailsModalProps) {
  const [details, setDetails] = useState<OutletPlaceDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);

  useEffect(() => {
    let active = true;
    if (!item) {
      setDetails(null);
      return;
    }

    setLoading(true);
    setActivePhotoIdx(0);

    fetchOutletPlaceDetails(item.title, item.location, destination, item.coords)
      .then((res) => {
        if (!active) return;
        setDetails(res);
        if (res.coords && onFocusCoords) {
          onFocusCoords(res.coords);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item, destination]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && item) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  return (
    <AnimatePresence>
      {item && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 16 }}
            transition={{ duration: 0.25 }}
            className="relative z-10 w-full max-w-3xl max-h-[88vh] bg-[var(--color-brand-background)] border border-[var(--color-brand-border)] rounded-3xl shadow-2xl overflow-hidden flex flex-col"
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-[var(--color-brand-border)] flex items-start justify-between gap-4 bg-[var(--color-brand-surface)]/60 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-accent)]">
                    {item.time} · {item.estimatedCost}
                  </span>
                  {details && (
                    <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[9px] font-mono text-[var(--color-brand-charcoal-light)]">
                      {details.source === 'google-places' ? 'Google Places Live' : 'Photo & Maps Preview'}
                    </span>
                  )}
                </div>
                <h2 className="text-2xl font-serif text-[var(--color-brand-charcoal)] truncate">
                  {details?.name || item.title}
                </h2>
                <p className="text-xs text-[var(--color-brand-charcoal-light)] flex items-center gap-1 mt-0.5 truncate">
                  <MapPin className="w-3 h-3 shrink-0 text-[var(--color-brand-accent)]" />
                  {details?.formattedAddress || item.location}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full bg-[var(--color-brand-surface)] border border-[var(--color-brand-border)] text-[var(--color-brand-charcoal-light)] hover:text-white transition-colors shrink-0"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div
              className="flex-1 overflow-y-auto p-6 space-y-6 hide-scrollbar"
              data-lenis-prevent="true"
            >
              {loading ? (
                <div className="py-16 flex flex-col items-center justify-center gap-3 text-[var(--color-brand-charcoal-light)]">
                  <Loader2 className="w-7 h-7 animate-spin text-[var(--color-brand-accent)]" />
                  <p className="text-xs font-mono tracking-wider uppercase">
                    Fetching Google Photos & Reviews...
                  </p>
                </div>
              ) : (
                <>
                  {/* Photo Gallery */}
                  {details && details.photos.length > 0 ? (
                    <div className="space-y-3">
                      <div className="aspect-[16/9] w-full rounded-2xl overflow-hidden bg-[var(--color-brand-surface)] border border-[var(--color-brand-border)] relative">
                        <img
                          src={details.photos[activePhotoIdx] || details.photos[0]}
                          alt={details.name}
                          onError={(e) => {
                            e.currentTarget.src =
                              'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=900&q=80';
                          }}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-md text-[10px] font-mono text-white flex items-center gap-1.5">
                          <Camera className="w-3 h-3 text-[var(--color-brand-accent)]" />
                          {activePhotoIdx + 1} / {details.photos.length}
                        </div>
                      </div>

                      {details.photos.length > 1 && (
                        <div className="flex gap-2 overflow-x-auto pb-1 hide-scrollbar">
                          {details.photos.map((photoUrl, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setActivePhotoIdx(idx)}
                              className={`w-20 h-14 rounded-xl overflow-hidden shrink-0 border-2 transition-all ${
                                activePhotoIdx === idx
                                  ? 'border-[var(--color-brand-accent)] scale-[1.03]'
                                  : 'border-transparent opacity-60 hover:opacity-100'
                              }`}
                            >
                              <img
                                src={photoUrl}
                                alt={`${details.name} ${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-6 rounded-2xl bg-[var(--color-brand-surface)]/50 border border-[var(--color-brand-border)] text-center text-xs text-[var(--color-brand-charcoal-light)]">
                      No photos returned for this stop.
                    </div>
                  )}

                  {/* Summary, Rating & Quick Links */}
                  <div className="p-4 rounded-2xl bg-[var(--color-brand-surface)]/60 border border-[var(--color-brand-border)] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 flex-wrap">
                        {typeof details?.rating === 'number' && (
                          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold">
                            <Star className="w-3.5 h-3.5 fill-current" />
                            <span>{details.rating.toFixed(1)}</span>
                            {typeof details.userRatingsTotal === 'number' && (
                              <span className="text-[10px] font-normal text-amber-200/80">
                                ({details.userRatingsTotal.toLocaleString()} reviews)
                              </span>
                            )}
                          </div>
                        )}
                        {typeof details?.isOpenNow === 'boolean' && (
                          <span
                            className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              details.isOpenNow
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                : 'bg-red-500/15 text-red-300 border border-red-500/30'
                            }`}
                          >
                            <Clock className="w-3 h-3" />
                            {details.isOpenNow ? 'Open Now' : 'Closed'}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        {details?.websiteUrl && (
                          <a
                            href={details.websiteUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/15 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors"
                          >
                            <Globe className="w-3 h-3" /> Website
                          </a>
                        )}
                        <a
                          href={
                            details?.googleMapsUrl ||
                            `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                              `${item.title} ${item.location}`
                            )}`
                          }
                          target="_blank"
                          rel="noreferrer"
                          className="px-3.5 py-1.5 rounded-full bg-[var(--color-brand-accent)] hover:bg-[var(--color-brand-accent-light)] text-white text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors"
                        >
                          <ExternalLink className="w-3 h-3" /> Google Maps & Reviews
                        </a>
                      </div>
                    </div>

                    <p className="text-xs text-[var(--color-brand-charcoal-light)] leading-relaxed">
                      {item.description}
                    </p>

                    {onAskRag && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onAskRag(
                            `What should I know before visiting ${item.title} in ${destination}? Best time, food/order tips, and budget.`
                          );
                        }}
                        className="text-[10px] font-bold tracking-wider uppercase text-[var(--color-brand-accent)] hover:underline flex items-center gap-1.5 pt-1"
                      >
                        <Sparkles className="w-3 h-3" /> Ask RAG Concierge for insider tips on {item.title}
                      </button>
                    )}
                  </div>

                  {/* Google Reviews */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-[10px] font-bold tracking-[0.25em] uppercase text-[var(--color-brand-charcoal-light)] flex items-center gap-2">
                        <MessageSquareQuote className="w-3.5 h-3.5 text-[var(--color-brand-accent)]" />
                        Google Reviews {details?.reviews.length ? `(${details.reviews.length})` : ''}
                      </h3>
                    </div>

                    {details && details.reviews.length > 0 ? (
                      <div className="space-y-3">
                        {details.reviews.map((rev, idx) => (
                          <div
                            key={idx}
                            className="p-4 rounded-2xl bg-[var(--color-brand-surface)]/40 border border-[var(--color-brand-border)]"
                          >
                            <div className="flex items-center justify-between gap-2 mb-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                {rev.authorPhotoUrl ? (
                                  <img
                                    src={rev.authorPhotoUrl}
                                    alt={rev.authorName}
                                    className="w-7 h-7 rounded-full object-cover shrink-0"
                                  />
                                ) : (
                                  <div className="w-7 h-7 rounded-full bg-[var(--color-brand-accent)]/20 text-[var(--color-brand-accent)] flex items-center justify-center text-xs font-bold shrink-0">
                                    {rev.authorName.charAt(0).toUpperCase()}
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-[var(--color-brand-charcoal)] truncate">
                                    {rev.authorName}
                                  </div>
                                  {rev.relativeTime && (
                                    <div className="text-[10px] text-[var(--color-brand-charcoal-lighter)]">
                                      {rev.relativeTime}
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-0.5 text-amber-400 shrink-0">
                                {Array.from({ length: 5 }).map((_, starIdx) => (
                                  <Star
                                    key={starIdx}
                                    className={`w-3 h-3 ${
                                      starIdx < Math.round(rev.rating)
                                        ? 'fill-current'
                                        : 'opacity-25'
                                    }`}
                                  />
                                ))}
                              </div>
                            </div>
                            <p className="text-xs text-[var(--color-brand-charcoal-light)] leading-relaxed">
                              {rev.text || 'Rated without written comment.'}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-5 rounded-2xl border border-dashed border-[var(--color-brand-border)] text-center space-y-2">
                        <p className="text-xs text-[var(--color-brand-charcoal-light)]">
                          Google Places reviews could not be fetched directly in-browser (ensure <strong>Places API</strong> is enabled on your Google Maps key).
                        </p>
                        <a
                          href={
                            details?.googleMapsUrl ||
                            `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                              `${item.title} ${item.location}`
                            )}`
                          }
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-wider uppercase text-[var(--color-brand-accent)] hover:underline"
                        >
                          Read reviews directly on Google Maps <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
