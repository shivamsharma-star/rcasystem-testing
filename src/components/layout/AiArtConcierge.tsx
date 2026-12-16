'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, Bot, Send, Sparkles, X } from 'lucide-react';

interface RecommendationItem {
  slug: string;
  name: string;
  subtitle: string;
  priceLabel: string;
  href: string;
  orderHref: string;
}

interface ChatItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  recommendations?: RecommendationItem[];
  suggestedPrompts?: string[];
}

const INITIAL_PROMPTS = [
  'Suggest resin art for a living room',
  'Tell me about sculptural lighting',
  'How do bespoke commissions & delivery work?',
  'Upcoming workshops',
];

export function AiArtConcierge({ brandName }: { brandName: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [modeNote, setModeNote] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatItem[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: `Welcome to ${brandName}. Ask me anything—artwork sizes in inches, pricing, resin care, workshops, bespoke commissions, or shipping & policies.`,
      suggestedPrompts: INITIAL_PROMPTS,
    },
  ]);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, loading]);

  if (pathname?.startsWith('/admin')) return null;

  const sendMessage = async (text: string) => {
    const clean = text.trim();
    if (!clean || loading) return;

    const userMsg: ChatItem = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: clean,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/concierge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const json = (await res.json()) as {
        reply?: string;
        recommendations?: RecommendationItem[];
        suggestedPrompts?: string[];
        providerNote?: string;
        error?: string;
      };

      if (!res.ok || !json.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: 'assistant',
            content:
              json.error ||
              'I could not complete that request right now. You can also reach the studio directly via WhatsApp.',
          },
        ]);
      } else {
        if (json.providerNote) setModeNote(json.providerNote);
        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: 'assistant',
            content: json.reply!,
            recommendations: json.recommendations || [],
            suggestedPrompts: json.suggestedPrompts || [],
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          content: 'Network interruption — please try again in a moment.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Floating Concierge Trigger (stacked cleanly above WhatsApp button) */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Close Art Concierge AI' : 'Open Art Concierge AI'}
        className="fixed bottom-20 right-5 z-40 inline-flex items-center gap-2.5 rounded-full border border-[#DFC072]/70 bg-[#111111] px-4 py-2.5 text-[#F5F2EB] shadow-2xl hover:border-[#DFC072] hover:bg-[#1C1A15] transition-all"
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#DFC072] text-[#111111]">
          {open ? <X className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
        </span>
        <span className="font-ui text-[11px] uppercase tracking-[0.16em]">
          {open ? 'Close AI' : 'Art Concierge'}
        </span>
      </button>

      {/* Luxury Concierge Chat Panel */}
      {open && (
        <aside
          aria-label="Art Concierge AI Assistant"
          className="fixed bottom-36 right-4 sm:right-5 z-50 w-[calc(100vw-2rem)] sm:w-[400px] max-h-[72vh] flex flex-col border border-[var(--rca-border-strong)] bg-[var(--rca-card)] text-[var(--rca-ink)] shadow-[0_24px_70px_rgba(0,0,0,0.32)]"
        >
          {/* Header */}
          <div className="bg-[#111111] text-[#F5F2EB] px-4 py-3.5 border-b border-[#2C2923] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#DFC072]/60 bg-[#1E1B14] text-[#DFC072] shrink-0">
                <Bot className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="font-display text-lg leading-none text-white truncate">
                  RCA Art Concierge
                </p>
                <p className="font-ui text-[9px] uppercase tracking-[0.18em] text-[#DFC072] mt-1 truncate">
                  {modeNote || 'Art & Knowledge Assistant'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close concierge"
              className="p-1 text-[#A39D92] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`space-y-2.5 ${msg.role === 'user' ? 'flex flex-col items-end' : ''}`}
              >
                <div
                  className={`max-w-[90%] px-3.5 py-2.5 leading-relaxed whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'bg-[var(--rca-cta-bg)] text-[var(--rca-cta-text)] font-medium'
                      : 'border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] text-[var(--rca-ink)]'
                  }`}
                >
                  {msg.content.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
                    part.startsWith('**') && part.endsWith('**') ? (
                      <strong key={i} className="font-semibold text-[var(--rca-ink)]">
                        {part.slice(2, -2)}
                      </strong>
                    ) : (
                      <React.Fragment key={i}>{part}</React.Fragment>
                    )
                  )}
                </div>

                {msg.recommendations && msg.recommendations.length > 0 && (
                  <div className="space-y-2 w-full">
                    {msg.recommendations.map((rec) => (
                      <div
                        key={rec.slug}
                        className="border border-[var(--rca-border)] bg-[var(--rca-canvas)] p-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="font-ui text-[9px] uppercase tracking-[0.16em] text-[var(--rca-gold-text)] truncate">
                            {rec.subtitle}
                          </p>
                          <p className="font-display text-base text-[var(--rca-ink)] truncate">
                            {rec.name}
                          </p>
                          <p className="text-[11px] text-[var(--rca-ink-muted)]">{rec.priceLabel}</p>
                        </div>
                        <div className="flex flex-col gap-1 shrink-0 text-[10px] font-ui uppercase tracking-[0.12em]">
                          <Link
                            href={rec.href}
                            onClick={() => setOpen(false)}
                            className="inline-flex items-center gap-1 border border-[var(--rca-border-strong)] px-2.5 py-1 text-[var(--rca-ink)] hover:border-[var(--rca-gold)]"
                          >
                            <span>View</span>
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                          <Link
                            href={rec.orderHref}
                            onClick={() => setOpen(false)}
                            className="text-center text-[var(--rca-gold-text)] hover:underline"
                          >
                            Enquire
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {msg.suggestedPrompts && msg.suggestedPrompts.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {msg.suggestedPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => sendMessage(prompt)}
                        className="border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-2.5 py-1 text-[10px] font-ui uppercase tracking-[0.1em] text-[var(--rca-ink-secondary)] hover:border-[var(--rca-gold)] hover:text-[var(--rca-ink)] transition-colors text-left"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="inline-flex items-center gap-2 border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] px-3.5 py-2 text-[11px] text-[var(--rca-ink-muted)]">
                <Sparkles className="h-3.5 w-3.5 animate-pulse text-[var(--rca-gold)]" />
                <span>Curating studio recommendations...</span>
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="border-t border-[var(--rca-border)] bg-[var(--rca-canvas)] p-3 flex items-center gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about artworks, sizes, workshops..."
              className="flex-1 border border-[var(--rca-border-strong)] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="rca-btn-primary px-3.5 py-2 text-xs"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </aside>
      )}
    </>
  );
}
