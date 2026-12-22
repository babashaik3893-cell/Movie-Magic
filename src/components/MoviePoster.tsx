import { useState } from 'react';
import type { Movie } from '../types';

interface MoviePosterProps {
  movie: Movie;
  className?: string;
}

export function MoviePoster({ movie, className = '' }: MoviePosterProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (movie.posterUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-[#13121a] ${className}`}>
        <img
          src={movie.posterUrl}
          alt={`${movie.title} movie poster`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090d]/85 via-transparent to-transparent"
        />
      </div>
    );
  }

  // Bespoke illustrated CSS/SVG cinema poster fallback for upcoming releases & error safety
  const { from, via, to, accent, motif } = movie.posterTheme;

  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden p-5 ${className}`}
      style={{
        background: `linear-gradient(155deg, ${from} 0%, ${via} 52%, ${to} 100%)`,
      }}
      role="img"
      aria-label={`${movie.title} theatrical poster`}
    >
      <svg
        viewBox="0 0 300 400"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-90"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`glow-${movie.id}`} cx="50%" cy="42%" r="48%">
            <stop offset="0%" stopColor={accent} stopOpacity="0.48" />
            <stop offset="60%" stopColor={from} stopOpacity="0.12" />
            <stop offset="100%" stopColor="#09090d" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="300" height="400" fill={`url(#glow-${movie.id})`} />
        {motif === 'prism' && (
          <g fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2">
            <polygon points="150,70 245,235 55,235" />
            <polygon points="150,105 215,215 85,215" stroke={accent} strokeOpacity="0.7" />
            <line x1="20" y1="190" x2="150" y2="150" stroke="#e9d5ff" strokeOpacity="0.65" />
            <line x1="150" y1="150" x2="285" y2="120" stroke={accent} strokeOpacity="0.75" />
            <line x1="150" y1="150" x2="285" y2="175" stroke="#c084fc" strokeOpacity="0.75" />
            <line x1="150" y1="150" x2="285" y2="230" stroke="#f43f5e" strokeOpacity="0.55" />
          </g>
        )}
        {motif === 'dune' && (
          <g>
            <circle cx="150" cy="145" r="56" fill={accent} fillOpacity="0.24" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
            <path d="M0 265 Q80 205 165 250 T300 230 L300 400 L0 400 Z" fill="rgba(12,9,18,0.68)" />
            <path d="M0 300 Q110 245 215 290 T300 270 L300 400 L0 400 Z" fill="rgba(8,7,12,0.88)" />
            <circle cx="150" cy="145" r="78" fill="none" stroke="rgba(255,255,255,0.08)" strokeDasharray="3 6" />
          </g>
        )}
        {motif === 'pulse' && (
          <g fill="none">
            <circle cx="150" cy="165" r="32" stroke={accent} strokeOpacity="0.85" strokeWidth="1.5" />
            <circle cx="150" cy="165" r="62" stroke="#c084fc" strokeOpacity="0.45" strokeWidth="1.2" />
            <circle cx="150" cy="165" r="95" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
            <circle cx="150" cy="165" r="128" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
            <path
              d="M0 165 H85 L100 135 L118 195 L138 118 L156 210 L174 148 L190 165 H300"
              stroke={accent}
              strokeWidth="2"
              strokeOpacity="0.8"
            />
          </g>
        )}
        {(motif === 'eclipse' || motif === 'noir' || motif === 'velvet' || motif === 'iron' || motif === 'oracle') && (
          <g>
            <circle cx="150" cy="155" r="64" fill="none" stroke={accent} strokeOpacity="0.6" strokeWidth="1.5" />
            <circle cx="150" cy="155" r="50" fill="#09090d" fillOpacity="0.8" />
          </g>
        )}
      </svg>

      <div className="relative z-10 text-xs font-medium tracking-wide text-white/75">
        {movie.status === 'upcoming' ? `Releasing ${movie.releaseDate.slice(0, 7)}` : 'In Cinemas'}
      </div>

      <div className="relative z-10 space-y-2">
        <p className="text-xs text-white/65">{movie.director}</p>
        <h3 className="font-display text-2xl font-bold leading-tight tracking-tight text-white [text-wrap:balance]">
          {movie.title}
        </h3>
        <div className="h-0.5 w-10 rounded-full" style={{ backgroundColor: accent }} />
      </div>
    </div>
  );
}
