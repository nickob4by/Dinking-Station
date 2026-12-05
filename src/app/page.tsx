'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import Navbar from '@/components/Navbar';
import CalendarSlotPicker from '@/components/CalendarSlotPicker';
import BookingModal from '@/components/BookingModal';
import LookupModal from '@/components/LookupModal';
import {
  Court,
  computeNoticeBannerText,
  formatTime12h,
  getEffectiveCourtHourlyRate,
  getEffectiveCourtEveningRate,
  DEFAULT_EXPERIENCE_TITLE,
  DEFAULT_EXPERIENCE_DESCRIPTION,
  parseExperienceImages
} from '@/lib/types';
import { siteConfig } from '@/lib/config';
import { ArrowDown, MapPin, Clock, Phone, AlertTriangle, Banknote, Users } from 'lucide-react';

export default function HomePage() {
  const [courts, setCourts] = useState<Court[]>([]);
  const [selectedCourt, setSelectedCourt] = useState<Court | null>(null);
  const [loadingCourts, setLoadingCourts] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [isLookupOpen, setIsLookupOpen] = useState(false);
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [currentBookingDetails, setCurrentBookingDetails] = useState<{
    court: Court;
    date: string;
    startTime: string;
    endTime: string;
    durationHours: number;
    totalAmount: number;
    bookingType?: 'STANDARD' | 'OPEN_PLAY';
    scheduledRuleName?: string;
  } | null>(null);

  const [courtOpenTime, setCourtOpenTime] = useState<string>(siteConfig.defaultOpenTime);
  const [courtCloseTime, setCourtCloseTime] = useState<string>(siteConfig.defaultCloseTime);
  const [isBookingDisabled, setIsBookingDisabled] = useState<boolean>(false);
  const [closureBannerText, setClosureBannerText] = useState<string>('');
  const [closureStartDate, setClosureStartDate] = useState<string>('');
  const [closureEndDate, setClosureEndDate] = useState<string>('');
  const [closureStartTime, setClosureStartTime] = useState<string>('');
  const [closureEndTime, setClosureEndTime] = useState<string>('');
  const [bookingCutoffEnabled, setBookingCutoffEnabled] = useState<number>(0);
  const [bookingCutoffStartTime, setBookingCutoffStartTime] = useState<string>('');
  const [bookingCutoffEndTime, setBookingCutoffEndTime] = useState<string>('');
  const [noticeBannerEnabled, setNoticeBannerEnabled] = useState<boolean>(false);
  const [scheduledPriceChanges, setScheduledPriceChanges] = useState<string>('[]');
  const [scheduledClosures, setScheduledClosures] = useState<string>('[]');
  const [openPlaySettings, setOpenPlaySettings] = useState<{
    openPlayEnabled?: number;
    openPlayStartTime?: string;
    openPlayEndTime?: string;
    openPlayPrice?: number;
    openPlayCapacity?: number;
    openPlayCourtIds?: string;
    openPlayDays?: string;
  }>({});
  const [todayStr, setTodayStr] = useState<string>('');
  const [heroImageUrl, setHeroImageUrl] = useState<string>('');
  const [experienceTitle, setExperienceTitle] = useState<string>(DEFAULT_EXPERIENCE_TITLE);
  const [experienceDescription, setExperienceDescription] = useState<string>(DEFAULT_EXPERIENCE_DESCRIPTION);
  const [experienceImages, setExperienceImages] = useState<string[]>([]);

  const fetchCourts = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoadingCourts(true);
      setLoadError('');
      const [courtsRes, settingsRes] = await Promise.all([
        fetch('/api/courts', { cache: 'no-store' }),
        fetch('/api/settings', { cache: 'no-store' })
      ]);

      const data = await courtsRes.json();
      if (data.success && data.courts) {
        setCourts(data.courts);
        if (data.courts.length > 0) {
          const activeCourt = data.courts.find((c: Court) => c.isActive === 1) || data.courts[0];
          setSelectedCourt((prev) => {
            if (!prev) return activeCourt;
            return data.courts.find((c: Court) => c.id === prev.id) || activeCourt;
          });
        }
      } else {
        setLoadError(data.error || 'Could not load courts.');
      }

      const settingsData = await settingsRes.json();
      if (settingsData.success && settingsData.settings) {
        const s = settingsData.settings;
        setCourtOpenTime(s.courtOpenTime || siteConfig.defaultOpenTime);
        setCourtCloseTime(s.courtCloseTime || siteConfig.defaultCloseTime);
        setIsBookingDisabled(Number(s.isBookingDisabled) === 1);
        setClosureBannerText(s.closureBannerText || '');
        setClosureStartDate(s.closureStartDate || '');
        setClosureEndDate(s.closureEndDate || '');
        setClosureStartTime(s.closureStartTime || '');
        setClosureEndTime(s.closureEndTime || '');
        setBookingCutoffEnabled(Number(s.bookingCutoffEnabled) === 1 ? 1 : 0);
        setBookingCutoffStartTime(s.bookingCutoffStartTime || '');
        setBookingCutoffEndTime(s.bookingCutoffEndTime || '');
        setNoticeBannerEnabled(Number(s.noticeBannerEnabled) === 1);
        setScheduledPriceChanges(s.scheduledPriceChanges || '[]');
        setScheduledClosures(s.scheduledClosures || '[]');
        setOpenPlaySettings({
          openPlayEnabled: Number(s.openPlayEnabled ?? 1),
          openPlayStartTime: s.openPlayStartTime || '06:00',
          openPlayEndTime: s.openPlayEndTime || '11:00',
          openPlayPrice: Number(s.openPlayPrice ?? 130),
          openPlayCapacity: Number(s.openPlayCapacity ?? 16),
          openPlayCourtIds: s.openPlayCourtIds || 'all',
          openPlayDays: s.openPlayDays || '["MON","TUE","WED","THU","FRI","SAT","SUN"]'
        });
        setHeroImageUrl(s.heroImageUrl || '');
        setExperienceTitle(s.experienceTitle || DEFAULT_EXPERIENCE_TITLE);
        setExperienceDescription(s.experienceDescription || DEFAULT_EXPERIENCE_DESCRIPTION);
        setExperienceImages(parseExperienceImages(s.experienceImages));
      }
    } catch {
      setLoadError('Could not connect to the booking service. Please refresh.');
    } finally {
      if (!silent) setLoadingCourts(false);
    }
  }, []);

  useEffect(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    setTodayStr(`${y}-${m}-${d}`);
    fetchCourts();
  }, [fetchCourts]);

  const inactiveCourts = courts.filter((c) => c.isActive === 0);
  const activeCourts = courts.filter((c) => c.isActive === 1);

  const noticeBannerText = computeNoticeBannerText({
    noticeBannerEnabled,
    isBookingDisabled,
    closureBannerText,
    closureStartDate,
    closureEndDate,
    closureStartTime,
    closureEndTime,
    todayStr,
    inactiveCourtNames: inactiveCourts.map((c) => c.name),
    activeCourtCount: activeCourts.length
  });

  const primaryCourt = activeCourts[0] || courts[0];
  const baseDayRate = primaryCourt ? getEffectiveCourtHourlyRate(todayStr, primaryCourt, { scheduledPriceChanges }) : 350;
  const baseEveRate = primaryCourt ? getEffectiveCourtEveningRate(todayStr, primaryCourt, { scheduledPriceChanges }) : 500;

  const activeHeroImage = heroImageUrl || '/images/hero-court.jpg';
  const defaultGallery = ['/images/exp-players.jpg', '/images/exp-surface.jpg', '/images/exp-lounge.jpg'];
  const resolvedGallery = [
    experienceImages[0] || defaultGallery[0],
    experienceImages[1] || defaultGallery[1],
    experienceImages[2] || defaultGallery[2]
  ];
  const galleryAlts = [
    'Players enjoying a pickleball rally at Dinking Station',
    'Pro-cushioned acrylic pickleball court surface',
    'Dinking Station pro shop and courtside lounge'
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <Navbar onOpenLookup={() => setIsLookupOpen(true)} />

      {/* Notice Banner (only when enabled by admin) */}
      {noticeBannerEnabled && noticeBannerText && (
        <div className="bg-[var(--brand-gold-soft)] border-b border-[var(--brand-gold)]/40 py-2.5 px-4">
          <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 text-center text-xs sm:text-sm font-semibold text-[#5a3f03] dark:text-[var(--brand-gold)]">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            <span>{noticeBannerText}</span>
          </div>
        </div>
      )}

      {/* Opening Composition: Mobile = 100svh Hero-only (never clips on any phone); Desktop = Hero + Experience */}
      <div className="lg:min-h-[calc(100dvh-68px)] flex flex-col justify-between border-b border-[var(--border-hairline)]">
        {/* Full-Bleed Court Photo Hero (Desktop: full-bleed right court; Mobile: vivid top photo banner + crisp solid hero) */}
        <section className="relative lg:flex-1 flex flex-col md:flex-row md:items-center overflow-hidden bg-[var(--bg-canvas)]">
          {/* Mobile Vivid Court Photo Header (Zero washout, crisp teal court) */}
          <div className="relative md:hidden w-full h-40 sm:h-48 overflow-hidden bg-[var(--bg-subtle)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeHeroImage}
              alt={`${siteConfig.brandName} pickleball court`}
              className="w-full h-full object-cover object-center"
            />
            <div
              className="absolute inset-x-0 bottom-0 h-14 pointer-events-none"
              style={{
                background: 'linear-gradient(180deg, transparent 0%, var(--bg-canvas) 100%)'
              }}
            />
          </div>

          {/* Desktop Background Court Photography */}
          <div className="absolute inset-0 z-0 hidden md:block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeHeroImage}
              alt={`${siteConfig.brandName} pickleball court`}
              className="w-full h-full object-cover object-[68%_center]"
            />
            {/* Smooth left-to-right warm-linen / deep-navy gradient fade so text stays WCAG AA+ while the right court stays crisp */}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(90deg, var(--bg-canvas) 0%, var(--bg-canvas) 36%, color-mix(in srgb, var(--bg-canvas) 82%, transparent) 52%, color-mix(in srgb, var(--bg-canvas) 22%, transparent) 72%, transparent 100%)'
              }}
            />
          </div>

          <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-8 md:py-14 lg:py-16">
            <div className="max-w-xl lg:max-w-2xl space-y-5 sm:space-y-6">
              <motion.h1
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                className="font-display text-[2.85rem] sm:text-6xl lg:text-[4.85rem] xl:text-[5.25rem] font-extrabold uppercase tracking-[-0.025em] leading-[0.92] text-[var(--ink-primary)]"
              >
                Book your court. Hit the kitchen.
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.34, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
                className="text-base sm:text-lg text-[var(--ink-secondary)] max-w-lg leading-relaxed font-medium"
              >
                {openPlaySettings.openPlayEnabled === 1
                  ? 'Reserve cushioned pickleball courts or Morning Open Play passes in seconds. Pay with GCash or cash at the desk.'
                  : 'Reserve cushioned pickleball courts in seconds. Instant live availability with GCash or cash on-site.'}
              </motion.p>

              {/* Primary CTA + Contextual Open Play Action */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1"
              >
                <a
                  href="#booking-rail"
                  className="group h-12 sm:h-13 px-7 rounded-xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[#0d253f] font-bold text-sm sm:text-base transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_18px_34px_-10px_rgba(230,176,30,0.8)] active:translate-y-0 active:scale-[0.98] flex items-center justify-center gap-2 shadow-[0_12px_28px_-10px_rgba(230,176,30,0.65)]"
                >
                  <span>Book a Court</span>
                  <ArrowDown className="w-4 h-4 stroke-[2.5] flex-shrink-0 transition-transform duration-200 group-hover:translate-y-0.5" />
                </a>

                {openPlaySettings.openPlayEnabled === 1 && (
                  <a
                    href="#booking-rail"
                    className="h-12 sm:h-13 px-6 rounded-xl bg-[var(--bg-surface)]/95 hover:bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-hairline)] hover:border-[var(--brand-teal)] font-semibold text-sm sm:text-base transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.98] flex items-center justify-center gap-2 shadow-xs"
                  >
                    <Users className="w-4 h-4 text-[var(--brand-teal)] flex-shrink-0" />
                    <span className="tabular-nums">
                      Morning Open Play ({siteConfig.defaultCurrency}
                      {openPlaySettings.openPlayPrice ?? 130})
                    </span>
                  </a>
                )}
              </motion.div>

              {/* Grounded Club Info Strip */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="pt-4 sm:pt-5 border-t border-[var(--border-hairline)]/80 grid grid-cols-2 sm:grid-cols-3 gap-x-6 sm:gap-x-7 gap-y-3 text-sm max-w-xl"
              >
                <div>
                  <span className="text-xs font-medium text-[var(--ink-muted)] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[var(--brand-teal)] flex-shrink-0" />
                    Court Hours
                  </span>
                  <span className="font-semibold text-[var(--ink-primary)] tabular-nums block mt-1 text-[13px] sm:text-sm whitespace-nowrap">
                    {formatTime12h(courtOpenTime)} – {formatTime12h(courtCloseTime)}
                  </span>
                </div>

                <div>
                  <span className="text-xs font-medium text-[var(--ink-muted)] flex items-center gap-1.5">
                    <Banknote className="w-3.5 h-3.5 text-[var(--brand-teal)] flex-shrink-0" />
                    Hourly Rates
                  </span>
                  <span className="font-semibold text-[var(--ink-primary)] tabular-nums block mt-1 text-[13px] sm:text-sm whitespace-nowrap">
                    {siteConfig.defaultCurrency}
                    {baseDayRate} day
                    {baseEveRate && baseEveRate !== baseDayRate
                      ? ` · ${siteConfig.defaultCurrency}${baseEveRate} night`
                      : ''}
                  </span>
                </div>

                <div className="col-span-2 sm:col-span-1 pt-2 sm:pt-0 border-t sm:border-t-0 border-[var(--border-hairline)]/60 flex sm:block items-center justify-between">
                  <span className="text-xs font-medium text-[var(--ink-muted)] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[var(--brand-teal)] flex-shrink-0" />
                    Courts Ready
                  </span>
                  <span className="font-semibold text-[var(--ink-primary)] tabular-nums sm:block sm:mt-1 text-[13px] sm:text-sm">
                    {loadingCourts ? 'Checking...' : `${activeCourts.length} of ${courts.length} active`}
                  </span>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Editable "Experience the Kitchen." Showcase Strip (Starts cleanly below Hero on mobile; sits at bottom of opening viewport on desktop) */}
        <section
          aria-label="Club experience"
          className="bg-[var(--bg-surface)] border-t border-[var(--border-hairline)] py-9 sm:py-10 lg:py-9"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
            <div className="lg:col-span-5 space-y-3">
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)] leading-none">
                {experienceTitle || DEFAULT_EXPERIENCE_TITLE}
              </h2>
              <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                {experienceDescription || DEFAULT_EXPERIENCE_DESCRIPTION}
              </p>
              <div className="pt-1">
                <a
                  href="#booking-rail"
                  className="group inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#0d253f] dark:bg-[var(--brand-gold)] text-[#f7f4ec] dark:text-[#0d253f] hover:bg-[#16385c] dark:hover:bg-[var(--brand-gold-hover)] font-bold text-xs sm:text-sm transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.98]"
                >
                  <span>Reserve a Slot</span>
                  <ArrowDown className="w-3.5 h-3.5 stroke-[2.5] transition-transform duration-200 group-hover:translate-y-0.5" />
                </a>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-3 gap-2.5 sm:gap-4">
              {resolvedGallery.map((imgUrl, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.32, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
                  className="relative aspect-[4/3] rounded-xl sm:rounded-2xl overflow-hidden bg-[var(--bg-subtle)] border border-[var(--border-hairline)] group transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_16px_32px_-14px_rgba(13,37,63,0.3)]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imgUrl}
                    alt={galleryAlts[idx]}
                    className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                  />
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Instant Booking Rail Section */}
      <main id="booking-rail" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 scroll-mt-24">
        {loadingCourts ? (
          <div
            aria-label="Loading courts and schedule"
            className="ds-surface rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[0_12px_36px_-18px_rgba(13,37,63,0.14)] overflow-hidden"
          >
            {/* Header & Court Tab Skeletons */}
            <div className="p-4 sm:p-6 border-b border-[var(--border-hairline)] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="space-y-2">
                  <div className="h-8 w-52 rounded-lg ds-skeleton" />
                  <div className="h-4 w-72 max-w-full rounded-md ds-skeleton" />
                </div>
                <div className="h-9 w-36 rounded-lg ds-skeleton" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="h-[74px] rounded-xl ds-skeleton" />
                <div className="h-[74px] rounded-xl ds-skeleton" />
              </div>
            </div>

            {/* Date Strip Skeleton */}
            <div className="px-4 sm:px-6 py-4 bg-[var(--bg-canvas)]/70 border-b border-[var(--border-hairline)] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="h-5 w-44 rounded-md ds-skeleton" />
                <div className="h-9 w-48 rounded-lg ds-skeleton" />
              </div>
              <div className="flex items-center gap-2 overflow-hidden">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div key={i} className="flex-shrink-0 w-[68px] h-[72px] rounded-xl ds-skeleton" />
                ))}
              </div>
            </div>

            {/* Slot Grid Shimmer Tiles */}
            <div className="p-4 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="h-4 w-48 rounded-md ds-skeleton" />
                <div className="h-4 w-64 max-w-full rounded-md ds-skeleton" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
                {Array.from({ length: 12 }).map((_, i) => (
                  <div key={i} className="h-[72px] rounded-xl ds-skeleton" />
                ))}
              </div>
            </div>
          </div>
        ) : loadError ? (
          <div className="p-8 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-center space-y-3">
            <p className="text-sm font-semibold text-rose-700 dark:text-rose-300">{loadError}</p>
            <button
              type="button"
              onClick={() => fetchCourts(false)}
              className="h-11 px-5 rounded-xl bg-[var(--brand-gold)] text-[#0d253f] font-bold text-sm cursor-pointer"
            >
              Try Again
            </button>
          </div>
        ) : courts.length === 0 ? (
          <div className="p-10 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-center space-y-1.5">
            <p className="font-display text-2xl font-bold uppercase text-[var(--ink-primary)]">
              No Courts Configured Yet
            </p>
            <p className="text-sm text-[var(--ink-muted)]">
              Add your first court in the Admin Portal to begin accepting bookings.
            </p>
          </div>
        ) : (
          selectedCourt && (
            <CalendarSlotPicker
              courts={courts}
              selectedCourt={selectedCourt}
              initialOpenTime={courtOpenTime}
              initialCloseTime={courtCloseTime}
              isBookingDisabled={isBookingDisabled}
              closureBannerText={closureBannerText}
              closureStartDate={closureStartDate}
              closureEndDate={closureEndDate}
              closureStartTime={closureStartTime}
              closureEndTime={closureEndTime}
              scheduledClosures={scheduledClosures}
              bookingCutoffEnabled={bookingCutoffEnabled}
              bookingCutoffStartTime={bookingCutoffStartTime}
              bookingCutoffEndTime={bookingCutoffEndTime}
              openPlayEnabled={openPlaySettings.openPlayEnabled}
              openPlayStartTime={openPlaySettings.openPlayStartTime}
              openPlayEndTime={openPlaySettings.openPlayEndTime}
              openPlayPrice={openPlaySettings.openPlayPrice}
              openPlayCapacity={openPlaySettings.openPlayCapacity}
              openPlayCourtIds={openPlaySettings.openPlayCourtIds}
              openPlayDays={openPlaySettings.openPlayDays}
              scheduledPriceChanges={scheduledPriceChanges}
              onSelectCourt={(c) => setSelectedCourt(c)}
              onProceedToBooking={(details) => {
                setCurrentBookingDetails(details);
                setIsBookingOpen(true);
              }}
            />
          )
        )}
      </main>

      {/* Grounded Club Rates & House Info Section */}
      <section
        id="club-info"
        aria-label="Club rates and house info"
        className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 py-12 sm:py-14 scroll-mt-24"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)] leading-none">
                Club Rates &amp; House Info
              </h2>
              <p className="text-sm text-[var(--ink-secondary)] mt-1.5">
                Everything you need to know before stepping onto the court.
              </p>
            </div>
            <a
              href="#booking-rail"
              className="inline-flex items-center gap-1.5 py-2 -my-2 text-xs font-bold uppercase tracking-wide text-[var(--brand-teal)] hover:underline self-start sm:self-auto"
            >
              <span>Check live availability</span>
              <ArrowDown className="w-3.5 h-3.5 rotate-180" />
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            {/* Rates & Hours Card */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="ds-surface p-5 sm:p-6 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-16px_rgba(13,37,63,0.18)] flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[var(--brand-teal-soft)] text-[var(--brand-teal)] flex items-center justify-center flex-shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <h3 className="font-display text-2xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)] leading-none">
                    Court Rates &amp; Hours
                  </h3>
                </div>
                <p className="text-sm text-[var(--ink-secondary)] leading-relaxed tabular-nums">
                  Open daily from <strong className="text-[var(--ink-primary)]">{formatTime12h(courtOpenTime)} – {formatTime12h(courtCloseTime)}</strong>. Private court rates adjust automatically for daytime and floodlit evening play.
                </p>
              </div>

              <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums">
                <span className="px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--ink-primary)]">
                  Day {siteConfig.defaultCurrency}{baseDayRate}/hr
                </span>
                {baseEveRate && baseEveRate !== baseDayRate && (
                  <span className="px-2.5 py-1 rounded-lg bg-[var(--brand-teal-soft)] text-[var(--brand-teal)]">
                    Evening {siteConfig.defaultCurrency}{baseEveRate}/hr
                  </span>
                )}
                {openPlaySettings.openPlayEnabled === 1 && (
                  <span className="px-2.5 py-1 rounded-lg bg-[var(--brand-gold-soft)] text-[#6a4c03] dark:text-[var(--brand-gold)]">
                    Open Play {siteConfig.defaultCurrency}{openPlaySettings.openPlayPrice ?? 130}
                  </span>
                )}
              </div>
            </motion.div>

            {/* Payments & Check-In Card */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.28, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
              className="ds-surface p-5 sm:p-6 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-16px_rgba(13,37,63,0.18)] flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[var(--brand-gold-soft)] text-[#7a5804] dark:text-[var(--brand-gold)] flex items-center justify-center flex-shrink-0">
                    <Banknote className="w-4 h-4" />
                  </div>
                  <h3 className="font-display text-2xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)] leading-none">
                    Payments &amp; Check-In
                  </h3>
                </div>
                <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                  Pay online via GCash with receipt upload, or settle in cash at the front desk. Present your{' '}
                  <strong className="text-[var(--ink-primary)]">DS-XXXX</strong> reservation code 10 minutes before play.
                </p>
                <p className="text-xs text-[var(--ink-muted)] leading-relaxed pt-1">
                  <strong className="text-[var(--ink-primary)]">Cancellation &amp; No-Show Policy:</strong> Free reschedule or cancellation up to 4 hours before your slot. Late cancellations and no-shows forfeit the reservation; contact the desk for weather rebooking.
                </p>
              </div>

              <div className="pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[var(--ink-secondary)]">Already booked?</span>
                <button
                  type="button"
                  onClick={() => setIsLookupOpen(true)}
                  className="py-2 -my-2 font-bold text-[var(--brand-teal)] hover:underline cursor-pointer"
                >
                  Look up booking code →
                </button>
              </div>
            </motion.div>

            {/* Venue & Court Gear Card */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.28, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
              className="ds-surface p-5 sm:p-6 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-16px_rgba(13,37,63,0.18)] flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[var(--brand-teal-soft)] text-[var(--brand-teal)] flex items-center justify-center flex-shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <h3 className="font-display text-2xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)] leading-none">
                    Venue &amp; Court Gear
                  </h3>
                </div>
                <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                  Located at <strong className="text-[var(--ink-primary)]">{siteConfig.address}</strong>. Need carbon paddles, tournament balls, or cold drinks? Our front-desk pro shop stocks rentals and refreshments daily.
                </p>
              </div>

              <div className="pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[var(--ink-secondary)]">Group bookings</span>
                <span className="font-bold text-[var(--ink-primary)] tabular-nums flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[var(--brand-teal)]" />
                  {siteConfig.contactPhone}
                </span>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Deep-Navy Bookend Club Footer */}
      <footer className="bg-[#0d253f] dark:bg-[#071320] text-[#f7f4ec] border-t border-white/10 pt-10 pb-[max(2.25rem,env(safe-area-inset-bottom))]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            <div className="md:col-span-5 flex items-start gap-3.5">
              <img
                src={siteConfig.logo}
                alt={siteConfig.brandName}
                className="w-11 h-11 object-contain flex-shrink-0 drop-shadow-[0_4px_12px_rgba(0,0,0,0.35)]"
              />
              <div className="space-y-1">
                <span className="font-display text-2xl font-extrabold uppercase tracking-tight text-[#f7f4ec] block leading-none">
                  {siteConfig.brandName}
                </span>
                <span className="text-xs text-[#8ec7d4] font-medium block">
                  {siteConfig.brandTagline}
                </span>
                <p className="text-xs text-[#b5cedb] leading-relaxed pt-1 max-w-xs">
                  {siteConfig.address}
                </p>
              </div>
            </div>

            <div className="md:col-span-4 space-y-2 text-xs">
              <span className="font-display text-base font-bold uppercase tracking-wide text-[#f2c138] block">
                Club Hours &amp; Desk
              </span>
              <p className="text-[#cde0ec] tabular-nums flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-[#8ec7d4] flex-shrink-0" />
                Daily, {formatTime12h(courtOpenTime)} – {formatTime12h(courtCloseTime)}
              </p>
              <p className="text-[#cde0ec] tabular-nums flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-[#8ec7d4] flex-shrink-0" />
                {siteConfig.contactPhone}
              </p>
            </div>

            <div className="md:col-span-3 space-y-2 text-xs">
              <span className="font-display text-base font-bold uppercase tracking-wide text-[#f2c138] block">
                Quick Links
              </span>
              <div className="flex flex-col items-start gap-0.5 font-semibold text-[#cde0ec]">
                <a href="#booking-rail" className="py-2 hover:text-white transition-colors">
                  Book a Court
                </a>
                <a href="#club-info" className="py-2 hover:text-white transition-colors">
                  Rates &amp; House Info
                </a>
                <button
                  type="button"
                  onClick={() => setIsLookupOpen(true)}
                  className="py-2 hover:text-white transition-colors cursor-pointer"
                >
                  Find Reservation
                </button>
                <Link href="/admin" className="py-2 hover:text-[#f2c138] transition-colors">
                  Admin Portal
                </Link>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#9eb6c9]">
            <span>© {new Date().getFullYear()} {siteConfig.brandName}. All rights reserved.</span>
            <span>Instant court reservations · GCash &amp; Cash on-site</span>
          </div>
        </div>
      </footer>

      <BookingModal
        isOpen={isBookingOpen}
        onClose={() => {
          setIsBookingOpen(false);
        }}
        bookingDetails={currentBookingDetails}
        onBookingSuccess={() => {
          fetchCourts(true);
        }}
      />

      <LookupModal isOpen={isLookupOpen} onClose={() => setIsLookupOpen(false)} />
    </div>
  );
}
