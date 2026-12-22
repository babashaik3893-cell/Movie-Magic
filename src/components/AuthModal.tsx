import { Eye, EyeOff, Loader2, X } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { api } from '../api';
import type { UserProfile } from '../types';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'register';
  cities: string[];
  defaultCity: string;
  contextMessage?: string;
  onClose: () => void;
  onAuthenticated: (user: UserProfile) => void;
}

export function AuthModal({
  open,
  initialMode = 'login',
  cities,
  defaultCity,
  contextMessage,
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [preferredCity, setPreferredCity] = useState(defaultCity === 'All Cities' ? 'Hyderabad' : defaultCity);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user =
        mode === 'login'
          ? await api.login({ email, password })
          : await api.register({ fullName, email, phone, password, preferredCity });
      onAuthenticated(user);
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#12121a] p-6 shadow-2xl sm:p-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          className="absolute top-4 right-4 inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#a19bae] transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-6">
          <h2 id="auth-modal-title" className="font-display text-2xl font-bold text-white">
            {mode === 'login' ? 'Sign in to Movie Magic' : 'Create your account'}
          </h2>
          <p className="mt-1.5 text-sm text-[#a19bae]">
            {contextMessage ||
              (mode === 'login'
                ? 'Access your bookings, digital tickets, and saved movie reminders.'
                : 'Register once to book seats and receive confirmation details.')}
          </p>
        </div>

        {/* Mode switch */}
        <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-black/40 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`rounded-lg py-2 text-sm font-medium transition-colors cursor-pointer ${
              mode === 'login' ? 'bg-violet-600 text-white' : 'text-[#a19bae] hover:text-white'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`rounded-lg py-2 text-sm font-medium transition-colors cursor-pointer ${
              mode === 'register' ? 'bg-violet-600 text-white' : 'text-[#a19bae] hover:text-white'
            }`}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-fullname" className="mb-1.5 block text-xs font-medium text-[#c9c3d4]">
                Full name
              </label>
              <input
                id="auth-fullname"
                type="text"
                required
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Priya Sharma"
                className="w-full rounded-lg border border-white/12 bg-[#0b0b11] px-3.5 py-2.5 text-sm text-white placeholder-[#6b6578] focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="mb-1.5 block text-xs font-medium text-[#c9c3d4]">
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-white/12 bg-[#0b0b11] px-3.5 py-2.5 text-sm text-white placeholder-[#6b6578] focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
            />
          </div>

          {mode === 'register' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="auth-phone" className="mb-1.5 block text-xs font-medium text-[#c9c3d4]">
                  Phone number
                </label>
                <input
                  id="auth-phone"
                  type="tel"
                  required
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 9876543210"
                  className="w-full rounded-lg border border-white/12 bg-[#0b0b11] px-3.5 py-2.5 text-sm text-white placeholder-[#6b6578] focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
                />
              </div>
              <div>
                <label htmlFor="auth-city" className="mb-1.5 block text-xs font-medium text-[#c9c3d4]">
                  City
                </label>
                <select
                  id="auth-city"
                  value={preferredCity}
                  onChange={(e) => setPreferredCity(e.target.value)}
                  className="w-full rounded-lg border border-white/12 bg-[#0b0b11] px-3 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
                >
                  {cities.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="auth-password" className="mb-1.5 block text-xs font-medium text-[#c9c3d4]">
              Password
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={mode === 'register' ? 8 : 1}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter your password'}
                className="w-full rounded-lg border border-white/12 bg-[#0b0b11] py-2.5 pr-11 pl-3.5 text-sm text-white placeholder-[#6b6578] focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-[#8f889e] hover:text-white cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-rose-600 px-4 py-3 text-sm font-semibold text-white transition-all hover:brightness-110 disabled:opacity-60 cursor-pointer"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
