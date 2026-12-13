import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Send,
  Database,
  FileText,
  Plus,
  Trash2,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Upload,
  CheckCircle2,
  Search,
  MapPin,
} from 'lucide-react';
import { askTravelConcierge, type ConciergeResponse } from '../../services/rag/ragEngine';
import {
  addUserVaultDoc,
  deleteUserVaultDoc,
  type KnowledgeCategory,
  type KnowledgeDoc,
} from '../../services/rag/knowledgeBase';
import { getAllIndexedDocs, retrieveKnowledge } from '../../services/rag/vectorStore';
import type { TripData } from '../../firebase/db';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  response?: ConciergeResponse;
}

interface TravelConciergeProps {
  activeTrip?: TripData | null;
  initialPrompt?: string;
  compact?: boolean;
  onClose?: () => void;
}

const SAMPLE_PROMPTS = [
  'Best quiet morning experiences in Manali?',
  'Ladakh altitude safety & Inner Line Permits?',
  'Food & heritage spots in Jaipur under ₹2,500',
  'Monsoon travel: Kerala vs Goa comparison',
];

function renderFormattedText(text: string) {
  return text.split('\n').map((line, i) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <p key={i} className={line.trim() === '' ? 'h-2' : 'leading-relaxed mb-1.5 last:mb-0'}>
        {parts.map((part, j) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={j} className="text-[var(--color-brand-charcoal)] font-semibold">
                {part.slice(2, -2)}
              </strong>
            );
          }
          return <span key={j}>{part}</span>;
        })}
      </p>
    );
  });
}

