import type { Movie, SeatTier, Showtime, Theatre } from '../src/types';

export const CITIES = ['Hyderabad', 'Mumbai', 'Bengaluru', 'Delhi', 'Chennai', 'Pune'] as const;

export const SEAT_ROWS: { row: string; tier: SeatTier }[] = [
  { row: 'A', tier: 'silver' },
  { row: 'B', tier: 'silver' },
  { row: 'C', tier: 'silver' },
  { row: 'D', tier: 'gold' },
  { row: 'E', tier: 'gold' },
  { row: 'F', tier: 'gold' },
  { row: 'G', tier: 'gold' },
  { row: 'H', tier: 'recliner' },
  { row: 'I', tier: 'recliner' },
  { row: 'J', tier: 'recliner' },
];

export const SEATS_PER_ROW = 12;
export const TOTAL_SEATS_PER_SHOW = SEAT_ROWS.length * SEATS_PER_ROW;
export const CONVENIENCE_FEE_PER_TICKET = 28;
export const GST_RATE = 0.18;

export const MOVIES: Movie[] = [
  {
    id: 'eclipse-of-dawn',
    title: 'Eclipse of Dawn',
    tagline: 'When the last sun darkens, memory becomes the only compass.',
    description:
      'A deep-space cartographer stationed above a dying frontier colony intercepts a harmonic signal older than human history, forcing her crew to navigate a total eclipse that bends both time and allegiance.',
    genre: ['Sci-Fi', 'Thriller'],
    languages: ['English', 'Hindi', 'Telugu', 'Tamil'],
    durationMinutes: 148,
    rating: 9.1,
    certificate: 'UA',
    releaseDate: '2026-12-11',
    status: 'now_showing',
    director: 'Rohan Malhotra',
    cast: ['Ananya Verma', 'Marcus Vance', 'Vikramaditya Rao', 'Elena Rostova'],
    cities: ['Hyderabad', 'Mumbai', 'Bengaluru', 'Delhi', 'Chennai', 'Pune'],
    posterUrl: '/src/assets/images/poster_eclipse_dawn_1797948079807.jpg',
    backdropUrl: '/src/assets/images/hero_eclipse_backdrop_1797948078636.jpg',
    posterTheme: {
      from: '#1e1030',
      via: '#0f0b18',
      to: '#3b0d1f',
      accent: '#dc2626',
      motif: 'eclipse',
    },
    formats: ['IMAX', 'Dolby Atmos', '4K Laser'],
    basePrice: 280,
    featured: true,
  },
  {
    id: 'shadow-syndicate',
    title: 'Shadow Syndicate',
    tagline: 'Every city keeps a second ledger after midnight.',
    description:
      'During a monsoon blackout across the harbor district, a suspended forensics investigator races to recover an encrypted black-box ledger before three rival crime bosses erase every witness by sunrise.',
    genre: ['Action', 'Crime', 'Thriller'],
    languages: ['Hindi', 'English', 'Telugu'],
    durationMinutes: 136,
    rating: 8.7,
    certificate: 'A',
    releaseDate: '2026-12-04',
    status: 'now_showing',
    director: 'Kabir Deshmukh',
    cast: ['Arjun Khanna', 'Meera Nair', 'Siddharth Menon', 'Devika Sen'],
    cities: ['Hyderabad', 'Mumbai', 'Bengaluru', 'Delhi', 'Pune'],
    posterUrl: '/src/assets/images/poster_shadow_syndicate_1797948081170.jpg',
    backdropUrl: '/src/assets/images/poster_shadow_syndicate_1797948081170.jpg',
    posterTheme: {
      from: '#191326',
      via: '#0d0c14',
      to: '#2c0d16',
      accent: '#e11d48',
      motif: 'noir',
    },
    formats: ['Dolby Atmos', '4K Laser'],
    basePrice: 240,
  },
  {
    id: 'velvet-rhapsody',
    title: 'Velvet Rhapsody',
    tagline: 'One final encore before the curtain closes forever.',
    description:
      'Set inside a century-old conservatory facing demolition, a prodigy violinist and an estranged orchestra conductor reunite to stage an unforgettable midnight symphony that changes the fate of the city.',
    genre: ['Drama', 'Romance', 'Music'],
    languages: ['English', 'Hindi', 'Malayalam'],
    durationMinutes: 129,
    rating: 8.9,
    certificate: 'U',
    releaseDate: '2026-12-18',
    status: 'now_showing',
    director: 'Nandini Iyer',
    cast: ['Kavya Krishnan', 'Daniel Mercer', 'Tara Kapoor', 'Nikhil Joseph'],
    cities: ['Mumbai', 'Bengaluru', 'Chennai', 'Hyderabad', 'Delhi'],
    posterUrl: '/src/assets/images/poster_velvet_rhapsody_1797948078425.jpg',
    backdropUrl: '/src/assets/images/poster_velvet_rhapsody_1797948078425.jpg',
    posterTheme: {
      from: '#2b0f1b',
      via: '#120a14',
      to: '#1f1030',
      accent: '#a855f7',
      motif: 'velvet',
    },
    formats: ['Dolby Atmos', 'Luxe Recliner'],
    basePrice: 230,
  },
  {
    id: 'iron-horizon',
    title: 'Iron Horizon',
    tagline: 'Two hundred miles of storm. One bridge left standing.',
    description:
      'In 1928, engineers aboard an armored mountain express must transport life-saving medicine across a storm-ravaged viaduct while saboteurs close in from the rear carriages.',
    genre: ['Action', 'Adventure', 'History'],
    languages: ['Telugu', 'Hindi', 'Tamil', 'English'],
    durationMinutes: 154,
    rating: 8.8,
    certificate: 'UA',
    releaseDate: '2026-12-08',
    status: 'now_showing',
    director: 'Karthik Reddy',
    cast: ['Pranav Varma', 'Shruti Shetty', 'Raghavendra Rao', 'Aditi Joshi'],
    cities: ['Hyderabad', 'Chennai', 'Bengaluru', 'Mumbai', 'Pune'],
    posterUrl: '/src/assets/images/poster_iron_horizon_1797948080369.jpg',
    backdropUrl: '/src/assets/images/poster_iron_horizon_1797948080369.jpg',
    posterTheme: {
      from: '#1e1b3a',
      via: '#0f0e1a',
      to: '#381312',
      accent: '#ef4444',
      motif: 'iron',
    },
    formats: ['IMAX', 'Dolby Atmos', '4K Laser'],
    basePrice: 260,
  },
  {
    id: 'glass-oracle',
    title: 'The Glass Oracle',
    tagline: 'Some doors only open from the reflection.',
    description:
      'An architectural restorer hired to catalog a forgotten hillside conservatory uncovers botanical journals predicting every guest arrival—and discovers her own name written on the final page.',
    genre: ['Mystery', 'Horror', 'Thriller'],
    languages: ['English', 'Hindi', 'Tamil'],
    durationMinutes: 118,
    rating: 8.3,
    certificate: 'A',
    releaseDate: '2026-12-16',
    status: 'now_showing',
    director: 'Maya Chatterjee',
    cast: ['Zoya Merchant', 'Ishaan Kulkarni', 'Priya Nair', 'Samir Bose'],
    cities: ['Mumbai', 'Delhi', 'Bengaluru', 'Hyderabad', 'Chennai', 'Pune'],
    posterUrl: '/src/assets/images/poster_glass_oracle_1797948082189.jpg',
    backdropUrl: '/src/assets/images/poster_glass_oracle_1797948082189.jpg',
    posterTheme: {
      from: '#1a112c',
      via: '#0c0c12',
      to: '#2b0b17',
      accent: '#c026d3',
      motif: 'oracle',
    },
    formats: ['Dolby Atmos', '4K Laser'],
    basePrice: 220,
  },
  {
    id: 'prism-protocol',
    title: 'Prism Protocol',
    tagline: 'Reality bends at the speed of a leaked key.',
    description:
      'Two quantum security architects uncover a covert simulation grid operating inside major financial exchanges and must pull the kill-switch simultaneously across three continents.',
    genre: ['Sci-Fi', 'Action'],
    languages: ['English', 'Hindi', 'Telugu'],
    durationMinutes: 141,
    rating: 9.0,
    certificate: 'UA',
    releaseDate: '2027-01-15',
    status: 'upcoming',
    director: 'Devansh Mehta',
    cast: ['Aravind Swamy', 'Neha Sharma', 'Karan Gill', 'Elena Park'],
    cities: ['Hyderabad', 'Mumbai', 'Bengaluru', 'Delhi', 'Pune'],
    posterUrl: null,
    backdropUrl: null,
    posterTheme: {
      from: '#2e1065',
      via: '#120a24',
      to: '#4c0519',
      accent: '#a855f7',
      motif: 'prism',
    },
    formats: ['IMAX', 'Dolby Atmos'],
    basePrice: 290,
  },
  {
    id: 'crimson-dunes',
    title: 'Crimson Dunes',
    tagline: 'Beneath the red desert sleeps a forgotten empire.',
    description:
      'An expedition chasing ancient monsoon maps uncovers an underground observatory buried beneath the Thar dunes, setting off a breathless race against a looming sandstorm and rival mercenaries.',
    genre: ['Adventure', 'Drama'],
    languages: ['Hindi', 'Telugu', 'Tamil'],
    durationMinutes: 162,
    rating: 8.6,
    certificate: 'UA',
    releaseDate: '2027-01-29',
    status: 'upcoming',
    director: 'Siddharth Verma',
    cast: ['Harshvardhan Rao', 'Aisha Qureshi', 'Manoj Pillai', 'Riya Sen'],
    cities: ['Hyderabad', 'Mumbai', 'Delhi', 'Chennai', 'Pune'],
    posterUrl: null,
    backdropUrl: null,
    posterTheme: {
      from: '#450a0a',
      via: '#1b0a14',
      to: '#1e1b4b',
      accent: '#f43f5e',
      motif: 'dune',
    },
    formats: ['IMAX', '4K Laser'],
    basePrice: 270,
  },
  {
    id: 'midnight-pulse',
    title: 'Midnight Pulse',
    tagline: 'Forty-eight hours to clear a name nobody remembers.',
    description:
      'When an underground radio host accidentally broadcasts a coded distress message live across the metro, every patrol unit and bounty hunter locks onto her signal before dawn.',
    genre: ['Thriller', 'Crime'],
    languages: ['Tamil', 'Telugu', 'Malayalam', 'Hindi'],
    durationMinutes: 124,
    rating: 8.4,
    certificate: 'UA',
    releaseDate: '2027-02-12',
    status: 'upcoming',
    director: 'Arunachalam K',
    cast: ['Divya Bharathi', 'Naveen Kumar', 'Farhan Siddiqui', 'Sonia Das'],
    cities: ['Chennai', 'Hyderabad', 'Bengaluru', 'Mumbai'],
    posterUrl: null,
    backdropUrl: null,
    posterTheme: {
      from: '#1e1038',
      via: '#0a0912',
      to: '#500724',
      accent: '#e11d48',
      motif: 'pulse',
    },
    formats: ['Dolby Atmos', 'Luxe Recliner'],
    basePrice: 230,
  },
];

