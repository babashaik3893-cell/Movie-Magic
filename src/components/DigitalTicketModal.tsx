import { CheckCircle2, CreditCard, Mail, Printer, X, XCircle } from 'lucide-react';
import { useMemo } from 'react';
import type { BookingRecord } from '../types';
import { buildTicketMatrix, formatCurrency, formatDuration, formatShowDate } from '../utils/format';

interface DigitalTicketModalProps {
  booking: BookingRecord | null;
  onClose: () => void;
  onViewBookings?: () => void;
}

export function DigitalTicketModal({ booking, onClose, onViewBookings }: DigitalTicketModalProps) {
  const qrMatrix = useMemo(() => (booking ? buildTicketMatrix(booking.bookingId) : []), [booking]);

  if (!booking) return null;

  const isConfirmed = booking.status === 'confirmed';

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ticket-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="my-auto w-full max-w-2xl">
        {/* Printable cinema ticket stub */}
        <article className="print-ticket-only relative overflow-hidden rounded-2xl border border-white/12 bg-[#12121a] shadow-2xl">
          {/* Top gradient accent bar */}
          <div
            aria-hidden="true"
            className={`h-1.5 w-full ${
              isConfirmed
                ? 'bg-gradient-to-r from-violet-500 via-fuchsia-500 to-rose-500'
                : 'bg-rose-800'
            }`}
          />

          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-sm font-medium">
                  {isConfirmed ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                      <span className="text-emerald-300">Booking Confirmed</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="h-4 w-4 text-rose-400" aria-hidden="true" />
                      <span className="text-rose-300">Booking Cancelled</span>
                    </>
                  )}
                </div>
                <h2 id="ticket-modal-title" className="font-display mt-2 text-2xl font-bold text-white sm:text-3xl">
                  {booking.movieTitle}
                </h2>
                <p className="mt-1 text-sm text-[#a19bae]">
                  {booking.language}
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  {booking.format}
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  {booking.movieCertificate}
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  {formatDuration(booking.movieDurationMinutes)}
                </p>
              </div>

              <div className="text-left sm:text-right">
                <p className="text-xs text-[#a19bae]">Booking ID</p>
                <p className="font-mono mt-0.5 text-lg font-semibold tracking-wider text-white tabular-nums">
                  {booking.bookingId}
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close ticket"
                  className="no-print absolute top-4 right-4 inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#a19bae] hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Ticket details grid */}
            <div className="mt-6 grid grid-cols-1 gap-6 border-t border-white/[0.08] pt-6 sm:grid-cols-[1fr_auto]">
              <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
                <div className="col-span-2">
                  <dt className="text-xs text-[#a19bae]">Theatre &amp; Screen</dt>
                  <dd className="mt-0.5 font-medium text-white">
                    {booking.theatreName} ({booking.screen})
                  </dd>
                  <dd className="text-xs text-[#8f889e]">
                    {booking.area}, {booking.city}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-[#a19bae]">Show Date</dt>
                  <dd className="mt-0.5 font-medium text-white tabular-nums">
                    {formatShowDate(booking.showDate)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#a19bae]">Show Time</dt>
                  <dd className="mt-0.5 font-medium text-white tabular-nums">{booking.showTime}</dd>
                </div>

                <div>
                  <dt className="text-xs text-[#a19bae]">Seats ({booking.ticketCount})</dt>
                  <dd className="font-mono mt-0.5 font-semibold text-violet-300 tabular-nums">
                    {booking.seats.join(', ')}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#a19bae]">Booked By</dt>
                  <dd className="mt-0.5 truncate font-medium text-white">{booking.userName}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="flex items-center gap-1.5 text-xs text-[#a19bae]">
                    <CreditCard className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                    Payment Method
                  </dt>
                  <dd className="mt-0.5 font-medium text-white">
                    {booking.paymentLabel || 'Online Payment'}
                    <span aria-hidden="true" className="mx-2 text-[#6b6578]">·</span>
                    <span className={booking.paymentStatus === 'pay_at_counter' ? 'text-amber-300' : 'text-emerald-300'}>
                      {booking.paymentStatus === 'pay_at_counter' ? 'Pay at Box Office' : 'Paid'}
                    </span>
                  </dd>
                </div>
              </dl>

              {/* Deterministic QR verification matrix */}
              <div className="flex flex-col items-center justify-center rounded-xl bg-white p-3 self-start">
                <svg
                  viewBox="0 0 21 21"
                  className="h-28 w-28"
                  shapeRendering="crispEdges"
                  role="img"
                  aria-label={`Verification code for booking ${booking.bookingId}`}
                >
                  <rect width="21" height="21" fill="#ffffff" />
                  {qrMatrix.map((row, rIdx) =>
                    row.map((filled, cIdx) =>
                      filled ? <rect key={`${rIdx}-${cIdx}`} x={cIdx} y={rIdx} width={1} height={1} fill="#0b0b11" /> : null
                    )
                  )}
                </svg>
                <span className="font-mono mt-1.5 text-[10px] font-medium tracking-wider text-neutral-700">
                  SCAN AT ENTRY
                </span>
              </div>
            </div>

            {/* Perforation divider */}
            <div className="relative my-6 border-t border-dashed border-white/15">
              <span
                aria-hidden="true"
                className="no-print ticket-notch-left absolute top-1/2 -left-10 h-6 w-6 -translate-y-1/2 rounded-full"
              />
              <span
                aria-hidden="true"
                className="no-print ticket-notch-right absolute top-1/2 -right-10 h-6 w-6 -translate-y-1/2 rounded-full"
              />
            </div>

            {/* Fare breakdown */}
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1 text-xs text-[#a19bae] tabular-nums">
                <p>
                  Tickets ({booking.ticketCount}): <span className="text-[#e4e1ea]">{formatCurrency(booking.subtotal)}</span>
                  <span aria-hidden="true" className="mx-2">·</span>
                  Convenience Fee: <span className="text-[#e4e1ea]">{formatCurrency(booking.convenienceFee)}</span>
                  <span aria-hidden="true" className="mx-2">·</span>
                  GST (18%): <span className="text-[#e4e1ea]">{formatCurrency(booking.gstAmount)}</span>
                </p>
                <p className="flex items-center gap-1.5 text-[#a19bae]">
                  <Mail className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                  <span>
                    {booking.notificationChannel} · {booking.notificationStatus}
                  </span>
                </p>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-xs text-[#a19bae]">
                  {booking.paymentStatus === 'pay_at_counter' ? 'Amount Due at Counter' : 'Total Paid'}
                </p>
                <p className="font-display text-2xl font-bold text-white tabular-nums">
                  {formatCurrency(booking.totalAmount)}
                </p>
              </div>
            </div>
          </div>
        </article>

        {/* Modal actions */}
        <div className="no-print mt-4 flex flex-wrap items-center justify-end gap-3">
          {onViewBookings && (
            <button
              type="button"
              onClick={onViewBookings}
              className="rounded-lg border border-white/15 bg-[#161620] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/10 cursor-pointer"
            >
              View Booking History
            </button>
          )}
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition-all hover:brightness-110 cursor-pointer"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print Ticket
          </button>
        </div>
      </div>
    </div>
  );
}
