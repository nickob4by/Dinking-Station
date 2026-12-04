'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Booking, formatTime12h } from '@/lib/types';
import { siteConfig } from '@/lib/config';
import {
  CheckCircle2,
  Clock,
  Calendar,
  MapPin,
  Copy,
  Check,
  Printer,
  User,
  Phone,
  CreditCard,
  Banknote,
  AlertCircle
} from 'lucide-react';

interface BookingTicketProps {
  booking: Booking;
  onClose?: () => void;
}

export default function BookingTicket({ booking, onClose }: BookingTicketProps) {
  const [copied, setCopied] = useState(false);

  const isOpenPlay = booking.bookingType === 'OPEN_PLAY';
  const isCancelled = booking.bookingStatus === 'CANCELLED';
  const isPaid = booking.paymentStatus === 'PAID';
  const isPendingVerification = booking.paymentStatus === 'VERIFICATION_PENDING';

  const formattedDate = (() => {
    if (!booking.bookingDate) return '';
    const [y, m, d] = booking.bookingDate.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  })();

  const handleCopyCode = () => {
    navigator.clipboard.writeText(booking.bookingCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-4"
    >
      {/* Club Pass Card */}
      <div className="rounded-2xl overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[0_14px_34px_-16px_rgba(13,37,63,0.22)]">
        {/* Top Navy Header Strip */}
        <div className="bg-[#0d253f] text-[#f7f4ec] px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={siteConfig.logo}
              alt={siteConfig.brandName}
              className="w-11 h-11 object-contain flex-shrink-0"
            />
            <div className="min-w-0">
              <p className="font-display text-xl font-extrabold uppercase tracking-tight leading-none truncate">
                {siteConfig.brandName}
              </p>
              <p className="text-xs text-[#a8c6d4] mt-1">
                {isOpenPlay ? 'Morning Open Play Pass' : 'Official Court Reservation'}
              </p>
            </div>
          </div>

          <div
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 flex-shrink-0 ${
              isCancelled
                ? 'bg-rose-500/20 text-rose-200 border border-rose-400/30'
                : isPaid
                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                : isPendingVerification
                ? 'bg-amber-400/20 text-amber-200 border border-amber-300/30'
                : 'bg-[#57b1c4]/20 text-[#d3eef4] border border-[#57b1c4]/35'
            }`}
          >
            {isCancelled ? (
              <AlertCircle className="w-3.5 h-3.5" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5" />
            )}
            <span>
              {isCancelled
                ? 'Cancelled'
                : isPaid
                ? 'Confirmed & Paid'
                : isPendingVerification
                ? 'Pending Verification'
                : 'Confirmed (Pay at Desk)'}
            </span>
          </div>
        </div>

        {/* Reference Code Banner */}
        <div className="px-5 py-4 bg-[var(--bg-subtle)]/70 border-b border-dashed border-[var(--border-strong)] flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-xs font-medium text-[var(--ink-muted)] block">
              Reservation Code
            </span>
            <span className="font-display text-3xl font-extrabold tracking-wide text-[var(--ink-primary)] tabular-nums">
              {booking.bookingCode}
            </span>
          </div>

          <button
            type="button"
            onClick={handleCopyCode}
            className="h-10 px-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] hover:border-[var(--brand-teal)] text-xs font-semibold text-[var(--ink-primary)] flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[var(--brand-teal)]" />
                <span>Copy Code</span>
              </>
            )}
          </button>
        </div>

        {/* Details Grid */}
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[var(--brand-teal)] mt-0.5 flex-shrink-0" />
              <div>
                <span className="text-xs text-[var(--ink-muted)] block">Court</span>
                <span className="font-semibold text-[var(--ink-primary)]">
                  {isOpenPlay ? 'All Open Play Courts' : booking.courtName || booking.courtId}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Calendar className="w-4 h-4 text-[var(--brand-teal)] mt-0.5 flex-shrink-0" />
              <div>
                <span className="text-xs text-[var(--ink-muted)] block">Date</span>
                <span className="font-semibold text-[var(--ink-primary)]">{formattedDate}</span>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-[var(--brand-teal)] mt-0.5 flex-shrink-0" />
              <div>
                <span className="text-xs text-[var(--ink-muted)] block">Time Window</span>
                <span className="font-semibold text-[var(--ink-primary)] tabular-nums">
                  {formatTime12h(booking.startTime)} to {formatTime12h(booking.endTime)}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              {booking.paymentMethod === 'GCASH' ? (
                <CreditCard className="w-4 h-4 text-[var(--brand-teal)] mt-0.5 flex-shrink-0" />
              ) : (
                <Banknote className="w-4 h-4 text-[var(--brand-teal)] mt-0.5 flex-shrink-0" />
              )}
              <div>
                <span className="text-xs text-[var(--ink-muted)] block">Total & Payment</span>
                <span className="font-bold text-[var(--ink-primary)] tabular-nums">
                  {siteConfig.defaultCurrency}
                  {Number(booking.totalAmount || 0).toLocaleString()} ({booking.paymentMethod})
                </span>
              </div>
            </div>
          </div>

          <div className="pt-3.5 border-t border-[var(--border-hairline)] grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="flex items-center gap-2 text-[var(--ink-secondary)]">
              <User className="w-4 h-4 text-[var(--ink-muted)] flex-shrink-0" />
              <span className="font-medium text-[var(--ink-primary)]">{booking.clientName}</span>
            </div>
            <div className="flex items-center gap-2 text-[var(--ink-secondary)] tabular-nums">
              <Phone className="w-4 h-4 text-[var(--ink-muted)] flex-shrink-0" />
              <span>{booking.clientPhone}</span>
            </div>
          </div>

          {booking.notes && (
            <div className="p-3 rounded-xl bg-[var(--bg-subtle)] text-xs text-[var(--ink-secondary)]">
              <span className="font-semibold text-[var(--ink-primary)]">Notes: </span>
              {booking.notes}
            </div>
          )}

          <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
            Present your code <strong className="text-[var(--ink-primary)]">{booking.bookingCode}</strong> at the front desk upon arrival. Arrive 10 minutes before your scheduled slot.
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={() => window.print()}
          className="w-full sm:w-auto h-11 px-4 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)] text-[var(--ink-primary)] text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>Print or Save Pass</span>
        </button>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto h-11 px-6 rounded-xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[#0d253f] text-sm font-bold transition-colors cursor-pointer"
          >
            Done
          </button>
        )}
      </div>
    </motion.div>
  );
}