export const THEATRES: Theatre[] = [
  {
    id: 'hyd-amb',
    name: 'Movie Magic AMB Cinemas',
    city: 'Hyderabad',
    area: 'Gachibowli',
    address: 'Kondapur Junction, Gachibowli, Hyderabad',
    screens: ['Screen 1 - IMAX', 'Screen 2 - Dolby Atmos', 'Screen 3 - 4K Laser'],
    amenities: ['Dolby Atmos', 'Recliner Lounge', 'Valet Parking', 'Gourmet Cafe'],
  },
  {
    id: 'hyd-prasad',
    name: 'Movie Magic Jubilee Grand',
    city: 'Hyderabad',
    area: 'Jubilee Hills',
    address: 'Road No. 36, Jubilee Hills, Hyderabad',
    screens: ['Audi 1 - IMAX', 'Audi 2 - Luxe Recliner', 'Audi 4 - 4K Laser'],
    amenities: ['IMAX Laser', 'Wheelchair Access', 'Digital F&B'],
  },
  {
    id: 'mum-pvr',
    name: 'Movie Magic Palladium IMAX',
    city: 'Mumbai',
    area: 'Lower Parel',
    address: 'High Street Phoenix, Lower Parel, Mumbai',
    screens: ['Screen 1 - IMAX', 'Screen 2 - Dolby Atmos', 'Screen 5 - Luxe Recliner'],
    amenities: ['IMAX Laser', 'Dolby Atmos', 'Executive Lounge'],
  },
  {
    id: 'mum-jio',
    name: 'Movie Magic BKC Premiere',
    city: 'Mumbai',
    area: 'Bandra Kurla Complex',
    address: 'G Block, Bandra East, Mumbai',
    screens: ['Audi 1 - Dolby Atmos', 'Audi 3 - 4K Laser'],
    amenities: ['Recliner Pods', 'Valet Parking', 'In-Seat Dining'],
  },
  {
    id: 'blr-orion',
    name: 'Movie Magic Orion Mall',
    city: 'Bengaluru',
    area: 'Rajajinagar',
    address: 'Dr. Rajkumar Road, Rajajinagar, Bengaluru',
    screens: ['Screen 1 - IMAX', 'Screen 2 - Dolby Atmos', 'Screen 4 - 4K Laser'],
    amenities: ['IMAX Laser', 'Dolby Atmos', 'Reserved Parking'],
  },
  {
    id: 'blr-indira',
    name: 'Movie Magic Luxe Indiranagar',
    city: 'Bengaluru',
    area: 'Indiranagar',
    address: '100 Feet Road, Indiranagar, Bengaluru',
    screens: ['Audi 1 - Luxe Recliner', 'Audi 2 - Dolby Atmos'],
    amenities: ['Luxe Recliners', 'Craft Coffee Bar', 'Wheelchair Access'],
  },
  {
    id: 'del-saket',
    name: 'Movie Magic Select Citywalk',
    city: 'Delhi',
    area: 'Saket',
    address: 'District Centre, Saket, New Delhi',
    screens: ['Screen 1 - IMAX', 'Screen 2 - Dolby Atmos', 'Screen 3 - 4K Laser'],
    amenities: ['IMAX Laser', 'Dolby Atmos', 'Lounge Access'],
  },
  {
    id: 'del-cp',
    name: 'Movie Magic Odeon Plaza',
    city: 'Delhi',
    area: 'Connaught Place',
    address: 'D Block, Inner Circle, Connaught Place, New Delhi',
    screens: ['Audi 1 - 4K Laser', 'Audi 2 - Luxe Recliner'],
    amenities: ['Metro Connected', 'Heritage Hall', 'Snack Express'],
  },
  {
    id: 'chn-satyam',
    name: 'Movie Magic Marina Royale',
    city: 'Chennai',
    area: 'Royapettah',
    address: 'Whites Road, Royapettah, Chennai',
    screens: ['Screen 1 - IMAX', 'Screen 2 - Dolby Atmos', 'Screen 3 - 4K Laser'],
    amenities: ['Dolby Atmos', '4K Dual Laser', 'Signature Popcorn'],
  },
  {
    id: 'chn-omr',
    name: 'Movie Magic OMR Palazzo',
    city: 'Chennai',
    area: 'Thoraipakkam',
    address: 'Rajiv Gandhi Salai, OMR, Chennai',
    screens: ['Audi 1 - Dolby Atmos', 'Audi 2 - Luxe Recliner'],
    amenities: ['Recliner Seating', 'EV Charging', 'Wheelchair Access'],
  },
  {
    id: 'pun-phoenix',
    name: 'Movie Magic Viman Nagar',
    city: 'Pune',
    area: 'Viman Nagar',
    address: 'Nagar Road, Viman Nagar, Pune',
    screens: ['Screen 1 - IMAX', 'Screen 2 - Dolby Atmos'],
    amenities: ['IMAX Laser', 'Valet Parking', 'Cafe Bar'],
  },
  {
    id: 'pun-kopa',
    name: 'Movie Magic Koregaon Park',
    city: 'Pune',
    area: 'Koregaon Park',
    address: 'North Main Road, Koregaon Park, Pune',
    screens: ['Audi 1 - 4K Laser', 'Audi 2 - Luxe Recliner'],
    amenities: ['Luxe Recliners', 'In-Seat Dining', 'Acoustic Isolation'],
  },
];

