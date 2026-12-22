export type MovieStatus = 'now_showing' | 'upcoming';

export interface Movie {
  id: string;
  title: string;
  tagline: string;
  description: string;
  genre: string[];
  languages: string[];
  durationMinutes: number;
  rating: number;
  certificate: string;
  releaseDate: string;
  status: MovieStatus;
  director: string;
  cast: string[];
  cities: string[];
  posterUrl: string | null;
  backdropUrl: string | null;
  posterTheme: {
    from: string;
    via: string;
    to: string;
    accent: string;
    motif: 'eclipse' | 'noir' | 'velvet' | 'iron' | 'oracle' | 'prism' | 'dune' | 'pulse';
  };
  formats: string[];
  basePrice: number;
  featured?: boolean;
}

export interface Theatre {
  id: string;
  name: string;
  city: string;
  area: string;
  address: string;
  screens: string[];
  amenities: string[];
}

export interface Showtime {
  id: string;
  movieId: string;
  theatreId: string;
  theatreName: string;
  city: string;
  area: string;
  time: string;
  screen: string;
  format: string;
  language: string;
  silverPrice: number;
  goldPrice: number;
  reclinerPrice: number;
  totalSeats: number;
  bookedCount?: number;
  availableCount?: number;
}

export type SeatTier = 'silver' | 'gold' | 'recliner';

export interface SeatInfo {
  id: string;
  row: string;
  number: number;
  tier: SeatTier;
  price: number;
  status: 'available' | 'booked';
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  preferredCity: string;
  createdAt: string;
}

export type PaymentMethod = 'upi' | 'card' | 'netbanking' | 'wallet' | 'counter';

export interface BookingRecord {
  id: string;
  bookingId: string;
  userId: string;
  userEmail: string;
  userName: string;
  userPhone: string;
  movieId: string;
  movieTitle: string;
  moviePosterUrl: string | null;
  movieCertificate: string;
  movieDurationMinutes: number;
  language: string;
  format: string;
  theatreId: string;
  theatreName: string;
  screen: string;
  city: string;
  area: string;
  showDate: string;
  showTime: string;
  showtimeId: string;
  seats: string[];
  seatDetails: { id: string; tier: SeatTier; price: number }[];
  ticketCount: number;
  subtotal: number;
  convenienceFee: number;
  gstAmount: number;
  totalAmount: number;
  paymentMethod?: PaymentMethod;
  paymentLabel?: string;
  paymentStatus?: 'paid' | 'pay_at_counter';
  status: 'confirmed' | 'cancelled';
  notificationChannel: string;
  notificationStatus: string;
  createdAt: string;
  cancelledAt?: string;
}

export interface SeatLayoutResponse {
  showtimeId: string;
  showDate: string;
  movieTitle: string;
  theatreName: string;
  city: string;
  screen: string;
  format: string;
  language: string;
  time: string;
  prices: {
    silver: number;
    gold: number;
    recliner: number;
  };
  convenienceFeePerTicket: number;
  gstRate: number;
  totalSeats: number;
  bookedSeats: string[];
  availableCount: number;
  rows: {
    row: string;
    tier: SeatTier;
    price: number;
    seats: SeatInfo[];
  }[];
}
