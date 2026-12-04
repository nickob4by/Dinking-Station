'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Court, Booking, SystemSettings, formatTime12h } from '@/lib/types';
import { siteConfig } from '@/lib/config';
import {
  X,
  Banknote,
  Copy,
  Check,
  Upload,
  AlertCircle,
  Calendar,
  Clock,
  MapPin,
  QrCode,
  Download,
  ImageIcon,
  Tag
} from 'lucide-react';
import BookingTicket from './BookingTicket';

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookingDetails: {
    court: Court;
    date: string;
    startTime: string;
    endTime: string;
    durationHours: number;
    totalAmount: number;
    bookingType?: 'STANDARD' | 'OPEN_PLAY';
    scheduledRuleName?: string;
  } | null;
  onBookingSuccess: (booking: Booking) => void;
}

export default function BookingModal({
  isOpen,
  onClose,
  bookingDetails,
  onBookingSuccess
}: BookingModalProps) {
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'GCASH'>('GCASH');
  const [receiptUrl, setReceiptUrl] = useState('');

  const [settings, setSettings] = useState<Partial<SystemSettings>>({
    gcashAccountName: siteConfig.brandName,
    gcashNumber: siteConfig.contactPhone,
    gcashQrUrl: ''
  });

  const [copiedNumber, setCopiedNumber] = useState(false);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);
  const [qrImgError, setQrImgError] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      fetch(`/api/settings?t=${Date.now()}`, { cache: 'no-store' })
        .then((res) => res.json())
        .then((data) => {
          if (data.success && data.settings) {
            setSettings(data.settings);
            setQrImgError(false);
          }
        })
        .catch((err) => console.error('Failed to load settings:', err));
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setConfirmedBooking(null);
      setErrorMsg('');
      setReceiptUrl('');
    }
  }, [isOpen, bookingDetails]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedNumber(true);
    setTimeout(() => setCopiedNumber(false), 2000);
  };

  const compressImage = async (file: File): Promise<File> => {
    if (!file.type.startsWith('image/')) return file;
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          const MAX_DIM = 1400;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > MAX_DIM) {
              height = Math.round((height * MAX_DIM) / width);
              width = MAX_DIM;
            }
          } else if (height > MAX_DIM) {
            width = Math.round((width * MAX_DIM) / height);
            height = MAX_DIM;
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(file);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                resolve(file);
                return;
              }
              resolve(
                new File([blob], file.name.replace(/\.[^/.]+$/, '.jpg'), {
                  type: 'image/jpeg',
                  lastModified: Date.now()
                })
              );
            },
            'image/jpeg',
            0.85
          );
        };
        img.onerror = () => resolve(file);
        img.src = event.target?.result as string;
      };
      reader.onerror = () => resolve(file);
      reader.readAsDataURL(file);
    });
  };

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingReceipt(true);
      setErrorMsg('');
      const fileToUpload = await compressImage(file);
      const formData = new FormData();
      formData.append('file', fileToUpload);

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (data.success) {
        setReceiptUrl(data.url);
      } else {
        setErrorMsg(data.error || 'Failed to upload receipt image.');
      }
    } catch {
      setErrorMsg('Failed to upload receipt screenshot.');
    } finally {
      setUploadingReceipt(false);
    }
  };

  const handleSaveQr = () => {
    if (!settings.gcashQrUrl) return;
    const a = document.createElement('a');
    a.href = settings.gcashQrUrl;
    a.download = 'DinkingStation-GCash-QR.png';
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingDetails) return;
    setErrorMsg('');

    if (!clientName.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!clientPhone.trim()) {
      setErrorMsg('Please enter your contact number.');
      return;
    }
    if (uploadingReceipt) {
      setErrorMsg('Your receipt screenshot is still uploading. Please wait a moment.');
      return;
    }
    if (paymentMethod === 'GCASH' && !receiptUrl) {
      setErrorMsg('Upload your GCash payment screenshot receipt to confirm your reservation.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courtId: bookingDetails.court.id,
          clientName: clientName.trim(),
          clientEmail: clientEmail.trim(),
          clientPhone: clientPhone.trim(),
          bookingDate: bookingDetails.date,
          startTime: bookingDetails.startTime,
          endTime: bookingDetails.endTime,
          paymentMethod,
          receiptUrl,
          notes: notes.trim(),
          bookingType: bookingDetails.bookingType || 'STANDARD'
        })
      });

      const data = await res.json();
      if (data.success) {
        setConfirmedBooking(data.booking);
        onBookingSuccess(data.booking);
      } else {
        setErrorMsg(data.error || 'Could not complete booking.');
      }
    } catch {
      setErrorMsg('A network error occurred. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const isOpenPlay = bookingDetails?.bookingType === 'OPEN_PLAY';

  return (
    <AnimatePresence>
      {isOpen && bookingDetails && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 bg-[#081523]/72 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Court Booking Checkout"
        >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-2xl max-h-[94dvh] sm:max-h-[90dvh] bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl shadow-[0_24px_60px_-20px_rgba(8,21,35,0.45)] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="flex-shrink-0 px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-display text-2xl font-bold uppercase tracking-tight text-[var(--ink-primary)] leading-none">
                  {confirmedBooking
                    ? isOpenPlay
                      ? 'Open Play Pass Confirmed'
                      : 'Reservation Confirmed'
                    : isOpenPlay
                    ? 'Morning Open Play Pass'
                    : 'Complete Your Reservation'}
                </h3>
                <p className="text-xs text-[var(--ink-muted)] mt-1 truncate">
                  {siteConfig.brandName} ({isOpenPlay ? 'All Open Play Courts' : bookingDetails.court.name})
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close booking dialog"
                className="w-10 h-10 rounded-xl text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] flex items-center justify-center transition-colors cursor-pointer flex-shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {confirmedBooking ? (
              <div className="flex-1 overflow-y-auto p-5 custom-scrollbar">
                <BookingTicket booking={confirmedBooking} onClose={onClose} />
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
                <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar overscroll-contain">
                  {/* Booking Summary Strip */}
                  <div className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <span className="text-[var(--ink-muted)] flex items-center gap-1 mb-0.5">
                        <MapPin className="w-3.5 h-3.5 text-[var(--brand-teal)]" />
                        {isOpenPlay ? 'Pass' : 'Court'}
                      </span>
                      <span className="font-semibold text-[var(--ink-primary)] text-sm block truncate">
                        {isOpenPlay ? 'Open Play' : bookingDetails.court.name}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--ink-muted)] flex items-center gap-1 mb-0.5">
                        <Calendar className="w-3.5 h-3.5 text-[var(--brand-teal)]" />
                        Date
                      </span>
                      <span className="font-semibold text-[var(--ink-primary)] text-sm block">
                        {(() => {
                          const [y, m, d] = bookingDetails.date.split('-').map(Number);
                          return new Date(y, m - 1, d).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric'
                          });
                        })()}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--ink-muted)] flex items-center gap-1 mb-0.5">
                        <Clock className="w-3.5 h-3.5 text-[var(--brand-teal)]" />
                        Time
                      </span>
                      <span className="font-semibold text-[var(--ink-primary)] text-sm tabular-nums block">
                        {formatTime12h(bookingDetails.startTime)} to {formatTime12h(bookingDetails.endTime)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--ink-muted)] block mb-0.5">Total Due</span>
                      <span className="font-display text-xl font-extrabold text-[var(--brand-teal)] tabular-nums leading-none block">
                        {siteConfig.defaultCurrency}
                        {bookingDetails.totalAmount.toLocaleString()}
                      </span>
                      {bookingDetails.scheduledRuleName && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300 mt-1">
                          <Tag className="w-3 h-3" />
                          {bookingDetails.scheduledRuleName}
                        </span>
                      )}
                    </div>
                  </div>

                  {errorMsg && (
                    <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-200 text-xs sm:text-sm flex items-center gap-2.5">
                      <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  {/* Player Information */}
                  <div className="space-y-3">
                    <h4 className="font-display text-lg font-bold uppercase tracking-tight text-[var(--ink-primary)]">
                      Player Details
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                          Full Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Alex Santos"
                          value={clientName}
                          onChange={(e) => setClientName(e.target.value)}
                          className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--brand-teal)] text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                          Mobile Number <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="tel"
                          required
                          placeholder="0917 123 4567"
                          value={clientPhone}
                          onChange={(e) => setClientPhone(e.target.value)}
                          className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--brand-teal)] text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                          Email Address <span className="text-[var(--ink-muted)] font-normal">(Optional)</span>
                        </label>
                        <input
                          type="email"
                          placeholder="alex@example.com"
                          value={clientEmail}
                          onChange={(e) => setClientEmail(e.target.value)}
                          className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--brand-teal)] text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                          Court Notes <span className="text-[var(--ink-muted)] font-normal">(Optional)</span>
                        </label>
                        <input
                          type="text"
                          placeholder="Need 2 rental paddles"
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--brand-teal)] text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Payment Method */}
                  <div className="space-y-3 pt-4 border-t border-[var(--border-hairline)]">
                    <h4 className="font-display text-lg font-bold uppercase tracking-tight text-[var(--ink-primary)]">
                      Payment Method
                    </h4>

                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('GCASH')}
                        className={`p-3.5 rounded-xl border flex items-center gap-3 text-left transition-colors cursor-pointer ${
                          paymentMethod === 'GCASH'
                            ? 'bg-[var(--brand-teal-soft)] border-[var(--brand-teal)]'
                            : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div className="w-9 h-9 rounded-lg bg-[#007dfe] text-white font-extrabold text-sm flex items-center justify-center flex-shrink-0">
                          G
                        </div>
                        <div className="min-w-0">
                          <span className="block text-sm font-bold text-[var(--ink-primary)]">GCash</span>
                          <span className="block text-xs text-[var(--ink-muted)]">Scan QR & upload</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentMethod('CASH')}
                        className={`p-3.5 rounded-xl border flex items-center gap-3 text-left transition-colors cursor-pointer ${
                          paymentMethod === 'CASH'
                            ? 'bg-[var(--brand-teal-soft)] border-[var(--brand-teal)]'
                            : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div className="w-9 h-9 rounded-lg bg-[var(--brand-teal)] text-white flex items-center justify-center flex-shrink-0">
                          <Banknote className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <span className="block text-sm font-bold text-[var(--ink-primary)]">Cash</span>
                          <span className="block text-xs text-[var(--ink-muted)]">Pay at front desk</span>
                        </div>
                      </button>
                    </div>

                    <AnimatePresence mode="wait">
                      {paymentMethod === 'GCASH' ? (
                        <motion.div
                          key="gcash-panel"
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.18 }}
                          className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-4"
                        >
                          <div className="flex flex-col sm:flex-row items-center gap-4">
                            {settings.gcashQrUrl && !qrImgError ? (
                              <div className="flex flex-col items-center gap-2 flex-shrink-0">
                                <img
                                  src={settings.gcashQrUrl}
                                  alt="GCash QR Code"
                                  onError={() => setQrImgError(true)}
                                  className="w-36 h-36 object-contain rounded-xl bg-white p-2 border border-[var(--border-hairline)]"
                                />
                                <button
                                  type="button"
                                  onClick={handleSaveQr}
                                  className="text-xs font-semibold text-[var(--brand-teal)] hover:underline flex items-center gap-1 cursor-pointer"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  Save QR
                                </button>
                              </div>
                            ) : (
                              <div className="w-28 h-28 rounded-xl bg-[var(--bg-subtle)] border border-dashed border-[var(--border-strong)] flex flex-col items-center justify-center text-center p-2 flex-shrink-0">
                                <QrCode className="w-7 h-7 text-[var(--ink-muted)] mb-1" />
                                <span className="text-[11px] text-[var(--ink-muted)]">Send via number</span>
                              </div>
                            )}

                            <div className="flex-1 space-y-2 text-center sm:text-left">
                              <p className="text-xs text-[var(--ink-muted)]">
                                Transfer{' '}
                                <strong className="text-[var(--ink-primary)] tabular-nums">
                                  {siteConfig.defaultCurrency}
                                  {bookingDetails.totalAmount.toLocaleString()}
                                </strong>{' '}
                                to:
                              </p>
                              <p className="text-sm font-bold text-[var(--ink-primary)]">
                                {settings.gcashAccountName || siteConfig.brandName}
                              </p>
                              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                                <span className="font-bold text-sm text-[var(--ink-primary)] tabular-nums">
                                  {settings.gcashNumber || siteConfig.contactPhone}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => copyToClipboard(settings.gcashNumber || siteConfig.contactPhone)}
                                  className="text-xs font-semibold text-[var(--brand-teal)] flex items-center gap-1 cursor-pointer"
                                >
                                  {copiedNumber ? (
                                    <>
                                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                                      Copied
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3.5 h-3.5" />
                                      Copy
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Receipt Upload */}
                          <div className="pt-3 border-t border-[var(--border-hairline)]">
                            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-2">
                              Upload GCash Receipt Screenshot <span className="text-rose-500">*</span>
                            </label>

                            {receiptUrl ? (
                              <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-surface)] border border-emerald-500/40">
                                <div className="flex items-center gap-3 min-w-0">
                                  <img
                                    src={receiptUrl}
                                    alt="Uploaded receipt"
                                    className="w-12 h-12 rounded-lg object-cover border border-[var(--border-hairline)] flex-shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                                      Receipt uploaded
                                    </p>
                                    <p className="text-[11px] text-[var(--ink-muted)] truncate">
                                      Ready for front-desk verification
                                    </p>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setReceiptUrl('')}
                                  className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer flex-shrink-0"
                                >
                                  Replace
                                </button>
                              </div>
                            ) : (
                              <label className="flex flex-col items-center justify-center gap-1.5 p-5 rounded-xl border-2 border-dashed border-[var(--border-strong)] hover:border-[var(--brand-teal)] bg-[var(--bg-surface)] transition-colors cursor-pointer text-center">
                                {uploadingReceipt ? (
                                  <>
                                    <ImageIcon className="w-5 h-5 text-[var(--brand-teal)] animate-pulse" />
                                    <span className="text-xs font-semibold text-[var(--ink-primary)]">
                                      Uploading screenshot...
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <Upload className="w-5 h-5 text-[var(--brand-teal)]" />
                                    <span className="text-xs font-semibold text-[var(--ink-primary)]">
                                      Tap to select GCash receipt image
                                    </span>
                                    <span className="text-[11px] text-[var(--ink-muted)]">
                                      PNG or JPG screenshot
                                    </span>
                                  </>
                                )}
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={handleReceiptUpload}
                                  disabled={uploadingReceipt}
                                  className="hidden"
                                />
                              </label>
                            )}
                          </div>
                        </motion.div>
                      ) : (
                        <motion.div
                          key="cash-panel"
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.18 }}
                          className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs text-[var(--ink-secondary)] leading-relaxed"
                        >
                          Your court slot locks immediately. Settle{' '}
                          <strong className="text-[var(--ink-primary)] tabular-nums">
                            {siteConfig.defaultCurrency}
                            {bookingDetails.totalAmount.toLocaleString()}
                          </strong>{' '}
                          in cash at the Dinking Station front desk 10 minutes before play.
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                {/* Sticky Footer */}
                <div className="flex-shrink-0 px-5 py-4 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-between gap-3">
                  <div>
                    <span className="text-xs text-[var(--ink-muted)] block">Total</span>
                    <span className="font-display text-2xl font-extrabold text-[var(--ink-primary)] tabular-nums leading-none">
                      {siteConfig.defaultCurrency}
                      {bookingDetails.totalAmount.toLocaleString()}
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || uploadingReceipt}
                    className="h-12 px-6 rounded-xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] disabled:opacity-60 text-[#0d253f] font-bold text-sm transition-colors cursor-pointer"
                  >
                    {submitting ? 'Confirming...' : 'Confirm Reservation'}
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
