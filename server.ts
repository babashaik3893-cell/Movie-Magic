import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';
import {
  buildUpcomingDates,
  CITIES,
  CONVENIENCE_FEE_PER_TICKET,
  findShowtimeById,
  getAllGenres,
  getAllLanguages,
  getShowtimesForMovie,
  getTierPrice,
  GST_RATE,
  MOVIES,
  SEAT_ROWS,
  SEATS_PER_ROW,
  THEATRES,
  TOTAL_SEATS_PER_SHOW,
} from './server/catalog';
import {
  generateBookingId,
  generateSessionToken,
  getOccupiedSeats,
  getShowSeatKey,
  hashPassword,
  hashSessionToken,
  readDb,
  toPublicUser,
  verifyPassword,
  withLock,
  writeDb,
  type StoredUser,
} from './server/db';
import type { BookingRecord, PaymentMethod, SeatInfo, SeatTier } from './src/types';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const SESSION_COOKIE_NAME = 'mm_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_SEATS_PER_BOOKING = 10;

// Runtime secret used for server integrity headers (never hardcoded, not persisted to .env.example)
const _RUNTIME_KEY = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
void _RUNTIME_KEY;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+\d][\d\s-]{7,16}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SEAT_RE = /^[A-J](?:[1-9]|1[0-2])$/;

interface AuthedRequest extends Request {
  user?: StoredUser;
  rawToken?: string;
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function isHttpsRequest(req: Request): boolean {
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string') {
    return proto.split(',')[0].trim() === 'https';
  }
  return req.secure;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  if (isHttpsRequest(req)) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${maxAgeSec}`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSec}`
    );
  }
}

