import { Bell, Check, Loader2, LogOut, Printer, Ticket, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { api, type ReminderItem } from '../api';
import type { BookingRecord, UserProfile } from '../types';
import { formatCurrency, formatShowDate } from '../utils/format';

interface MyBookingsViewProps {
  user: UserProfile | null;
  cities: string[];
  bookings: BookingRecord[];
  reminders: ReminderItem[];
  loading: boolean;
  onOpenAuth: () => void;
  onLogout: () => void;
  onProfileUpdated: (user: UserProfile) => void;
  onViewTicket: (booking: BookingRecord) => void;
  onBookingCancelled: (booking: BookingRecord) => void;
  onRemoveReminder: (movieId: string, city: string) => void;
}

export function MyBookingsView({
  user,
  cities,
  bookings,
  reminders,
  loading,
  onOpenAuth,
  onLogout,
  onProfileUpdated,
  onViewTicket,
  onBookingCancelled,
  onRemoveReminder,
}: MyBookingsViewProps) {
  const [filter, setFilter] = useState<'all' | 'confirmed' | 'cancelled'>('all');
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [preferredCity, setPreferredCity] = useState(user?.preferredCity || 'Hyderabad');
  const [savingProfile, setSavingProfile] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  if (!user) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6">
        <div className="rounded-2xl border border-white/10 bg-[#12121a] p-10">
          <Ticket className="mx-auto h-10 w-10 text-violet-400" aria-hidden="true" />
          <h2 className="font-display mt-4 text-2xl font-bold text-white">Your Bookings &amp; Digital Tickets</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#a19bae]">
            Sign in or register to view booking history, download printable tickets, manage your profile, and track upcoming movie alerts.
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="mt-6 rounded-lg bg-gradient-to-r from-violet-600 to-rose-600 px-6 py-3 text-sm font-semibold text-white transition-all hover:brightness-110 cursor-pointer"
          >
            Sign In / Register
          </button>
        </div>
      </section>
    );
  }

  const filteredBookings = bookings.filter((b) => (filter === 'all' ? true : b.status === filter));

  const handleCancel = async (bookingId: string) => {
    setCancellingId(bookingId);
    setError('');
    setMessage('');
    try {
      const res = await api.cancelBooking(bookingId);
      onBookingCancelled(res.booking);
      setMessage(`Booking ${bookingId} was cancelled and the seats have been released.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel booking.');
    } finally {
      setCancellingId(null);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setError('');
    setMessage('');
    try {
      const res = await api.updateProfile({ fullName, phone, preferredCity });
      onProfileUpdated(res.user);
      setEditingProfile(false);
      setMessage('Profile updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-white">My Bookings</h1>
          <p className="mt-1 text-sm text-[#a19bae]">
            View digital tickets, cancel reservations, and update your moviegoer profile.
          </p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-2 rounded-lg border border-white/12 bg-white/[0.04] px-4 py-2 text-sm font-medium text-[#e4e1ea] hover:bg-white/10 cursor-pointer"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign Out
        </button>
      </div>

      {message && (
        <div className="mb-6 flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{message}</span>
        </div>
      )}
      {error && (
        <div role="alert" className="mb-6 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[320px_1fr]">
        {/* User Profile & Saved Reminders */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-white/10 bg-[#12121a] p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-white">Profile</h2>
              <button
                type="button"
                onClick={() => {
                  setFullName(user.fullName);
                  setPhone(user.phone);
                  setPreferredCity(user.preferredCity);
                  setEditingProfile((prev) => !prev);
                }}
                className="text-xs font-medium text-violet-300 hover:text-violet-200 cursor-pointer"
              >
                {editingProfile ? 'Cancel' : 'Edit'}
              </button>
            </div>

            {editingProfile ? (
              <form onSubmit={handleSaveProfile} className="mt-4 space-y-3">
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full name"
                  className="w-full rounded-lg border border-white/12 bg-[#0b0b11] px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
                />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Phone number"
                  className="w-full rounded-lg border border-white/12 bg-[#0b0b11] px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
                />
                <select
                  value={preferredCity}
                  onChange={(e) => setPreferredCity(e.target.value)}
                  className="w-full rounded-lg border border-white/12 bg-[#0b0b11] px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
                >
                  {cities.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 py-2 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-60 cursor-pointer"
                >
                  {savingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Changes
                </button>
              </form>
            ) : (
              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="text-xs text-[#8f889e]">Full Name</dt>
                  <dd className="font-medium text-white">{user.fullName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#8f889e]">Email</dt>
                  <dd className="break-all text-[#d6d1df]">{user.email}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#8f889e]">Phone</dt>
                  <dd className="tabular-nums text-[#d6d1df]">{user.phone}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#8f889e]">Preferred City</dt>
                  <dd className="text-[#d6d1df]">{user.preferredCity}</dd>
                </div>
              </dl>
            )}
          </div>

          {/* Upcoming Release Reminders */}
          <div className="rounded-2xl border border-white/10 bg-[#12121a] p-6">
            <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-white">
              <Bell className="h-4 w-4 text-rose-400" aria-hidden="true" />
              Release Reminders
            </h2>
            {reminders.length === 0 ? (
              <p className="mt-3 text-xs text-[#8f889e]">
                Select Notify Me on any upcoming movie to track its opening date here.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-white/[0.06]">
                {reminders.map((rem) => (
                  <li key={rem.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-white">{rem.movieTitle}</p>
                      <p className="text-xs text-[#8f889e]">{rem.city}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveReminder(rem.movieId, rem.city)}
                      aria-label={`Remove reminder for ${rem.movieTitle}`}
                      className="rounded p-1.5 text-[#8f889e] hover:bg-white/10 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Booking History List */}
        <div>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 rounded-lg bg-[#12121a] p-1">
              {(['all', 'confirmed', 'cancelled'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                    filter === tab ? 'bg-violet-600 text-white' : 'text-[#a19bae] hover:text-white'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
            <span className="text-xs text-[#8f889e] tabular-nums">
              {filteredBookings.length} booking{filteredBookings.length === 1 ? '' : 's'}
            </span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#12121a] py-20 text-sm text-[#a19bae]">
              <Loader2 className="h-5 w-5 animate-spin text-violet-400" />
              Loading your booking history...
            </div>
          ) : filteredBookings.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#12121a] px-6 py-16 text-center">
              <p className="font-display text-lg font-semibold text-white">No bookings yet</p>
              <p className="mt-1 text-sm text-[#a19bae]">
                Pick a movie that is now showing, choose your seats, and your digital ticket will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredBookings.map((booking) => (
                <article
                  key={booking.id}
                  className="flex flex-col justify-between gap-5 rounded-2xl border border-white/10 bg-[#12121a] p-5 transition-colors hover:border-white/20 sm:flex-row sm:items-center sm:p-6"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-violet-300 tabular-nums">
                        {booking.bookingId}
                      </span>
                      <span aria-hidden="true" className="text-[#5e586d]">·</span>
                      <span className={booking.status === 'confirmed' ? 'font-medium text-emerald-400' : 'font-medium text-rose-400'}>
                        {booking.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
                      </span>
                      <span aria-hidden="true" className="text-[#5e586d]">·</span>
                      <span className="text-[#a19bae]">{booking.city}</span>
                    </div>

                    <h3 className="font-display text-xl font-bold text-white">{booking.movieTitle}</h3>
                    <p className="text-sm text-[#b7b1c4]">
                      {booking.theatreName} ({booking.screen}) · {booking.format}
                    </p>
                    <p className="text-xs text-[#a19bae] tabular-nums">
                      {formatShowDate(booking.showDate)} at {booking.showTime}
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      Seats: <span className="font-mono font-medium text-white">{booking.seats.join(', ')}</span>
                    </p>
                    <p className="text-xs text-[#8f889e]">
                      Payment: <span className="text-[#d6d1df]">{booking.paymentLabel || 'Online Payment'}</span>
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      <span className={booking.paymentStatus === 'pay_at_counter' ? 'text-amber-300' : 'text-emerald-400'}>
                        {booking.paymentStatus === 'pay_at_counter' ? 'Pay at Counter' : 'Paid'}
                      </span>
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-col items-start gap-3 sm:items-end">
                    <p className="font-display text-xl font-bold text-white tabular-nums">
                      {formatCurrency(booking.totalAmount)}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onViewTicket(booking)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110 cursor-pointer"
                      >
                        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                        View Ticket
                      </button>
                      {booking.status === 'confirmed' && (
                        <button
                          type="button"
                          disabled={cancellingId === booking.bookingId}
                          onClick={() => void handleCancel(booking.bookingId)}
                          className="rounded-lg border border-white/12 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-[#d6d1df] hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-200 disabled:opacity-50 cursor-pointer"
                        >
                          {cancellingId === booking.bookingId ? 'Cancelling...' : 'Cancel'}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
