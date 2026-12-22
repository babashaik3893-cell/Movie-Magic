import { Bell, BellOff, ChevronDown, Clock, MapPin, Search, Star } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, type MetaResponse, type ReminderItem } from './api';
import { AuthModal } from './components/AuthModal';
import { BookingFlowModal } from './components/BookingFlowModal';
import { DeploymentGuideModal } from './components/DeploymentGuideModal';
import { DigitalTicketModal } from './components/DigitalTicketModal';
import { Header, type NavSection } from './components/Header';
import { MoviePoster } from './components/MoviePoster';
import { MyBookingsView } from './components/MyBookingsView';
import type { BookingRecord, Movie, UserProfile } from './types';
import { formatDuration, formatReleaseDate } from './utils/format';

const FALLBACK_META: MetaResponse = {
  cities: ['Hyderabad', 'Mumbai', 'Bengaluru', 'Delhi', 'Chennai', 'Pune'],
  genres: ['Action', 'Adventure', 'Crime', 'Drama', 'History', 'Horror', 'Music', 'Mystery', 'Romance', 'Sci-Fi', 'Thriller'],
  languages: ['English', 'Hindi', 'Malayalam', 'Tamil', 'Telugu'],
  dates: [],
  theatresCount: 12,
  convenienceFeePerTicket: 28,
  gstRate: 0.18,
  maxSeatsPerBooking: 10,
};

