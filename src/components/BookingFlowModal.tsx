import {
  ArrowLeft,
  CalendarDays,
  Check,
  Clock,
  CreditCard,
  Landmark,
  Loader2,
  MapPin,
  RefreshCw,
  Smartphone,
  Star,
  Ticket,
  Wallet,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, type ApiError, type MetaResponse } from '../api';
import type { BookingRecord, Movie, PaymentMethod, SeatLayoutResponse, Showtime, Theatre, UserProfile } from '../types';
import { formatCurrency, formatDuration, formatShowDate } from '../utils/format';
import { MoviePoster } from './MoviePoster';

interface BookingFlowModalProps {
  movie: Movie | null;
  meta: MetaResponse;
  initialCity: string;
  user: UserProfile | null;
  onClose: () => void;
  onRequestAuth: (message: string) => void;
  onBookingComplete: (booking: BookingRecord) => void;
}

export function BookingFlowModal({
  movie,
  meta,
  initialCity,
  user,
  onClose,
  onRequestAuth,
  onBookingComplete,
}: BookingFlowModalProps) {
  const defaultCity = useMemo(() => {
    if (!movie) return 'Hyderabad';
    if (initialCity && initialCity !== 'All Cities' && movie.cities.includes(initialCity)) {
      return initialCity;
    }
    return movie.cities[0] || 'Hyderabad';
  }, [movie, initialCity]);

  const [step, setStep] = useState<'showtime' | 'seats'>('showtime');
  const [city, setCity] = useState(defaultCity);
  const [selectedDate, setSelectedDate] = useState(meta.dates[0]?.date || '');
  const [theatres, setTheatres] = useState<Theatre[]>([]);
  const [showtimes, setShowtimes] = useState<Showtime[]>([]);
  const [loadingShows, setLoadingShows] = useState(false);

  const [selectedShowtime, setSelectedShowtime] = useState<Showtime | null>(null);
  const [seatLayout, setSeatLayout] = useState<SeatLayoutResponse | null>(null);
  const [loadingSeats, setLoadingSeats] = useState(false);
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [upiApp, setUpiApp] = useState('GPay');
  const [upiId, setUpiId] = useState('');
  const [cardNetwork, setCardNetwork] = useState<'Visa' | 'Mastercard' | 'RuPay'>('Visa');
  const [cardLast4, setCardLast4] = useState('');
  const [bankName, setBankName] = useState('HDFC Bank');
  const [walletName, setWalletName] = useState('Amazon Pay');

  useEffect(() => {
    if (!movie) return;
    setStep('showtime');
    setCity(defaultCity);
    setSelectedDate(meta.dates[0]?.date || '');
    setSelectedShowtime(null);
    setSeatLayout(null);
    setSelectedSeats([]);
    setErrorMsg('');
  }, [movie, defaultCity, meta.dates]);

  useEffect(() => {
    if (!movie || !selectedDate || movie.status !== 'now_showing') return;
    let cancelled = false;
    setLoadingShows(true);
    setErrorMsg('');

    api
      .getShowtimes(movie.id, city, selectedDate)
      .then((res) => {
        if (cancelled) return;
        setTheatres(res.theatres);
        setShowtimes(res.showtimes);
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load showtimes.');
      })
      .finally(() => {
        if (!cancelled) setLoadingShows(false);
      });

    return () => {
      cancelled = true;
    };
  }, [movie, city, selectedDate]);

  const loadSeatMap = useCallback(async (st: Showtime, date: string) => {
    setLoadingSeats(true);
    setErrorMsg('');
    try {
      const layout = await api.getSeatLayout(st.id, date);
      setSeatLayout(layout);
      const bookedSet = new Set(layout.bookedSeats);
      setSelectedSeats((prev) => prev.filter((id) => !bookedSet.has(id)));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load theatre seating layout.');
    } finally {
      setLoadingSeats(false);
    }
  }, []);

  if (!movie) return null;

  const handleSelectShowtime = (st: Showtime) => {
    setSelectedShowtime(st);
    setSelectedSeats([]);
    setStep('seats');
    void loadSeatMap(st, selectedDate);
  };

  const toggleSeat = (seatId: string, isBooked: boolean) => {
    if (isBooked) return;
    setErrorMsg('');
    setSelectedSeats((prev) => {
      if (prev.includes(seatId)) {
        return prev.filter((s) => s !== seatId);
      }
      if (prev.length >= meta.maxSeatsPerBooking) {
        setErrorMsg(`You can select up to ${meta.maxSeatsPerBooking} seats per booking.`);
        return prev;
      }
      return [...prev, seatId].sort((a, b) => {
        const rd = a.charCodeAt(0) - b.charCodeAt(0);
        return rd !== 0 ? rd : Number(a.slice(1)) - Number(b.slice(1));
      });
    });
  };

  // Compute live client preview (server always recalculates authoritatively on commit)
  const seatPriceMap = new Map<string, { tier: string; price: number }>();
  seatLayout?.rows.forEach((row) => {
    row.seats.forEach((seat) => {
      seatPriceMap.set(seat.id, { tier: seat.tier, price: seat.price });
    });
  });

  const subtotal = selectedSeats.reduce((sum, id) => sum + (seatPriceMap.get(id)?.price || 0), 0);
  const convenienceFee = selectedSeats.length * (seatLayout?.convenienceFeePerTicket ?? meta.convenienceFeePerTicket);
  const gstAmount = Math.round(convenienceFee * (seatLayout?.gstRate ?? meta.gstRate));
  const totalAmount = subtotal + convenienceFee + gstAmount;

  const handleConfirmBooking = async () => {
    if (!selectedShowtime || selectedSeats.length === 0) return;
    if (!user) {
      onRequestAuth('Sign in or register to lock your selected seats and generate your digital ticket.');
      return;
    }

    let paymentDetail = '';
    if (paymentMethod === 'upi') {
      const trimmedUpi = upiId.trim();
      paymentDetail = trimmedUpi || upiApp;
    } else if (paymentMethod === 'card') {
      const digits = cardLast4.replace(/\D/g, '').slice(0, 4);
      paymentDetail = digits.length === 4 ? `${cardNetwork} •••• ${digits}` : cardNetwork;
    } else if (paymentMethod === 'netbanking') {
      paymentDetail = bankName;
    } else if (paymentMethod === 'wallet') {
      paymentDetail = walletName;
    }

    setBookingLoading(true);
    setErrorMsg('');
    try {
      const res = await api.createBooking({
        showtimeId: selectedShowtime.id,
        showDate: selectedDate,
        seats: selectedSeats,
        paymentMethod,
        paymentDetail,
      });
      onBookingComplete(res.booking);
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.status === 401) {
        onRequestAuth('Please sign in to confirm your ticket booking.');
        return;
      }
      setErrorMsg(apiErr.message || 'Could not confirm booking.');
      if (apiErr.status === 409) {
        await loadSeatMap(selectedShowtime, selectedDate);
      }
    } finally {
      setBookingLoading(false);
    }
  };

  const showtimesByTheatre = theatres.map((theatre) => ({
    theatre,
    slots: showtimes.filter((st) => st.theatreId === theatre.id),
  }));

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col overflow-hidden bg-[#09090d]/95 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-movie-title"
    >
      {/* Top Booking Header */}
      <div className="shrink-0 border-b border-white/[0.08] bg-[#0e0e15]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            {step === 'seats' && (
              <button
                type="button"
                onClick={() => {
                  setStep('showtime');
                  setErrorMsg('');
                }}
                aria-label="Back to show timings"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 text-white hover:bg-white/10 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <div className="min-w-0">
              <h2 id="booking-movie-title" className="font-display truncate text-lg font-bold text-white sm:text-xl">
                {movie.title}
              </h2>
              <p className="truncate text-xs text-[#a19bae]">
                {step === 'showtime'
                  ? `${movie.genre.join(', ')} · ${movie.certificate} · ${formatDuration(movie.durationMinutes)}`
                  : selectedShowtime
                  ? `${selectedShowtime.theatreName} · ${formatShowDate(selectedDate)} · ${selectedShowtime.time}`
                  : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking view"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#a19bae] hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {errorMsg && (
            <div
              role="alert"
              className="mb-6 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
            >
              {errorMsg}
            </div>
          )}

          {step === 'showtime' ? (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[280px_1fr]">
              {/* Left movie summary */}
              <div className="space-y-4">
                <div className="aspect-[3/4] overflow-hidden rounded-xl border border-white/10">
                  <MoviePoster movie={movie} className="h-full w-full" />
                </div>
                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2 text-[#f5f3f7]">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                    <span className="font-semibold tabular-nums">{movie.rating.toFixed(1)} / 10</span>
                    <span aria-hidden="true" className="text-[#6b6578]">·</span>
                    <span className="text-[#a19bae]">{movie.certificate}</span>
                  </div>
                  <p className="text-sm leading-relaxed text-[#b7b1c4]">{movie.description}</p>
                  <p className="pt-1 text-xs text-[#8f889e]">
                    Director: <span className="text-[#d6d1df]">{movie.director}</span>
                  </p>
                  <p className="text-xs text-[#8f889e]">
                    Cast: <span className="text-[#d6d1df]">{movie.cast.join(', ')}</span>
                  </p>
                </div>
              </div>

              {/* Right City / Date / Theatre / Showtimes */}
              <div className="space-y-6">
                <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h3 className="font-display text-xl font-bold text-white">Select City, Date &amp; Showtime</h3>
                    <p className="mt-1 text-sm text-[#a19bae]">
                      Choose a theatre near you to open live seat availability.
                    </p>
                  </div>
                  <div className="w-full sm:w-56">
                    <label htmlFor="booking-city" className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#c9c3d4]">
                      <MapPin className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
                      City
                    </label>
                    <select
                      id="booking-city"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full rounded-lg border border-white/15 bg-[#14141d] px-3 py-2.5 text-sm font-medium text-white focus:border-violet-500 focus:outline-none"
                    >
                      {movie.cities.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Date Picker Strip */}
                <div>
                  <p className="mb-3 flex items-center gap-1.5 text-xs font-medium text-[#c9c3d4]">
                    <CalendarDays className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
                    Show Date
                  </p>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {meta.dates.map((d) => {
                      const active = d.date === selectedDate;
                      return (
                        <button
                          key={d.date}
                          type="button"
                          onClick={() => setSelectedDate(d.date)}
                          className={`flex min-w-[82px] shrink-0 flex-col items-center rounded-xl border px-3 py-2.5 transition-colors cursor-pointer ${
                            active
                              ? 'border-violet-500 bg-gradient-to-b from-violet-600/35 to-rose-600/20 text-white'
                              : 'border-white/10 bg-[#12121a] text-[#a19bae] hover:border-white/25 hover:text-white'
                          }`}
                        >
                          <span className="text-[11px] font-medium">{d.dayShort}</span>
                          <span className="font-display text-lg font-bold leading-tight tabular-nums">{d.dayNum}</span>
                          <span className="text-[11px] opacity-80">{d.monthShort}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Theatre List */}
                {loadingShows ? (
                  <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#a19bae]">
                    <Loader2 className="h-5 w-5 animate-spin text-violet-400" aria-hidden="true" />
                    Loading theatres and show timings...
                  </div>
                ) : showtimesByTheatre.length === 0 ? (
                  <div className="rounded-xl border border-white/10 bg-[#12121a] px-6 py-12 text-center text-sm text-[#a19bae]">
                    No shows scheduled in {city} for this date. Try another city.
                  </div>
                ) : (
                  <div className="divide-y divide-white/[0.08] rounded-xl border border-white/10 bg-[#12121a]">
                    {showtimesByTheatre.map(({ theatre, slots }) => (
                      <div key={theatre.id} className="p-5 sm:p-6">
                        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h4 className="font-display text-lg font-semibold text-white">{theatre.name}</h4>
                            <p className="mt-0.5 text-xs text-[#a19bae]">
                              {theatre.address}
                            </p>
                          </div>
                          <p className="text-xs text-[#8f889e]">{theatre.amenities.slice(0, 3).join(' · ')}</p>
                        </div>

                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                          {slots.map((st) => {
                            const available = st.availableCount ?? st.totalSeats;
                            const isLow = available < 45;
                            return (
                              <button
                                key={st.id}
                                type="button"
                                onClick={() => handleSelectShowtime(st)}
                                disabled={available === 0}
                                className="group flex flex-col items-start rounded-xl border border-white/12 bg-[#0b0b11] p-3 text-left transition-all duration-150 hover:border-violet-400 hover:bg-violet-950/25 disabled:opacity-40 cursor-pointer"
                              >
                                <span className="flex items-center gap-1.5 font-mono text-sm font-semibold text-white tabular-nums">
                                  <Clock className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
                                  {st.time}
                                </span>
                                <span className="mt-1 text-xs text-[#a19bae]">
                                  {st.format} · {st.language}
                                </span>
                                <div className="mt-2 flex w-full items-center justify-between text-[11px] tabular-nums">
                                  <span className="text-[#c9c3d4]">From {formatCurrency(st.silverPrice)}</span>
                                  <span className={isLow ? 'text-amber-400' : 'text-emerald-400'}>
                                    {available} left
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Step 2: Interactive Cinema Seat Selection */
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_340px]">
              <div className="rounded-2xl border border-white/10 bg-[#12121a] p-4 sm:p-6">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-bold text-white">Choose Your Seats</h3>
                    <p className="text-xs text-[#a19bae]">
                      Select up to {meta.maxSeatsPerBooking} available seats.{' '}
                      {seatLayout ? `${seatLayout.availableCount} of ${seatLayout.totalSeats} available.` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectedShowtime && void loadSeatMap(selectedShowtime, selectedDate)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3 py-2 text-xs font-medium text-[#d6d1df] hover:bg-white/10 cursor-pointer"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loadingSeats ? 'animate-spin' : ''}`} aria-hidden="true" />
                    Refresh Seats
                  </button>
                </div>

                {/* Screen Indicator */}
                <div className="mx-auto mb-8 max-w-xl text-center">
                  <div className="cinema-screen mx-auto h-2 w-[88%] rounded-t-full" />
                  <p className="mt-2 text-xs font-medium tracking-widest text-[#a19bae]">
                    SCREEN THIS WAY
                  </p>
                </div>

                {/* Seat Grid */}
                {loadingSeats && !seatLayout ? (
                  <div className="flex items-center justify-center gap-2 py-20 text-sm text-[#a19bae]">
                    <Loader2 className="h-5 w-5 animate-spin text-violet-400" aria-hidden="true" />
                    Loading theatre layout...
                  </div>
                ) : seatLayout ? (
                  <div className="overflow-x-auto pb-2">
                    <div className="mx-auto min-w-[540px] max-w-2xl space-y-5">
                      {(['silver', 'gold', 'recliner'] as const).map((tier) => {
                        const tierRows = seatLayout.rows.filter((r) => r.tier === tier);
                        const tierLabel =
                          tier === 'silver'
                            ? 'Silver'
                            : tier === 'gold'
                            ? 'Gold'
                            : 'Recliner';
                        return (
                          <div key={tier} className="space-y-2">
                            <div className="flex items-center justify-between border-b border-white/[0.06] pb-1.5 text-xs">
                              <span className="font-medium text-[#d6d1df]">{tierLabel}</span>
                              <span className="font-mono text-[#a19bae] tabular-nums">
                                {formatCurrency(seatLayout.prices[tier])} per seat
                              </span>
                            </div>

                            {tierRows.map((rowObj) => (
                              <div key={rowObj.row} className="flex items-center justify-center gap-2">
                                <span className="w-5 text-center font-mono text-xs font-medium text-[#8f889e]">
                                  {rowObj.row}
                                </span>
                                <div className="flex items-center gap-1.5 sm:gap-2">
                                  {rowObj.seats.slice(0, 6).map((seat) => {
                                    const isSelected = selectedSeats.includes(seat.id);
                                    const isBooked = seat.status === 'booked';
                                    return (
                                      <button
                                        key={seat.id}
                                        type="button"
                                        disabled={isBooked}
                                        aria-pressed={isSelected}
                                        aria-label={`Seat ${seat.id}, ${tierLabel}, ${formatCurrency(seat.price)}, ${
                                          isBooked ? 'Booked' : isSelected ? 'Selected' : 'Available'
                                        }`}
                                        onClick={() => toggleSeat(seat.id, isBooked)}
                                        className={`relative flex h-8 w-8 items-center justify-center rounded-md font-mono text-[11px] font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400 tabular-nums sm:h-9 sm:w-9 ${
                                          isBooked
                                            ? 'cursor-not-allowed border border-red-500/40 bg-red-700/80 text-red-100/80'
                                            : isSelected
                                            ? 'cursor-pointer border border-violet-300 bg-violet-600 text-white shadow-[0_0_12px_rgba(124,58,237,0.65)] scale-[1.04]'
                                            : 'cursor-pointer border border-zinc-500/40 bg-zinc-700/75 text-zinc-200 hover:border-violet-400 hover:bg-zinc-600'
                                        }`}
                                      >
                                        {isSelected ? (
                                          <Check className="h-3.5 w-3.5 stroke-[2.8]" aria-hidden="true" />
                                        ) : isBooked ? (
                                          <X className="h-3.5 w-3.5 opacity-85" aria-hidden="true" />
                                        ) : (
                                          seat.number
                                        )}
                                      </button>
                                    );
                                  })}

                                  {/* Center aisle gap */}
                                  <span aria-hidden="true" className="w-5 sm:w-8" />

                                  {rowObj.seats.slice(6).map((seat) => {
                                    const isSelected = selectedSeats.includes(seat.id);
                                    const isBooked = seat.status === 'booked';
                                    return (
                                      <button
                                        key={seat.id}
                                        type="button"
                                        disabled={isBooked}
                                        aria-pressed={isSelected}
                                        aria-label={`Seat ${seat.id}, ${tierLabel}, ${formatCurrency(seat.price)}, ${
                                          isBooked ? 'Booked' : isSelected ? 'Selected' : 'Available'
                                        }`}
                                        onClick={() => toggleSeat(seat.id, isBooked)}
                                        className={`relative flex h-8 w-8 items-center justify-center rounded-md font-mono text-[11px] font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400 tabular-nums sm:h-9 sm:w-9 ${
                                          isBooked
                                            ? 'cursor-not-allowed border border-red-500/40 bg-red-700/80 text-red-100/80'
                                            : isSelected
                                            ? 'cursor-pointer border border-violet-300 bg-violet-600 text-white shadow-[0_0_12px_rgba(124,58,237,0.65)] scale-[1.04]'
                                            : 'cursor-pointer border border-zinc-500/40 bg-zinc-700/75 text-zinc-200 hover:border-violet-400 hover:bg-zinc-600'
                                        }`}
                                      >
                                        {isSelected ? (
                                          <Check className="h-3.5 w-3.5 stroke-[2.8]" aria-hidden="true" />
                                        ) : isBooked ? (
                                          <X className="h-3.5 w-3.5 opacity-85" aria-hidden="true" />
                                        ) : (
                                          seat.number
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                                <span className="w-5 text-center font-mono text-xs font-medium text-[#8f889e]">
                                  {rowObj.row}
                                </span>
                              </div>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {/* Legend (grey = available, purple = selected, red = booked + icons for accessibility) */}
                <div className="mt-8 flex flex-wrap items-center justify-center gap-6 border-t border-white/[0.08] pt-5 text-xs text-[#c9c3d4]">
                  <span className="flex items-center gap-2">
                    <span className="inline-flex h-5 w-5 rounded border border-zinc-500/40 bg-zinc-700/75" aria-hidden="true" />
                    Available
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded border border-violet-300 bg-violet-600 text-white" aria-hidden="true">
                      <Check className="h-3 w-3 stroke-[3]" />
                    </span>
                    Selected
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded border border-red-500/40 bg-red-700/80 text-red-100" aria-hidden="true">
                      <X className="h-3 w-3" />
                    </span>
                    Booked
                  </span>
                </div>
              </div>

              {/* Right Booking Summary */}
              <aside className="flex h-fit flex-col rounded-2xl border border-white/10 bg-[#12121a] p-6 lg:sticky lg:top-6">
                <h3 className="font-display text-lg font-bold text-white">Booking Summary</h3>

                <dl className="mt-4 space-y-2.5 border-b border-white/[0.08] pb-4 text-sm">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#a19bae]">Theatre</dt>
                    <dd className="text-right font-medium text-white">{selectedShowtime?.theatreName}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#a19bae]">City</dt>
                    <dd className="text-white">{selectedShowtime?.city}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#a19bae]">Showtime</dt>
                    <dd className="text-right font-mono text-xs text-white tabular-nums">
                      {formatShowDate(selectedDate)} · {selectedShowtime?.time}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#a19bae]">Format</dt>
                    <dd className="text-white">
                      {selectedShowtime?.format} ({selectedShowtime?.language})
                    </dd>
                  </div>
                </dl>

                <div className="mt-4 border-b border-white/[0.08] pb-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[#a19bae]">Selected Seats</span>
                    <span className="font-medium text-white tabular-nums">
                      {selectedSeats.length} ticket{selectedSeats.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  {selectedSeats.length > 0 ? (
                    <p className="font-mono mt-2 text-sm font-semibold text-violet-300">
                      {selectedSeats.join(', ')}
                    </p>
                  ) : (
                    <p className="mt-2 text-xs text-[#7c758c]">
                      Tap any grey seat on the map to begin your selection.
                    </p>
                  )}
                </div>

                <div className="mt-4 space-y-2 text-sm tabular-nums">
                  <div className="flex justify-between text-[#c9c3d4]">
                    <span>Ticket Subtotal</span>
                    <span>{formatCurrency(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-[#c9c3d4]">
                    <span>Convenience Fee</span>
                    <span>{formatCurrency(convenienceFee)}</span>
                  </div>
                  <div className="flex justify-between text-[#c9c3d4]">
                    <span>GST (18% on fee)</span>
                    <span>{formatCurrency(gstAmount)}</span>
                  </div>
                  <div className="flex items-baseline justify-between border-t border-white/[0.08] pt-3">
                    <span className="font-semibold text-white">Total Payable</span>
                    <span className="font-display text-2xl font-bold text-white">
                      {formatCurrency(totalAmount)}
                    </span>
                  </div>
                </div>

                {/* Payment Method Selector */}
                <div className="mt-5 border-t border-white/[0.08] pt-4">
                  <p className="mb-2.5 text-xs font-semibold text-[#e4e1ea]">Payment Method</p>
                  <div className="grid grid-cols-2 gap-2">
                    {([
                      { id: 'upi', label: 'UPI', Icon: Smartphone },
                      { id: 'card', label: 'Card', Icon: CreditCard },
                      { id: 'netbanking', label: 'Net Banking', Icon: Landmark },
                      { id: 'wallet', label: 'Wallet', Icon: Wallet },
                      { id: 'counter', label: 'Pay at Theatre', Icon: Ticket },
                    ] as const).map(({ id, label, Icon }) => {
                      const active = paymentMethod === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setPaymentMethod(id)}
                          aria-pressed={active}
                          className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                            id === 'counter' ? 'col-span-2' : ''
                          } ${
                            active
                              ? 'border-violet-400 bg-violet-600/25 text-white'
                              : 'border-white/10 bg-[#0b0b11] text-[#b7b1c4] hover:border-white/25 hover:text-white'
                          }`}
                        >
                          <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-violet-300' : 'text-[#8f889e]'}`} aria-hidden="true" />
                          <span className="truncate">{label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-3 rounded-lg border border-white/[0.08] bg-[#0b0b11] p-3 text-xs">
                    {paymentMethod === 'upi' && (
                      <div className="space-y-2">
                        <div className="flex flex-wrap gap-1.5">
                          {['GPay', 'PhonePe', 'Paytm', 'BHIM'].map((app) => (
                            <button
                              key={app}
                              type="button"
                              onClick={() => setUpiApp(app)}
                              className={`rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                                upiApp === app && !upiId
                                  ? 'border-violet-400 bg-violet-600/30 text-white'
                                  : 'border-white/10 text-[#a19bae] hover:text-white'
                              }`}
                            >
                              {app}
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                          placeholder="Or enter UPI ID (name@bank)"
                          aria-label="UPI ID"
                          className="w-full rounded-md border border-white/10 bg-[#12121a] px-2.5 py-1.5 text-xs text-white placeholder-[#6b6578] focus:border-violet-500 focus:outline-none"
                        />
                      </div>
                    )}

                    {paymentMethod === 'card' && (
                      <div className="space-y-2">
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            aria-label="Card network"
                            value={cardNetwork}
                            onChange={(e) => setCardNetwork(e.target.value as 'Visa' | 'Mastercard' | 'RuPay')}
                            className="rounded-md border border-white/10 bg-[#12121a] px-2 py-1.5 text-xs text-white focus:border-violet-500 focus:outline-none"
                          >
                            <option value="Visa">Visa</option>
                            <option value="Mastercard">Mastercard</option>
                            <option value="RuPay">RuPay</option>
                          </select>
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={4}
                            value={cardLast4}
                            onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                            placeholder="Last 4 digits"
                            aria-label="Last 4 digits of card"
                            className="rounded-md border border-white/10 bg-[#12121a] px-2.5 py-1.5 font-mono text-xs text-white placeholder-[#6b6578] focus:border-violet-500 focus:outline-none"
                          />
                        </div>
                        <p className="text-[11px] text-[#8f889e]">
                          Demo checkout — do not enter full card numbers or CVV.
                        </p>
                      </div>
                    )}

                    {paymentMethod === 'netbanking' && (
                      <select
                        aria-label="Select bank"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        className="w-full rounded-md border border-white/10 bg-[#12121a] px-2.5 py-1.5 text-xs text-white focus:border-violet-500 focus:outline-none"
                      >
                        <option value="HDFC Bank">HDFC Bank</option>
                        <option value="ICICI Bank">ICICI Bank</option>
                        <option value="SBI">State Bank of India (SBI)</option>
                        <option value="Axis Bank">Axis Bank</option>
                        <option value="Kotak Mahindra">Kotak Mahindra</option>
                      </select>
                    )}

                    {paymentMethod === 'wallet' && (
                      <select
                        aria-label="Select wallet"
                        value={walletName}
                        onChange={(e) => setWalletName(e.target.value)}
                        className="w-full rounded-md border border-white/10 bg-[#12121a] px-2.5 py-1.5 text-xs text-white focus:border-violet-500 focus:outline-none"
                      >
                        <option value="Amazon Pay">Amazon Pay</option>
                        <option value="PhonePe Wallet">PhonePe Wallet</option>
                        <option value="Paytm Wallet">Paytm Wallet</option>
                      </select>
                    )}

                    {paymentMethod === 'counter' && (
                      <p className="text-[11px] leading-relaxed text-[#a19bae]">
                        Seats are reserved under your Booking ID. Pay at the box office counter at least 30 minutes before showtime.
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={selectedSeats.length === 0 || bookingLoading}
                  onClick={handleConfirmBooking}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-rose-600 px-5 py-3 text-sm font-semibold text-white transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                >
                  {bookingLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  {!user
                    ? 'Sign In & Confirm Booking'
                    : paymentMethod === 'counter'
                    ? 'Reserve & Pay at Theatre'
                    : `Pay ${formatCurrency(totalAmount)} & Confirm`}
                </button>

                <p className="mt-3 text-center text-[11px] text-[#8f889e]">
                  No real charge is processed in preview mode. Seats lock atomically to prevent double booking.
                </p>
              </aside>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
