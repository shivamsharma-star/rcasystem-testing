'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, Mail, MessageCircle, ShieldCheck, X } from 'lucide-react';
import type { UserProfileRecord } from '@/types/rca';
import { ExportButtons } from './ExportButtons';

interface AdminUsersOutreachSectionProps {
  users: UserProfileRecord[];
  selectedUserEmails: string[];
  onSelectedUserEmailsChange: (emails: string[]) => void;
  onOpenEmailSingle: (email: string) => void;
  onOpenEmailSelected: () => void;
  onOpenEmailAll: () => void;
  onToggleAdmin: (uid: string, nextIsAdmin: boolean) => Promise<void>;
  onGrantAdminByEmail: (email: string, isAdmin: boolean) => Promise<void>;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

export function cleanWhatsAppDigits(raw?: string): string {
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppHref(phone: string | undefined, message: string): string | null {
  const digits = cleanWhatsAppDigits(phone);
  if (digits.length < 10) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function AdminUsersOutreachSection({
  users,
  selectedUserEmails,
  onSelectedUserEmailsChange,
  onOpenEmailSingle,
  onOpenEmailSelected,
  onOpenEmailAll,
  onToggleAdmin,
  onGrantAdminByEmail,
  onNotify,
  onError,
}: AdminUsersOutreachSectionProps) {
  const [userQuery, setUserQuery] = useState('');
  const [userFilter, setUserFilter] = useState<'all' | 'admins' | 'collectors'>('all');
  const [whatsappTemplate, setWhatsappTemplate] = useState(
    'Hello {name}, greetings from Richa Chandrawanshi Arts! We wanted to share an update on our latest resin artworks and upcoming workshops.'
  );
  const [staffEmail, setStaffEmail] = useState('');
  const [staffIsAdmin, setStaffIsAdmin] = useState(true);
  const [pendingAdminAction, setPendingAdminAction] = useState<
    | { kind: 'toggle'; user: UserProfileRecord; nextIsAdmin: boolean }
    | { kind: 'grant_email'; email: string; isAdmin: boolean }
    | null
  >(null);
  const [savingAdminAction, setSavingAdminAction] = useState(false);

  const handleConfirmAdminAction = async () => {
    if (!pendingAdminAction || savingAdminAction) return;
    setSavingAdminAction(true);
    try {
      if (pendingAdminAction.kind === 'toggle') {
        const { user, nextIsAdmin } = pendingAdminAction;
        await onToggleAdmin(user.uid, nextIsAdmin);
        onNotify(
          `${user.email} ${nextIsAdmin ? 'promoted to Admin.' : 'changed to User.'}`
        );
      } else {
        const { email, isAdmin } = pendingAdminAction;
        await onGrantAdminByEmail(email, isAdmin);
        onNotify(
          `Updated ${email} as ${isAdmin ? 'Admin (Full Dashboard Access)' : 'Standard User'}.`
        );
        setStaffEmail('');
      }
      setPendingAdminAction(null);
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Unable to update role');
    } finally {
      setSavingAdminAction(false);
    }
  };

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (userFilter === 'admins' && !u.isAdmin) return false;
      if (userFilter === 'collectors' && u.isAdmin) return false;
      if (q) {
        const hay = `${u.displayName} ${u.email} ${u.whatsappNumber || ''} ${u.instagramId || ''} ${u.defaultAddress?.city || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, userQuery, userFilter]);

  const selectedUsersWithWhatsapp = useMemo(
    () =>
      users.filter(
        (u) => selectedUserEmails.includes(u.email) && Boolean(cleanWhatsAppDigits(u.whatsappNumber))
      ),
    [users, selectedUserEmails]
  );

  return (
    <div className="space-y-6">
      <div className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--rca-border)] pb-4">
          <div>
            <p className="font-ui text-xs uppercase tracking-[0.18em] text-[var(--rca-gold-text)]">
              Signed-In Users Directory
            </p>
            <h2 className="font-display text-2xl sm:text-3xl text-[var(--rca-ink)]">
              Registered Users ({users.length})
            </h2>
            <p className="text-xs text-[var(--rca-ink-secondary)] mt-1">
              Select signed-in users to send emails or message them directly on WhatsApp.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ExportButtons
              compact
              buildDataset={() => ({
                filenameBase: `rca-users-${new Date().toISOString().slice(0, 10)}`,
                title: 'Registered Users Directory',
                subtitle: `Filter: ${userFilter} (${filteredUsers.length} users)`,
                headers: ['Name', 'Email', 'WhatsApp', 'Instagram', 'City', 'Role', 'Last Login'],
                rows: filteredUsers.map((u) => [
                  u.displayName,
                  u.email,
                  u.whatsappNumber || '',
                  u.instagramId || '',
                  u.defaultAddress?.city || '',
                  u.isAdmin ? 'Admin' : 'User',
                  u.lastLoginAt ? u.lastLoginAt.slice(0, 16).replace('T', ' ') : '',
                ]),
              })}
            />
            <button
              type="button"
              disabled={selectedUserEmails.length === 0}
              onClick={onOpenEmailSelected}
              className="rca-btn-primary px-4 py-2 text-xs"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>Email Selected ({selectedUserEmails.length})</span>
            </button>
            <button
              type="button"
              disabled={!users.length}
              onClick={onOpenEmailAll}
              className="rca-btn-secondary px-4 py-2 text-xs"
            >
              Email All Users
            </button>
            {selectedUserEmails.length > 0 && (
              <a
                href={`mailto:?bcc=${encodeURIComponent(selectedUserEmails.join(','))}`}
                className="inline-flex items-center gap-1.5 border border-[var(--rca-border-strong)] px-3.5 py-2 font-ui text-[11px] uppercase tracking-[0.12em] hover:border-[var(--rca-gold)]"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>Mail App (BCC)</span>
              </a>
            )}
          </div>
        </div>

        {/* WhatsApp Message Template Box for Quick One-Click Send */}
        <div className="border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-ui text-[10px] uppercase tracking-[0.14em] text-[#1F6E4A] inline-flex items-center gap-1.5">
              <MessageCircle className="h-3.5 w-3.5" />
              Quick WhatsApp Message Template (use {'{name}'} for user&apos;s name)
            </span>
            {selectedUsersWithWhatsapp.length > 0 && (
              <span className="text-[11px] text-[var(--rca-ink-muted)]">
                {selectedUsersWithWhatsapp.length} selected user(s) have WhatsApp numbers
              </span>
            )}
          </div>
          <textarea
            rows={2}
            value={whatsappTemplate}
            onChange={(e) => setWhatsappTemplate(e.target.value)}
            className="w-full border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-3 py-2 text-xs"
          />
          {selectedUsersWithWhatsapp.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {selectedUsersWithWhatsapp.map((u) => {
                const msg = whatsappTemplate.replace(/\{name\}/g, u.displayName || 'there');
                const href = buildWhatsAppHref(u.whatsappNumber, msg);
                if (!href) return null;
                return (
                  <a
                    key={`wa-sel-${u.uid}`}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 border border-[#25D366]/60 bg-[#19281E] text-white px-3 py-1.5 font-ui text-[10px] uppercase tracking-[0.12em] hover:bg-[#25D366] hover:text-[#111111] transition-colors"
                  >
                    <MessageCircle className="h-3 w-3" />
                    <span>WhatsApp {u.displayName}</span>
                  </a>
                );
              })}
            </div>
          )}
        </div>

        {/* Search + Filter + Select */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <input
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
              placeholder="Search users by name, email, phone, or city..."
              className="border border-[var(--rca-border-strong)] px-3 py-2 w-full sm:w-64"
            />
            {(
              [
                ['all', `All (${users.length})`],
                ['admins', `Admins (${users.filter((u) => u.isAdmin).length})`],
                ['collectors', `Collectors (${users.filter((u) => !u.isAdmin).length})`],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setUserFilter(k)}
                className={`border px-3 py-1.5 font-ui text-[10px] uppercase tracking-[0.12em] ${
                  userFilter === k
                    ? 'border-[var(--rca-cta-border)] bg-[var(--rca-cta-bg)] text-[var(--rca-cta-text)] font-medium'
                    : 'border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] text-[var(--rca-ink-secondary)]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {filteredUsers.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onSelectedUserEmailsChange(
                    Array.from(new Set(filteredUsers.map((u) => u.email).filter(Boolean)))
                  )
                }
                className="border border-[var(--rca-border-strong)] px-2.5 py-1.5 font-ui text-[10px] uppercase tracking-[0.12em]"
              >
                Select All ({filteredUsers.length})
              </button>
              {selectedUserEmails.length > 0 && (
                <button
                  type="button"
                  onClick={() => onSelectedUserEmailsChange([])}
                  className="border border-[var(--rca-border-strong)] px-2.5 py-1.5 font-ui text-[10px] uppercase tracking-[0.12em]"
                >
                  Clear
                </button>
              )}
            </div>
          )}
        </div>

        {/* Users List */}
        {filteredUsers.length === 0 ? (
          <p className="text-xs text-[var(--rca-ink-muted)] py-6 text-center">
            No signed-in users found.
          </p>
        ) : (
          <div className="divide-y divide-[var(--rca-border)] border border-[var(--rca-border)]">
            {filteredUsers.map((u) => {
              const checked = selectedUserEmails.includes(u.email);
              const waHref = buildWhatsAppHref(
                u.whatsappNumber,
                whatsappTemplate.replace(/\{name\}/g, u.displayName || 'there')
              );
              return (
                <div
                  key={u.uid}
                  className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      aria-label={`Select ${u.displayName}`}
                      onChange={(e) => {
                        if (e.target.checked) {
                          onSelectedUserEmailsChange(
                            Array.from(new Set([...selectedUserEmails, u.email]))
                          );
                        } else {
                          onSelectedUserEmailsChange(
                            selectedUserEmails.filter((x) => x !== u.email)
                          );
                        }
                      }}
                      className="h-4 w-4 accent-[var(--rca-gold)] shrink-0"
                    />
                    {u.photoURL ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={u.photoURL}
                        alt={u.displayName}
                        className="h-9 w-9 rounded-full object-cover border border-[var(--rca-border)] shrink-0"
                      />
                    ) : (
                      <div className="h-9 w-9 rounded-full bg-[var(--rca-surface-muted)] flex items-center justify-center font-ui text-xs shrink-0">
                        {(u.displayName || 'U')[0].toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-medium text-sm text-[var(--rca-ink)] truncate">
                        {u.displayName}
                      </p>
                      <p className="text-[var(--rca-ink-muted)] truncate">
                        {u.email}
                        {u.whatsappNumber ? ` · WhatsApp: ${u.whatsappNumber}` : ''}
                        {u.defaultAddress?.city ? ` · ${u.defaultAddress.city}` : ''}
                      </p>
                      <p className="text-[11px] text-[var(--rca-ink-muted)]">
                        Last login: {u.lastLoginAt ? u.lastLoginAt.slice(0, 10) : '—'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span
                      className={`border px-2.5 py-1 font-ui text-[10px] uppercase tracking-[0.12em] ${
                        u.isAdmin
                          ? 'bg-emerald-500/12 text-[var(--rca-success)] border-emerald-500/35'
                          : 'bg-[var(--rca-surface-muted)] text-[var(--rca-ink-muted)] border-[var(--rca-border-strong)]'
                      }`}
                    >
                      {u.isAdmin ? 'Admin' : 'User'}
                    </span>

                    <button
                      type="button"
                      onClick={() => onOpenEmailSingle(u.email)}
                      className="inline-flex items-center gap-1 border border-[var(--rca-border-strong)] px-3 py-1.5 font-ui text-[10px] uppercase tracking-[0.12em] hover:border-[var(--rca-gold)]"
                    >
                      <Mail className="h-3 w-3" />
                      <span>Email</span>
                    </button>

                    {waHref ? (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 border border-[#25D366]/60 bg-[#19281E] text-white px-3 py-1.5 font-ui text-[10px] uppercase tracking-[0.12em] hover:bg-[#25D366] hover:text-[#111111] transition-colors"
                      >
                        <MessageCircle className="h-3 w-3" />
                        <span>WhatsApp</span>
                      </a>
                    ) : (
                      <span
                        title="User has not added a WhatsApp number yet"
                        className="border border-[var(--rca-border)] px-2.5 py-1.5 font-ui text-[10px] uppercase tracking-[0.1em] text-[var(--rca-ink-muted)] opacity-60"
                      >
                        No Phone
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        setPendingAdminAction({
                          kind: 'toggle',
                          user: u,
                          nextIsAdmin: !u.isAdmin,
                        })
                      }
                      className="border border-[var(--rca-border-strong)] px-3 py-1.5 font-ui text-[10px] uppercase tracking-[0.12em] hover:border-[var(--rca-gold)]"
                    >
                      {u.isAdmin ? 'Revoke Admin' : 'Make Admin'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Grant Admin Access by Email */}
      <div className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 space-y-4 max-w-xl">
        <h3 className="font-display text-xl text-[var(--rca-ink)] inline-flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[var(--rca-gold-text)]" />
          <span>Grant Access by Email</span>
        </h3>
        <div className="space-y-3 text-xs">
          <input
            type="email"
            value={staffEmail}
            onChange={(e) => setStaffEmail(e.target.value)}
            placeholder="staff@example.com"
            className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
          />
          <select
            value={staffIsAdmin ? 'admin' : 'collector'}
            onChange={(e) => setStaffIsAdmin(e.target.value === 'admin')}
            className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
          >
            <option value="admin">Admin (Full Dashboard Access)</option>
            <option value="collector">Standard User (Public Site Only)</option>
          </select>
          <button
            type="button"
            onClick={() => {
              const cleanEmail = staffEmail.trim().toLowerCase();
              if (!cleanEmail || !cleanEmail.includes('@')) {
                onError('Please enter a valid registered email address.');
                return;
              }
              setPendingAdminAction({
                kind: 'grant_email',
                email: cleanEmail,
                isAdmin: staffIsAdmin,
              });
            }}
            className="rca-btn-primary px-5 py-2.5 text-xs"
          >
            Save User Access
          </button>
        </div>
      </div>

      {/* Confirmation Modal for Admin Role Changes */}
      {pendingAdminAction && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="rca-admin-role-confirm-title"
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => {
            if (!savingAdminAction) setPendingAdminAction(null);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--rca-gold)]/60 bg-[var(--rca-card)] p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 font-ui text-[10px] uppercase tracking-[0.16em] text-amber-600 font-semibold">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Confirm Role Change
                </span>
                <h3
                  id="rca-admin-role-confirm-title"
                  className="font-display text-2xl text-[var(--rca-ink)]"
                >
                  {pendingAdminAction.kind === 'toggle'
                    ? pendingAdminAction.nextIsAdmin
                      ? 'Make this user an Admin?'
                      : 'Revoke Admin access?'
                    : pendingAdminAction.isAdmin
                    ? 'Grant Admin access by email?'
                    : 'Set user as Standard User?'}
                </h3>
              </div>
              <button
                type="button"
                disabled={savingAdminAction}
                onClick={() => setPendingAdminAction(null)}
                aria-label="Close confirmation dialog"
                className="p-1 text-[var(--rca-ink-muted)] hover:text-[var(--rca-ink)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-4 text-xs space-y-1">
              <p>
                <strong>Email:</strong>{' '}
                {pendingAdminAction.kind === 'toggle'
                  ? pendingAdminAction.user.email
                  : pendingAdminAction.email}
              </p>
              {pendingAdminAction.kind === 'toggle' && (
                <p>
                  <strong>Name:</strong> {pendingAdminAction.user.displayName}
                </p>
              )}
              <p>
                <strong>New Role:</strong>{' '}
                {(pendingAdminAction.kind === 'toggle'
                  ? pendingAdminAction.nextIsAdmin
                  : pendingAdminAction.isAdmin)
                  ? 'Admin (Full Dashboard Access)'
                  : 'Standard User (Public Site Only)'}
              </p>
            </div>

            <p className="text-xs text-[var(--rca-ink-secondary)]">
              {(pendingAdminAction.kind === 'toggle'
                ? pendingAdminAction.nextIsAdmin
                : pendingAdminAction.isAdmin)
                ? 'Are you sure? Admins can view all orders, enquiries, users, settings, and permanently delete records.'
                : 'Are you sure? This user will immediately lose access to the Admin Dashboard.'}
            </p>

            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={savingAdminAction}
                onClick={() => setPendingAdminAction(null)}
                className="rca-btn-secondary px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingAdminAction}
                onClick={handleConfirmAdminAction}
                className="rca-btn-primary px-5 py-2 text-xs disabled:opacity-50"
              >
                {savingAdminAction
                  ? 'Saving...'
                  : (pendingAdminAction.kind === 'toggle'
                      ? pendingAdminAction.nextIsAdmin
                      : pendingAdminAction.isAdmin)
                  ? 'Yes, Save Admin Access'
                  : 'Yes, Confirm Change'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
