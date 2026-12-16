'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { GoogleAuthProvider, getRedirectResult, onAuthStateChanged, type User } from 'firebase/auth';
import {
  getFirebaseAuth,
  getStoredGoogleDriveToken,
  isFirebaseClientConfigured,
  setStoredGoogleDriveToken,
  signInWithGoogle,
  signInWithGoogleOneTapToken,
  signOutUser,
} from '@/lib/firebase/client';
import {
  syncSignedInUserToFirestore,
  updateClientUserProfileInFirestore,
} from '@/lib/firebase/clientSync';
import type { StaffRole, UserProfileRecord } from '@/types/rca';

interface AuthContextValue {
  user: User | null;
  profile: UserProfileRecord | null;
  favorites: string[];
  isAdmin: boolean;
  role: StaffRole;
  loading: boolean;
  isConfigured: boolean;
  driveConnected: boolean;
  previewStaffEmail: string | null;
  enablePreviewStaff: (email: string) => void;
  signInGoogle: () => Promise<void>;
  connectDriveWithGoogle: () => Promise<boolean>;
  signInWithOneTap: (credential: string) => Promise<void>;
  toggleFavorite: (artworkId: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
  getAuthHeaders: () => Promise<Record<string, string>>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  profile: null,
  favorites: [],
  isAdmin: false,
  role: 'customer',
  loading: true,
  isConfigured: false,
  driveConnected: false,
  previewStaffEmail: null,
  enablePreviewStaff: () => {},
  signInGoogle: async () => {},
  connectDriveWithGoogle: async () => false,
  signInWithOneTap: async () => {},
  toggleFavorite: async () => {},
  refreshProfile: async () => {},
  logout: async () => {},
  getAuthHeaders: async () => ({}),
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [role, setRole] = useState<StaffRole>('customer');
  const [loading, setLoading] = useState<boolean>(isFirebaseClientConfigured);
  const [previewStaffEmail, setPreviewStaffEmail] = useState<string | null>(null);
  const [driveAccessToken, setDriveAccessToken] = useState<string | null>(null);
  const favoritesRef = useRef<string[]>([]);
  const favRequestSeqRef = useRef(0);

  const setFavoritesSynced = useCallback((next: string[]) => {
    const deduped = Array.from(new Set(next.filter(Boolean)));
    favoritesRef.current = deduped;
    setFavorites(deduped);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem('rca_favorites', JSON.stringify(deduped));
      } catch {}
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const savedFavs = JSON.parse(window.localStorage.getItem('rca_favorites') || '[]') as string[];
      if (Array.isArray(savedFavs)) {
        const deduped = Array.from(new Set(savedFavs.filter(Boolean)));
        favoritesRef.current = deduped;
        setFavorites(deduped);
      }
    } catch {}
    const existingToken = getStoredGoogleDriveToken();
    if (existingToken) setDriveAccessToken(existingToken);
  }, []);

  const syncDriveTokenToServerIfAdmin = useCallback(
    async (firebaseUser: User, accessToken: string | null) => {
      if (!accessToken) return;
      try {
        const idToken = await firebaseUser.getIdToken();
        await fetch('/api/admin/google-drive', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            action: 'connect_from_signin',
            accessToken,
            connectedEmail: firebaseUser.email || '',
          }),
        });
      } catch {
        // Non-admin users or offline errors safely ignore
      }
    },
    []
  );

  const syncRole = useCallback(
    async (firebaseUser: User | null, explicitDriveToken?: string | null) => {
      if (!firebaseUser) {
        setRole('customer');
        setProfile(null);
        return;
      }
      const activeDriveToken = explicitDriveToken || getStoredGoogleDriveToken();
      if (activeDriveToken) {
        setDriveAccessToken(activeDriveToken);
      }
      try {
        // 1. Always sync user document directly into Cloud Firestore `users/{uid}`
        let clientSync: { profile: UserProfileRecord; isNewUser: boolean } | null = null;
        try {
          clientSync = await syncSignedInUserToFirestore(firebaseUser);
          if (clientSync?.profile) {
            setProfile(clientSync.profile);
            if (Array.isArray(clientSync.profile.favorites) && clientSync.profile.favorites.length > 0) {
              setFavoritesSynced(clientSync.profile.favorites);
            } else if (clientSync.isNewUser && favoritesRef.current.length > 0) {
              const guestFavs = favoritesRef.current;
              updateClientUserProfileInFirestore(firebaseUser.uid, { favorites: guestFavs }).catch(() => {});
            }
            if (clientSync.profile.isAdmin) {
              setRole('owner');
            }
          }
        } catch (fsErr) {
          console.warn('Direct Firestore users/{uid} sync warning:', fsErr);
        }

        // 2. Also notify server API (triggers welcome email + Admin SDK sync + FCM alert)
        const token = await firebaseUser.getIdToken();
        const googleName =
          firebaseUser.displayName ||
          firebaseUser.providerData?.find((p) => p?.displayName)?.displayName ||
          clientSync?.profile.displayName ||
          '';
        const syncRes = await fetch('/api/auth/sync-user', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            isNewClientUser: clientSync?.isNewUser || false,
            clientWelcomeEmailSent: clientSync?.profile.welcomeEmailSent ?? false,
            displayName: googleName,
          }),
        });

        let resolvedAdmin = Boolean(clientSync?.profile.isAdmin);
        if (syncRes.ok) {
          const syncData = (await syncRes.json()) as {
            synced?: boolean;
            welcomeEmail?: { sent: boolean; status: string } | null;
            user?: UserProfileRecord;
          };
          if (syncData.welcomeEmail?.sent) {
            await updateClientUserProfileInFirestore(firebaseUser.uid, {
              welcomeEmailSent: true,
              welcomeEmailStatus: syncData.welcomeEmail.status,
            }).catch(() => {});
          }
          if (syncData.synced && syncData.user) {
            resolvedAdmin = Boolean(clientSync?.profile.isAdmin || syncData.user.isAdmin);
            const serverFavs = Array.isArray(syncData.user.favorites) ? syncData.user.favorites : [];
            const clientFavs = Array.isArray(clientSync?.profile.favorites) ? clientSync.profile.favorites : [];
            const authoritativeFavs =
              clientFavs.length > 0
                ? clientFavs
                : serverFavs.length > 0
                ? serverFavs
                : favoritesRef.current;

            if (authoritativeFavs.length > 0) {
              setFavoritesSynced(authoritativeFavs);
            }
            setProfile((prev) => ({
              ...syncData.user!,
              ...prev,
              favorites: authoritativeFavs,
              isAdmin: resolvedAdmin,
            }));
          }
        }

        if (resolvedAdmin && activeDriveToken) {
          void syncDriveTokenToServerIfAdmin(firebaseUser, activeDriveToken);
        }

        if (resolvedAdmin) {
          setRole('owner');
          return;
        }
        if (clientSync?.profile) {
          setRole('customer');
          return;
        }

        const res = await fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = (await res.json()) as { role: StaffRole; isAdmin?: boolean };
          setRole(data.isAdmin ? 'owner' : 'customer');
          if (data.isAdmin && activeDriveToken) {
            void syncDriveTokenToServerIfAdmin(firebaseUser, activeDriveToken);
          }
          return;
        }
        const tokenResult = await firebaseUser.getIdTokenResult();
        const claimRole = tokenResult.claims?.role;
        if (claimRole === 'owner' || claimRole === 'editor') {
          setRole(claimRole);
          if (activeDriveToken) {
            void syncDriveTokenToServerIfAdmin(firebaseUser, activeDriveToken);
          }
        } else {
          setRole('customer');
        }
      } catch {
        setRole('customer');
      }
    },
    [syncDriveTokenToServerIfAdmin]
  );

  useEffect(() => {
    if (!isFirebaseClientConfigured) {
      const saved =
        typeof window !== 'undefined' ? window.localStorage.getItem('rca_preview_staff_email') : null;
      if (saved) {
        setPreviewStaffEmail(saved);
        setRole('owner');
      }
      setLoading(false);
      return;
    }

    const auth = getFirebaseAuth();
    if (!auth) {
      setLoading(false);
      return;
    }

    getRedirectResult(auth)
      .then((res) => {
        if (res) {
          const oauthCred = GoogleAuthProvider.credentialFromResult(res);
          if (oauthCred?.accessToken) {
            setStoredGoogleDriveToken(oauthCred.accessToken);
            setDriveAccessToken(oauthCred.accessToken);
          }
        }
      })
      .catch(() => {});

    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      await syncRole(nextUser);
      setLoading(false);
    });
    return () => unsub();
  }, [syncRole]);

  const signInGoogle = useCallback(async () => {
    const cred = await signInWithGoogle();
    const oauthCred = GoogleAuthProvider.credentialFromResult(cred);
    const token = oauthCred?.accessToken || getStoredGoogleDriveToken();
    if (token) {
      setDriveAccessToken(token);
    }
    await syncRole(cred.user, token);
  }, [syncRole]);

  const connectDriveWithGoogle = useCallback(async () => {
    const cred = await signInWithGoogle();
    const oauthCred = GoogleAuthProvider.credentialFromResult(cred);
    const token = oauthCred?.accessToken || getStoredGoogleDriveToken();
    if (token) {
      setStoredGoogleDriveToken(token);
      setDriveAccessToken(token);
      await syncDriveTokenToServerIfAdmin(cred.user, token);
      return true;
    }
    return false;
  }, [syncDriveTokenToServerIfAdmin]);

  const signInWithOneTap = useCallback(
    async (credential: string) => {
      const cred = await signInWithGoogleOneTapToken(credential);
      await syncRole(cred.user);
    },
    [syncRole]
  );

  const enablePreviewStaff = useCallback((email: string) => {
    const clean = email.trim().toLowerCase();
    if (!clean) return;
    setPreviewStaffEmail(clean);
    setRole('owner');
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('rca_preview_staff_email', clean);
    }
  }, []);

  const getAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const driveHeader: Record<string, string> = {};
    const token = driveAccessToken || getStoredGoogleDriveToken();
    if (token) {
      driveHeader['x-google-drive-token'] = token;
    }

    if (user) {
      const idToken = await user.getIdToken();
      return { Authorization: `Bearer ${idToken}`, ...driveHeader };
    }
    if (!isFirebaseClientConfigured && previewStaffEmail) {
      return {
        'x-rca-preview-staff': previewStaffEmail,
        'x-rca-preview-user': 'local-preview-owner',
        ...driveHeader,
      };
    }
    return driveHeader;
  }, [user, previewStaffEmail, driveAccessToken]);

  const toggleFavorite = useCallback(
    async (artworkId: string) => {
      const current = favoritesRef.current;
      const nextFavorites = current.includes(artworkId)
        ? current.filter((id) => id !== artworkId)
        : [...current, artworkId];

      const seq = ++favRequestSeqRef.current;
      setFavoritesSynced(nextFavorites);
      setProfile((prev) => (prev ? { ...prev, favorites: nextFavorites } : prev));

      if (user || previewStaffEmail) {
        if (user) {
          updateClientUserProfileInFirestore(user.uid, { favorites: nextFavorites }).catch(() => {});
        }
        try {
          const headers = await getAuthHeaders();
          const res = await fetch('/api/user/dashboard', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', ...headers },
            body: JSON.stringify({ favorites: nextFavorites }),
          });
          if (res.ok && seq === favRequestSeqRef.current) {
            const json = (await res.json()) as { profile?: UserProfileRecord | null };
            if (json.profile) {
              setProfile(json.profile);
              if (Array.isArray(json.profile.favorites)) {
                setFavoritesSynced(json.profile.favorites);
              }
            }
          }
        } catch {
          // Keep optimistic local favorite state
        }
      }
    },
    [user, previewStaffEmail, getAuthHeaders, setFavoritesSynced]
  );

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    await syncRole(user);
  }, [user, syncRole]);

  const logout = useCallback(async () => {
    await signOutUser();
    setUser(null);
    setProfile(null);
    setDriveAccessToken(null);
    setPreviewStaffEmail(null);
    setRole('customer');
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem('rca_preview_staff_email');
    }
  }, []);

  const isAdmin = Boolean(
    profile?.isAdmin || role === 'owner' || role === 'editor' || previewStaffEmail
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        favorites,
        isAdmin,
        role,
        loading,
        isConfigured: isFirebaseClientConfigured,
        driveConnected: Boolean(driveAccessToken),
        previewStaffEmail,
        enablePreviewStaff,
        signInGoogle,
        connectDriveWithGoogle,
        signInWithOneTap,
        toggleFavorite,
        refreshProfile,
        logout,
        getAuthHeaders,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