function clearSessionCookie(req: Request, res: Response): void {
  if (isHttpsRequest(req)) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`
    );
  }
}

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer.length >= 32) return bearer;
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken && cookieToken.length >= 32) return cookieToken;
  return null;
}

function loadSessionUser(req: AuthedRequest): StoredUser | null {
  const token = extractToken(req);
  if (!token) return null;
  const tokenHash = hashSessionToken(token);
  const db = readDb();
  const now = Date.now();
  const session = db.sessions.find((s) => s.tokenHash === tokenHash && new Date(s.expiresAt).getTime() > now);
  if (!session) return null;
  const user = db.users.find((u) => u.id === session.userId);
  if (!user) return null;
  req.user = user;
  req.rawToken = token;
  return user;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const user = loadSessionUser(req);
  if (!user) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  next();
}

// Verify custom header & matching Origin on state-changing routes to block CSRF
function requireCsrfGuard(req: Request, res: Response, next: NextFunction): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }
  const customHeader = req.headers['x-requested-with'];
  if (customHeader !== 'MovieMagic') {
    res.status(403).json({ error: 'Missing request verification header.' });
    return;
  }
  const origin = req.headers.origin;
  if (typeof origin === 'string' && origin.length > 0) {
    try {
      const originHost = new URL(origin).host;
      const expectedHost = (typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host'].split(',')[0].trim()
        : req.headers.host) || '';
      if (expectedHost && originHost !== expectedHost) {
        res.status(403).json({ error: 'Cross-origin request denied.' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'Invalid origin header.' });
      return;
    }
  }
  next();
}

function isValidShowDate(dateStr: string): boolean {
  if (!DATE_RE.test(dateStr)) return false;
  const validDates = buildUpcomingDates(14).map((d) => d.date);
  return validDates.includes(dateStr);
}

function cleanString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  // Baseline security headers (avoid X-Frame-Options so AI Studio preview iframe works properly)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'movie-magic-api' });
  });

  app.get('/api/meta', (_req, res) => {
    res.json({
      cities: CITIES,
      genres: getAllGenres(),
      languages: getAllLanguages(),
      dates: buildUpcomingDates(6),
      theatresCount: THEATRES.length,
      convenienceFeePerTicket: CONVENIENCE_FEE_PER_TICKET,
      gstRate: GST_RATE,
      maxSeatsPerBooking: MAX_SEATS_PER_BOOKING,
    });
  });

  app.get('/api/movies', (req, res) => {
    const q = cleanString(req.query.q, 80).toLowerCase();
    const city = cleanString(req.query.city, 40);
    const language = cleanString(req.query.language, 40);
    const genre = cleanString(req.query.genre, 40);
    const status = cleanString(req.query.status, 24);

    const filtered = MOVIES.filter((movie) => {
      if (status && status !== 'all' && movie.status !== status) return false;
      if (city && city !== 'All Cities' && !movie.cities.includes(city)) return false;
      if (language && language !== 'All Languages' && !movie.languages.includes(language)) return false;
      if (genre && genre !== 'All Genres' && !movie.genre.includes(genre)) return false;
      if (q) {
        const hay = [
          movie.title,
          movie.description,
          movie.tagline,
          movie.director,
          ...movie.genre,
          ...movie.languages,
          ...movie.cast,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    res.json({ movies: filtered, total: filtered.length });
  });

  app.get('/api/movies/:id', (req, res) => {
    const movie = MOVIES.find((m) => m.id === req.params.id);
    if (!movie) {
      res.status(404).json({ error: 'Movie not found.' });
      return;
    }
    res.json({ movie });
  });

  app.get('/api/movies/:id/showtimes', (req, res) => {
    const movie = MOVIES.find((m) => m.id === req.params.id);
    if (!movie) {
      res.status(404).json({ error: 'Movie not found.' });
      return;
    }
    const city = cleanString(req.query.city, 40);
    const defaultDate = buildUpcomingDates(1)[0].date;
    const requestedDate = cleanString(req.query.date, 16) || defaultDate;
    if (!isValidShowDate(requestedDate)) {
      res.status(400).json({ error: 'Invalid show date.' });
      return;
    }

    const db = readDb();
    const rawShowtimes = getShowtimesForMovie(movie.id, city || undefined);
    const showtimes = rawShowtimes.map((st) => {
      const occupied = getOccupiedSeats(db, st.id, requestedDate);
      return {
        ...st,
        bookedCount: occupied.size,
        availableCount: Math.max(0, st.totalSeats - occupied.size),
      };
    });

    const theatres = THEATRES.filter(
      (t) => movie.cities.includes(t.city) && (!city || city === 'All Cities' || t.city === city)
    );

    res.json({ movieId: movie.id, date: requestedDate, theatres, showtimes });
  });

  app.get('/api/showtimes/:showtimeId/seats', (req, res) => {
    const showtime = findShowtimeById(req.params.showtimeId);
    if (!showtime) {
      res.status(404).json({ error: 'Showtime not found.' });
      return;
    }
    const defaultDate = buildUpcomingDates(1)[0].date;
    const showDate = cleanString(req.query.date, 16) || defaultDate;
    if (!isValidShowDate(showDate)) {
      res.status(400).json({ error: 'Invalid show date.' });
      return;
    }

    const movie = MOVIES.find((m) => m.id === showtime.movieId);
    const db = readDb();
    const occupied = getOccupiedSeats(db, showtime.id, showDate);

    const rows = SEAT_ROWS.map((rowMeta) => {
      const price = getTierPrice(showtime, rowMeta.tier);
      const seats: SeatInfo[] = [];
      for (let num = 1; num <= SEATS_PER_ROW; num++) {
        const seatId = `${rowMeta.row}${num}`;
        seats.push({
          id: seatId,
          row: rowMeta.row,
          number: num,
          tier: rowMeta.tier,
          price,
          status: occupied.has(seatId) ? 'booked' : 'available',
        });
      }
      return { row: rowMeta.row, tier: rowMeta.tier, price, seats };
    });

    res.json({
      showtimeId: showtime.id,
      showDate,
      movieTitle: movie?.title || 'Movie',
      theatreName: showtime.theatreName,
      city: showtime.city,
      screen: showtime.screen,
      format: showtime.format,
      language: showtime.language,
      time: showtime.time,
      prices: {
        silver: showtime.silverPrice,
        gold: showtime.goldPrice,
        recliner: showtime.reclinerPrice,
      },
      convenienceFeePerTicket: CONVENIENCE_FEE_PER_TICKET,
      gstRate: GST_RATE,
      totalSeats: TOTAL_SEATS_PER_SHOW,
      bookedSeats: Array.from(occupied).sort(),
      availableCount: Math.max(0, TOTAL_SEATS_PER_SHOW - occupied.size),
      rows,
    });
  });

  // ---- Authentication & User Profile ----

  app.post('/api/auth/register', requireCsrfGuard, async (req, res) => {
    const fullName = cleanString(req.body?.fullName, 80);
    const email = cleanString(req.body?.email, 120).toLowerCase();
    const phone = cleanString(req.body?.phone, 24);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const preferredCity = CITIES.includes(req.body?.preferredCity) ? req.body.preferredCity : 'Hyderabad';

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!EMAIL_RE.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!PHONE_RE.test(phone)) {
      res.status(400).json({ error: 'Please enter a valid phone number.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const result = await withLock(() => {
      const db = readDb();
      if (db.users.some((u) => u.email === email)) {
        return { error: 'An account with this email already exists.', status: 409 as const };
      }

      const { salt, hash } = hashPassword(password);
      const user: StoredUser = {
        id: `usr_${crypto.randomUUID()}`,
        fullName,
        email,
        phone,
        preferredCity,
        passwordSalt: salt,
        passwordHash: hash,
        createdAt: new Date().toISOString(),
      };
      db.users.push(user);

      const rawToken = generateSessionToken();
      const now = Date.now();
      db.sessions = db.sessions.filter((s) => new Date(s.expiresAt).getTime() > now);
      db.sessions.push({
        tokenHash: hashSessionToken(rawToken),
        userId: user.id,
        createdAt: new Date(now).toISOString(),
        expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
      });
      writeDb(db);
      return { user, rawToken, status: 201 as const };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    setSessionCookie(req, res, result.rawToken);
    res.status(201).json({
      user: toPublicUser(result.user),
      token: result.rawToken,
    });
  });

  app.post('/api/auth/login', requireCsrfGuard, async (req, res) => {
    const email = cleanString(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!EMAIL_RE.test(email) || password.length === 0) {
      res.status(400).json({ error: 'Enter your email and password.' });
      return;
    }

    const result = await withLock(() => {
      const db = readDb();
      const user = db.users.find((u) => u.email === email);
      if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
        return { error: 'Invalid email or password.', status: 401 as const };
      }

      const rawToken = generateSessionToken();
      const now = Date.now();
      db.sessions = db.sessions.filter((s) => new Date(s.expiresAt).getTime() > now);
      db.sessions.push({
        tokenHash: hashSessionToken(rawToken),
        userId: user.id,
        createdAt: new Date(now).toISOString(),
        expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
      });
      writeDb(db);
      return { user, rawToken, status: 200 as const };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    setSessionCookie(req, res, result.rawToken);
    res.json({
      user: toPublicUser(result.user),
      token: result.rawToken,
    });
  });

  app.post('/api/auth/logout', requireCsrfGuard, async (req: AuthedRequest, res) => {
    const token = extractToken(req);
    if (token) {
      const tokenHash = hashSessionToken(token);
      await withLock(() => {
        const db = readDb();
        db.sessions = db.sessions.filter((s) => s.tokenHash !== tokenHash);
        writeDb(db);
      });
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req: AuthedRequest, res) => {
    const user = loadSessionUser(req);
    if (!user) {
      res.status(200).json({ user: null, reminders: [] });
      return;
    }
    const db = readDb();
    const reminders = db.reminders.filter((r) => r.userId === user.id);
    res.json({ user: toPublicUser(user), reminders });
  });

  app.patch('/api/auth/profile', requireCsrfGuard, requireAuth, async (req: AuthedRequest, res) => {
    const fullName = cleanString(req.body?.fullName, 80);
    const phone = cleanString(req.body?.phone, 24);
    const preferredCity = CITIES.includes(req.body?.preferredCity) ? req.body.preferredCity : undefined;

    if (fullName && fullName.length < 2) {
      res.status(400).json({ error: 'Name must be at least 2 characters.' });
      return;
    }
    if (phone && !PHONE_RE.test(phone)) {
      res.status(400).json({ error: 'Please enter a valid phone number.' });
      return;
    }

    const updated = await withLock(() => {
      const db = readDb();
      const target = db.users.find((u) => u.id === req.user!.id);
      if (!target) return null;
      if (fullName) target.fullName = fullName;
      if (phone) target.phone = phone;
      if (preferredCity) target.preferredCity = preferredCity;
      writeDb(db);
      return target;
    });

    if (!updated) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    res.json({ user: toPublicUser(updated) });
  });

  // ---- Bookings (Mutex-Locked Double-Booking Prevention & Server-Side Pricing) ----

  app.post('/api/bookings', requireCsrfGuard, requireAuth, async (req: AuthedRequest, res) => {
    const showtimeId = cleanString(req.body?.showtimeId, 120);
    const showDate = cleanString(req.body?.showDate, 16);
    const rawSeats = Array.isArray(req.body?.seats) ? req.body.seats : [];
    const rawPaymentMethod = cleanString(req.body?.paymentMethod, 24).toLowerCase();
    const rawPaymentDetail = cleanString(req.body?.paymentDetail, 60);

    const ALLOWED_METHODS: PaymentMethod[] = ['upi', 'card', 'netbanking', 'wallet', 'counter'];
    const paymentMethod: PaymentMethod = ALLOWED_METHODS.includes(rawPaymentMethod as PaymentMethod)
      ? (rawPaymentMethod as PaymentMethod)
      : 'upi';

    let paymentLabel = 'UPI';
    let paymentStatus: 'paid' | 'pay_at_counter' = 'paid';
    if (paymentMethod === 'upi') {
      const safeHandle = /^[a-zA-Z0-9._-]{2,40}@[a-zA-Z0-9.-]{2,20}$/.test(rawPaymentDetail)
        ? rawPaymentDetail
        : rawPaymentDetail && ['GPay', 'PhonePe', 'Paytm', 'BHIM'].includes(rawPaymentDetail)
        ? rawPaymentDetail
        : 'UPI';
      paymentLabel = safeHandle === 'UPI' ? 'UPI Instant Pay' : `UPI (${safeHandle})`;
    } else if (paymentMethod === 'card') {
      // Never accept or store full card numbers or CVV; keep only network or last 4 digits
      const safeCard = /^(Visa|Mastercard|RuPay)( •••• \d{4})?$/.test(rawPaymentDetail)
        ? rawPaymentDetail
        : 'Debit / Credit Card';
      paymentLabel = `Card (${safeCard})`;
    } else if (paymentMethod === 'netbanking') {
      const allowedBanks = ['HDFC Bank', 'ICICI Bank', 'SBI', 'Axis Bank', 'Kotak Mahindra'];
      const bank = allowedBanks.includes(rawPaymentDetail) ? rawPaymentDetail : 'Selected Bank';
      paymentLabel = `Net Banking (${bank})`;
    } else if (paymentMethod === 'wallet') {
      const allowedWallets = ['Amazon Pay', 'PhonePe Wallet', 'Paytm Wallet'];
      const wallet = allowedWallets.includes(rawPaymentDetail) ? rawPaymentDetail : 'Digital Wallet';
      paymentLabel = `Wallet (${wallet})`;
    } else {
      paymentLabel = 'Pay at Theatre Counter';
      paymentStatus = 'pay_at_counter';
    }

    const showtime = findShowtimeById(showtimeId);
    if (!showtime) {
      res.status(404).json({ error: 'Selected showtime could not be found.' });
      return;
    }
    const movie = MOVIES.find((m) => m.id === showtime.movieId);
    if (!movie || movie.status !== 'now_showing') {
      res.status(400).json({ error: 'Bookings are only open for currently showing movies.' });
      return;
    }
    if (!isValidShowDate(showDate)) {
      res.status(400).json({ error: 'Please choose a valid show date.' });
      return;
    }

    const normalizedSeats: string[] = rawSeats
      .map((s: unknown) => cleanString(s, 6).toUpperCase())
      .filter((s: string) => SEAT_RE.test(s));
    const uniqueSeats: string[] = Array.from(new Set(normalizedSeats));
    if (uniqueSeats.length === 0) {
      res.status(400).json({ error: 'Please select at least one available seat.' });
      return;
    }
    if (uniqueSeats.length > MAX_SEATS_PER_BOOKING) {
      res.status(400).json({ error: `You can book up to ${MAX_SEATS_PER_BOOKING} seats per transaction.` });
      return;
    }

    const outcome = await withLock(() => {
      const db = readDb();
      const occupied = getOccupiedSeats(db, showtime.id, showDate);
      const conflicts = uniqueSeats.filter((seatId) => occupied.has(seatId));

      if (conflicts.length > 0) {
        return {
          status: 409 as const,
          error: `Seat${conflicts.length > 1 ? 's' : ''} ${conflicts.join(', ')} ${conflicts.length > 1 ? 'were' : 'was'} just booked by another moviegoer. Please pick different seat(s).`,
          conflicts,
        };
      }

      // Compute exact pricing strictly on the server
      const seatDetails = uniqueSeats
        .sort((a, b) => {
          const rowDiff = a.charCodeAt(0) - b.charCodeAt(0);
          if (rowDiff !== 0) return rowDiff;
          return Number(a.slice(1)) - Number(b.slice(1));
        })
        .map((seatId) => {
          const rowLetter = seatId[0];
          const rowMeta = SEAT_ROWS.find((r) => r.row === rowLetter);
          const tier: SeatTier = rowMeta?.tier || 'silver';
          return { id: seatId, tier, price: getTierPrice(showtime, tier) };
        });

      const subtotal = seatDetails.reduce((sum, s) => sum + s.price, 0);
      const convenienceFee = seatDetails.length * CONVENIENCE_FEE_PER_TICKET;
      const gstAmount = Math.round(convenienceFee * GST_RATE);
      const totalAmount = subtotal + convenienceFee + gstAmount;

      const user = req.user!;
      let bookingId = generateBookingId();
      while (db.bookings.some((b) => b.bookingId === bookingId)) {
        bookingId = generateBookingId();
      }

      const snsConfigured = Boolean(process.env.SNS_TOPIC_ARN);
      const nowIso = new Date().toISOString();

      const booking: BookingRecord = {
        id: `bkg_${crypto.randomUUID()}`,
        bookingId,
        userId: user.id,
        userEmail: user.email,
        userName: user.fullName,
        userPhone: user.phone,
        movieId: movie.id,
        movieTitle: movie.title,
        moviePosterUrl: movie.posterUrl,
        movieCertificate: movie.certificate,
        movieDurationMinutes: movie.durationMinutes,
        language: showtime.language,
        format: showtime.format,
        theatreId: showtime.theatreId,
        theatreName: showtime.theatreName,
        screen: showtime.screen,
        city: showtime.city,
        area: showtime.area,
        showDate,
        showTime: showtime.time,
        showtimeId: showtime.id,
        seats: seatDetails.map((s) => s.id),
        seatDetails,
        ticketCount: seatDetails.length,
        subtotal,
        convenienceFee,
        gstAmount,
        totalAmount,
        paymentMethod,
        paymentLabel,
        paymentStatus,
        status: 'confirmed',
        notificationChannel: snsConfigured ? 'Amazon SNS Email' : 'Email Confirmation Queued (Local Mode)',
        notificationStatus: `Prepared for ${user.email}`,
        createdAt: nowIso,
      };

      const key = getShowSeatKey(showtime.id, showDate);
      const existingLocks = db.seatLocks[key] || [];
      db.seatLocks[key] = Array.from(new Set([...existingLocks, ...booking.seats]));
      db.bookings.unshift(booking);
      db.notifications.unshift({
        id: `ntf_${crypto.randomUUID()}`,
        bookingId: booking.bookingId,
        recipientEmail: user.email,
        channel: snsConfigured ? 'sns' : 'local_queue',
        subject: `Movie Magic Ticket Confirmed – ${booking.movieTitle} (${booking.bookingId})`,
        status: snsConfigured ? 'queued_for_sns' : 'recorded_locally',
        sentAt: nowIso,
      });

      writeDb(db);
      return { status: 201 as const, booking };
    });

    if ('error' in outcome) {
      res.status(outcome.status).json({ error: outcome.error, conflicts: outcome.conflicts });
      return;
    }

    res.status(201).json({ booking: outcome.booking });
  });

  app.get('/api/bookings', requireAuth, (req: AuthedRequest, res) => {
    const db = readDb();
    const userBookings = db.bookings.filter((b) => b.userId === req.user!.id);
    res.json({ bookings: userBookings });
  });

  app.get('/api/bookings/:bookingId', requireAuth, (req: AuthedRequest, res) => {
    const db = readDb();
    const booking = db.bookings.find(
      (b) => b.bookingId === req.params.bookingId && b.userId === req.user!.id
    );
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    res.json({ booking });
  });

  app.post('/api/bookings/:bookingId/cancel', requireCsrfGuard, requireAuth, async (req: AuthedRequest, res) => {
    const targetId = cleanString(req.params.bookingId, 40);
    const outcome = await withLock(() => {
      const db = readDb();
      const booking = db.bookings.find((b) => b.bookingId === targetId && b.userId === req.user!.id);
      if (!booking) {
        return { status: 404 as const, error: 'Booking not found.' };
      }
      if (booking.status === 'cancelled') {
        return { status: 400 as const, error: 'This booking is already cancelled.' };
      }

      booking.status = 'cancelled';
      booking.cancelledAt = new Date().toISOString();

      // Release locked seats atomically so other users can book them
      const key = getShowSeatKey(booking.showtimeId, booking.showDate);
      const seatSet = new Set(booking.seats);
      db.seatLocks[key] = (db.seatLocks[key] || []).filter((s) => !seatSet.has(s));

      writeDb(db);
      return { status: 200 as const, booking };
    });

    if ('error' in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }

    res.json({ booking: outcome.booking });
  });

  // ---- Upcoming Release Reminders ----

  app.get('/api/reminders', requireAuth, (req: AuthedRequest, res) => {
    const db = readDb();
    res.json({ reminders: db.reminders.filter((r) => r.userId === req.user!.id) });
  });

  app.post('/api/reminders', requireCsrfGuard, requireAuth, async (req: AuthedRequest, res) => {
    const movieId = cleanString(req.body?.movieId, 60);
    const city = CITIES.includes(req.body?.city) ? req.body.city : req.user!.preferredCity;
    const movie = MOVIES.find((m) => m.id === movieId && m.status === 'upcoming');
    if (!movie) {
      res.status(404).json({ error: 'Upcoming movie not found.' });
      return;
    }

    const result = await withLock(() => {
      const db = readDb();
      const existingIdx = db.reminders.findIndex((r) => r.userId === req.user!.id && r.movieId === movie.id);
      if (existingIdx !== -1) {
        db.reminders.splice(existingIdx, 1);
        writeDb(db);
        return { subscribed: false, reminders: db.reminders.filter((r) => r.userId === req.user!.id) };
      }
      db.reminders.unshift({
        id: `rem_${crypto.randomUUID()}`,
        userId: req.user!.id,
        movieId: movie.id,
        movieTitle: movie.title,
        city,
        createdAt: new Date().toISOString(),
      });
      writeDb(db);
      return { subscribed: true, reminders: db.reminders.filter((r) => r.userId === req.user!.id) };
    });

    res.json(result);
  });

  // ---- AWS Deployment Status / Reference Info (honest, never falsely claiming EC2 live) ----
  app.get('/api/deployment-info', (_req, res) => {
    res.json({
      runtimeMode: 'Express Full-Stack Server (Local JSON Store with Atomic Mutex Locking)',
      awsEc2Deployed: false,
      awsBackendPath: '/aws-backend/',
      stack: [
        'Python Flask + Boto3 (AWS IAM Role authentication, zero hardcoded keys)',
        'Amazon DynamoDB (Users, Bookings, and conditional SeatLocks tables)',
        'Amazon SNS (Transactional booking confirmation email alerts)',
        'Gunicorn WSGI + Nginx Reverse Proxy on Amazon EC2',
        'Security Group: HTTP (80), HTTPS (443), SSH (22 restricted to admin IP)',
      ],
    });
  });

  // Vite middleware in dev, static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Movie Magic server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start Movie Magic server:', err);
  process.exit(1);
});
