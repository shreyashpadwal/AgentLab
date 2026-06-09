export interface User {
  id: string;
  email: string;
  fullName: string;
  avatar_url?: string;
  avatarUrl?: string; // Support both formats
  role: string;
  is_active?: boolean;
  isActive?: boolean; // Support both formats
  created_at?: string;
  createdAt?: string; // Support both formats
  updated_at?: string;
  updatedAt?: string; // Support both formats
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface TokenResponse {
  access_token: string;
  accessToken?: string; // Support both formats
  refresh_token: string;
  refreshToken?: string; // Support both formats
  token_type?: string;
  tokenType?: string; // Support both formats
  expires_in?: number;
  expiresIn?: number; // Support both formats
}

export interface AuthState {
  user: User | null;
  tokens: TokenResponse | null;
  isAuthenticated: boolean;
}
