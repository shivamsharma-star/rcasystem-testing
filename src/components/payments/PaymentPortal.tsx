'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { Check, CheckCircle2, Clock, Copy, ExternalLink, QrCode, RefreshCw, ShieldCheck, Smartphone } from 'lucide-react';
import type { OrderRecord, PaymentRecord } from '@/types/rca';
import { buildManualUpiUri, isValidUpiVpa } from '@/lib/payments/calculations';
import {
  fetchOrderByRefFromFirestore,
  listOrderPaymentsFromFirestore,
  savePaymentDirectToFirestore,
  updateOrderDirectToFirestore,
} from '@/lib/firebase/clientSync';
import { trackEvent } from '@/lib/analytics';
import { useAuth } from '@/components/auth/AuthProvider';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { SignInRequiredBanner } from '@/components/auth/SignInRequiredBanner';

interface PaymentPortalProps {
  initialOrder: OrderRecord | null;
  orderRefFallback?: string;
  initialPayments: PaymentRecord[];
  upiVpa: string;
  upiName: string;
  whatsappNumber: string;
}

function getDefaultLocalDateTime(): string {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 16);
}

export function PaymentPortal({
  initialOrder,
  orderRefFallback,
  initialPayments,
  upiVpa,
  upiName,
  whatsappNumber,
}: PaymentPortalProps) {
  const { user, loading: authLoading, previewStaffEmail, getAuthHeaders } = useAuth();
  const isSignedIn = Boolean(user || previewStaffEmail);
  const [order, setOrder] = useState<OrderRecord | null>(initialOrder);
  const [resolvingOrder, setResolvingOrder] = useState(!initialOrder);
  const [payments, setPayments] = useState<PaymentRecord[]>(initialPayments);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedVpa, setCopiedVpa] = useState(false);
  const [manualAmount, setManualAmount] = useState<number>(
    Math.max(1, initialOrder?.outstandingInr || initialOrder?.totalInr || 1)
  );
  const [purpose, setPurpose] = useState<'advance' | 'balance' | 'full'>(
    (initialOrder?.paidAmountInr || 0) > 0 ? 'balance' : 'full'
  );
  const [utrNumber, setUtrNumber] = useState('');
  const [transactionTime, setTransactionTime] = useState<string>(() => getDefaultLocalDateTime());
  const [payerUpiId, setPayerUpiId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [verifyingRzp, setVerifyingRzp] = useState(false);
  const [runtimeRazorpayKeyId, setRuntimeRazorpayKeyId] = useState<string>(
    process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || ''
  );
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!order || !order.orderRef) return;
    let active = true;
    (async () => {
      try {
        const headers = await getAuthHeaders();
        const res = await fetch(`/api/orders/${encodeURIComponent(order.orderRef)}`, { headers });
        if (!active || !res.ok) return;
        const data = (await res.json()) as { razorpayKeyId?: string | null };
        if (data.razorpayKeyId) {
          setRuntimeRazorpayKeyId(data.razorpayKeyId);
        }
      } catch {
        // Non-fatal
      }
    })();
    return () => {
      active = false;
    };
  }, [order, getAuthHeaders]);

  useEffect(() => {
    if (order || !orderRefFallback || authLoading) return;
    let active = true;
    (async () => {
      setResolvingOrder(true);
      try {
        const fsRes = await fetchOrderByRefFromFirestore(orderRefFallback);
        if (active && fsRes) {
          setOrder(fsRes.order);
          setPayments(fsRes.payments);
          setManualAmount(Math.max(1, fsRes.order.outstandingInr || fsRes.order.totalInr || 1));
          setPurpose(fsRes.order.paidAmountInr > 0 ? 'balance' : 'full');
          return;
        }
        const headers = await getAuthHeaders();
        const res = await fetch(`/api/orders/${encodeURIComponent(orderRefFallback)}`, { headers });
        if (active && res.ok) {
          const data = (await res.json()) as {
            order: OrderRecord;
            payments: PaymentRecord[];
            razorpayKeyId?: string | null;
          };
          setOrder(data.order);
          setPayments(data.payments);
          if (data.razorpayKeyId) setRuntimeRazorpayKeyId(data.razorpayKeyId);
          setManualAmount(Math.max(1, data.order.outstandingInr || data.order.totalInr || 1));
        }
      } finally {
        if (active) setResolvingOrder(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [order, orderRefFallback, authLoading, user, getAuthHeaders]);

  const activeRazorpayLink = payments.find(
    (p) =>
      (p.method === 'razorpay_link' || p.method === 'both') &&
      p.status === 'pending' &&
      p.razorpayShortUrl
  );
  const activeRazorpayQr = payments.find(
    (p) => (p.method === 'razorpay_qr' || p.method === 'both') && p.status === 'pending'
  );

  const verifyPendingRazorpay = useCallback(
    async (explicitLinkId?: string) => {
      if (!order) return false;
      const pendingRazorpay = activeRazorpayLink || activeRazorpayQr;
      const linkIdParam = explicitLinkId || pendingRazorpay?.razorpayPaymentLinkId;
      if (!linkIdParam && !pendingRazorpay) return false;

      setVerifyingRzp(true);
      try {
        const headers = await getAuthHeaders();
        const res = await fetch('/api/payments/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({
            orderId: order.id,
            paymentId: pendingRazorpay?.id,
            razorpayPaymentLinkId: linkIdParam || undefined,
            orderSnapshot: order,
          }),
        });
        if (!res.ok) return false;
        const json = (await res.json()) as {
          verified?: boolean;
          result?: { order?: OrderRecord; payment?: PaymentRecord };
        };
        if (json.verified && json.result?.order && json.result?.payment) {
          await Promise.all([
            updateOrderDirectToFirestore(json.result.order.id, json.result.order).catch(() => {}),
            savePaymentDirectToFirestore(json.result.order.id, json.result.payment).catch(() => {}),
          ]);
          setOrder(json.result.order);
          setPayments((prev) =>
            prev.map((p) => (p.id === json.result?.payment?.id ? json.result.payment : p))
          );
          setFeedback({
            ok: true,
            text: 'Payment automatically verified via Razorpay! Receipt emailed.',
          });
          return true;
        }
      } catch {
        // Non-fatal
      } finally {
        setVerifyingRzp(false);
      }
      return false;
    },
    [order, activeRazorpayLink, activeRazorpayQr, getAuthHeaders]
  );

  // Auto-verify Razorpay payment on return callback, tab focus, and background 5s polling
  useEffect(() => {
    if (!order || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const linkIdParam = params.get('razorpay_payment_link_id') || undefined;
    const linkStatusParam = params.get('razorpay_payment_link_status');
    const pendingRazorpay = activeRazorpayLink || activeRazorpayQr;
    if (!linkIdParam && !pendingRazorpay) return;

    let cancelled = false;
    const runCheck = async () => {
      const ok = await verifyPendingRazorpay(linkIdParam);
      if (ok && !cancelled && (linkIdParam || linkStatusParam)) {
        window.history.replaceState({}, '', `/pay/${order.orderRef}`);
      }
    };

    void runCheck();
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void runCheck();
      }
    }, 5000);
    const onFocus = () => void runCheck();
    window.addEventListener('focus', onFocus);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [order, activeRazorpayLink, activeRazorpayQr, verifyPendingRazorpay]);

  const openRazorpayInlineCheckout = async (payRec: PaymentRecord) => {
    if (!order || !payRec.razorpayOrderId || typeof window === 'undefined') return;
    const keyId = runtimeRazorpayKeyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '';
    if (!keyId) {
      if (payRec.razorpayShortUrl) window.open(payRec.razorpayShortUrl, '_blank', 'noopener');
      return;
    }

    const loadScript = () =>
      new Promise<boolean>((resolve) => {
        if ((window as unknown as { Razorpay?: unknown }).Razorpay) {
          resolve(true);
          return;
        }
        const script = document.createElement('script');
        script.src = 'https://checkout.razorpay.com/v1/checkout.js';
        script.onload = () => resolve(true);
        script.onerror = () => resolve(false);
        document.body.appendChild(script);
      });

    const loaded = await loadScript();
    if (!loaded) {
      if (payRec.razorpayShortUrl) window.open(payRec.razorpayShortUrl, '_blank', 'noopener');
      return;
    }

    const RazorpayCtor = (
      window as unknown as {
        Razorpay: new (opts: Record<string, unknown>) => { open: () => void };
      }
    ).Razorpay;

    const rzp = new RazorpayCtor({
      key: keyId,
      amount: Math.round(payRec.amountInr * 100),
      currency: 'INR',
      name: 'Richa Chandrawanshi Arts',
      description: `${order.orderRef} (${payRec.purpose})`,
      order_id: payRec.razorpayOrderId,
      prefill: {
        name: order.customerName,
        email: order.customerEmail || '',
        contact: order.whatsappNumber,
      },
      handler: async (resp: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => {
        setVerifyingRzp(true);
        try {
          const headers = await getAuthHeaders();
          const res = await fetch('/api/payments/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...headers },
            body: JSON.stringify({
              orderId: order.id,
              paymentId: payRec.id,
              razorpayOrderId: resp.razorpay_order_id,
              razorpayPaymentId: resp.razorpay_payment_id,
              razorpaySignature: resp.razorpay_signature,
              orderSnapshot: order,
            }),
          });
          const json = (await res.json()) as {
            verified?: boolean;
            result?: { order?: OrderRecord; payment?: PaymentRecord };
          };
          if (json.verified && json.result?.order && json.result?.payment) {
            await Promise.all([
              updateOrderDirectToFirestore(json.result.order.id, json.result.order).catch(() => {}),
              savePaymentDirectToFirestore(json.result.order.id, json.result.payment).catch(() => {}),
            ]);
            setOrder(json.result.order);
            setPayments((prev) =>
              prev.map((p) => (p.id === json.result?.payment?.id ? json.result.payment : p))
            );
            setFeedback({
              ok: true,
              text: 'Payment completed & automatically verified via Razorpay!',
            });
          }
        } finally {
          setVerifyingRzp(false);
        }
      },
    });
    rzp.open();
  };

  const safeUpiAmount = Math.min(
    Math.max(1, order?.outstandingInr || order?.totalInr || 1),
    Math.max(1, Number(manualAmount) || order?.outstandingInr || order?.totalInr || 1)
  );
  const upiVpaValid = isValidUpiVpa(upiVpa);
  const upiAmountValid =
    Number.isFinite(manualAmount) &&
    manualAmount >= 1 &&
    (!order || manualAmount <= order.outstandingInr);

  const upiUri = buildManualUpiUri({
    vpa: upiVpa,
    payeeName: upiName,
    amountInr: safeUpiAmount,
    orderRef: order?.orderRef || orderRefFallback || 'RCA',
  });

  useEffect(() => {
    if (!upiVpaValid) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(upiUri, { width: 260, margin: 2 })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [upiUri, upiVpaValid]);

  const handleCopyVpa = async () => {
    if (!upiVpa.trim()) return;
    try {
      await navigator.clipboard.writeText(upiVpa.trim());
      setCopiedVpa(true);
      window.setTimeout(() => setCopiedVpa(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const refreshOrder = async () => {
    if (!order) return;
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/orders/${encodeURIComponent(order.orderRef)}`, { headers });
    if (res.ok) {
      const data = (await res.json()) as { order: OrderRecord; payments: PaymentRecord[] };
      const fsPays = await listOrderPaymentsFromFirestore(data.order.id);
      const payMap = new Map<string, PaymentRecord>();
      for (const p of data.payments) payMap.set(p.id, p);
      for (const p of fsPays) payMap.set(p.id, p);
      setOrder(data.order);
      setPayments(Array.from(payMap.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    }
  };

  const submitManualUpi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn || !order) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/payments/manual-upi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          orderRef: order.orderRef,
          orderSnapshot: order,
          amountInr: manualAmount,
          purpose,
          utrNumber,
          transactionTime,
          payerUpiId,
          screenshotUrl: '',
        }),
      });
      const json = (await res.json()) as { message?: string; error?: string; payment?: PaymentRecord };
      if (!res.ok) {
        setFeedback({ ok: false, text: json.error || 'Could not submit payment proof' });
      } else {
        if (json.payment) {
          await savePaymentDirectToFirestore(order.id, json.payment).catch(() => {});
        }
        setFeedback({
          ok: true,
          text: json.message || 'Payment submitted for verification. You can track its status in your dashboard.',
        });
        setUtrNumber('');
        setPayerUpiId('');
        await refreshOrder();
      }
    } catch {
      setFeedback({ ok: false, text: 'Network error. Please retry.' });
    } finally {
      setSubmitting(false);
    }
  };

  if (resolvingOrder || authLoading) {
    return (
      <div className="py-24 text-center text-sm text-[var(--rca-ink-muted)]">
        Loading order payment portal...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="py-20 bg-[var(--rca-canvas-warm)]">
        <div className="rca-container max-w-lg border border-[var(--rca-border)] bg-[var(--rca-card)] p-8 space-y-5 text-center">
          <p className="font-ui text-xs uppercase tracking-[0.2em] text-[var(--rca-gold-text)]">
            Order Payment Portal
          </p>
          <h1 className="font-display text-3xl text-[var(--rca-ink)]">
            {isSignedIn ? `Order ${orderRefFallback || ''} Not Found` : 'Sign in to View Order'}
          </h1>
          <p className="text-sm text-[var(--rca-ink-secondary)]">
            {isSignedIn
              ? 'We could not locate this order reference. Please check the link or contact us on WhatsApp.'
              : 'Please sign in with the Google account used for this enquiry or workshop registration.'}
          </p>
          {!isSignedIn && (
            <div className="flex justify-center">
              <GoogleSignInButton />
            </div>
          )}
        </div>
      </div>
    );
  }

  const whatsappSummaryUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    `Hello RCA, sharing payment update for Order ${order.orderRef}. Total: ₹${order.totalInr.toLocaleString(
      'en-IN'
    )}, Paid: ₹${order.paidAmountInr.toLocaleString(
      'en-IN'
    )}, Outstanding: ₹${order.outstandingInr.toLocaleString(
      'en-IN'
    )}. Standard delivery 8-10 weeks. Shipping and packaging cost is extra.`
  )}`;

  return (
    <div className="py-12 md:py-20 bg-[var(--rca-canvas-warm)]">
      <div className="rca-container max-w-5xl space-y-10">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--rca-border)] pb-6">
          <div>
            <p className="font-ui text-xs uppercase tracking-[0.22em] text-[var(--rca-gold-text)] mb-1">
              Confirmed Studio Order
            </p>
            <h1 className="font-display text-4xl text-[var(--rca-ink)]">{order.orderRef}</h1>
            <p className="text-sm text-[var(--rca-ink-secondary)] mt-1">
              For {order.customerName} · {order.city}, {order.state}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <span className="inline-block border border-[var(--rca-gold)] bg-white px-3 py-1 font-ui text-xs uppercase tracking-[0.16em] text-[var(--rca-ink)]">
              Status: {order.status.replace(/_/g, ' ')}
            </span>
            <p className="mt-2 text-xs text-[var(--rca-ink-muted)]">
              Standard delivery timeline is 8-10 weeks. Shipping and packaging cost is extra.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Order Summary */}
          <div className="lg:col-span-6 border border-[var(--rca-border)] bg-white p-6 space-y-5">
            <h2 className="font-display text-2xl text-[var(--rca-ink)]">Order Summary</h2>
            <div className="divide-y divide-[var(--rca-border)]">
              {order.items.map((item, idx) => (
                <div key={idx} className="py-3 flex justify-between gap-4 text-sm">
                  <div>
                    <p className="font-medium text-[var(--rca-ink)]">{item.artworkName}</p>
                    <p className="text-xs text-[var(--rca-ink-muted)]">
                      {item.sizeInches} · Qty {item.quantity}
                    </p>
                  </div>
                  <p className="font-medium text-[var(--rca-ink)]">
                    ₹{item.lineTotalInr.toLocaleString('en-IN')}
                  </p>
                </div>
              ))}
            </div>

            <div className="border-t border-[var(--rca-border)] pt-4 space-y-2 text-sm">
              <div className="flex justify-between text-[var(--rca-ink-secondary)]">
                <span>Subtotal</span>
                <span>₹{order.subtotalInr.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-[var(--rca-ink-secondary)]">
                <span>Shipping &amp; Crating</span>
                <span>₹{order.shippingInr.toLocaleString('en-IN')}</span>
              </div>
              {order.discountInr > 0 && (
                <div className="flex justify-between text-[#1F6E4A]">
                  <span>Studio Discount</span>
                  <span>-₹{order.discountInr.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="flex justify-between font-medium text-base border-t border-[var(--rca-border)] pt-2">
                <span>Order Total</span>
                <span>₹{order.totalInr.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-[#1F6E4A]">
                <span>Verified Paid</span>
                <span>₹{order.paidAmountInr.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between font-semibold text-base text-[var(--rca-ink)]">
                <span>Outstanding Balance</span>
                <span>₹{order.outstandingInr.toLocaleString('en-IN')}</span>
              </div>
            </div>

            <div className="rounded-lg border border-[var(--rca-gold)]/35 bg-[var(--rca-gold-tint)] p-3.5 text-xs space-y-1">
              <p className="font-ui uppercase tracking-[0.12em] text-[var(--rca-gold-text)] font-semibold">
                70 / 30 Payment Schedule
              </p>
              <div className="flex justify-between text-[var(--rca-ink)]">
                <span>70% Advance (to confirm)</span>
                <span>₹{Math.round(order.totalInr * 0.7).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-[var(--rca-ink)]">
                <span>30% Balance (before dispatch)</span>
                <span>₹{(order.totalInr - Math.round(order.totalInr * 0.7)).toLocaleString('en-IN')}</span>
              </div>
            </div>

            <div className="border-t border-[var(--rca-border)] pt-4 text-xs text-[var(--rca-ink-secondary)] space-y-1">
              <p className="font-ui uppercase tracking-[0.14em] text-[var(--rca-ink-muted)]">
                Delivery Address
              </p>
              <p>
                {order.deliveryName} · {order.deliveryPhone}
              </p>
              <p>
                {order.deliveryAddress}, {order.city}, {order.state} - {order.pincode}
              </p>
            </div>
          </div>

          {/* Payment Options */}
          <div className="lg:col-span-6 space-y-6">
            {order.outstandingInr <= 0 ? (
              <div className="border border-[#1F6E4A] bg-white p-8 space-y-3">
                <div className="flex items-center gap-2 text-[#1F6E4A]">
                  <CheckCircle2 className="h-5 w-5" />
                  <h2 className="font-display text-2xl">Order Paid in Full</h2>
                </div>
                <p className="text-sm text-[var(--rca-ink-secondary)]">
                  Thank you. Your payment has been verified and logged against {order.orderRef}.
                </p>
                <a
                  href={whatsappSummaryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block border border-[var(--rca-ink)] px-5 py-2.5 font-ui text-xs uppercase tracking-[0.14em]"
                >
                  Share Confirmation on WhatsApp
                </a>
              </div>
            ) : (
              <>
                {/* Razorpay Hosted Link / QR if generated by studio */}
                {activeRazorpayLink && (
                  <div className="border border-[var(--rca-gold)] bg-white p-6 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-ui text-xs uppercase tracking-[0.16em] text-[var(--rca-gold-text)]">
                        Razorpay Secure Checkout ({activeRazorpayLink.purpose})
                      </p>
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-ui uppercase tracking-[0.12em] text-[var(--rca-success)]">
                        <RefreshCw className={`h-3 w-3 ${verifyingRzp ? 'animate-spin' : ''}`} />
                        <span>Auto-Verify Active</span>
                      </span>
                    </div>
                    <p className="text-sm text-[var(--rca-ink-secondary)]">
                      Pay ₹{activeRazorpayLink.amountInr.toLocaleString('en-IN')} via UPI, cards, or
                      netbanking on Razorpay. Your payment verifies automatically upon completion.
                    </p>
                    <div className="flex flex-wrap items-center gap-2.5">
                      {activeRazorpayLink.razorpayOrderId && Boolean(process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID) && (
                        <button
                          type="button"
                          onClick={() => openRazorpayInlineCheckout(activeRazorpayLink)}
                          className="rca-btn-primary px-6 py-3 text-xs"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>Pay ₹{activeRazorpayLink.amountInr.toLocaleString('en-IN')} Instantly</span>
                        </button>
                      )}
                      <a
                        href={activeRazorpayLink.razorpayShortUrl || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          trackEvent('payment_link_open', {
                            order_ref: order.orderRef,
                            amount: activeRazorpayLink.amountInr,
                          })
                        }
                        className="rca-btn-primary px-6 py-3 text-xs"
                      >
                        <span>Pay ₹{activeRazorpayLink.amountInr.toLocaleString('en-IN')} via Razorpay Link</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => verifyPendingRazorpay()}
                        disabled={verifyingRzp}
                        className="border border-[var(--rca-border-strong)] px-4 py-3 font-ui text-[11px] uppercase tracking-[0.12em] hover:border-[var(--rca-gold)]"
                      >
                        {verifyingRzp ? 'Checking...' : 'Check Status Now'}
                      </button>
                    </div>
                  </div>
                )}

                {activeRazorpayQr?.razorpayQrImageUrl && (
                  <div className="border border-[var(--rca-border)] bg-white p-6 space-y-3 text-center">
                    <p className="font-ui text-xs uppercase tracking-[0.16em] text-[var(--rca-gold-text)]">
                      Razorpay Dynamic UPI QR · ₹{activeRazorpayQr.amountInr.toLocaleString('en-IN')}
                    </p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activeRazorpayQr.razorpayQrImageUrl}
                      alt={`Razorpay UPI QR for ${order.orderRef}`}
                      className="mx-auto w-56 h-56 object-contain border border-[var(--rca-border)]"
                    />
                  </div>
                )}

                {/* Manual UPI QR Fallback */}
                <div className="border border-[var(--rca-border)] bg-white p-6 space-y-5">
                  <div className="flex items-center gap-2">
                    <QrCode className="h-4 w-4 text-[var(--rca-gold-text)]" />
                    <h2 className="font-display text-2xl text-[var(--rca-ink)]">
                      Scan &amp; Pay via UPI QR
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-start">
                    <div className="border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-4 text-center space-y-3">
                      {!upiVpaValid ? (
                        <div className="w-44 h-44 mx-auto flex items-center justify-center border border-dashed border-[var(--rca-border-strong)] bg-white px-3 text-xs text-[var(--rca-danger)]">
                          UPI ID is not configured yet. Please contact the studio on WhatsApp.
                        </div>
                      ) : qrDataUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={qrDataUrl}
                          alt={`UPI QR code for ${order.orderRef} — Pay ₹${safeUpiAmount.toLocaleString('en-IN')}`}
                          className="mx-auto w-44 h-44 rounded bg-white p-1 border border-[var(--rca-border)]"
                        />
                      ) : (
                        <div className="w-44 h-44 mx-auto flex items-center justify-center text-xs text-[var(--rca-ink-muted)]">
                          Generating QR...
                        </div>
                      )}

                      <div className="flex items-center justify-center gap-1.5 text-[11px] text-[var(--rca-ink-secondary)]">
                        <span className="break-all font-medium">UPI ID: {upiVpa}</span>
                        {upiVpaValid && (
                          <button
                            type="button"
                            onClick={handleCopyVpa}
                            aria-label="Copy UPI ID"
                            title="Copy UPI ID"
                            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border border-[var(--rca-border-strong)] bg-white text-[var(--rca-ink)] hover:border-[var(--rca-gold)] transition-colors"
                          >
                            {copiedVpa ? (
                              <Check className="h-3 w-3 text-[#1F6E4A]" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        )}
                      </div>

                      {upiVpaValid && (
                        <div className="pt-1 space-y-1.5">
                          <a
                            href={upiUri}
                            aria-label={`Pay ₹${safeUpiAmount.toLocaleString('en-IN')} with UPI App`}
                            onClick={(e) => {
                              if (!upiAmountValid) {
                                e.preventDefault();
                                setFeedback({
                                  ok: false,
                                  text: `Please enter an amount between ₹1 and ₹${order.outstandingInr.toLocaleString('en-IN')}.`,
                                });
                                return;
                              }
                              trackEvent('upi_app_launch', {
                                order_ref: order.orderRef,
                                amount: safeUpiAmount,
                              });
                            }}
                            className="rca-btn-primary w-full py-2.5 px-4 text-xs inline-flex items-center justify-center gap-2 rounded-md"
                          >
                            <Smartphone className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              Pay ₹{safeUpiAmount.toLocaleString('en-IN')} with UPI App
                            </span>
                          </a>
                          <p className="text-[10px] leading-snug text-[var(--rca-ink-muted)]">
                            Works with GPay, PhonePe, Paytm &amp; BHIM on mobile. On desktop, scan the QR above.
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label
                          htmlFor="pay-purpose"
                          className="block font-ui text-[11px] uppercase tracking-[0.14em] mb-1"
                        >
                          Payment Stage
                        </label>
                        <select
                          id="pay-purpose"
                          value={purpose}
                          onChange={(e) =>
                            setPurpose(e.target.value as 'advance' | 'balance' | 'full')
                          }
                          className="w-full border border-[var(--rca-border-strong)] px-3 py-2 text-sm"
                        >
                          <option value="full">Full Payment</option>
                          <option value="advance">Advance Payment</option>
                          <option value="balance">Balance Payment</option>
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor="pay-amt"
                          className="block font-ui text-[11px] uppercase tracking-[0.14em] mb-1"
                        >
                          Amount (INR)
                        </label>
                        <input
                          id="pay-amt"
                          type="number"
                          min={1}
                          max={order.outstandingInr}
                          value={manualAmount}
                          onChange={(e) => setManualAmount(Number(e.target.value) || 0)}
                          className="w-full border border-[var(--rca-border-strong)] px-3 py-2 text-sm"
                        />
                        {!upiAmountValid && (
                          <p className="mt-1 text-[11px] text-[var(--rca-danger)]">
                            Enter an amount between ₹1 and ₹{order.outstandingInr.toLocaleString('en-IN')}.
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setPurpose('advance');
                            setManualAmount(Math.min(order.outstandingInr, Math.max(1, Math.round(order.totalInr * 0.7))));
                          }}
                          className="border border-[var(--rca-border-strong)] bg-[var(--rca-canvas-warm)] px-2.5 py-1.5 font-ui text-[10px] uppercase tracking-[0.1em] hover:border-[var(--rca-gold)]"
                        >
                          70% Advance
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPurpose(order.paidAmountInr > 0 ? 'balance' : 'full');
                            setManualAmount(Math.max(1, order.outstandingInr));
                          }}
                          className="border border-[var(--rca-border-strong)] bg-[var(--rca-canvas-warm)] px-2.5 py-1.5 font-ui text-[10px] uppercase tracking-[0.1em] hover:border-[var(--rca-gold)]"
                        >
                          {order.paidAmountInr > 0 ? '30% Balance' : 'Full Due'}
                        </button>
                      </div>
                      <div className="border-t border-[var(--rca-border)] pt-3 text-[11px] text-[var(--rca-ink-muted)] space-y-1">
                        <p>
                          Payee: <span className="font-medium text-[var(--rca-ink)]">{upiName}</span>
                        </p>
                        <p>
                          Order Ref: <span className="font-medium text-[var(--rca-ink)]">{order.orderRef}</span>
                        </p>
                      </div>
                    </div>
                  </div>

                  <form onSubmit={submitManualUpi} className="space-y-4 border-t border-[var(--rca-border)] pt-4">
                    <SignInRequiredBanner actionLabel="submit your transaction ID and payment time" />
                    <p className="text-xs text-[var(--rca-ink-secondary)]">
                      After scanning and paying in your UPI app, enter your <strong>Transaction ID / UTR</strong> and the{' '}
                      <strong>exact Payment Date &amp; Time</strong> shown in your app so the studio can match and verify it:
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="utr" className="block font-ui text-xs uppercase tracking-[0.12em] mb-1">
                          UTR / Transaction ID *
                        </label>
                        <input
                          id="utr"
                          required
                          value={utrNumber}
                          onChange={(e) => setUtrNumber(e.target.value)}
                          placeholder="e.g. 435012345678"
                          className="w-full border border-[var(--rca-border-strong)] px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label htmlFor="txn-time" className="block font-ui text-xs uppercase tracking-[0.12em] mb-1">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3 text-[var(--rca-gold-text)]" />
                            <span>Payment Date &amp; Time *</span>
                          </span>
                        </label>
                        <input
                          id="txn-time"
                          type="datetime-local"
                          required
                          value={transactionTime}
                          onChange={(e) => setTransactionTime(e.target.value)}
                          className="w-full border border-[var(--rca-border-strong)] px-3 py-2 text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="payer-upi" className="block font-ui text-xs uppercase tracking-[0.12em] mb-1">
                        Paid From (UPI ID / App Name — Optional)
                      </label>
                      <input
                        id="payer-upi"
                        value={payerUpiId}
                        onChange={(e) => setPayerUpiId(e.target.value)}
                        placeholder="e.g. name@okaxis or GPay"
                        className="w-full border border-[var(--rca-border-strong)] px-3 py-2 text-sm"
                      />
                    </div>
                    {feedback && (
                      <div
                        className={`p-3 border text-xs space-y-1.5 ${
                          feedback.ok
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-[#1F6E4A]'
                            : 'border-red-500/40 bg-red-500/10 text-[#9E2A2B]'
                        }`}
                      >
                        <p>{feedback.text}</p>
                        {feedback.ok && (
                          <Link href="/dashboard" className="inline-block font-medium underline">
                            View submission &amp; live status in Collector Dashboard →
                          </Link>
                        )}
                      </div>
                    )}
                    <button
                      type="submit"
                      disabled={!isSignedIn || submitting}
                      className="w-full rca-btn-primary py-3 text-xs"
                    >
                      {!isSignedIn
                        ? 'Sign In Above to Submit Transaction'
                        : submitting
                        ? 'Submitting...'
                        : 'Submit payment for verification'}
                    </button>
                  </form>
                </div>
              </>
            )}

            <div className="text-right">
              <a
                href={whatsappSummaryUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-ui uppercase tracking-[0.14em] underline text-[var(--rca-ink-secondary)]"
              >
                WhatsApp
              </a>
            </div>
          </div>
        </div>

        {/* Payment Ledger */}
        {payments.length > 0 && (
          <div className="border border-[var(--rca-border)] bg-white p-6">
            <h2 className="font-display text-2xl text-[var(--rca-ink)] mb-4">Payment Attempts &amp; Ledger</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--rca-border)] font-ui uppercase tracking-[0.14em] text-[var(--rca-ink-muted)]">
                  <tr>
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4">Method</th>
                    <th className="py-2 pr-4">Stage</th>
                    <th className="py-2 pr-4">Amount</th>
                    <th className="py-2 pr-4">Reference / UTR</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--rca-border)]">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 pr-4">{p.createdAt.slice(0, 10)}</td>
                      <td className="py-3 pr-4 uppercase">{p.method.replace(/_/g, ' ')}</td>
                      <td className="py-3 pr-4 capitalize">{p.purpose}</td>
                      <td className="py-3 pr-4">₹{p.amountInr.toLocaleString('en-IN')}</td>
                      <td className="py-3 pr-4">
                        <span>{p.razorpayPaymentId || p.utrNumber || '—'}</span>
                        {p.transactionTime && (
                          <p className="text-[10px] text-[var(--rca-ink-muted)]">
                            Paid @ {p.transactionTime.replace('T', ' ')}
                          </p>
                        )}
                      </td>
                      <td className="py-3">
                        <span className="font-ui uppercase tracking-[0.12em]">
                          {p.status === 'manual_review'
                            ? 'Payment submitted for verification'
                            : p.status === 'paid'
                            ? 'Verified & Paid'
                            : p.status === 'failed'
                            ? 'Rejected / Mismatch'
                            : p.status.replace(/_/g, ' ')}
                        </span>
                        {p.manuallyVerified && (
                          <span className="ml-2 border border-[var(--rca-gold)] px-2 py-0.5 text-[10px] uppercase">
                            Manually Verified
                          </span>
                        )}
                        {(p.verificationNote || p.rejectedReason) && (
                          <p className="text-[10px] text-[var(--rca-ink-muted)] mt-0.5">
                            {p.rejectedReason ? `Note: ${p.rejectedReason}` : p.verificationNote}
                          </p>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
