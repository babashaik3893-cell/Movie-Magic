import type { BookingRecord, Movie, PaymentMethod, SeatLayoutResponse, Showtime, Theatre, UserProfile } from './types';

// Keep Bearer token strictly in memory (never in localStorage or sessionStorage)
let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export interface ApiError extends Error {
  status?: number;
  conflicts?: string[];
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };

  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    headers['X-Requested-With'] = 'MovieMagic';
  }
  if (inMemoryToken) {
    headers.Authorization = `Bearer ${inMemoryToken}`;
  }

  const res = await fetch(path, {
    ...options,
    method,
    headers,
    credentials: 'same-origin',
  });

  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  if (!res.ok) {
    const errObj = (payload && typeof payload === 'object' ? payload : {}) as {
      error?: string;
      conflicts?: string[];
    };
    const error: ApiError = new Error(errObj.error || `Request failed (${res.status})`);
    error.status = res.status;
    if (Array.isArray(errObj.conflicts)) {
      error.conflicts = errObj.conflicts;
    }
    throw error;
  }

  return payload as T;
}

export interface MetaResponse {
  cities: string[];
  genres: string[];
  languages: string[];
  dates: { date: string; dayShort: string; dayNum: string; monthShort: string; label: string }[];
  theatresCount: number;
  convenienceFeePerTicket: number;
  gstRate: number;
  maxSeatsPerBooking: number;
}

export interface ReminderItem {
  id: string;
  userId: string;
  movieId: string;
  movieTitle: string;
  city: string;
  createdAt: string;
}

export const api = {
  getMeta: () => apiRequest<MetaResponse>('/api/meta'),

  getMovies: (params: { q?: string; city?: string; language?: string; genre?: string; status?: string }) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.city && params.city !== 'All Cities') qs.set('city', params.city);
    if (params.language && params.language !== 'All Languages') qs.set('language', params.language);
    if (params.genre && params.genre !== 'All Genres') qs.set('genre', params.genre);
    if (params.status && params.status !== 'all') qs.set('status', params.status);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<{ movies: Movie[]; total: number }>(`/api/movies${suffix}`);
  },

  getShowtimes: (movieId: string, city: string, date: string) => {
    const qs = new URLSearchParams({ date });
    if (city && city !== 'All Cities') qs.set('city', city);
    return apiRequest<{ movieId: string; date: string; theatres: Theatre[]; showtimes: Showtime[] }>(
      `/api/movies/${encodeURIComponent(movieId)}/showtimes?${qs.toString()}`
    );
  },

  getSeatLayout: (showtimeId: string, date: string) =>
    apiRequest<SeatLayoutResponse>(
      `/api/showtimes/${encodeURIComponent(showtimeId)}/seats?date=${encodeURIComponent(date)}`
    ),

  getMe: () => apiRequest<{ user: UserProfile | null; reminders: ReminderItem[] }>('/api/auth/me'),

  register: async (payload: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    preferredCity: string;
  }) => {
    const res = await apiRequest<{ user: UserProfile; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    return res.user;
  },

  login: async (payload: { email: string; password: string }) => {
    const res = await apiRequest<{ user: UserProfile; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    return res.user;
  },

  logout: async () => {
    await apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
    setAuthToken(null);
  },

  updateProfile: (payload: { fullName?: string; phone?: string; preferredCity?: string }) =>
    apiRequest<{ user: UserProfile }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  createBooking: (payload: {
    showtimeId: string;
    showDate: string;
    seats: string[];
    paymentMethod: PaymentMethod;
    paymentDetail?: string;
  }) =>
    apiRequest<{ booking: BookingRecord }>('/api/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getBookings: () => apiRequest<{ bookings: BookingRecord[] }>('/api/bookings'),

  cancelBooking: (bookingId: string) =>
    apiRequest<{ booking: BookingRecord }>(`/api/bookings/${encodeURIComponent(bookingId)}/cancel`, {
      method: 'POST',
    }),

  toggleReminder: (movieId: string, city: string) =>
    apiRequest<{ subscribed: boolean; reminders: ReminderItem[] }>('/api/reminders', {
      method: 'POST',
      body: JSON.stringify({ movieId, city }),
    }),
};
