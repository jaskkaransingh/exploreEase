import { useSearchParams } from 'react-router-dom';
import { Database, Cpu, ShieldCheck, Layers } from 'lucide-react';
import TravelConcierge from '../components/rag/TravelConcierge';

export default function Concierge() {
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || undefined;

  return (
    <div className="min-h-screen bg-[var(--color-brand-background)] text-[var(--color-brand-charcoal)] pt-28 pb-24 px-6 md:px-12">
      <div className="max-w-[1400px] mx-auto">
        {/* Header explaining the RAG architecture & purpose */}
        <div className="mb-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <span className="text-[10px] font-bold tracking-[0.3em] uppercase text-[var(--color-brand-accent)] block mb-3">
              Retrieval-Augmented Travel Engine
            </span>
            <h1 className="text-4xl md:text-5xl font-serif tracking-tight mb-3">
              ExploreEase RAG Concierge.
            </h1>
            <p className="text-sm md:text-base text-[var(--color-brand-charcoal-light)]">
              Unlike generic travel chatbots, ExploreEase retrieves verified local field guides, permit rules,
              INR cost benchmarks, your saved trips, and your own uploaded notes before generating answers.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 shrink-0">
            {[
              { icon: Database, label: '1. Retrieve', sub: 'TF-IDF + Semantic' },
              { icon: Layers, label: '2. Re-rank', sub: 'MMR Diversity' },
              { icon: ShieldCheck, label: '3. Ground', sub: 'Cited Output' },
            ].map((step) => (
              <div
                key={step.label}
                className="px-4 py-3 rounded-2xl bg-[var(--color-brand-surface)] border border-[var(--color-brand-border)]"
              >
                <step.icon className="w-4 h-4 text-[var(--color-brand-accent)] mb-1.5" />
                <div className="text-[10px] font-bold tracking-wider uppercase text-[var(--color-brand-charcoal)]">
                  {step.label}
                </div>
                <div className="text-[10px] text-[var(--color-brand-charcoal-light)]">{step.sub}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Main Workspace */}
        <div className="h-[72vh] min-h-[540px] rounded-3xl overflow-hidden border border-[var(--color-brand-border)] shadow-2xl">
          <TravelConcierge initialPrompt={initialQuery} />
        </div>

        {/* Technical Footer Strip */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 text-[10px] font-mono text-[var(--color-brand-charcoal-lighter)]">
          <span className="flex items-center gap-2">
            <Cpu className="w-3.5 h-3.5 text-[var(--color-brand-accent)]" />
            Hybrid Vector Scoring = 42% TF-IDF Lexical + 30% Semantic Concept/Trigram + 28% Metadata Affinity
          </span>
          <span>Personal Knowledge Vault persists locally in browser storage</span>
        </div>
      </div>
    </div>
  );
}
