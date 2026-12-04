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

  const fetchCourts = useCallback(async () => {
    try {
      setLoadingCourts(true);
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
      setLoadingCourts(false);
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
        {/* Full-Bleed Court Photo Hero (Right Logo Card Removed — Unobstructed Court View) */}
        <section className="relative min-h-[calc(100svh-60px)] lg:min-h-0 lg:flex-1 flex items-center overflow-hidden">
          {/* Background Court Photography */}
          <div className="absolute inset-0 z-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeHeroImage}
              alt={`${siteConfig.brandName} pickleball court`}
              className="w-full h-full object-cover object-center sm:object-[68%_center]"
            />
            {/* Smooth left-to-right warm-linen / deep-navy gradient fade so text stays WCAG AA+ while the right court stays crisp */}
            <div
              className="absolute inset-0 hidden md:block"
              style={{
                background:
                  'linear-gradient(90deg, var(--bg-canvas) 0%, var(--bg-canvas) 36%, color-mix(in srgb, var(--bg-canvas) 82%, transparent) 52%, color-mix(in srgb, var(--bg-canvas) 22%, transparent) 72%, transparent 100%)'
              }}
            />
            {/* Mobile soft readability overlay */}
            <div
              className="absolute inset-0 md:hidden"
              style={{
                background:
                  'linear-gradient(180deg, color-mix(in srgb, var(--bg-canvas) 94%, transparent) 0%, color-mix(in srgb, var(--bg-canvas) 82%, transparent) 60%, color-mix(in srgb, var(--bg-canvas) 95%, transparent) 100%)'
              }}
            />
          </div>

          <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-16">
            <div className="max-w-xl lg:max-w-2xl space-y-5 sm:space-y-6">
              <motion.h1
                initial={{ opacity: 0.92, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="font-display text-[2.85rem] sm:text-6xl lg:text-[4.85rem] xl:text-[5.25rem] font-extrabold uppercase tracking-[-0.025em] leading-[0.92] text-[var(--ink-primary)]"
              >
                Book your court. Hit the kitchen.
              </motion.h1>

              <p className="text-base sm:text-lg text-[var(--ink-secondary)] max-w-lg leading-relaxed font-medium">
                Reserve cushioned pickleball courts or Morning Open Play passes in seconds. Pay with GCash or cash at the desk.
              </p>

              {/* Primary CTA + Contextual Open Play Action */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                <a
                  href="#booking-rail"
                  className="h-12 sm:h-13 px-7 rounded-xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[#0d253f] font-bold text-sm sm:text-base transition-colors flex items-center justify-center gap-2 shadow-[0_12px_28px_-10px_rgba(230,176,30,0.65)]"
                >
                  <span>Book a Court</span>
                  <ArrowDown className="w-4 h-4 stroke-[2.5] flex-shrink-0" />
                </a>

                {openPlaySettings.openPlayEnabled === 1 && (
                  <a
                    href="#booking-rail"
                    className="h-12 sm:h-13 px-6 rounded-xl bg-[var(--bg-surface)]/95 hover:bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-hairline)] hover:border-[var(--brand-teal)] font-semibold text-sm sm:text-base transition-colors flex items-center justify-center gap-2 shadow-xs"
                  >
                    <Users className="w-4 h-4 text-[var(--brand-teal)] flex-shrink-0" />
                    <span className="tabular-nums">
                      Morning Open Play ({siteConfig.defaultCurrency}
                      {openPlaySettings.openPlayPrice ?? 130})
                    </span>
                  </a>
                )}
              </div>

              {/* Grounded Club Info Strip */}
              <div className="pt-4 sm:pt-5 border-t border-[var(--border-hairline)]/80 grid grid-cols-2 sm:grid-cols-3 gap-x-5 gap-y-3 text-sm max-w-lg">
                <div>
                  <span className="text-xs text-[var(--ink-muted)] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[var(--brand-teal)] flex-shrink-0" />
                    Court Hours
                  </span>
                  <span className="font-semibold text-[var(--ink-primary)] tabular-nums block mt-0.5 text-[13px] sm:text-sm">
                    {formatTime12h(courtOpenTime)} to {formatTime12h(courtCloseTime)}
                  </span>
                </div>

                <div>
                  <span className="text-xs text-[var(--ink-muted)] flex items-center gap-1.5">
                    <Banknote className="w-3.5 h-3.5 text-[var(--brand-teal)] flex-shrink-0" />
                    Hourly Rates
                  </span>
                  <span className="font-semibold text-[var(--ink-primary)] tabular-nums block mt-0.5 text-[13px] sm:text-sm">
                    {siteConfig.defaultCurrency}
                    {baseDayRate} day
                    {baseEveRate && baseEveRate !== baseDayRate
                      ? ` / ${siteConfig.defaultCurrency}${baseEveRate} eve`
                      : ''}
                  </span>
                </div>

                <div className="col-span-2 sm:col-span-1 pt-2 sm:pt-0 border-t sm:border-t-0 border-[var(--border-hairline)]/60 flex sm:block items-center justify-between">
                  <span className="text-xs text-[var(--ink-muted)] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[var(--brand-teal)] flex-shrink-0" />
                    Courts Ready
                  </span>
                  <span className="font-semibold text-[var(--ink-primary)] tabular-nums sm:block sm:mt-0.5 text-[13px] sm:text-sm">
                    {loadingCourts ? 'Checking...' : `${activeCourts.length} of ${courts.length} active`}
                  </span>
                </div>
              </div>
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
                  className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#0d253f] dark:bg-[var(--brand-gold)] text-[#f7f4ec] dark:text-[#0d253f] hover:opacity-90 font-bold text-xs sm:text-sm transition-opacity"
                >
                  <span>Reserve a Slot</span>
                  <ArrowDown className="w-3.5 h-3.5 stroke-[2.5]" />
                </a>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-3 gap-2.5 sm:gap-4">
              {resolvedGallery.map((imgUrl, idx) => (
                <div
                  key={idx}
                  className="relative aspect-[4/3] rounded-xl sm:rounded-2xl overflow-hidden bg-[var(--bg-subtle)] border border-[var(--border-hairline)] group"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imgUrl}
                    alt={galleryAlts[idx]}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Instant Booking Rail Section */}
      <main id="booking-rail" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 scroll-mt-20">
        {loadingCourts ? (
          <div className="h-96 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-col items-center justify-center gap-2 text-sm text-[var(--ink-muted)]">
            <span className="font-semibold text-[var(--ink-primary)]">Loading courts and schedule...</span>
            <span>Fetching live availability for {siteConfig.brandName}</span>
          </div>
        ) : loadError ? (
          <div className="p-8 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-center space-y-3">
            <p className="text-sm font-semibold text-rose-700 dark:text-rose-300">{loadError}</p>
            <button
              type="button"
              onClick={fetchCourts}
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

      {/* Grounded Club Rates & House Info Strip */}
      <section
        id="club-info"
        aria-label="Club rates and house info"
        className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/70 py-10 sm:py-14 scroll-mt-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10">
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)]">
                Court Rates &amp; Hours
              </h2>
              <p className="text-sm text-[var(--ink-secondary)] leading-relaxed tabular-nums">
                Open daily from {formatTime12h(courtOpenTime)} to {formatTime12h(courtCloseTime)}. Private courts start at{' '}
                <strong className="text-[var(--ink-primary)]">
                  {siteConfig.defaultCurrency}
                  {baseDayRate}/hr
                </strong>{' '}
                daytime
                {baseEveRate && baseEveRate !== baseDayRate
                  ? ` and ${siteConfig.defaultCurrency}${baseEveRate}/hr in the evening`
                  : ''}
                . Morning Open Play passes are{' '}
                <strong className="text-[var(--ink-primary)]">
                  {siteConfig.defaultCurrency}
                  {openPlaySettings.openPlayPrice ?? 130}
                </strong>{' '}
                per player.
              </p>
            </div>

            <div className="space-y-2">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)]">
                Payments &amp; Check-In
              </h2>
              <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                Pay online via GCash QR with screenshot upload, or settle in cash at the front desk. Present your{' '}
                <strong className="text-[var(--ink-primary)]">DS-XXXX</strong> reservation code 10 minutes before your scheduled slot.
              </p>
            </div>

            <div className="space-y-2">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)]">
                Venue &amp; Court Gear
              </h2>
              <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                Located at {siteConfig.address}. Need paddles, tournament balls, or cold drinks? Our front-desk mini store stocks rentals and refreshments daily. Call{' '}
                <span className="font-semibold text-[var(--ink-primary)] tabular-nums">{siteConfig.contactPhone}</span> for group inquiries.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Grounded Club Footer */}
      <footer className="mt-auto border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] pt-8 pb-[max(2rem,env(safe-area-inset-bottom))]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm">
          <div className="flex items-center gap-3">
            <img
              src={siteConfig.logo}
              alt={siteConfig.brandName}
              className="w-9 h-9 object-contain flex-shrink-0"
            />
            <div>
              <span className="font-display text-lg font-extrabold uppercase text-[var(--ink-primary)] block leading-none">
                {siteConfig.brandName}
              </span>
              <span className="text-xs text-[var(--ink-muted)] flex items-center gap-1.5 mt-1">
                <Phone className="w-3 h-3 text-[var(--brand-teal)]" />
                {siteConfig.contactPhone}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-5 text-xs font-semibold text-[var(--ink-secondary)]">
            <button
              type="button"
              onClick={() => setIsLookupOpen(true)}
              className="hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
            >
              Find Reservation
            </button>
            <Link href="/admin" className="hover:text-[var(--brand-teal)] transition-colors">
              Admin Portal
            </Link>
          </div>
        </div>
      </footer>

      <BookingModal
        isOpen={isBookingOpen}
        onClose={() => {
          setIsBookingOpen(false);
          fetchCourts();
        }}
        bookingDetails={currentBookingDetails}
        onBookingSuccess={() => {
          fetchCourts();
        }}
      />

      <LookupModal isOpen={isLookupOpen} onClose={() => setIsLookupOpen(false)} />
    </div>
  );
}
