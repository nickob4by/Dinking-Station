'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Booking, formatTime12h } from '@/lib/types';
import { siteConfig } from '@/lib/config';
import { X, Search, Calendar, Clock, AlertCircle, ChevronRight, ArrowLeft } from 'lucide-react';
import BookingTicket from './BookingTicket';

interface LookupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function LookupModal({ isOpen, onClose }: LookupModalProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) {
      setSelectedBooking(null);
      setErrorMsg('');
    }
  }, [isOpen]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setErrorMsg('Enter your booking code (for example DS-4821), phone number, or name.');
      return;
    }

    try {
      setLoading(true);
      setErrorMsg('');
      setSearched(true);
      const res = await fetch(`/api/bookings?search=${encodeURIComponent(trimmed)}`, {
        cache: 'no-store'
      });
      const data = await res.json();
      if (data.success) {
        setResults(data.bookings || []);
      } else {
        setErrorMsg(data.error || 'Could not search reservations.');
      }
    } catch {
      setErrorMsg('Network error while searching reservations. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#081523]/70 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Find Reservation"
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[90dvh] rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[0_24px_60px_-20px_rgba(8,21,35,0.45)] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {selectedBooking && (
                  <button
                    type="button"
                    onClick={() => setSelectedBooking(null)}
                    className="w-9 h-9 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)] text-[var(--ink-primary)] flex items-center justify-center transition-colors cursor-pointer"
                    aria-label="Back to search results"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                )}
                <div className="min-w-0">
                  <h3 className="font-display text-2xl font-bold uppercase tracking-tight text-[var(--ink-primary)] leading-none">
                    {selectedBooking ? 'Reservation Pass' : 'Find Your Reservation'}
                  </h3>
                  <p className="text-xs text-[var(--ink-muted)] mt-1">
                    {selectedBooking
                      ? `Booking ${selectedBooking.bookingCode}`
                      : 'Search by booking code, mobile number, or player name'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close reservation lookup"
                className="w-10 h-10 rounded-xl text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 custom-scrollbar space-y-4">
              {selectedBooking ? (
                <BookingTicket booking={selectedBooking} onClose={onClose} />
              ) : (
                <>
                  <form onSubmit={handleSearch} className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="e.g. DS-4821 or 0917..."
                        autoFocus
                        className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--brand-teal)] text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="h-11 px-5 rounded-xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] disabled:opacity-60 text-[#0d253f] font-bold text-sm transition-colors cursor-pointer flex-shrink-0"
                    >
                      {loading ? 'Searching...' : 'Search'}
                    </button>
                  </form>

                  {errorMsg && (
                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-200 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 flex-shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  {searched && !loading && results.length === 0 && !errorMsg && (
                    <div className="py-10 text-center space-y-1.5">
                      <p className="text-sm font-semibold text-[var(--ink-primary)]">
                        No reservations found for &ldquo;{query.trim()}&rdquo;
                      </p>
                      <p className="text-xs text-[var(--ink-muted)]">
                        Check your booking code or try searching with the mobile number you used at checkout.
                      </p>
                    </div>
                  )}

                  {results.length > 0 && (
                    <div className="space-y-2.5">
                      {results.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedBooking(item)}
                          className="w-full text-left p-4 rounded-xl bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] border border-[var(--border-hairline)] hover:border-[var(--brand-teal)] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-display text-lg font-extrabold text-[var(--ink-primary)] tabular-nums">
                                {item.bookingCode}
                              </span>
                              <span
                                className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                                  item.bookingStatus === 'CANCELLED'
                                    ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200'
                                    : item.paymentStatus === 'PAID'
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                                    : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200'
                                }`}
                              >
                                {item.bookingStatus === 'CANCELLED'
                                  ? 'Cancelled'
                                  : item.paymentStatus === 'PAID'
                                  ? 'Paid'
                                  : item.paymentStatus === 'VERIFICATION_PENDING'
                                  ? 'Verifying GCash'
                                  : 'Pay at Desk'}
                              </span>
                            </div>
                            <p className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                              {item.clientName} ({item.bookingType === 'OPEN_PLAY' ? 'Open Play Pass' : item.courtName || item.courtId})
                            </p>
                            <div className="flex items-center gap-3 text-xs text-[var(--ink-muted)] tabular-nums">
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="w-3.5 h-3.5" />
                                {item.bookingDate}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5" />
                                {formatTime12h(item.startTime)} to {formatTime12h(item.endTime)}
                              </span>
                              <span className="font-semibold text-[var(--ink-primary)]">
                                {siteConfig.defaultCurrency}
                                {Number(item.totalAmount || 0).toLocaleString()}
                              </span>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-[var(--ink-muted)] flex-shrink-0" />
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
