import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { BookingRecord, UserProfile } from '../src/types';
import { getBaselineBookedSeats } from './catalog';

export interface StoredUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  preferredCity: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

export interface StoredSession {
  tokenHash: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export interface StoredReminder {
  id: string;
  userId: string;
  movieId: string;
  movieTitle: string;
  city: string;
  createdAt: string;
}

export interface NotificationLogEntry {
  id: string;
  bookingId: string;
  recipientEmail: string;
  channel: string;
  subject: string;
  status: string;
  sentAt: string;
}

interface DatabaseSchema {
  users: StoredUser[];
  sessions: StoredSession[];
  bookings: BookingRecord[];
  // Key format: `${showtimeId}__${showDate}` -> array of locked seatIds
  seatLocks: Record<string, string[]>;
  reminders: StoredReminder[];
  notifications: NotificationLogEntry[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'moviemagic.json');
const TEMP_DB_PATH = path.resolve(DATA_DIR, 'moviemagic.json.tmp');

const EMPTY_DB: DatabaseSchema = {
  users: [],
  sessions: [],
  bookings: [],
  seatLocks: {},
  reminders: [],
  notifications: [],
};

// Serialize all async mutating operations to prevent race conditions / double booking
let lockQueue: Promise<unknown> = Promise.resolve();

export function withLock<T>(fn: () => Promise<T> | T): Promise<T> {
  const result = lockQueue.then(() => fn());
  lockQueue = result.catch(() => undefined);
  return result;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function readDb(): DatabaseSchema {
  ensureDataDir();
  if (!fs.existsSync(DB_PATH)) {
    return structuredClone(EMPTY_DB);
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : [],
      seatLocks: parsed.seatLocks && typeof parsed.seatLocks === 'object' ? parsed.seatLocks : {},
      reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
    };
  } catch {
    return structuredClone(EMPTY_DB);
  }
}

export function writeDb(data: DatabaseSchema): void {
  ensureDataDir();
  fs.writeFileSync(TEMP_DB_PATH, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(TEMP_DB_PATH, DB_PATH);
}

export function hashPassword(password: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

export function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function toPublicUser(user: StoredUser): UserProfile {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    preferredCity: user.preferredCity,
    createdAt: user.createdAt,
  };
}

export function getShowSeatKey(showtimeId: string, showDate: string): string {
  return `${showtimeId}__${showDate}`;
}

export function getOccupiedSeats(db: DatabaseSchema, showtimeId: string, showDate: string): Set<string> {
  const key = getShowSeatKey(showtimeId, showDate);
  const baseline = getBaselineBookedSeats(showtimeId, showDate);
  const locked = db.seatLocks[key] || [];
  return new Set([...baseline, ...locked]);
}

export function generateBookingId(): string {
  const year = new Date().getFullYear();
  const code = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `MM-${year}-${code}`;
}
