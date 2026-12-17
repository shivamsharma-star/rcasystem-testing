'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lock, RefreshCw, ShieldCheck } from 'lucide-react';
import { trackEvent } from '@/lib/analytics';
import { useAuth } from '@/components/auth/AuthProvider';
import { SignInRequiredBanner } from '@/components/auth/SignInRequiredBanner';
import { saveContactMessageDirectToFirestore } from '@/lib/firebase/clientSync';
import { DEFAULT_CONTACT_FORM_FIELDS } from '@/lib/formDefaults';
import type { ContactMessageRecord, CustomFormField } from '@/types/rca';

interface ContactFormProps {
  formFields?: CustomFormField[];
}

export function ContactForm({ formFields = DEFAULT_CONTACT_FORM_FIELDS }: ContactFormProps) {
  const { user, profile, previewStaffEmail, getAuthHeaders } = useAuth();
  const isSignedIn = Boolean(user || previewStaffEmail);
  const verifiedName = user?.displayName || profile?.displayName || '';
  const verifiedEmail = user?.email || profile?.email || '';

  const [customerName, setCustomerName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [customAnswers, setCustomAnswers] = useState<Record<string, string>>({});

  // CAPTCHA state
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaImageUrl, setCaptchaImageUrl] = useState('');
  const [captchaInput, setCaptchaInput] = useState('');
  const [loadingCaptcha, setLoadingCaptcha] = useState(false);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const prefilledRef = useRef(false);

  const activeFields = useMemo(
    () => [...formFields].filter((f) => f.active).sort((a, b) => a.order - b.order),
    [formFields]
  );

  const loadCaptcha = useCallback(async () => {
    setLoadingCaptcha(true);
    try {
      const res = await fetch('/api/captcha', { cache: 'no-store' });
      if (res.ok) {
        const json = (await res.json()) as { token: string; imageDataUrl: string };
        setCaptchaToken(json.token);
        setCaptchaImageUrl(json.imageDataUrl);
        setCaptchaInput('');
      }
    } catch {
      // Ignore network hiccup
    } finally {
      setLoadingCaptcha(false);
    }
  }, []);

  useEffect(() => {
    loadCaptcha();
  }, [loadCaptcha]);

  useEffect(() => {
    if (verifiedEmail) setEmail(verifiedEmail);
    if (verifiedName) setCustomerName(verifiedName);
    if (!prefilledRef.current && profile?.whatsappNumber) {
      setWhatsappNumber((prev) => prev || profile.whatsappNumber || '');
      prefilledRef.current = true;
    }
  }, [verifiedEmail, verifiedName, profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) return;
    setBusy(true);
    setFeedback(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          customerName: verifiedName || customerName,
          email: user?.email || email,
          whatsappNumber,
          subject: subject || 'Studio Enquiry',
          message: message || 'See submitted details',
          customAnswers: Object.keys(customAnswers).length > 0 ? customAnswers : undefined,
          captchaToken,
          captchaInput,
        }),
      });
      const json = (await res.json()) as {
        message?: string;
        error?: string;
        id?: string;
        record?: ContactMessageRecord;
        persistedToFirestore?: boolean;
      };
      if (!res.ok) {
        setFeedback({ ok: false, text: json.error || 'Could not send message.' });
        loadCaptcha();
      } else {
        if (user?.uid && !json.persistedToFirestore) {
          try {
            await saveContactMessageDirectToFirestore(
              json.record || {
                id: json.id || `cmsg_${Date.now()}`,
                userId: user.uid,
                customerName: verifiedName || customerName,
                email: verifiedEmail || email,
                whatsappNumber,
                subject: subject || 'Studio Enquiry',
                message: message || 'See submitted details',
                customAnswers: Object.keys(customAnswers).length > 0 ? customAnswers : undefined,
                status: 'new',
                createdAt: new Date().toISOString(),
              }
            );
          } catch {}
        }
        trackEvent('form_submit', { form_type: 'contact' });
        setFeedback({ ok: true, text: json.message || 'Message received by the studio.' });
        setSubject('');
        setMessage('');
        setCustomAnswers({});
        loadCaptcha();
      }
    } catch {
      setFeedback({ ok: false, text: 'Network error. Please retry.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 sm:p-8 space-y-5 shadow-xs"
    >
      <SignInRequiredBanner actionLabel="send a message to the studio" />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        {activeFields.map((field) => {
          if (field.key === 'customerName') {
            return (
              <div key={field.id}>
                <label htmlFor="c-name" className="block font-ui text-xs uppercase tracking-[0.14em] mb-1.5">
                  {verifiedName ? `${field.label} (Verified)` : field.label} {field.required ? '*' : ''}
                </label>
                <div className="relative">
                  <input
                    id="c-name"
                    required={field.required}
                    value={verifiedName || customerName}
                    readOnly={Boolean(verifiedName)}
                    disabled={Boolean(verifiedName)}
                    placeholder={field.placeholder || ''}
                    onChange={(e) => {
                      if (!verifiedName) setCustomerName(e.target.value);
                    }}
                    className={`w-full border px-3.5 py-2.5 text-sm ${
                      verifiedName
                        ? 'border-[var(--rca-border)] bg-[var(--rca-surface-muted)] pr-9 opacity-80 cursor-not-allowed'
                        : 'border-[var(--rca-border-strong)]'
                    }`}
                  />
                  {verifiedName && <Lock className="h-3.5 w-3.5 absolute right-3 top-3 text-[var(--rca-ink-muted)]" />}
                </div>
              </div>
            );
          }

          if (field.key === 'email') {
            return (
              <div key={field.id}>
                <label htmlFor="c-email" className="block font-ui text-xs uppercase tracking-[0.14em] mb-1.5">
                  {user?.email ? `${field.label} (Verified)` : field.label} {field.required ? '*' : ''}
                </label>
                <div className="relative">
                  <input
                    id="c-email"
                    type="email"
                    required={field.required}
                    value={user?.email || email}
                    readOnly={Boolean(user?.email)}
                    disabled={Boolean(user?.email)}
                    placeholder={field.placeholder || ''}
                    onChange={(e) => {
                      if (!user?.email) setEmail(e.target.value);
                    }}
                    className={`w-full border px-3.5 py-2.5 text-sm ${
                      user?.email
                        ? 'border-[var(--rca-border)] bg-[var(--rca-surface-muted)] pr-9 opacity-80 cursor-not-allowed'
                        : 'border-[var(--rca-border-strong)]'
                    }`}
                  />
                  {user?.email && <Lock className="h-3.5 w-3.5 absolute right-3 top-3 text-[var(--rca-ink-muted)]" />}
                </div>
              </div>
            );
          }

          const isFullWidth = field.type === 'textarea' || field.key === 'message';
          const getVal = () => {
            if (field.key === 'whatsappNumber') return whatsappNumber;
            if (field.key === 'subject') return subject;
            if (field.key === 'message') return message;
            return customAnswers[field.label] || '';
          };
          const setVal = (v: string) => {
            if (field.key === 'whatsappNumber') setWhatsappNumber(v);
            else if (field.key === 'subject') setSubject(v);
            else if (field.key === 'message') setMessage(v);
            else setCustomAnswers((prev) => ({ ...prev, [field.label]: v }));
          };

          return (
            <div key={field.id} className={isFullWidth ? 'sm:col-span-2' : ''}>
              <label
                htmlFor={`c-f-${field.id}`}
                className="block font-ui text-xs uppercase tracking-[0.14em] mb-1.5"
              >
                {field.label} {field.required ? '*' : ''}
              </label>
              {field.type === 'textarea' ? (
                <textarea
                  id={`c-f-${field.id}`}
                  rows={4}
                  required={field.required}
                  placeholder={field.placeholder || ''}
                  value={getVal()}
                  onChange={(e) => setVal(e.target.value)}
                  className="w-full border border-[var(--rca-border-strong)] px-3.5 py-2.5 text-sm"
                />
              ) : field.type === 'select' ? (
                <select
                  id={`c-f-${field.id}`}
                  required={field.required}
                  value={getVal()}
                  onChange={(e) => setVal(e.target.value)}
                  className="w-full border border-[var(--rca-border-strong)] px-3.5 py-2.5 text-sm"
                >
                  <option value="">Select an option</option>
                  {(field.options || []).map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id={`c-f-${field.id}`}
                  type={field.type}
                  required={field.required}
                  placeholder={field.placeholder || ''}
                  value={getVal()}
                  onChange={(e) => setVal(e.target.value)}
                  className="w-full border border-[var(--rca-border-strong)] px-3.5 py-2.5 text-sm"
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Security CAPTCHA Verification */}
      <div className="border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-ui text-[11px] uppercase tracking-[0.14em] text-[var(--rca-gold-text)]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Human Verification (CAPTCHA) *</span>
          </span>
          <button
            type="button"
            onClick={loadCaptcha}
            disabled={loadingCaptcha}
            className="inline-flex items-center gap-1 text-[11px] font-ui uppercase tracking-[0.12em] text-[var(--rca-ink-secondary)] hover:text-[var(--rca-ink)]"
          >
            <RefreshCw className={`h-3 w-3 ${loadingCaptcha ? 'animate-spin' : ''}`} />
            <span>New Code</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          {captchaImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={captchaImageUrl}
              alt="CAPTCHA verification characters"
              className="h-[58px] w-[190px] border border-[var(--rca-border-strong)] bg-[#FAF8F4] shrink-0"
            />
          ) : (
            <div className="h-[58px] w-[190px] border border-[var(--rca-border)] flex items-center justify-center text-xs text-[var(--rca-ink-muted)]">
              Loading CAPTCHA...
            </div>
          )}
          <div className="flex-1">
            <input
              id="c-captcha"
              required
              autoComplete="off"
              value={captchaInput}
              onChange={(e) => setCaptchaInput(e.target.value.toUpperCase())}
              placeholder="Type the 5 characters shown"
              className="w-full border border-[var(--rca-border-strong)] px-3.5 py-2.5 text-sm tracking-[0.2em] uppercase"
            />
          </div>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-xs flex items-center justify-between gap-3 ${
            feedback.ok
              ? 'border-emerald-500/40 bg-emerald-500/10 text-[var(--rca-success)]'
              : 'border-red-500/40 bg-red-500/10 text-[var(--rca-danger)]'
          }`}
        >
          <div>
            {feedback.ok && (
              <p className="font-ui text-[11px] font-semibold uppercase tracking-[0.16em] mb-0.5">
                Submitted ✓
              </p>
            )}
            <p>{feedback.text}</p>
          </div>
          {feedback.ok && (
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="shrink-0 rounded-lg border border-current/25 px-2.5 py-1 text-[10px] font-ui uppercase tracking-wider hover:bg-white/40"
            >
              Send Another
            </button>
          )}
        </div>
      )}

      <button
        type="submit"
        disabled={!isSignedIn || busy || !captchaToken}
        className="rca-btn-primary rounded-xl px-8 py-3.5 text-xs"
      >
        {!isSignedIn
          ? 'Sign In to Send'
          : busy
          ? 'Sending...'
          : feedback?.ok
          ? 'Submitted ✓ (Send Another)'
          : 'Send Message'}
      </button>
    </form>
  );
}
