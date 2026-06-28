import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface User {
  id: string;
  name: string;
  email?: string;
  username?: string;
  role: 'ADMIN' | 'TEACHER' | 'STUDENT';
  avatar?: string;
  studentProfile?: {
    id: string;
    groupId?: string;
    faceVerified: boolean;
    stars: number;
    streak: number;
    group?: {
      id: string;
      name: string;
    };
  };
  teacherProfile?: {
    id: string;
    bio?: string;
  };
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  needsFaceVerification: boolean;
  setUser: (user: User | null) => void;
  setLoading: (loading: boolean) => void;
  setNeedsFaceVerification: (needs: boolean) => void;
  login: (credentials: { email?: string; username?: string; password: string; role: string }) => Promise<boolean>;
  logout: () => Promise<void>;
  fetchUser: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      needsFaceVerification: false,

      setUser: (user) => set({ user, isAuthenticated: !!user }),
      setLoading: (isLoading) => set({ isLoading }),
      setNeedsFaceVerification: (needsFaceVerification) => set({ needsFaceVerification }),

      login: async (credentials) => {
        set({ isLoading: true });
        try {
          const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(credentials),
          });
          const data = await res.json();
          if (data.success) {
            set({
              user: data.data.user,
              isAuthenticated: true,
              needsFaceVerification: data.data.needsFaceVerification || false,
            });
            return true;
          }
          return false;
        } catch {
          return false;
        } finally {
          set({ isLoading: false });
        }
      },

      logout: async () => {
        try {
          await fetch('/api/auth/logout', { method: 'POST' });
        } finally {
          set({ user: null, isAuthenticated: false, needsFaceVerification: false });
        }
      },

      fetchUser: async () => {
        set({ isLoading: true });
        try {
          const res = await fetch('/api/auth/me');
          const data = await res.json();
          if (data.success) {
            set({ user: data.data, isAuthenticated: true });
          } else {
            set({ user: null, isAuthenticated: false });
          }
        } catch {
          set({ user: null, isAuthenticated: false });
        } finally {
          set({ isLoading: false });
        }
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
