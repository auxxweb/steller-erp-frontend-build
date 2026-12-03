import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  login as loginRequest,
  logout as logoutRequest,
  getProfile,
  refreshTokens as refreshTokensRequest,
  forgotPassword as forgotPasswordRequest,
  resetPassword as resetPasswordRequest,
} from '../services/authService.js';

export const AUTH_SESSION_KEY = 'stellar-auth';

/** Latest tokens as written by any tab (zustand persist writes synchronously). */
const readPersistedAuth = () => {
  try {
    const raw = window.localStorage.getItem(AUTH_SESSION_KEY);
    return raw ? JSON.parse(raw)?.state || null : null;
  } catch {
    return null;
  }
};

/** Service-worker caches holding API responses (see pwa.manifest.js / vite.config.js). */
const API_CACHE_NAMES = ['stellar-api-cache', 'stellar-remote-api-cache'];

/** Drop cached API data so a shared device never shows the previous user's data. */
export const clearCachedApiData = async () => {
  try {
    if (typeof caches === 'undefined') return;
    await Promise.all(API_CACHE_NAMES.map((name) => caches.delete(name)));
  } catch {
    // Cache Storage unavailable (private mode / unsupported) — nothing to clear.
  }
};

/** Only one tab refreshes at a time, so tabs never race with the same refresh token. */
const withCrossTabRefreshLock = (fn) => {
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return navigator.locks.request('stellar-auth-refresh', fn);
  }
  return fn();
};

const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isLoading: false,
      isHydrated: false,
      sessionExpired: false,

      setHydrated: () => set({ isHydrated: true }),

      setSessionExpired: (expired) => set({ sessionExpired: expired }),

      clearSession: () => {
        clearCachedApiData();
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          sessionExpired: true,
          isLoading: false,
        });
      },

      setTokens: ({ accessToken, refreshToken, user }) => {
        set({
          accessToken,
          refreshToken: refreshToken ?? get().refreshToken,
          user: user ?? get().user,
          sessionExpired: false,
        });
      },

      updateUser: (user) => set({ user }),

      login: async (credentials) => {
        set({ isLoading: true, sessionExpired: false });
        try {
          const data = await loginRequest(credentials);
          await clearCachedApiData();
          set({
            user: data.user,
            accessToken: data.accessToken,
            refreshToken: data.refreshToken,
            isLoading: false,
            sessionExpired: false,
          });
          return data;
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },

      logout: async (options = {}) => {
        const { silent = false } = options;
        const { refreshToken } = get();

        if (!silent) set({ isLoading: true });

        try {
          if (refreshToken) {
            await logoutRequest(refreshToken);
          }
        } catch {
          // Clear local session even if API fails
        } finally {
          await clearCachedApiData();
          set({
            user: null,
            accessToken: null,
            refreshToken: null,
            isLoading: false,
            sessionExpired: false,
          });
        }
      },

      refreshSession: async () =>
        withCrossTabRefreshLock(async () => {
          const current = get();
          const persisted = readPersistedAuth();

          // Another tab already rotated the tokens while we waited — reuse them instead
          // of sending our now-stale refresh token (which the server would reject).
          if (
            persisted?.refreshToken &&
            persisted.accessToken &&
            persisted.refreshToken !== current.refreshToken
          ) {
            set({
              accessToken: persisted.accessToken,
              refreshToken: persisted.refreshToken,
              user: persisted.user ?? current.user,
              sessionExpired: false,
            });
            return persisted.accessToken;
          }

          const refreshToken = persisted?.refreshToken || current.refreshToken;
          if (!refreshToken) {
            throw new Error('No refresh token available');
          }

          let data;
          try {
            data = await refreshTokensRequest(refreshToken);
          } catch (error) {
            const latest = readPersistedAuth();
            if (latest?.accessToken && latest.refreshToken && latest.refreshToken !== refreshToken) {
              set({
                accessToken: latest.accessToken,
                refreshToken: latest.refreshToken,
                user: latest.user ?? current.user,
                sessionExpired: false,
              });
              return latest.accessToken;
            }
            throw error;
          }

          set({
            accessToken: data.accessToken,
            refreshToken: data.refreshToken,
            user: data.user,
            sessionExpired: false,
          });

          return data.accessToken;
        }),

      forgotPassword: async (email) => {
        set({ isLoading: true });
        try {
          const result = await forgotPasswordRequest(email);
          set({ isLoading: false });
          return result;
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },

      resetPassword: async (payload) => {
        set({ isLoading: true });
        try {
          const result = await resetPasswordRequest(payload);
          set({ isLoading: false });
          return result;
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },

      fetchProfile: async () => {
        const { accessToken, refreshToken } = get();

        if (!accessToken) {
          set({ isHydrated: true });
          return;
        }

        try {
          const user = await getProfile();
          set({ user, sessionExpired: false });
        } catch {
          if (refreshToken) {
            try {
              await get().refreshSession();
              const user = await getProfile();
              set({ user, sessionExpired: false });
            } catch {
              get().clearSession();
            }
          } else {
            get().clearSession();
          }
        } finally {
          set({ isHydrated: true });
        }
      },
    }),
    {
      name: AUTH_SESSION_KEY,
      partialize: (state) => ({
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        user: state.user,
      }),
      onRehydrateStorage: () => (state, error) => {
        if (error || !state) {
          useAuthStore.getState().setHydrated();
          return;
        }
        if (state.accessToken) {
          state.fetchProfile();
        } else {
          state.setHydrated();
        }
      },
    },
  ),
);

// Keep every open tab on the same session: token rotation, login and logout in one
// tab are mirrored in the others instead of leaving them with stale tokens.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== AUTH_SESSION_KEY) return;
    let next;
    try {
      next = event.newValue ? JSON.parse(event.newValue)?.state || null : null;
    } catch {
      return;
    }
    const current = useAuthStore.getState();
    if (
      next?.accessToken === current.accessToken &&
      next?.refreshToken === current.refreshToken
    ) {
      return;
    }
    useAuthStore.setState({
      accessToken: next?.accessToken ?? null,
      refreshToken: next?.refreshToken ?? null,
      user: next?.user ?? null,
    });
  });
}

export default useAuthStore;
