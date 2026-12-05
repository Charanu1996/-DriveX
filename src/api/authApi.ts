import { AuthResponse, LoginCredentials, RegisterCredentials } from '../types/auth';
import { clearAuthToken, getAuthHeaders, setAuthToken } from './authToken';

// In development with Vite proxy, VITE_API_URL can be empty (defaults to origin).
// In production or cross-origin scenarios, it can be set to the backend URL.
const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  
  const headers = {
    'Content-Type': 'application/json',
    ...getAuthHeaders(),
    ...(options.headers || {}),
  };

  try {
    const response = await fetch(url, {
      ...options,
      headers,
      credentials: 'include', // Transmit HTTP-only cookies
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const message = data.message || `Request failed with status ${response.status}`;
      throw new ApiError(message, response.status);
    }

    return data as T;
  } catch (err: any) {
    if (err instanceof ApiError) {
      throw err;
    }
    // Network or server unreachable
    throw new ApiError(
      'Unable to connect to DriveX server. Please check your internet connection or server status.',
      0
    );
  }
}

export const authApi = {
  /**
   * Register a new user
   */
  async register(credentials: RegisterCredentials): Promise<AuthResponse> {
    const res = await request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
    if (res.token) {
      setAuthToken(res.token);
    }
    return res;
  },

  /**
   * Login with email and password
   */
  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    const res = await request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
    if (res.token) {
      setAuthToken(res.token);
    }
    return res;
  },

  /**
   * Fetch currently authenticated user via session cookie or bearer token
   */
  async getMe(): Promise<AuthResponse> {
    try {
      return await request<AuthResponse>('/api/auth/me', {
        method: 'GET',
      });
    } catch (err: any) {
      if (err?.status === 401) {
        clearAuthToken();
      }
      throw err;
    }
  },

  /**
   * Logout user and clear session credentials
   */
  async logout(): Promise<{ message: string }> {
    try {
      return await request<{ message: string }>('/api/auth/logout', {
        method: 'POST',
      });
    } finally {
      clearAuthToken();
    }
  },
};
