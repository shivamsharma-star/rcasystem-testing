'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  deleteDocDirectToFirestore,
  saveDocDirectToFirestore,
} from '@/lib/firebase/clientSync';
import type { RazorpayRuntimeConfig } from '@/types/rca';

interface RazorpayMaskedStatus {
  configured: boolean;
  source: 'firebase' | 'env' | 'none';
  mode: 'test' | 'live' | null;
  enabled: boolean;
  keyId: string;
  hasKeySecret: boolean;
  keySecretMasked: string;
  hasWebhookSecret: boolean;
  webhookSecretMasked: string;
  updatedAt: string | null;
  updatedBy: string | null;
  webhookUrl: string;
}

interface AdminRazorpayConfigCardProps {
  getAuthHeaders: () => Promise<Record<string, string>>;
  notify: (msg: string) => void;
  setError: (msg: string) => void;
}

export function AdminRazorpayConfigCard({
  getAuthHeaders,
  notify,
  setError,
}: AdminRazorpayConfigCardProps) {
  const [status, setStatus] = useState<RazorpayMaskedStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [keyId, setKeyId] = useState('');
  const [keySecret, setKeySecret] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [showKeySecret, setShowKeySecret] = useState(false);
  const [showWebhookSecret, setShowWebhookSecret] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/razorpay', { headers, cache: 'no-store' });
      if (!res.ok) return;
      const json = (await res.json()) as { status?: RazorpayMaskedStatus };
      if (json.status) {
        setStatus(json.status);
        setKeyId(json.status.keyId || '');
        setEnabled(json.status.enabled !== false);
      }
    } catch {
      // Safe silent fallback
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const detectedMode = keyId.trim().startsWith('rzp_live_')
    ? 'live'
    : keyId.trim().startsWith('rzp_test_')
    ? 'test'
    : status?.mode || null;

  const handleSave = async () => {
    const cleanKeyId = keyId.trim();
    if (!cleanKeyId) {
      setError('Razorpay Key ID is required (starts with rzp_test_ or rzp_live_).');
      return;
    }
    if (!cleanKeyId.startsWith('rzp_')) {
      setError('Razorpay Key ID must start with rzp_test_ or rzp_live_.');
      return;
    }
    if (!keySecret.trim() && !status?.hasKeySecret) {
      setError('Razorpay Key Secret is required when saving keys for the first time.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/razorpay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          action: 'save',
          keyId: cleanKeyId,
          keySecret: keySecret.trim() || undefined,
          webhookSecret: webhookSecret.trim() || undefined,
          enabled,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        status?: RazorpayMaskedStatus;
        runtimeConfig?: RazorpayRuntimeConfig;
      };
      if (!res.ok) {
        throw new Error(json.error || 'Could not save Razorpay credentials.');
      }

      // Mirror directly to staff-only Firestore `integrations/razorpay` when Admin SDK isn't set
      if (json.runtimeConfig) {
        await saveDocDirectToFirestore(
          'integrations',
          'razorpay',
          json.runtimeConfig as unknown as Record<string, unknown>,
          false
        ).catch(() => {});
      }

      if (json.status) {
        setStatus(json.status);
        setKeyId(json.status.keyId || cleanKeyId);
        setEnabled(json.status.enabled !== false);
      }
      setKeySecret('');
      setWebhookSecret('');
      notify('Razorpay credentials saved securely to Firebase! Active immediately at runtime.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save Razorpay credentials.');
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setError('');
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/razorpay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          action: 'test',
          keyId: keyId.trim() || undefined,
          keySecret: keySecret.trim() || undefined,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'Razorpay credential verification failed.');
      }
      notify(json.message || 'Razorpay keys verified successfully!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to test Razorpay keys.');
    } finally {
      setTesting(false);
    }
  };

  const handleRemove = async () => {
    if (
      typeof window !== 'undefined' &&
      !window.confirm(
        'Remove saved Razorpay credentials from Firebase? Payments will fall back to env variables (if set) or preview mode.'
      )
    ) {
      return;
    }
    setRemoving(true);
    setError('');
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/razorpay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ action: 'disconnect' }),
      });
      await deleteDocDirectToFirestore('integrations', 'razorpay').catch(() => {});
      const json = (await res.json()) as { status?: RazorpayMaskedStatus };
      if (json.status) {
        setStatus(json.status);
        setKeyId(json.status.keyId || '');
      } else {
        setStatus(null);
        setKeyId('');
      }
      setKeySecret('');
      setWebhookSecret('');
      notify('Removed Razorpay credentials from Firebase.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove Razorpay credentials.');
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 shadow-xs space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--rca-border)] pb-4">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--rca-gold)]/35 bg-[var(--rca-gold-tint)] text-[var(--rca-gold-text)]">
            <CreditCard className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span
                className={`inline-block rounded-full border px-2.5 py-0.5 font-ui text-[10px] uppercase tracking-[0.14em] font-semibold ${
                  status?.configured
                    ? 'border-emerald-600/40 bg-emerald-500/10 text-[#1F6E4A]'
                    : 'border-amber-500/40 bg-amber-500/10 text-amber-600'
                }`}
              >
                {loading
                  ? 'Checking...'
                  : status?.configured
                  ? `Active · ${status.source === 'firebase' ? 'Firebase' : 'Env'}`
                  : 'Not Configured (Optional)'}
              </span>
              {detectedMode && (
                <span
                  className={`inline-block rounded-full border px-2.5 py-0.5 font-ui text-[10px] uppercase tracking-[0.14em] font-semibold ${
                    detectedMode === 'live'
                      ? 'border-emerald-600/40 bg-emerald-500/10 text-[#1F6E4A]'
                      : 'border-[var(--rca-gold)]/45 bg-[var(--rca-gold-tint)] text-[var(--rca-gold-text)]'
                  }`}
                >
                  {detectedMode === 'live' ? 'Live Mode' : 'Test Mode'}
                </span>
              )}
            </div>
            <h2 className="font-display text-2xl font-medium text-[var(--rca-ink)]">
              Razorpay Payment Gateway (Runtime Credentials)
            </h2>
            <p className="text-xs text-[var(--rca-ink-secondary)] mt-0.5 max-w-2xl">
              Save your Razorpay Key ID, Key Secret, and Webhook Secret in staff-only Firebase
              (<code className="text-[11px]">integrations/razorpay</code>). Whenever you add or rotate
              keys later, payment links, dynamic QR codes, checkout, and webhooks update immediately
              without redeploying.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleTest}
            disabled={testing || (!keyId.trim() && !status?.configured)}
            className="rca-btn-secondary rounded-xl px-4 py-2.5 text-xs disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${testing ? 'animate-spin' : ''}`} />
            <span>{testing ? 'Testing...' : 'Test Keys'}</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="rca-btn-primary rounded-xl px-5 py-2.5 text-xs disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            <span>{saving ? 'Saving...' : 'Save to Firebase'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div>
          <label
            htmlFor="admin-rzp-key-id"
            className="block font-ui text-[11px] uppercase tracking-[0.14em] text-[var(--rca-ink-muted)] mb-1.5"
          >
            Razorpay Key ID *
          </label>
          <input
            id="admin-rzp-key-id"
            type="text"
            autoComplete="off"
            value={keyId}
            onChange={(e) => setKeyId(e.target.value)}
            placeholder="rzp_test_xxxxxxxx or rzp_live_xxxxxxxx"
            className="w-full rounded-xl border border-[var(--rca-border-strong)] bg-[var(--rca-canvas-warm)] px-3.5 py-2.5 text-sm text-[var(--rca-ink)]"
          />
        </div>

        <div>
          <label
            htmlFor="admin-rzp-key-secret"
            className="block font-ui text-[11px] uppercase tracking-[0.14em] text-[var(--rca-ink-muted)] mb-1.5"
          >
            Razorpay Key Secret {status?.hasKeySecret ? '(Saved · Leave blank to keep)' : '*'}
          </label>
          <div className="relative">
            <input
              id="admin-rzp-key-secret"
              type={showKeySecret ? 'text' : 'password'}
              autoComplete="new-password"
              value={keySecret}
              onChange={(e) => setKeySecret(e.target.value)}
              placeholder={
                status?.hasKeySecret
                  ? `Saved (${status.keySecretMasked}) — enter new value to rotate`
                  : 'Enter Razorpay Key Secret'
              }
              className="w-full rounded-xl border border-[var(--rca-border-strong)] bg-[var(--rca-canvas-warm)] pl-3.5 pr-10 py-2.5 text-sm text-[var(--rca-ink)]"
            />
            <button
              type="button"
              onClick={() => setShowKeySecret((v) => !v)}
              aria-label={showKeySecret ? 'Hide Key Secret' : 'Show Key Secret'}
              className="absolute right-3 top-2.5 text-[var(--rca-ink-muted)] hover:text-[var(--rca-ink)]"
            >
              {showKeySecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="admin-rzp-webhook-secret"
            className="block font-ui text-[11px] uppercase tracking-[0.14em] text-[var(--rca-ink-muted)] mb-1.5"
          >
            Webhook Secret {status?.hasWebhookSecret ? '(Saved · Optional)' : '(Optional)'}
          </label>
          <div className="relative">
            <input
              id="admin-rzp-webhook-secret"
              type={showWebhookSecret ? 'text' : 'password'}
              autoComplete="new-password"
              value={webhookSecret}
              onChange={(e) => setWebhookSecret(e.target.value)}
              placeholder={
                status?.hasWebhookSecret
                  ? `Saved (${status.webhookSecretMasked}) — leave blank to keep`
                  : 'From Razorpay Dashboard → Webhooks'
              }
              className="w-full rounded-xl border border-[var(--rca-border-strong)] bg-[var(--rca-canvas-warm)] pl-3.5 pr-10 py-2.5 text-sm text-[var(--rca-ink)]"
            />
            <button
              type="button"
              onClick={() => setShowWebhookSecret((v) => !v)}
              aria-label={showWebhookSecret ? 'Hide Webhook Secret' : 'Show Webhook Secret'}
              className="absolute right-3 top-2.5 text-[var(--rca-ink-muted)] hover:text-[var(--rca-ink)]"
            >
              {showWebhookSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div>
          <label className="block font-ui text-[11px] uppercase tracking-[0.14em] text-[var(--rca-ink-muted)] mb-1.5">
            Webhook Endpoint URL (Copy into Razorpay Dashboard)
          </label>
          <div className="flex gap-2">
            <input
              readOnly
              value={status?.webhookUrl || '/api/payments/razorpay/webhook'}
              className="flex-1 rounded-xl border border-[var(--rca-border)] bg-[var(--rca-surface-muted)] px-3 py-2.5 text-xs text-[var(--rca-ink-secondary)]"
            />
            <button
              type="button"
              onClick={async () => {
                if (!status?.webhookUrl) return;
                try {
                  await navigator.clipboard.writeText(status.webhookUrl);
                  setCopiedWebhook(true);
                  window.setTimeout(() => setCopiedWebhook(false), 2000);
                } catch {}
              }}
              className="rca-btn-secondary rounded-xl px-3.5 py-2 text-[10px] shrink-0"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{copiedWebhook ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--rca-border)] text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
            />
            <span className="font-medium text-[var(--rca-ink)]">
              Enable Razorpay Gateway at Runtime
            </span>
          </label>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--rca-ink-muted)]">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--rca-gold-text)]" />
            Stored strictly in staff-only Firestore rules; secrets are never sent back unmasked.
          </span>
        </div>

        {status?.source === 'firebase' && (
          <button
            type="button"
            disabled={removing}
            onClick={handleRemove}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-400/50 px-3 py-1.5 text-[11px] text-[var(--rca-danger)] hover:bg-red-500/10 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{removing ? 'Removing...' : 'Remove from Firebase'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
