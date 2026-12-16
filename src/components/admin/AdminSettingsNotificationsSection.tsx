'use client';

import { useState } from 'react';
import { Bell, CheckCircle2, Mail, ShieldCheck, Smartphone, Sparkles } from 'lucide-react';
import { requestAndGetAdminFcmToken } from '@/lib/firebase/fcm';
import { updateClientUserProfileInFirestore } from '@/lib/firebase/clientSync';
import type { NotificationSettings, SiteSettingsHome, UserProfileRecord } from '@/types/rca';

interface AdminSettingsNotificationsSectionProps {
  siteSettings: SiteSettingsHome;
  onUpdateSettings: (next: SiteSettingsHome) => void;
  onSaveSettings: (next: SiteSettingsHome) => Promise<void>;
  users: UserProfileRecord[];
  actorEmail: string;
  currentUid?: string;
  getAuthHeaders: () => Promise<Record<string, string>>;
  notify: (msg: string) => void;
  setError: (msg: string) => void;
  refreshOverview: () => Promise<void>;
}

const DEFAULT_NOTIF: NotificationSettings = {
  fcmEnabled: false,
  notifyOnNewUser: true,
  notifyOnEveryLogin: false,
  notifyOnNewSubmission: true,
  notifyOnPayment: true,
  emailAdminOnNewEnquiry: true,
  emailAdminOnNewWorkshop: true,
  emailAdminOnNewContact: true,
  emailAdminOnPayment: true,
  emailUserWelcomeOnFirstSignIn: true,
  emailUserOnOrderCreated: true,
  emailUserOnPaymentLink: true,
  emailUserOnPaymentVerified: true,
};

interface ToggleItem {
  key: keyof NotificationSettings;
  title: string;
  description: string;
}

const FCM_TOGGLES: ToggleItem[] = [
  {
    key: 'fcmEnabled',
    title: 'Enable FCM Push Notifications (Master Switch)',
    description: 'Send real-time Firebase Cloud Messaging push alerts to registered admin browsers & Android/Flutter app.',
  },
  {
    key: 'notifyOnNewUser',
    title: 'Push Alert on New User Sign-Up',
    description: 'Notify admin devices via FCM when a new collector creates an account for the first time.',
  },
  {
    key: 'notifyOnEveryLogin',
    title: 'Push Alert on Every User Sign-In',
    description: 'Receive an FCM notification whenever any returning collector signs in (no login DB logs stored).',
  },
  {
    key: 'notifyOnNewSubmission',
    title: 'Push Alert on Form Submissions',
    description: 'Trigger FCM push notifications for new Enquiries, Workshop Registrations, and Contact Studio messages.',
  },
  {
    key: 'notifyOnPayment',
    title: 'Push Alert on Payments & UPI Submissions',
    description: 'Trigger FCM push notification immediately when Razorpay confirms payment or a collector submits a UTR.',
  },
];

const ADMIN_EMAIL_TOGGLES: ToggleItem[] = [
  {
    key: 'emailAdminOnNewEnquiry',
    title: 'Email Admin on New Custom Commission / Order Enquiry',
    description: 'Send an instant studio notification email to Admin recipients when a collector requests an artwork or commission.',
  },
  {
    key: 'emailAdminOnNewWorkshop',
    title: 'Email Admin on New Workshop Registration',
    description: 'Send an email alert to Admin recipients whenever someone registers for an offline, online, or private workshop.',
  },
  {
    key: 'emailAdminOnNewContact',
    title: 'Email Admin on New Contact Studio Message',
    description: 'Forward Contact Us form submissions directly to the Admin email inbox.',
  },
  {
    key: 'emailAdminOnPayment',
    title: 'Email Admin on Payment / Manual UPI Updates',
    description: 'Alert Admin when a Razorpay payment settles or when a customer submits a manual UPI Transaction ID.',
  },
];