const SHOW_SLOTS = ['10:15 AM', '01:30 PM', '04:45 PM', '07:45 PM', '10:30 PM'];

export function buildUpcomingDates(count = 6): { date: string; dayShort: string; dayNum: string; monthShort: string; label: string }[] {
  const base = new Date();
  const days: { date: string; dayShort: string; dayNum: string; monthShort: string; label: string }[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const dateStr = `${yyyy}-${mm}-${dd}`;
    const dayShort = d.toLocaleDateString('en-US', { weekday: 'short' });
    const monthShort = d.toLocaleDateString('en-US', { month: 'short' });
    const label = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : `${dayShort}, ${dd} ${monthShort}`;
    days.push({ date: dateStr, dayShort, dayNum: dd, monthShort, label });
  }
  return days;
}

export function getShowtimesForMovie(movieId: string, city?: string): Showtime[] {
  const movie = MOVIES.find((m) => m.id === movieId);
  if (!movie || movie.status !== 'now_showing') return [];

  const relevantTheatres = THEATRES.filter(
    (t) => movie.cities.includes(t.city) && (!city || city === 'All Cities' || t.city === city)
  );

  const showtimes: Showtime[] = [];
  for (let tIdx = 0; tIdx < relevantTheatres.length; tIdx++) {
    const theatre = relevantTheatres[tIdx];
    const slotIndices = tIdx % 2 === 0 ? [0, 1, 3, 4] : [1, 2, 3, 4];

    for (let sPos = 0; sPos < slotIndices.length; sPos++) {
      const slotIdx = slotIndices[sPos];
      const time = SHOW_SLOTS[slotIdx];
      const screenLabel = theatre.screens[sPos % theatre.screens.length];
      const format = screenLabel.split(' - ')[1] || movie.formats[0] || '4K Laser';
      const language = movie.languages[sPos % movie.languages.length];
      const formatMultiplier = format.includes('IMAX') ? 1.25 : format.includes('Luxe') ? 1.2 : 1.0;
      const eveningBump = slotIdx >= 3 ? 40 : 0;

      const silverPrice = Math.round((movie.basePrice * formatMultiplier + eveningBump) / 10) * 10;
      const goldPrice = silverPrice + 90;
      const reclinerPrice = silverPrice + 220;

      const id = `${movie.id}__${theatre.id}__s${slotIdx}`;
      showtimes.push({
        id,
        movieId: movie.id,
        theatreId: theatre.id,
        theatreName: theatre.name,
        city: theatre.city,
        area: theatre.area,
        time,
        screen: screenLabel.split(' - ')[0],
        format,
        language,
        silverPrice,
        goldPrice,
        reclinerPrice,
        totalSeats: TOTAL_SEATS_PER_SHOW,
      });
    }
  }

  return showtimes;
}

