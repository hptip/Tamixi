import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import api from '../services/api';

interface User {
  id: string;
  username: string;
  fullName: string;
  role: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (username: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  checkAuth: () => Promise<boolean>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,

      login: async (username: string, password: string) => {
        const result = await api.login(username, password);

        if (result.error) {
          return { success: false, error: result.error };
        }

        if (result.data) {
          const { token, user } = result.data;
          api.setToken(token);
          set({
            user,
            token,
            isAuthenticated: true,
          });
          return { success: true };
        }

        return { success: false, error: 'Đăng nhập thất bại' };
      },

      logout: () => {
        api.setToken(null);
        set({
          user: null,
          token: null,
          isAuthenticated: false,
        });
      },

      checkAuth: async () => {
        const { token } = get();
        if (!token) {
          set({ isAuthenticated: false, user: null, token: null });
          return false;
        }

        api.setToken(token);
        const result = await api.verifyToken();

        if (result.error) {
          set({ isAuthenticated: false, user: null, token: null });
          return false;
        }

        return true;
      },
    }),
    {
      name: 'tamixi_auth',
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
