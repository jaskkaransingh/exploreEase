import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { X, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import TravelConcierge from './TravelConcierge';
import type { TripData } from '../../firebase/db';

interface ConciergeDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeTrip?: TripData | null;
  initialPrompt?: string;
}

export default function ConciergeDrawer({
  isOpen,
  onClose,
  activeTrip,
  initialPrompt,
}: ConciergeDrawerProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 260 }}
            className="relative z-10 w-full max-w-xl h-full bg-[var(--color-brand-background)] border-l border-[var(--color-brand-border)] shadow-2xl flex flex-col"
          >
            <button
              type="button"
              onClick={onClose}
              className="absolute top-4 right-4 z-20 p-2 rounded-full bg-[var(--color-brand-surface)] border border-[var(--color-brand-border)] text-[var(--color-brand-charcoal-light)] hover:text-white transition-colors"
              title="Close Concierge"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="flex-1 min-h-0 pr-0">
              <TravelConcierge
                activeTrip={activeTrip}
                initialPrompt={initialPrompt}
                compact
                onClose={onClose}
              />
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

export function GlobalConciergeTrigger() {
  const [isOpen, setIsOpen] = useState(false);
  const [prompt, setPrompt] = useState<string | undefined>(undefined);
  const location = useLocation();

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{ prompt?: string }>;
      setPrompt(custom.detail?.prompt);
      setIsOpen(true);
    };
    window.addEventListener('open-rag-concierge', handler);
    return () => window.removeEventListener('open-rag-concierge', handler);
  }, []);

  // Hide floating RAG button on focused full-screen views so it never overlaps footer controls (e.g. Next button on /plan)
  const hideFloatingButton =
    location.pathname === '/plan' ||
    location.pathname.startsWith('/trip/') ||
    location.pathname === '/concierge';

  return (
    <>
      {!hideFloatingButton && (
        <button
          type="button"
          onClick={() => {
            setPrompt(undefined);
            setIsOpen(true);
          }}
          className="fixed bottom-20 md:bottom-6 right-6 z-40 flex items-center gap-2 px-4 py-3 rounded-full bg-[var(--color-brand-accent)] text-white shadow-2xl shadow-black/50 hover:bg-[var(--color-brand-accent-light)] transition-all hover:scale-105 text-[10px] font-bold tracking-[0.18em] uppercase border border-white/15"
          title="Ask RAG Travel Concierge"
        >
          <Sparkles className="w-4 h-4" />
          <span className="hidden sm:inline">Ask RAG Concierge</span>
        </button>
      )}

      <ConciergeDrawer
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        initialPrompt={prompt}
      />
    </>
  );
}