const USER_EMAIL_TOGGLES: ToggleItem[] = [
  {
    key: 'emailUserWelcomeOnFirstSignIn',
    title: 'Send Welcome Email on First Sign-In',
    description: 'Automatically welcome first-time collectors by email right after Google Sign-In.',
  },
  {
    key: 'emailUserOnOrderCreated',
    title: 'Email Customer When Order Is Created',
    description: 'Automatically email the collector their Order Reference and Payment Portal link when you create an order.',
  },
  {
    key: 'emailUserOnPaymentLink',
    title: 'Email Customer When Sending Razorpay Payment Link',
    description: 'Send a formatted checkout email whenever you generate and dispatch a Razorpay link or QR.',
  },
  {
    key: 'emailUserOnPaymentVerified',
    title: 'Email Customer Payment Receipt After Verification',
    description: 'Send confirmation receipt automatically once Razorpay verifies or Admin approves a manual UPI payment.',
  },
];

export function AdminSettingsNotificationsSection({
  siteSettings,
  onUpdateSettings,
  onSaveSettings,
  users,
  actorEmail,
  currentUid,
  getAuthHeaders,
  notify,
  setError,
  refreshOverview,
}: AdminSettingsNotificationsSectionProps) {
  const [saving, setSaving] = useState(false);
  const [registeringFcm, setRegisteringFcm] = useState(false);
  const [browserTokenPreview, setBrowserTokenPreview] = useState<string>('');

  const notif: NotificationSettings = {
    ...DEFAULT_NOTIF,
    ...(siteSettings.notificationSettings || {}),
  };

  const adminUsers = users.filter((u) => u.isAdmin || u.role === 'owner' || u.role === 'editor');
  const totalRegisteredTokens = adminUsers.reduce(
    (sum, u) => sum + (Array.isArray(u.fcmTokens) ? u.fcmTokens.length : 0),
    0
  );

  const toggleFlag = (key: keyof NotificationSettings) => {
    const nextVal = !notif[key];
    onUpdateSettings({
      ...siteSettings,
      notificationSettings: {
        ...DEFAULT_NOTIF,
        ...(siteSettings.notificationSettings || {}),
        [key]: nextVal,
      },
    });
  };

  const handleSaveSettings = async () => {
    setSaving(true);
    try {
      const updatedSettings: SiteSettingsHome = {
        ...siteSettings,
        notificationSettings: notif,
      };
      await onSaveSettings(updatedSettings);
      await refreshOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save notification settings');
    } finally {
      setSaving(false);
    }
  };

  const handleRegisterThisBrowserFcm = async () => {
    setRegisteringFcm(true);
    setError('');
    try {
      const token = await requestAndGetAdminFcmToken();
      setBrowserTokenPreview(token);
      const headers = await getAuthHeaders();
      await fetch('/api/user/dashboard', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ addFcmToken: token }),
      });

      if (currentUid) {
        const currentAdmin = users.find((u) => u.uid === currentUid);
        const existingTokens = new Set(currentAdmin?.fcmTokens || []);
        existingTokens.add(token);
        await updateClientUserProfileInFirestore(currentUid, {
          fcmTokens: Array.from(existingTokens).slice(-10),
        }).catch(() => {});
      }

      if (!notif.fcmEnabled) {
        const nextNotif = { ...notif, fcmEnabled: true };
        const nextSettings = { ...siteSettings, notificationSettings: nextNotif };
        onUpdateSettings(nextSettings);
        await onSaveSettings(nextSettings);
      }

      notify('Push notifications enabled & device FCM token saved for admin alerts.');
      await refreshOverview();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not enable browser push notifications. Verify browser permission and NEXT_PUBLIC_FIREBASE_VAPID_KEY.'
      );
    } finally {
      setRegisteringFcm(false);
    }
  };

  const renderToggleGroup = (
    title: string,
    subtitle: string,
    icon: React.ReactNode,
    items: ToggleItem[]
  ) => (
    <div className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 shadow-xs space-y-4">
      <div className="flex items-start justify-between gap-3 border-b border-[var(--rca-border)] pb-4">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--rca-gold)]/35 bg-[var(--rca-gold-tint)] text-[var(--rca-gold-text)]">
            {icon}
          </div>
          <div>
            <h3 className="font-display text-xl font-medium text-[var(--rca-ink)]">{title}</h3>
            <p className="text-xs text-[var(--rca-ink-muted)] mt-0.5">{subtitle}</p>
          </div>
        </div>
      </div>

      <div className="divide-y divide-[var(--rca-border)]">
        {items.map((item) => {
          const checked = Boolean(notif[item.key]);
          return (
            <label
              key={item.key}
              className="flex cursor-pointer items-center justify-between gap-4 py-3.5 first:pt-1 last:pb-1"
            >
              <div>
                <p className="text-sm font-medium text-[var(--rca-ink)]">{item.title}</p>
                <p className="text-xs text-[var(--rca-ink-secondary)] mt-0.5">{item.description}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={checked}
                onClick={() => toggleFlag(item.key)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                  checked
                    ? 'border-[var(--rca-gold)] bg-[var(--rca-gold)]'
                    : 'border-[var(--rca-border-strong)] bg-[var(--rca-surface-muted)]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    checked ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </label>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--rca-gold)]/40 bg-[var(--rca-gold-tint)] px-3 py-1 font-ui text-[10px] uppercase tracking-[0.18em] text-[var(--rca-gold-text)]">
              <Sparkles className="h-3.5 w-3.5" /> Alert Controls &amp; FCM Push
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-medium text-[var(--rca-ink)]">
              Notification Preferences &amp; Email Routing
            </h2>
            <p className="text-xs text-[var(--rca-ink-secondary)] max-w-2xl leading-relaxed">
              Decide whether Admin receives live FCM push notifications on this browser / Flutter Admin app,
              and control exactly which transactional emails go to Admin vs Collectors.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSaveSettings}
            disabled={saving}
            className="rca-btn-primary rounded-xl px-5 py-2.5 text-xs disabled:opacity-60"
          >
            <CheckCircle2 className="h-4 w-4" />
            {saving ? 'Saving Preferences...' : 'Save Settings'}
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] px-4 py-3">
            <p className="font-ui text-[10px] uppercase tracking-[0.14em] text-[var(--rca-ink-muted)]">
              Admin Alert Inbox
            </p>
            <p className="mt-1 truncate text-sm font-medium text-[var(--rca-ink)]">{actorEmail}</p>
          </div>
          <div className="rounded-xl border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] px-4 py-3">
            <p className="font-ui text-[10px] uppercase tracking-[0.14em] text-[var(--rca-ink-muted)]">
              Registered FCM Devices
            </p>
            <p className="mt-1 text-sm font-medium text-[var(--rca-gold-text)]">
              {totalRegisteredTokens} active token{totalRegisteredTokens === 1 ? '' : 's'} ({adminUsers.length} admin account
              {adminUsers.length === 1 ? '' : 's'})
            </p>
          </div>
          <div className="rounded-xl border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] px-4 py-3 flex items-center justify-between gap-3">
            <div>
              <p className="font-ui text-[10px] uppercase tracking-[0.14em] text-[var(--rca-ink-muted)]">
                This Browser Push
              </p>
              <p className="mt-1 text-xs text-[var(--rca-ink-secondary)]">
                {browserTokenPreview ? 'Token synced' : 'Register device for FCM'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleRegisterThisBrowserFcm}
              disabled={registeringFcm}
              className="rca-btn-secondary rounded-lg px-3 py-2 text-[10px] disabled:opacity-60 shrink-0"
            >
              <Smartphone className="h-3.5 w-3.5" />
              {registeringFcm ? 'Connecting...' : 'Enable Push'}
            </button>
          </div>
        </div>
      </div>

      {/* FCM Section */}
      {renderToggleGroup(
        'FCM Push Notifications (Web & Flutter Admin App)',
        'Delivered in real time without storing login/email history logs in your database.',
        <Bell className="h-5 w-5" />,
        FCM_TOGGLES
      )}

      {/* Email Sections */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {renderToggleGroup(
          'Emails Sent to Admin',
          'Choose which studio submissions or payments email the Admin team.',
          <ShieldCheck className="h-5 w-5" />,
          ADMIN_EMAIL_TOGGLES
        )}
        {renderToggleGroup(
          'Emails Sent to Collectors / Users',
          'Choose which automated lifecycle emails collectors receive.',
          <Mail className="h-5 w-5" />,
          USER_EMAIL_TOGGLES
        )}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSaveSettings}
          disabled={saving}
          className="rca-btn-primary rounded-xl px-6 py-3 text-xs disabled:opacity-60"
        >
          <CheckCircle2 className="h-4 w-4" />
          {saving ? 'Saving Preferences...' : 'Save Notification Settings'}
        </button>
      </div>
    </div>
  );
}
