import { useMutation, useQuery } from "@tanstack/react-query";
import apiClient from "@/config/api";
import type { User, TokenResponse, LoginRequest, RegisterRequest } from "@/types/auth";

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

// ──────────────────────────────────────────────────
// Auth Hooks
// ──────────────────────────────────────────────────

export const useLogin = () => {
  return useMutation({
    mutationFn: async (data: LoginRequest) => {
      const response = await apiClient.post<TokenResponse>("/auth/login", data);
      return normalizeTokens(response.data);
    },
  });
};

export const useRegister = () => {
  return useMutation({
    mutationFn: async (data: RegisterRequest) => {
      const response = await apiClient.post<TokenResponse>("/auth/register", data);
      return normalizeTokens(response.data);
    },
  });
};

export const useRefreshToken = () => {
  return useMutation({
    mutationFn: async (refreshToken: string) => {
      const response = await apiClient.post<TokenResponse>("/auth/refresh", {
        refresh_token: refreshToken,
      });
      return normalizeTokens(response.data);
    },
  });
};

export const useGetCurrentUser = (enabled = true) => {
  return useQuery({
    queryKey: ["user", "me"],
    queryFn: async () => {
      const response = await apiClient.get<User>("/auth/me");
      return normalizeUser(response.data);
    },
    enabled,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
};

export const useGetProfile = () => {
  return useQuery({
    queryKey: ["user", "profile"],
    queryFn: async () => {
      const response = await apiClient.get<User>("/users/me");
      return normalizeUser(response.data);
    },
    staleTime: 5 * 60 * 1000,
  });
};

export const useUpdateProfile = () => {
  return useMutation({
    mutationFn: async (data: Partial<User>) => {
      const payload = {
        full_name: data.fullName,
        avatar_url: data.avatarUrl,
      };
      const response = await apiClient.patch<User>("/users/me", payload);
      return normalizeUser(response.data);
    },
  });
};
