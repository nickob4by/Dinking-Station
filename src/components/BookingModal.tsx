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
  const hasScannableQr = Boolean(settings.gcashQrUrl && !qrImgError);

  return (
    <AnimatePresence>
      {isOpen && bookingDetails && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 bg-[#081523]/72 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Court Booking Checkout"
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-2xl max-h-[94dvh] sm:max-h-[92dvh] bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl shadow-[0_24px_60px_-20px_rgba(8,21,35,0.45)] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="flex-shrink-0 px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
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
                <p className="text-xs text-[var(--ink-secondary)] mt-1 truncate">
                  {siteConfig.brandName} · {isOpenPlay ? 'All Open Play Courts' : bookingDetails.court.name}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close booking dialog"
                className="w-11 h-11 sm:w-9 sm:h-9 rounded-xl text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] flex items-center justify-center transition-colors cursor-pointer flex-shrink-0"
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
                <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 custom-scrollbar overscroll-contain">
                  {/* Booking Summary Strip */}
                  <div className="p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] grid grid-cols-2 sm:grid-cols-[1.45fr_0.95fr_1.25fr_0.75fr] gap-3 text-xs">
                    <div className="min-w-0">
                      <span className="text-[var(--ink-muted)] flex items-center gap-1 mb-0.5">
                        <MapPin className="w-3.5 h-3.5 text-[var(--brand-teal)] flex-shrink-0" />
                        {isOpenPlay ? 'Pass' : 'Court'}
                      </span>
                      <span className="font-semibold text-[var(--ink-primary)] text-[13px] leading-snug block">
                        {isOpenPlay ? 'Open Play' : bookingDetails.court.name}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--ink-muted)] flex items-center gap-1 mb-0.5">
                        <Calendar className="w-3.5 h-3.5 text-[var(--brand-teal)] flex-shrink-0" />
                        Date
                      </span>
                      <span className="font-semibold text-[var(--ink-primary)] text-[13px] leading-snug whitespace-nowrap block">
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
                        <Clock className="w-3.5 h-3.5 text-[var(--brand-teal)] flex-shrink-0" />
                        Time
                      </span>
                      <span className="font-semibold text-[var(--ink-primary)] text-[13px] leading-snug tabular-nums whitespace-nowrap block">
                        {formatTime12h(bookingDetails.startTime)} – {formatTime12h(bookingDetails.endTime)}
                      </span>
                    </div>
                    <div className="sm:text-right">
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
                  <div className="space-y-2.5">
                    <h4 className="font-display text-lg font-bold uppercase tracking-tight text-[var(--ink-primary)]">
                      Player Details
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                          Full Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Enter your full name"
                          value={clientName}
                          onChange={(e) => setClientName(e.target.value)}
                          className="w-full h-11 sm:h-10 px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--brand-teal)] text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]/60 focus:outline-none transition-colors"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                          Mobile Number <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="tel"
                          required
                          placeholder="e.g. 0917 000 0000"
                          value={clientPhone}
                          onChange={(e) => setClientPhone(e.target.value)}
                          className="w-full h-11 sm:h-10 px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--brand-teal)] text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]/60 focus:outline-none tabular-nums transition-colors"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                          Email Address <span className="text-[var(--ink-muted)] font-normal">(Optional)</span>
                        </label>
                        <input
                          type="email"
                          placeholder="Enter email for receipt copy"
                          value={clientEmail}
                          onChange={(e) => setClientEmail(e.target.value)}
                          className="w-full h-11 sm:h-10 px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--brand-teal)] text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]/60 focus:outline-none transition-colors"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                          Court Notes <span className="text-[var(--ink-muted)] font-normal">(Optional)</span>
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Need 2 rental paddles"
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          className="w-full h-11 sm:h-10 px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--brand-teal)] text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]/60 focus:outline-none transition-colors"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Payment Method */}
                  <div className="space-y-3 pt-3.5 border-t border-[var(--border-hairline)]">
                    <h4 className="font-display text-lg font-bold uppercase tracking-tight text-[var(--ink-primary)]">
                      Payment Method
                    </h4>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('GCASH')}
                        className={`p-3 rounded-xl border flex items-center gap-3 text-left transition-all duration-200 ease-out cursor-pointer ${
                          paymentMethod === 'GCASH'
                            ? 'bg-[var(--brand-teal-soft)] border-[var(--brand-teal)] shadow-xs'
                            : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] hover:border-[var(--brand-teal)]/60 hover:bg-[var(--bg-surface)]'
                        }`}
                      >
                        <div className="w-9 h-9 rounded-lg bg-[#007dfe] text-white font-extrabold text-sm flex items-center justify-center flex-shrink-0">
                          G
                        </div>
                        <div className="min-w-0">
                          <span className="block text-sm font-bold text-[var(--ink-primary)]">GCash</span>
                          <span className="block text-xs text-[var(--ink-secondary)]">
                            {hasScannableQr ? 'Scan QR & upload' : 'Transfer & upload'}
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentMethod('CASH')}
                        className={`p-3 rounded-xl border flex items-center gap-3 text-left transition-all duration-200 ease-out cursor-pointer ${
                          paymentMethod === 'CASH'
                            ? 'bg-[var(--brand-teal-soft)] border-[var(--brand-teal)] shadow-xs'
                            : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] hover:border-[var(--brand-teal)]/60 hover:bg-[var(--bg-surface)]'
                        }`}
                      >
                        <div className="w-9 h-9 rounded-lg bg-[var(--brand-teal)] text-white flex items-center justify-center flex-shrink-0">
                          <Banknote className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <span className="block text-sm font-bold text-[var(--ink-primary)]">Cash</span>
                          <span className="block text-xs text-[var(--ink-secondary)]">Pay at front desk</span>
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
                          className="p-3.5 sm:p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-3.5"
                        >
                          {hasScannableQr ? (
                            <div className="flex flex-col sm:flex-row items-center gap-4">
                              <div className="flex flex-col items-center gap-1.5 flex-shrink-0">
                                <img
                                  src={settings.gcashQrUrl}
                                  alt="GCash QR Code"
                                  onError={() => setQrImgError(true)}
                                  className="w-32 h-32 object-contain rounded-xl bg-white p-1.5 border border-[var(--border-hairline)]"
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

                              <div className="flex-1 space-y-1.5 text-center sm:text-left">
                                <p className="text-xs text-[var(--ink-secondary)]">
                                  Scan QR or send{' '}
                                  <strong className="text-[var(--ink-primary)] tabular-nums">
                                    {siteConfig.defaultCurrency}
                                    {bookingDetails.totalAmount.toLocaleString()}
                                  </strong>{' '}
                                  to:
                                </p>
                                <p className="text-sm font-bold text-[var(--ink-primary)]">
                                  {settings.gcashAccountName || siteConfig.brandName}
                                </p>
                                <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                                  <span className="font-bold text-sm text-[var(--ink-primary)] tabular-nums">
                                    {settings.gcashNumber || siteConfig.contactPhone}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => copyToClipboard(settings.gcashNumber || siteConfig.contactPhone)}
                                    className="min-h-[40px] sm:min-h-[32px] px-3 py-1.5 rounded-lg bg-[var(--brand-teal-soft)] text-xs font-bold text-[var(--brand-teal)] hover:brightness-95 flex items-center gap-1 transition-all cursor-pointer"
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
                          ) : (
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="space-y-0.5 min-w-0">
                                <p className="text-xs text-[var(--ink-secondary)]">
                                  Send{' '}
                                  <strong className="text-[var(--ink-primary)] tabular-nums">
                                    {siteConfig.defaultCurrency}
                                    {bookingDetails.totalAmount.toLocaleString()}
                                  </strong>{' '}
                                  via GCash Express Send to:
                                </p>
                                <p className="text-sm font-bold text-[var(--ink-primary)] truncate">
                                  {settings.gcashAccountName || siteConfig.brandName}
                                </p>
                              </div>

                              <div className="inline-flex items-center justify-between sm:justify-start gap-2.5 px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex-shrink-0">
                                <span className="font-bold text-sm text-[var(--ink-primary)] tabular-nums">
                                  {settings.gcashNumber || siteConfig.contactPhone}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => copyToClipboard(settings.gcashNumber || siteConfig.contactPhone)}
                                  className="min-h-[40px] sm:min-h-[32px] px-3.5 py-1.5 rounded-lg bg-[var(--brand-teal-soft)] text-xs font-bold text-[var(--brand-teal)] hover:brightness-95 flex items-center gap-1.5 transition-all cursor-pointer"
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
                          )}

                          {/* Receipt Upload */}
                          <div className="pt-3 border-t border-[var(--border-hairline)]">
                            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-2">
                              Upload GCash Receipt Screenshot <span className="text-rose-500">*</span>
                            </label>

                            {receiptUrl ? (
                              <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[var(--bg-surface)] border border-emerald-500/40">
                                <div className="flex items-center gap-3 min-w-0">
                                  <img
                                    src={receiptUrl}
                                    alt="Uploaded receipt"
                                    className="w-11 h-11 rounded-lg object-cover border border-[var(--border-hairline)] flex-shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                                      Receipt uploaded
                                    </p>
                                    <p className="text-[11px] text-[var(--ink-secondary)] truncate">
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
                              <label className="flex items-center justify-center gap-2.5 px-4 py-3.5 rounded-xl border-2 border-dashed border-[var(--border-strong)] hover:border-[var(--brand-teal)] hover:bg-[var(--brand-teal-soft)]/30 bg-[var(--bg-surface)] transition-all duration-200 cursor-pointer text-center">
                                {uploadingReceipt ? (
                                  <>
                                    <ImageIcon className="w-4 h-4 text-[var(--brand-teal)] animate-pulse flex-shrink-0" />
                                    <span className="text-xs font-semibold text-[var(--ink-primary)]">
                                      Uploading screenshot...
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <Upload className="w-4 h-4 text-[var(--brand-teal)] flex-shrink-0" />
                                    <div className="text-left">
                                      <span className="text-xs font-semibold text-[var(--ink-primary)] block">
                                        Select GCash receipt screenshot
                                      </span>
                                      <span className="text-[11px] text-[var(--ink-muted)] block">
                                        PNG or JPG image
                                      </span>
                                    </div>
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

                    <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed pt-1">
                      <strong className="text-[var(--ink-secondary)]">Policy:</strong> Free reschedule or cancellation up to 4 hours before play. No-shows or late cancellations forfeit the slot.
                    </p>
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
                    className="h-11 px-6 rounded-xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] disabled:opacity-60 text-[#0d253f] font-bold text-sm transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_12px_24px_-8px_rgba(230,176,30,0.75)] active:translate-y-0 active:scale-[0.98] cursor-pointer"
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
