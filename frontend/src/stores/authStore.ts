import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { User, TokenResponse, LoginRequest, RegisterRequest } from "@/types/auth";
import apiClient from "@/config/api";

// Helper to normalize user data
const normalizeUser = (data: any): User => ({
  ...data,
  fullName: data.full_name || data.fullName,
  avatarUrl: data.avatar_url || data.avatarUrl,
  isActive: data.is_active !== undefined ? data.is_active : data.isActive,
  createdAt: data.created_at || data.createdAt,
  updatedAt: data.updated_at || data.updatedAt,
});

// Helper to normalize token response
const normalizeTokens = (data: any): TokenResponse => ({
  ...data,
  access_token: data.access_token || data.accessToken,
  refresh_token: data.refresh_token || data.refreshToken,
  token_type: data.token_type || data.tokenType || "bearer",
  expires_in: data.expires_in || data.expiresIn || 3600,
});

interface AuthStore {
  user: User | null;
  tokens: TokenResponse | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  login: (credentials: LoginRequest) => Promise<void>;
  register: (data: RegisterRequest) => Promise<void>;
  logout: () => void;
  setUser: (user: User) => void;
  setTokens: (tokens: TokenResponse) => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      user: null,
      tokens: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,

      login: async (credentials: LoginRequest) => {
        set({ isLoading: true, error: null });
        try {
          const response = await apiClient.post<TokenResponse>(
            "/auth/login",
            credentials
          );
          const tokens = normalizeTokens(response.data);
          const userResponse = await apiClient.get<User>("/auth/me", {
            headers: {
              Authorization: `Bearer ${tokens.access_token}`,
            },
          });
          set({
            tokens,
            user: normalizeUser(userResponse.data),
            isAuthenticated: true,
            isLoading: false,
          });
        } catch (err: any) {
          set({
            isLoading: false,
            error: err.response?.data?.detail || "Login failed",
          });
          throw err;
        }
      },

      register: async (data: RegisterRequest) => {
        set({ isLoading: true, error: null });
        try {
          const response = await apiClient.post<TokenResponse>(
            "/auth/register",
            {
              full_name: data.fullName,
              email: data.email,
              password: data.password,
              confirm_password: data.confirmPassword,
            }
          );
          const tokens = normalizeTokens(response.data);
          const userResponse = await apiClient.get<User>("/auth/me", {
            headers: {
              Authorization: `Bearer ${tokens.access_token}`,
            },
          });
          set({
            tokens,
            user: normalizeUser(userResponse.data),
            isAuthenticated: true,
            isLoading: false,
          });
        } catch (err: any) {
          set({
            isLoading: false,
            error: err.response?.data?.detail || "Registration failed",
          });
          throw err;
        }
      },

      logout: () => {
        set({ user: null, tokens: null, isAuthenticated: false, error: null });
        localStorage.removeItem("auth-storage");
      },

      setUser: (user: User) => {
        set({ user });
      },

      setTokens: (tokens: TokenResponse) => {
        set({ tokens });
      },

      clearError: () => {
        set({ error: null });
      },
    }),
    {
      name: "auth-storage",
      partialize: (state) => ({
        user: state.user,
        tokens: state.tokens,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