export default function TravelConcierge({
  activeTrip,
  initialPrompt,
  compact = false,
  onClose,
}: TravelConciergeProps) {
  const navigate = useNavigate();
  const [tab, setTab] = useState<'chat' | 'vault'>('chat');
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [expandedSources, setExpandedSources] = useState<Record<string, boolean>>({});
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: activeTrip
        ? `RAG Concierge ready for **${activeTrip.destination}**. Ask about weather alternatives, hidden gems, budget tweaks, or local permits — every answer cites retrieved field-guide chunks and your Knowledge Vault.`
        : 'Ask anything about destinations, budgets, hidden gems, seasonal timing, or your saved trips. Every response is grounded in the **ExploreEase Hybrid Vector Knowledge Base** with inspectable citations.',
    },
  ]);

  // Knowledge Vault State
  const [indexedDocs, setIndexedDocs] = useState<KnowledgeDoc[]>(() => getAllIndexedDocs(true));
  const [vaultFilter, setVaultFilter] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteDest, setNoteDest] = useState(activeTrip?.destination.split(',')[0] || '');
  const [noteCategory, setNoteCategory] = useState<KnowledgeCategory>('user_note');
  const [noteCost, setNoteCost] = useState('Free');
  const [noteContent, setNoteContent] = useState('');
  const [addedFeedback, setAddedFeedback] = useState(false);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const refreshDocs = () => setIndexedDocs(getAllIndexedDocs(true));

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking]);

  const sendQuery = async (textToSend?: string) => {
    const query = (textToSend ?? input).trim();
    if (!query || isThinking) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: query,
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInput('');
    setIsThinking(true);

    try {
      const res = await askTravelConcierge(query, activeTrip);
      const botId = `a-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        {
          id: botId,
          role: 'assistant',
          text: res.answer,
          response: res,
        },
      ]);
      setExpandedSources((prev) => ({ ...prev, [botId]: true }));
    } finally {
      setIsThinking(false);
    }
  };

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      sendQuery(initialPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteContent.trim()) return;
    const numericCost = parseInt(noteCost.replace(/[^0-9]/g, ''), 10) || 0;
    addUserVaultDoc({
      title: noteTitle.trim(),
      destination: noteDest.trim() || 'India General',
      region: noteDest.trim() || 'Personal Notes',
      category: noteCategory,
      estimatedCostInr: numericCost,
      estimatedCostLabel: noteCost.trim() || 'Free',
      vibes: ['SLOW TRAVEL', 'CULTURE'],
      suitableFor: ['SOLO', 'COUPLE', 'FRIENDS', 'FAMILY'],
      content: noteContent.trim(),
      sourceLabel: 'User Knowledge Vault',
    });
    setNoteTitle('');
    setNoteContent('');
    setShowAddForm(false);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 2500);
    refreshDocs();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const chunks = text
      .split(/\n{2,}/)
      .map((c) => c.trim())
      .filter((c) => c.length > 25)
      .slice(0, 6);

    const destGuess = noteDest.trim() || file.name.replace(/\.[^.]+$/, '').split(/[-_\s]/)[0] || 'Custom Guide';
    if (chunks.length === 0 && text.trim()) {
      addUserVaultDoc({
        title: file.name,
        destination: destGuess,
        region: destGuess,
        category: 'user_note',
        estimatedCostInr: 0,
        estimatedCostLabel: 'Custom Guide',
        vibes: ['CULTURE', 'SLOW TRAVEL'],
        suitableFor: ['SOLO', 'COUPLE', 'FRIENDS', 'FAMILY'],
        content: text.trim().slice(0, 500),
        sourceLabel: `Uploaded: ${file.name}`,
      });
    } else {
      chunks.forEach((chunk, idx) => {
        addUserVaultDoc({
          title: `${file.name} · Section ${idx + 1}`,
          destination: destGuess,
          region: destGuess,
          category: 'user_note',
          estimatedCostInr: 0,
          estimatedCostLabel: 'Custom Guide',
          vibes: ['CULTURE', 'SLOW TRAVEL'],
          suitableFor: ['SOLO', 'COUPLE', 'FRIENDS', 'FAMILY'],
          content: chunk.slice(0, 500),
          sourceLabel: `Uploaded: ${file.name}`,
        });
      });
    }
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 2500);
    refreshDocs();
    e.target.value = '';
  };

  // Live vector preview when searching inside Knowledge Vault tab
  const filteredVaultDocs = vaultFilter.trim()
    ? retrieveKnowledge({ query: vaultFilter, topK: 15, includeUserTrips: true }).map((r) => ({
        doc: r.doc,
        matchPercent: r.matchPercent,
      }))
    : indexedDocs.map((doc) => ({ doc, matchPercent: null as number | null }));

  return (
    <div className="flex flex-col h-full bg-[var(--color-brand-background)] text-[var(--color-brand-charcoal)]">
      {/* Header Tabs */}
      <div className="px-5 py-4 border-b border-[var(--color-brand-border)] flex items-center justify-between gap-3 bg-[var(--color-brand-surface)]/60 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-[var(--color-brand-accent)]/20 border border-[var(--color-brand-accent)]/40 flex items-center justify-center text-[var(--color-brand-accent)]">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-serif font-semibold leading-none mb-1">RAG Travel Intelligence</h3>
            <span className="text-[9px] font-bold tracking-[0.18em] uppercase text-[var(--color-brand-charcoal-light)]">
              {indexedDocs.length} Vector Chunks Indexed
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 bg-[var(--color-brand-background)] p-1 rounded-full border border-[var(--color-brand-border)]">
          <button
            type="button"
            onClick={() => setTab('chat')}
            className={`px-3 py-1.5 rounded-full text-[9px] font-bold tracking-wider uppercase transition-colors flex items-center gap-1.5 ${
              tab === 'chat'
                ? 'bg-[var(--color-brand-accent)] text-white'
                : 'text-[var(--color-brand-charcoal-light)] hover:text-white'
            }`}
          >
            <Sparkles className="w-3 h-3" /> Concierge
          </button>
          <button
            type="button"
            onClick={() => {
              refreshDocs();
              setTab('vault');
            }}
            className={`px-3 py-1.5 rounded-full text-[9px] font-bold tracking-wider uppercase transition-colors flex items-center gap-1.5 ${
              tab === 'vault'
                ? 'bg-[var(--color-brand-accent)] text-white'
                : 'text-[var(--color-brand-charcoal-light)] hover:text-white'
            }`}
          >
            <Database className="w-3 h-3" /> Vault ({indexedDocs.length})
          </button>
        </div>
      </div>

      {/* TAB 1: CONCIERGE CHAT */}
      {tab === 'chat' && (
        <>
          <div
            className="flex-1 overflow-y-auto p-5 space-y-5 hide-scrollbar"
            data-lenis-prevent="true"
          >
            {/* Quick Suggestion Chips */}
            {messages.length <= 1 && (
              <div className="flex flex-wrap gap-2">
                {SAMPLE_PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => sendQuery(p)}
                    className="text-left px-3 py-2 rounded-xl bg-[var(--color-brand-surface)] border border-[var(--color-brand-border)] hover:border-[var(--color-brand-accent)] text-xs text-[var(--color-brand-charcoal-light)] hover:text-[var(--color-brand-charcoal)] transition-colors"
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}

            {messages.map((msg) => {
              const isExpanded = expandedSources[msg.id] ?? false;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[92%] rounded-2xl px-4 py-3 text-sm ${
                      msg.role === 'user'
                        ? 'bg-[var(--color-brand-charcoal)] text-[var(--color-brand-background)] font-medium'
                        : 'bg-[var(--color-brand-surface)] border border-[var(--color-brand-border)] text-[var(--color-brand-charcoal-light)]'
                    }`}
                  >
                    {renderFormattedText(msg.text)}
                  </div>

                  {/* RAG Evidence & Actions */}
                  {msg.response && (
                    <div className="w-full mt-2.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSources((prev) => ({ ...prev, [msg.id]: !isExpanded }))
                          }
                          className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.15em] uppercase text-[var(--color-brand-accent)] hover:underline"
                        >
                          <Database className="w-3 h-3" />
                          {msg.response.sources.length} Retrieved Sources ·{' '}
                          {msg.response.mode === 'gemini-rag' ? 'Gemini + Vector RAG' : 'Hybrid Vector RAG'} ·{' '}
                          {msg.response.latencyMs}ms
                          {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                        </button>

                        {msg.response.suggestedPlan && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose?.();
                              navigate(
                                `/plan?dest=${encodeURIComponent(msg.response!.suggestedPlan!.destination)}`
                              );
                            }}
                            className="flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--color-brand-accent)]/15 border border-[var(--color-brand-accent)]/40 text-[9px] font-bold tracking-wider uppercase text-[var(--color-brand-accent)] hover:bg-[var(--color-brand-accent)] hover:text-white transition-colors"
                          >
                            Plan {msg.response.suggestedPlan.destination} <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>

                      {isExpanded && (
                        <div className={`grid gap-2 ${compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
                          {msg.response.sources.map((src, idx) => (
                            <div
                              key={src.id}
                              className="p-3 rounded-xl bg-black/30 border border-[var(--color-brand-border)] text-left"
                            >
                              <div className="flex items-center justify-between gap-2 mb-1">
                                <span className="text-[9px] font-mono font-bold text-[var(--color-brand-accent)]">
                                  [{idx + 1}] {src.id} · {src.category.toUpperCase()}
                                </span>
                                <span className="px-2 py-0.5 rounded-full bg-[var(--color-brand-accent)]/15 text-[var(--color-brand-accent)] text-[9px] font-mono font-bold">
                                  {src.matchPercent}% match
                                </span>
                              </div>
                              <div className="text-xs font-serif text-[var(--color-brand-charcoal)] mb-1">
                                {src.title}
                              </div>
                              <p className="text-[11px] text-[var(--color-brand-charcoal-light)] line-clamp-2 mb-1.5">
                                {src.snippet}
                              </p>
                              <div className="flex items-center justify-between text-[9px] text-[var(--color-brand-charcoal-lighter)] font-mono">
                                <span className="flex items-center gap-1">
                                  <MapPin className="w-2.5 h-2.5" /> {src.destination}
                                </span>
                                <span>{src.estimatedCostLabel}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {isThinking && (
              <div className="flex items-center gap-2 text-xs text-[var(--color-brand-accent)] font-mono px-2">
                <Sparkles className="w-3.5 h-3.5 animate-spin" />
                Retrieving top-K vector chunks & synthesizing grounded response...
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuery();
            }}
            className="p-4 border-t border-[var(--color-brand-border)] bg-[var(--color-brand-surface)]/40 shrink-0"
          >
            <div className="flex items-center gap-2 bg-[var(--color-brand-background)] border border-[var(--color-brand-border)] focus-within:border-[var(--color-brand-accent)] rounded-full px-4 py-2 transition-colors">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about places, permits, weather, budgets, or your trips..."
                className="flex-1 bg-transparent text-xs md:text-sm text-[var(--color-brand-charcoal)] placeholder:text-[var(--color-brand-charcoal-lighter)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!input.trim() || isThinking}
                className="p-2 rounded-full bg-[var(--color-brand-accent)] text-white hover:bg-[var(--color-brand-accent-light)] disabled:opacity-40 transition-colors"
                title="Send RAG Query"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        </>
      )}

      {/* TAB 2: KNOWLEDGE VAULT */}
      {tab === 'vault' && (
        <div
          className="flex-1 overflow-y-auto p-5 space-y-5 hide-scrollbar"
          data-lenis-prevent="true"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[var(--color-brand-charcoal-light)] max-w-md">
              Add personal notes or upload <code className="text-[var(--color-brand-accent)]">.txt</code> /{' '}
              <code className="text-[var(--color-brand-accent)]">.md</code> guides. They are indexed immediately into the RAG vector store.
            </p>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.csv"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-full border border-[var(--color-brand-border)] hover:border-[var(--color-brand-accent)] text-[10px] font-bold tracking-wider uppercase flex items-center gap-1.5 transition-colors"
              >
                <Upload className="w-3 h-3" /> Import File
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(!showAddForm)}
                className="px-3 py-1.5 rounded-full bg-[var(--color-brand-accent)] text-white text-[10px] font-bold tracking-wider uppercase flex items-center gap-1.5 hover:bg-[var(--color-brand-accent-light)] transition-colors"
              >
                <Plus className="w-3 h-3" /> Add Note
              </button>
            </div>
          </div>

          {addedFeedback && (
            <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              Chunk indexed into local RAG vector store!
            </div>
          )}

          {showAddForm && (
            <form
              onSubmit={handleAddNote}
              className="p-4 rounded-2xl bg-[var(--color-brand-surface)] border border-[var(--color-brand-border)] space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Title (e.g. Hidden Rooftop Cafe in Udaipur)"
                  className="bg-[var(--color-brand-background)] border border-[var(--color-brand-border)] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[var(--color-brand-accent)]"
                />
                <input
                  type="text"
                  value={noteDest}
                  onChange={(e) => setNoteDest(e.target.value)}
                  placeholder="Destination (e.g. Udaipur)"
                  className="bg-[var(--color-brand-background)] border border-[var(--color-brand-border)] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[var(--color-brand-accent)]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={noteCategory}
                  onChange={(e) => setNoteCategory(e.target.value as KnowledgeCategory)}
                  className="bg-[var(--color-brand-background)] border border-[var(--color-brand-border)] rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                >
                  <option value="user_note">Personal Note</option>
                  <option value="food">Food / Cafe</option>
                  <option value="hidden_gem">Hidden Gem</option>
                  <option value="stay">Stay</option>
                  <option value="advisory">Advisory / Tip</option>
                </select>
                <input
                  type="text"
                  value={noteCost}
                  onChange={(e) => setNoteCost(e.target.value)}
                  placeholder="Est. Cost (e.g. ₹600 or Free)"
                  className="bg-[var(--color-brand-background)] border border-[var(--color-brand-border)] rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                />
              </div>
              <textarea
                required
                rows={3}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Paste insider details, timings, costs, or route tips for RAG retrieval..."
                className="w-full bg-[var(--color-brand-background)] border border-[var(--color-brand-border)] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[var(--color-brand-accent)]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-4 py-1.5 rounded-full text-[10px] font-bold uppercase text-[var(--color-brand-charcoal-light)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-1.5 rounded-full bg-[var(--color-brand-accent)] text-white text-[10px] font-bold tracking-wider uppercase"
                >
                  Index Chunk
                </button>
              </div>
            </form>
          )}

          {/* Vector Search Filter inside Vault */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--color-brand-charcoal-light)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={vaultFilter}
              onChange={(e) => setVaultFilter(e.target.value)}
              placeholder="Test vector similarity search across all chunks..."
              className="w-full bg-[var(--color-brand-surface)] border border-[var(--color-brand-border)] rounded-full pl-9 pr-4 py-2 text-xs text-[var(--color-brand-charcoal)] focus:outline-none focus:border-[var(--color-brand-accent)]"
            />
          </div>

          <div className="space-y-2.5">
            {filteredVaultDocs.map(({ doc, matchPercent }) => (
              <div
                key={doc.id}
                className="p-3.5 rounded-xl bg-[var(--color-brand-surface)]/70 border border-[var(--color-brand-border)] hover:border-[var(--color-brand-charcoal-light)]/40 transition-colors"
              >
                <div className="flex items-start justify-between gap-2 mb-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <FileText className="w-3.5 h-3.5 text-[var(--color-brand-accent)] shrink-0" />
                    <span className="text-[9px] font-mono text-[var(--color-brand-accent)] uppercase">
                      {doc.id} · {doc.category}
                    </span>
                    <span className="text-[9px] px-2 py-0.5 rounded-full bg-white/5 text-[var(--color-brand-charcoal-light)]">
                      {doc.destination}
                    </span>
                    {matchPercent !== null && (
                      <span className="text-[9px] px-2 py-0.5 rounded-full bg-[var(--color-brand-accent)]/20 text-[var(--color-brand-accent)] font-mono font-bold">
                        {matchPercent}% similarity
                      </span>
                    )}
                  </div>
                  {doc.isUserAdded && (
                    <button
                      type="button"
                      onClick={() => {
                        deleteUserVaultDoc(doc.id);
                        refreshDocs();
                      }}
                      className="text-red-400 hover:text-red-300 p-1"
                      title="Remove custom note"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <h4 className="text-sm font-serif text-[var(--color-brand-charcoal)] mb-1">{doc.title}</h4>
                <p className="text-xs text-[var(--color-brand-charcoal-light)] leading-relaxed">{doc.content}</p>
                <div className="mt-2 flex items-center justify-between text-[9px] text-[var(--color-brand-charcoal-lighter)]">
                  <span>{doc.sourceLabel}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('chat');
                      sendQuery(`Tell me more about ${doc.title} in ${doc.destination}`);
                    }}
                    className="text-[var(--color-brand-accent)] font-bold uppercase tracking-wider hover:underline"
                  >
                    Ask Concierge →
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