export function findShowtimeById(showtimeId: string): Showtime | undefined {
  const parts = showtimeId.split('__');
  if (parts.length !== 3) return undefined;
  const movieId = parts[0];
  return getShowtimesForMovie(movieId).find((s) => s.id === showtimeId);
}

export function getTierPrice(showtime: Showtime, tier: SeatTier): number {
  if (tier === 'silver') return showtime.silverPrice;
  if (tier === 'gold') return showtime.goldPrice;
  return showtime.reclinerPrice;
}

export function getAllGenres(): string[] {
  const set = new Set<string>();
  MOVIES.forEach((m) => m.genre.forEach((g) => set.add(g)));
  return Array.from(set).sort();
}

export function getAllLanguages(): string[] {
  const set = new Set<string>();
  MOVIES.forEach((m) => m.languages.forEach((l) => set.add(l)));
  return Array.from(set).sort();
}

// Deterministic baseline occupancy so auditoriums show realistic pre-booked seats immediately
export function getBaselineBookedSeats(showtimeId: string, showDate: string): string[] {
  const seedStr = `${showtimeId}:${showDate}`;
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const booked = new Set<string>();
  const targetCount = 14 + (Math.abs(hash) % 24);
  let state = Math.abs(hash) || 1;
  let attempts = 0;

  while (booked.size < targetCount && attempts < 200) {
    attempts++;
    state = (state * 1664525 + 1013904223) >>> 0;
    const rowIdx = (state % (SEAT_ROWS.length - 1)) + 1; // favor middle/upper rows realistically
    state = (state * 1664525 + 1013904223) >>> 0;
    const seatNum = (state % SEATS_PER_ROW) + 1;
    const seatId = `${SEAT_ROWS[rowIdx].row}${seatNum}`;
    booked.add(seatId);
    // Frequently reserve an adjacent pair for natural cinema clusters
    if (booked.size < targetCount && seatNum < SEATS_PER_ROW && (state & 3) !== 0) {
      booked.add(`${SEAT_ROWS[rowIdx].row}${seatNum + 1}`);
    }
  }
  return Array.from(booked).sort();
}