export default function App() {
  const [activeNav, setActiveNav] = useState<NavSection>('home');
  const [meta, setMeta] = useState<MetaResponse>(FALLBACK_META);
  const [allMovies, setAllMovies] = useState<Movie[]>([]);
  const [filteredMovies, setFilteredMovies] = useState<Movie[]>([]);
  const [loadingMovies, setLoadingMovies] = useState(true);
  const [catalogError, setCatalogError] = useState('');

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCity, setSelectedCity] = useState('All Cities');
  const [selectedLanguage, setSelectedLanguage] = useState('All Languages');
  const [selectedGenre, setSelectedGenre] = useState('All Genres');
  const [statusFilter, setStatusFilter] = useState<'all' | 'now_showing' | 'upcoming'>('all');

  // Auth & User State
  const [user, setUser] = useState<UserProfile | null>(null);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(false);

  // Modals
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authContextMessage, setAuthContextMessage] = useState<string | undefined>(undefined);
  const [bookingMovie, setBookingMovie] = useState<Movie | null>(null);
  const [activeTicket, setActiveTicket] = useState<BookingRecord | null>(null);
  const [deployGuideOpen, setDeployGuideOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [topSearchOpen, setTopSearchOpen] = useState(false);

  const catalogRef = useRef<HTMLElement | null>(null);
  const topSearchRef = useRef<HTMLDivElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  // Load metadata, movies, and session on mount
  useEffect(() => {
    let active = true;
    Promise.all([api.getMeta(), api.getMovies({}), api.getMe()])
      .then(([metaRes, movieRes, meRes]) => {
        if (!active) return;
        setMeta(metaRes);
        setAllMovies(movieRes.movies);
        setFilteredMovies(movieRes.movies);
        if (meRes.user) {
          setUser(meRes.user);
          setReminders(meRes.reminders);
        }
      })
      .catch((err) => {
        if (!active) return;
        setCatalogError(err instanceof Error ? err.message : 'Unable to load movies.');
      })
      .finally(() => {
        if (active) setLoadingMovies(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Fetch filtered movies from backend whenever search or filters change
  useEffect(() => {
    const timer = setTimeout(() => {
      api
        .getMovies({
          q: searchQuery.trim(),
          city: selectedCity,
          language: selectedLanguage,
          genre: selectedGenre,
          status: statusFilter,
        })
        .then((res) => {
          setFilteredMovies(res.movies);
          setCatalogError('');
        })
        .catch((err) => {
          setCatalogError(err instanceof Error ? err.message : 'Could not search movies.');
        });
    }, 180);

    return () => clearTimeout(timer);
  }, [searchQuery, selectedCity, selectedLanguage, selectedGenre, statusFilter]);

  const loadBookings = useCallback(async () => {
    if (!user) {
      setBookings([]);
      return;
    }
    setLoadingBookings(true);
    try {
      const res = await api.getBookings();
      setBookings(res.bookings);
    } catch {
      // Keep UI responsive
    } finally {
      setLoadingBookings(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      void loadBookings();
    } else {
      setBookings([]);
      setReminders([]);
    }
  }, [user, loadBookings]);

  const featuredMovie = useMemo(
    () => allMovies.find((m) => m.featured) || allMovies.find((m) => m.status === 'now_showing') || null,
    [allMovies]
  );

  const reminderSet = useMemo(() => new Set(reminders.map((r) => r.movieId)), [reminders]);

  const handleNavigate = (section: NavSection) => {
    setActiveNav(section);
    if (section === 'bookings') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (section === 'now_showing') {
      setStatusFilter('now_showing');
    } else if (section === 'upcoming') {
      setStatusFilter('upcoming');
    } else {
      setStatusFilter('all');
    }

    if (section === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      requestAnimationFrame(() => {
        catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  };

  const handleOpenBooking = (movie: Movie) => {
    setBookingMovie(movie);
  };

  const handleToggleReminder = async (movie: Movie) => {
    if (!user) {
      setAuthContextMessage(`Sign in to receive release notifications for ${movie.title}.`);
      setAuthModalOpen(true);
      return;
    }
    try {
      const city = selectedCity === 'All Cities' ? user.preferredCity : selectedCity;
      const res = await api.toggleReminder(movie.id, city);
      setReminders(res.reminders);
      showToast(res.subscribed ? `Reminder set for ${movie.title}` : `Reminder removed for ${movie.title}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update reminder.');
    }
  };

  const handleAuthenticated = (authedUser: UserProfile) => {
    setUser(authedUser);
    setAuthModalOpen(false);
    setAuthContextMessage(undefined);
    showToast(`Welcome back, ${authedUser.fullName.split(' ')[0]}`);
    void api.getMe().then((me) => setReminders(me.reminders)).catch(() => undefined);
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
      setBookings([]);
      setReminders([]);
      showToast('Signed out');
    }
  };

  const handleBookingComplete = (booking: BookingRecord) => {
    setBookingMovie(null);
    setActiveTicket(booking);
    setBookings((prev) => [booking, ...prev]);
    showToast(`Ticket confirmed — ${booking.bookingId}`);
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedCity !== 'All Cities' ||
    selectedLanguage !== 'All Languages' ||
    selectedGenre !== 'All Genres' ||
    statusFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCity('All Cities');
    setSelectedLanguage('All Languages');
    setSelectedGenre('All Genres');
    setStatusFilter('all');
  };

  const quickSearchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return allMovies
      .filter((movie) => {
        if (selectedCity !== 'All Cities' && !movie.cities.includes(selectedCity)) return false;
        const hay = [movie.title, movie.director, ...movie.genre, ...movie.languages, ...movie.cast]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 5);
  }, [allMovies, searchQuery, selectedCity]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (topSearchRef.current && !topSearchRef.current.contains(e.target as Node)) {
        setTopSearchOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTopSearchOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const handleTopSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTopSearchOpen(false);
    if (activeNav === 'bookings') {
      setActiveNav('movies');
    }
    setTimeout(() => {
      catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  return (
    <div className="min-h-screen bg-[#09090d] text-[#f5f3f7] flex flex-col">
      <Header
        activeNav={activeNav}
        onNavigate={handleNavigate}
        user={user}
        onOpenAuth={() => {
          setAuthContextMessage(undefined);
          setAuthModalOpen(true);
        }}
      />

      {/* Top-of-page Search Bar */}
      <div className="no-print relative z-30 border-b border-white/[0.06] bg-[#0d0d14]/95">
        <div ref={topSearchRef} className="relative mx-auto max-w-7xl px-4 py-3 sm:px-6 lg:px-8">
          <form onSubmit={handleTopSearchSubmit} className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8f889e]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setTopSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setTopSearchOpen(true);
                }}
                placeholder="Search movies, genres, languages, or cast..."
                aria-label="Search movies at top of page"
                className="w-full rounded-lg border border-white/12 bg-[#09090d] py-2.5 pr-4 pl-10 text-sm text-white placeholder-[#7c758c] focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-44 sm:flex-none">
                <MapPin
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-violet-400"
                  aria-hidden="true"
                />
                <select
                  aria-label="Select city"
                  value={selectedCity}
                  onChange={(e) => setSelectedCity(e.target.value)}
                  className="w-full appearance-none rounded-lg border border-white/12 bg-[#09090d] py-2.5 pr-8 pl-9 text-sm text-white focus:border-violet-500 focus:outline-none"
                >
                  <option value="All Cities">All Cities</option>
                  {meta.cities.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 text-[#8f889e]"
                  aria-hidden="true"
                />
              </div>

              <button
                type="submit"
                className="shrink-0 whitespace-nowrap rounded-lg bg-gradient-to-r from-violet-600 to-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition-all hover:brightness-110 active:scale-[0.98] cursor-pointer"
              >
                Search
              </button>
            </div>
          </form>

          {/* Instant Quick Results Dropdown */}
          {topSearchOpen && searchQuery.trim().length > 0 && (
            <div className="absolute right-4 left-4 mt-2 overflow-hidden rounded-xl border border-white/12 bg-[#12121b] shadow-2xl sm:right-6 sm:left-6 lg:right-8 lg:left-8">
              {quickSearchMatches.length === 0 ? (
                <div className="px-4 py-4 text-sm text-[#a19bae]">
                  No movies found for &ldquo;{searchQuery.trim()}&rdquo;
                  {selectedCity !== 'All Cities' ? ` in ${selectedCity}` : ''}.
                </div>
              ) : (
                <ul className="divide-y divide-white/[0.06]">
                  {quickSearchMatches.map((movie) => (
                    <li
                      key={movie.id}
                      className="flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-white/[0.04]"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-semibold text-white">{movie.title}</p>
                        <p className="truncate text-xs text-[#a19bae]">
                          {movie.genre.join(', ')} · {movie.languages.join(', ')} · {formatDuration(movie.durationMinutes)}
                        </p>
                      </div>
                      {movie.status === 'now_showing' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setTopSearchOpen(false);
                            handleOpenBooking(movie);
                          }}
                          className="shrink-0 whitespace-nowrap rounded-lg bg-gradient-to-r from-violet-600 to-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:brightness-110 cursor-pointer"
                        >
                          Book Now
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setTopSearchOpen(false);
                            void handleToggleReminder(movie);
                          }}
                          className="shrink-0 whitespace-nowrap rounded-lg border border-white/15 px-3.5 py-1.5 text-xs font-medium text-white hover:border-violet-400 cursor-pointer"
                        >
                          {reminderSet.has(movie.id) ? 'Reminder Set' : 'Notify Me'}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

      <main className="no-print flex-1">
        {activeNav === 'bookings' ? (
          <MyBookingsView
            user={user}
            cities={meta.cities}
            bookings={bookings}
            reminders={reminders}
            loading={loadingBookings}
            onOpenAuth={() => {
              setAuthContextMessage('Sign in to view your booked tickets and digital passes.');
              setAuthModalOpen(true);
            }}
            onLogout={() => void handleLogout()}
            onProfileUpdated={(updated) => setUser(updated)}
            onViewTicket={(booking) => setActiveTicket(booking)}
            onBookingCancelled={(updated) =>
              setBookings((prev) => prev.map((b) => (b.bookingId === updated.bookingId ? updated : b)))
            }
            onRemoveReminder={(movieId, city) => {
              void api.toggleReminder(movieId, city).then((res) => setReminders(res.reminders));
            }}
          />
        ) : (
          <>
            {/* Section 1: Cinematic Spotlight Hero */}
            {featuredMovie && (
              <section className="relative overflow-hidden border-b border-white/[0.06]">
                <div className="relative mx-auto flex min-h-[500px] max-w-7xl items-end px-4 py-14 sm:min-h-[560px] sm:px-6 lg:items-center lg:px-8 lg:py-20">
                  {/* Backdrop media */}
                  {featuredMovie.backdropUrl && (
                    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                      <img
                        src={featuredMovie.backdropUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover object-[75%_40%] opacity-90"
                      />
                      <div className="absolute inset-0 bg-gradient-to-r from-[#09090d] via-[#09090d]/80 to-transparent" />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#09090d] via-transparent to-[#09090d]/45" />
                      <div className="absolute inset-0 bg-gradient-to-tr from-violet-950/30 via-transparent to-rose-950/20" />
                    </div>
                  )}

                  <div className="relative z-10 max-w-2xl space-y-5">
                    <p className="text-sm font-medium text-violet-300">
                      Featured Premiere · Now Showing in {featuredMovie.cities.length} Cities
                    </p>
                    <h1 className="font-display text-4xl font-bold leading-[1.06] tracking-tight text-white [text-wrap:balance] sm:text-5xl lg:text-6xl">
                      {featuredMovie.title}
                    </h1>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[#d6d1df]">
                      <span className="inline-flex items-center gap-1 font-semibold text-white">
                        <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                        <span className="tabular-nums">{featuredMovie.rating.toFixed(1)}</span>
                      </span>
                      <span aria-hidden="true" className="text-[#6b6578]">·</span>
                      <span>{featuredMovie.genre.join(', ')}</span>
                      <span aria-hidden="true" className="text-[#6b6578]">·</span>
                      <span>{formatDuration(featuredMovie.durationMinutes)}</span>
                      <span aria-hidden="true" className="text-[#6b6578]">·</span>
                      <span>{featuredMovie.certificate}</span>
                      <span aria-hidden="true" className="text-[#6b6578]">·</span>
                      <span>{featuredMovie.formats.join(' / ')}</span>
                    </div>
                    <p className="max-w-xl text-base leading-relaxed text-[#c9c3d4]">
                      {featuredMovie.description}
                    </p>
                    <div className="flex flex-wrap items-center gap-4 pt-2">
                      <button
                        type="button"
                        onClick={() => handleOpenBooking(featuredMovie)}
                        className="rounded-lg bg-gradient-to-r from-violet-600 to-rose-600 px-7 py-3 text-sm font-semibold text-white shadow-[0_10px_28px_-8px_rgba(124,58,237,0.65)] transition-all duration-150 hover:brightness-110 active:scale-[0.98] cursor-pointer"
                      >
                        Book Now
                      </button>
                      <button
                        type="button"
                        onClick={() => handleNavigate('movies')}
                        className="rounded-lg border border-white/15 bg-white/[0.04] px-5 py-3 text-sm font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/[0.1] cursor-pointer"
                      >
                        Browse All Movies
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Section 2: Search & Discovery Controls */}
            <section
              ref={catalogRef}
              aria-label="Search and filter movies"
              className="mx-auto max-w-7xl px-4 pt-10 pb-2 sm:px-6 lg:px-8"
            >
              <div className="flex flex-col gap-4 rounded-2xl border border-white/[0.09] bg-[#111118] p-4 sm:p-5">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
                  {/* Movie search */}
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8f889e]"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search movies, actors, directors..."
                      aria-label="Search movies"
                      className="w-full rounded-lg border border-white/10 bg-[#0b0b11] py-2.5 pr-3.5 pl-10 text-sm text-white placeholder-[#7c758c] focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
                    />
                  </div>

                  {/* City */}
                  <div className="relative">
                    <MapPin
                      className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-violet-400"
                      aria-hidden="true"
                    />
                    <select
                      aria-label="Filter by city"
                      value={selectedCity}
                      onChange={(e) => setSelectedCity(e.target.value)}
                      className="w-full appearance-none rounded-lg border border-white/10 bg-[#0b0b11] py-2.5 pr-8 pl-9 text-sm text-white focus:border-violet-500 focus:outline-none"
                    >
                      <option value="All Cities">All Cities</option>
                      {meta.cities.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#8f889e]"
                      aria-hidden="true"
                    />
                  </div>

                  {/* Language */}
                  <div className="relative">
                    <select
                      aria-label="Filter by language"
                      value={selectedLanguage}
                      onChange={(e) => setSelectedLanguage(e.target.value)}
                      className="w-full appearance-none rounded-lg border border-white/10 bg-[#0b0b11] py-2.5 pr-8 pl-3.5 text-sm text-white focus:border-violet-500 focus:outline-none"
                    >
                      <option value="All Languages">All Languages</option>
                      {meta.languages.map((lang) => (
                        <option key={lang} value={lang}>
                          {lang}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#8f889e]"
                      aria-hidden="true"
                    />
                  </div>

                  {/* Genre */}
                  <div className="relative">
                    <select
                      aria-label="Filter by genre"
                      value={selectedGenre}
                      onChange={(e) => setSelectedGenre(e.target.value)}
                      className="w-full appearance-none rounded-lg border border-white/10 bg-[#0b0b11] py-2.5 pr-8 pl-3.5 text-sm text-white focus:border-violet-500 focus:outline-none"
                    >
                      <option value="All Genres">All Genres</option>
                      {meta.genres.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#8f889e]"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="inline-flex items-center gap-1 rounded-lg bg-black/40 p-1">
                    {([
                      { id: 'all', label: 'All Movies' },
                      { id: 'now_showing', label: 'Now Showing' },
                      { id: 'upcoming', label: 'Upcoming' },
                    ] as const).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          setStatusFilter(tab.id);
                          if (tab.id === 'now_showing') setActiveNav('now_showing');
                          else if (tab.id === 'upcoming') setActiveNav('upcoming');
                          else setActiveNav('movies');
                        }}
                        className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          statusFilter === tab.id
                            ? 'bg-gradient-to-r from-violet-600 to-rose-600 text-white'
                            : 'text-[#a19bae] hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-4 text-xs text-[#a19bae]">
                    <span className="tabular-nums">
                      Showing {filteredMovies.length} title{filteredMovies.length === 1 ? '' : 's'}
                    </span>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="font-medium text-violet-300 hover:text-violet-200 cursor-pointer"
                      >
                        Reset filters
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* Section 3: Movie Poster Catalog */}
            <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
              <div className="mb-7 flex items-baseline justify-between gap-4">
                <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  {statusFilter === 'now_showing'
                    ? 'Now Showing'
                    : statusFilter === 'upcoming'
                    ? 'Upcoming Releases'
                    : 'Movies in Theatres & Coming Soon'}
                </h2>
                <span className="text-sm text-[#8f889e]">
                  {selectedCity === 'All Cities' ? `${meta.theatresCount} cinemas nationwide` : selectedCity}
                </span>
              </div>

              {catalogError && (
                <div role="alert" className="mb-6 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                  {catalogError}
                </div>
              )}

              {loadingMovies ? (
                <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <div key={idx} className="animate-pulse overflow-hidden rounded-2xl border border-white/5 bg-[#12121a]">
                      <div className="aspect-[3/4] bg-white/[0.04]" />
                      <div className="space-y-3 p-5">
                        <div className="h-5 w-2/3 rounded bg-white/[0.06]" />
                        <div className="h-4 w-full rounded bg-white/[0.04]" />
                        <div className="h-10 w-full rounded bg-white/[0.06]" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : filteredMovies.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-[#12121a] px-6 py-20 text-center">
                  <p className="font-display text-xl font-semibold text-white">No movies match your filters</p>
                  <p className="mt-2 text-sm text-[#a19bae]">
                    Try clearing the search query or picking a different city, language, or genre.
                  </p>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-5 rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 cursor-pointer"
                  >
                    Clear All Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredMovies.map((movie) => {
                    const isUpcoming = movie.status === 'upcoming';
                    const isReminded = reminderSet.has(movie.id);
                    return (
                      <article
                        key={movie.id}
                        className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#12121a] transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-400/35"
                      >
                        <div className="relative aspect-[3/4] w-full overflow-hidden">
                          <MoviePoster movie={movie} className="h-full w-full" />
                        </div>

                        <div className="flex flex-1 flex-col p-5">
                          <div className="flex items-center justify-between gap-2 text-xs text-[#a19bae]">
                            <span className="truncate">
                              {movie.genre.slice(0, 2).join(', ')}
                              <span aria-hidden="true" className="mx-1.5">·</span>
                              {formatDuration(movie.durationMinutes)}
                            </span>
                            <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-white tabular-nums">
                              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                              {movie.rating.toFixed(1)}
                            </span>
                          </div>

                          <h3 className="font-display mt-2 text-xl font-bold leading-snug text-white">
                            {movie.title}
                          </h3>

                          <p className="mt-1 text-xs text-[#8f889e]">
                            {movie.languages.join(', ')}
                            <span aria-hidden="true" className="mx-1.5">·</span>
                            {isUpcoming ? `Opens ${formatReleaseDate(movie.releaseDate)}` : movie.certificate}
                          </p>

                          <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-[#b7b1c4]">
                            {movie.description}
                          </p>

                          <div className="mt-auto pt-5">
                            {isUpcoming ? (
                              <button
                                type="button"
                                onClick={() => void handleToggleReminder(movie)}
                                className={`flex w-full items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                                  isReminded
                                    ? 'border-violet-400/50 bg-violet-600/20 text-violet-200'
                                    : 'border-white/15 bg-white/[0.04] text-white hover:border-violet-400/60 hover:bg-violet-950/30'
                                }`}
                              >
                                {isReminded ? (
                                  <>
                                    <BellOff className="h-4 w-4" aria-hidden="true" />
                                    Reminder Set
                                  </>
                                ) : (
                                  <>
                                    <Bell className="h-4 w-4" aria-hidden="true" />
                                    Notify Me
                                  </>
                                )}
                              </button>
                            ) : (
                              <div className="flex items-center justify-between gap-3">
                                <span className="flex items-center gap-1 text-xs text-[#a19bae] tabular-nums">
                                  <Clock className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
                                  From ₹{movie.basePrice}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleOpenBooking(movie)}
                                  className="rounded-lg bg-gradient-to-r from-violet-600 to-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition-all hover:brightness-110 active:scale-[0.98] cursor-pointer"
                                >
                                  Book Now
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {/* Quiet Cinema Footer */}
      <footer className="no-print border-t border-white/[0.07] bg-[#0b0b11]">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div>
            <p className="font-display text-lg font-bold text-white">
              Movie <span className="bg-gradient-to-r from-violet-400 to-rose-500 bg-clip-text text-transparent">Magic</span>
            </p>
            <p className="mt-1 text-xs text-[#8f889e]">
              Serving {meta.cities.join(' · ')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-[#a19bae]">
            <button
              type="button"
              onClick={() => handleNavigate('now_showing')}
              className="hover:text-white cursor-pointer"
            >
              Now Showing
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('upcoming')}
              className="hover:text-white cursor-pointer"
            >
              Upcoming
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('bookings')}
              className="hover:text-white cursor-pointer"
            >
              My Bookings
            </button>
            <button
              type="button"
              onClick={() => setDeployGuideOpen(true)}
              className="text-violet-300 hover:text-violet-200 cursor-pointer"
            >
              AWS EC2 Deployment Guide
            </button>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <AuthModal
        open={authModalOpen}
        cities={meta.cities}
        defaultCity={selectedCity}
        contextMessage={authContextMessage}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthContextMessage(undefined);
        }}
        onAuthenticated={handleAuthenticated}
      />

      <BookingFlowModal
        movie={bookingMovie}
        meta={meta}
        initialCity={selectedCity}
        user={user}
        onClose={() => setBookingMovie(null)}
        onRequestAuth={(msg) => {
          setAuthContextMessage(msg);
          setAuthModalOpen(true);
        }}
        onBookingComplete={handleBookingComplete}
      />

      <DigitalTicketModal
        booking={activeTicket}
        onClose={() => setActiveTicket(null)}
        onViewBookings={() => {
          setActiveTicket(null);
          setActiveNav('bookings');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <DeploymentGuideModal open={deployGuideOpen} onClose={() => setDeployGuideOpen(false)} />

      {/* Subtle transient feedback toast */}
      {toast && (
        <div
          role="status"
          className="no-print fixed right-4 bottom-5 z-50 rounded-xl border border-white/15 bg-[#181824] px-4 py-3 text-sm font-medium text-white shadow-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
