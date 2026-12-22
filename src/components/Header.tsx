import { Menu, User, X } from 'lucide-react';
import { useState } from 'react';
import type { UserProfile } from '../types';

export type NavSection = 'home' | 'movies' | 'now_showing' | 'upcoming' | 'bookings';

interface HeaderProps {
  activeNav: NavSection;
  onNavigate: (section: NavSection) => void;
  user: UserProfile | null;
  onOpenAuth: () => void;
}

const NAV_ITEMS: { id: NavSection; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'movies', label: 'Movies' },
  { id: 'now_showing', label: 'Now Showing' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'bookings', label: 'My Bookings' },
];

export function Header({ activeNav, onNavigate, user, onOpenAuth }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (id: NavSection) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  const firstName = user ? user.fullName.trim().split(/\s+/)[0] : '';

  return (
    <header className="no-print sticky top-0 z-40 border-b border-white/[0.07] bg-[#09090d]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="font-display shrink-0 whitespace-nowrap text-xl font-bold tracking-tight text-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet-500 cursor-pointer"
        >
          Movie{' '}
          <span className="bg-gradient-to-r from-violet-400 to-rose-500 bg-clip-text text-transparent">
            Magic
          </span>
        </button>

        {/* Zone 2: Clean typographic navigation links */}
        <nav aria-label="Primary" className="hidden items-center gap-7 md:flex">
          {NAV_ITEMS.map((item) => {
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`relative shrink-0 whitespace-nowrap py-1 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet-500 cursor-pointer ${
                  isActive ? 'text-white' : 'text-[#a19bae] hover:text-white'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute right-0 -bottom-0.5 left-0 h-[2px] rounded-full bg-gradient-to-r from-violet-500 to-rose-500"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex shrink-0 items-center gap-2">
          {user ? (
            <button
              type="button"
              onClick={() => handleSelect('bookings')}
              className="hidden shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-white/12 bg-white/[0.05] px-4 py-2 text-sm font-medium text-white transition-colors hover:border-violet-400/50 hover:bg-white/[0.09] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 md:inline-flex cursor-pointer"
            >
              <User className="h-4 w-4 text-violet-300" aria-hidden="true" />
              <span className="max-w-[110px] truncate">{firstName}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="hidden shrink-0 whitespace-nowrap rounded-lg bg-gradient-to-r from-violet-600 to-rose-600 px-5 py-2 text-sm font-semibold text-white transition-transform duration-150 hover:brightness-110 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 md:inline-flex cursor-pointer"
            >
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#e4e1ea] hover:bg-white/10 md:hidden cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="border-t border-white/[0.07] bg-[#0e0e14] px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full rounded-lg px-3 py-3 text-left text-sm font-medium transition-colors cursor-pointer ${
                  activeNav === item.id
                    ? 'bg-violet-600/20 text-white'
                    : 'text-[#b7b1c4] hover:bg-white/5 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
            <div className="mt-3 border-t border-white/[0.07] pt-3">
              {user ? (
                <button
                  type="button"
                  onClick={() => handleSelect('bookings')}
                  className="flex w-full items-center gap-2 rounded-lg bg-white/[0.06] px-3 py-3 text-left text-sm font-medium text-white cursor-pointer"
                >
                  <User className="h-4 w-4 text-violet-300" aria-hidden="true" />
                  <span>Account ({user.fullName})</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenAuth();
                  }}
                  className="w-full rounded-lg bg-gradient-to-r from-violet-600 to-rose-600 px-4 py-3 text-center text-sm font-semibold text-white cursor-pointer"
                >
                  Sign In / Register
                </button>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
