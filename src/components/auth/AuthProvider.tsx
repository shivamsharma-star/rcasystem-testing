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
  signInGoogle: (options?: { includeDrive?: boolean }) => Promise<void>;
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
    async (
      firebaseUser: User | null,
      explicitDriveToken?: string | null,
      options?: { force?: boolean }
    ) => {
      if (!firebaseUser) {
        setRole('customer');
        setProfile(null);
        return;
      }
      const activeDriveToken = explicitDriveToken || getStoredGoogleDriveToken();
      if (activeDriveToken) {
        setDriveAccessToken(activeDriveToken);
      }

      // Session cache: avoid repeating Firestore user read/write on every page reload
      const sessionKey = `rca_session_profile_${firebaseUser.uid}`;
      if (!options?.force && typeof window !== 'undefined') {
        try {
          const cachedRaw = window.sessionStorage.getItem(sessionKey);
          if (cachedRaw) {
            const cached = JSON.parse(cachedRaw) as {
              profile: UserProfileRecord;
              expiresAt: number;
            };
            if (cached?.profile && cached.expiresAt > Date.now()) {
              setProfile(cached.profile);
              if (Array.isArray(cached.profile.favorites) && cached.profile.favorites.length > 0) {
                setFavoritesSynced(cached.profile.favorites);
              }
              setRole(cached.profile.isAdmin ? 'owner' : 'customer');
              return;
            }
          }
        } catch {}
      }

      try {
        // 1. Sync via server API first (handles Admin SDK Firestore sync + welcome email + FCM)
        const token = await firebaseUser.getIdToken();
        const googleName =
          firebaseUser.displayName ||
          firebaseUser.providerData?.find((p) => p?.displayName)?.displayName ||
          '';
        const syncRes = await fetch('/api/auth/sync-user', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            displayName: googleName,
          }),
        });

        let resolvedAdmin = false;
        let finalUserProfile: UserProfileRecord | null = null;
        let persistedOnServer = false;

        if (syncRes.ok) {
          const syncData = (await syncRes.json()) as {
            synced?: boolean;
            persistedToFirestore?: boolean;
            welcomeEmail?: { sent: boolean; status: string } | null;
            user?: UserProfileRecord;
          };
          persistedOnServer = Boolean(syncData.persistedToFirestore);
          if (syncData.synced && syncData.user) {
            finalUserProfile = syncData.user;
            resolvedAdmin = Boolean(syncData.user.isAdmin);
          }
        }

        // 2. Only fall back to direct client Firestore sync if server Admin SDK is not configured
        if (!persistedOnServer) {
          try {
            const clientSync = await syncSignedInUserToFirestore(firebaseUser);
            if (clientSync?.profile) {
              resolvedAdmin = Boolean(resolvedAdmin || clientSync.profile.isAdmin);
              finalUserProfile = {
                ...(finalUserProfile || {}),
                ...clientSync.profile,
                isAdmin: resolvedAdmin,
              };
            }
          } catch (fsErr) {
            console.warn('Direct Firestore users/{uid} sync warning:', fsErr);
          }
        }

        if (finalUserProfile) {
          const serverFavs = Array.isArray(finalUserProfile.favorites)
            ? finalUserProfile.favorites
            : [];
          const authoritativeFavs =
            serverFavs.length > 0 ? serverFavs : favoritesRef.current;

          if (authoritativeFavs.length > 0) {
            setFavoritesSynced(authoritativeFavs);
            if (serverFavs.length === 0 && !persistedOnServer) {
              updateClientUserProfileInFirestore(firebaseUser.uid, {
                favorites: authoritativeFavs,
              }).catch(() => {});
            }
          }
          const mergedProfile: UserProfileRecord = {
            ...finalUserProfile,
            favorites: authoritativeFavs,
            isAdmin: resolvedAdmin,
          };
          setProfile(mergedProfile);
          if (typeof window !== 'undefined') {
            try {
              window.sessionStorage.setItem(
                sessionKey,
                JSON.stringify({
                  profile: mergedProfile,
                  expiresAt: Date.now() + 10 * 60_000,
                })
              );
            } catch {}
          }
        }

        if (resolvedAdmin && activeDriveToken) {
          void syncDriveTokenToServerIfAdmin(firebaseUser, activeDriveToken);
        }

        if (resolvedAdmin) {
          setRole('owner');
          return;
        }
        if (finalUserProfile) {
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
    [setFavoritesSynced, syncDriveTokenToServerIfAdmin]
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
        if (res && typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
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

  const signInGoogle = useCallback(
    async (options?: { includeDrive?: boolean }) => {
      const includeDrive = Boolean(options?.includeDrive);
      const cred = await signInWithGoogle(includeDrive);
      let token: string | null = null;
      if (includeDrive) {
        const oauthCred = GoogleAuthProvider.credentialFromResult(cred);
        token = oauthCred?.accessToken || getStoredGoogleDriveToken();
        if (token) {
          setDriveAccessToken(token);
        }
      }
      await syncRole(cred.user, token, { force: true });
    },
    [syncRole]
  );

  const connectDriveWithGoogle = useCallback(async () => {
    const cred = await signInWithGoogle(true);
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
      await syncRole(cred.user, undefined, { force: true });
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
          } else if (user) {
            await updateClientUserProfileInFirestore(user.uid, { favorites: nextFavorites }).catch(
              () => {}
            );
          }
        } catch {
          if (user) {
            await updateClientUserProfileInFirestore(user.uid, { favorites: nextFavorites }).catch(
              () => {}
            );
          }
        }
      }
    },
    [user, previewStaffEmail, getAuthHeaders, setFavoritesSynced]
  );

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    await syncRole(user, undefined, { force: true });
  }, [user, syncRole]);

  const logout = useCallback(async () => {
    const uid = user?.uid;
    await signOutUser();
    setUser(null);
    setProfile(null);
    setDriveAccessToken(null);
    setPreviewStaffEmail(null);
    setRole('customer');
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem('rca_preview_staff_email');
      if (uid) {
        window.sessionStorage.removeItem(`rca_session_profile_${uid}`);
      }
    }
  }, [user?.uid]);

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
