'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Court,
  Booking,
  getSlotPricingRule,
  hasPartialClosureTimeWindow,
  getActiveClosuresForDate,
  isDateAllDayClosed,
  isSlotClosedByClosures,
  getOverlappingClosureForRange,
  isClosurePartialWindow,
  isOpenPlayActiveOnDate,
  isCourtParticipatingInOpenPlay,
  isHourInOpenPlayWindow,
  getActiveScheduledPriceChange,
  getEffectiveOpenPlayPrice,
  getEffectiveCourtHourlyRate,
  getEffectiveCourtEveningRate,
  getEffectiveSlotRate,
  isSameDayBookingBlockedByCutoff,
  parseTimeToMinutes,
  formatTime12h
} from '@/lib/types';
import { siteConfig } from '@/lib/config';
import {
  Clock,
  Calendar as CalendarIcon,
  RefreshCw,
  ChevronRight,
  ChevronLeft,
  Check,
  Moon,
  Sun,
  Wrench,
  AlertTriangle,
  Users,
  Tag,
  X,
  Lock,
  Ban
} from 'lucide-react';

interface CalendarSlotPickerProps {
  courts: Court[];
  selectedCourt: Court;
  initialOpenTime?: string;
  initialCloseTime?: string;
  isBookingDisabled?: boolean;
  closureBannerText?: string;
  closureStartDate?: string;
  closureEndDate?: string;
  closureStartTime?: string;
  closureEndTime?: string;
  scheduledClosures?: string;
  bookingCutoffEnabled?: number;
  bookingCutoffStartTime?: string;
  bookingCutoffEndTime?: string;
  openPlayEnabled?: number;
  openPlayStartTime?: string;
  openPlayEndTime?: string;
  openPlayPrice?: number;
  openPlayCapacity?: number;
  openPlayCourtIds?: string;
  openPlayDays?: string;
  scheduledPriceChanges?: string;
  onSelectCourt: (court: Court) => void;
  onProceedToBooking: (bookingDetails: {
    court: Court;
    date: string;
    startTime: string;
    endTime: string;
    durationHours: number;
    totalAmount: number;
    bookingType?: 'STANDARD' | 'OPEN_PLAY';
    scheduledRuleName?: string;
  }) => void;
}

function getLocalDateString(offsetDays = 0): string {
  const now = new Date();
  now.setDate(now.getDate() + offsetDays);
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function CalendarSlotPicker({
  courts,
  selectedCourt,
  initialOpenTime,
  initialCloseTime,
  isBookingDisabled = false,
  closureBannerText = '',
  closureStartDate = '',
  closureEndDate = '',
  closureStartTime = '',
  closureEndTime = '',
  scheduledClosures = '[]',
  bookingCutoffEnabled = 0,
  bookingCutoffStartTime = '',
  bookingCutoffEndTime = '',
  openPlayEnabled,
  openPlayStartTime,
  openPlayEndTime,
  openPlayPrice,
  openPlayCapacity,
  openPlayCourtIds,
  openPlayDays,
  scheduledPriceChanges,
  onSelectCourt,
  onProceedToBooking
}: CalendarSlotPickerProps) {
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [existingBookings, setExistingBookings] = useState<Booking[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [fetchError, setFetchError] = useState('');
  const [selectedSlots, setSelectedSlots] = useState<string[]>([]);
  const [slotNotice, setSlotNotice] = useState<string>('');
  const [lastRefreshed, setLastRefreshed] = useState<string>('');
  const [openTime, setOpenTime] = useState<string>(initialOpenTime || '06:00');
  const [closeTime, setCloseTime] = useState<string>(initialCloseTime || '23:00');
  const [cutoffTick, setCutoffTick] = useState<number>(0);

  const dateInputRef = useRef<HTMLInputElement>(null);

  const closureSettings = useMemo(
    () => ({
      isBookingDisabled: isBookingDisabled ? 1 : 0,
      closureStartDate,
      closureEndDate,
      closureStartTime,
      closureEndTime,
      scheduledClosures
    }),
    [isBookingDisabled, closureStartDate, closureEndDate, closureStartTime, closureEndTime, scheduledClosures]
  );

  const activeClosuresForSelectedDate = useMemo(
    () => getActiveClosuresForDate(selectedDate, closureSettings, selectedCourt?.id),
    [selectedDate, closureSettings, selectedCourt?.id]
  );
  const isAllDayClosure = isDateAllDayClosed(selectedDate, closureSettings, selectedCourt?.id);
  const partialClosuresForSelectedDate = useMemo(
    () => activeClosuresForSelectedDate.filter((c) => isClosurePartialWindow(c)),
    [activeClosuresForSelectedDate]
  );
  const hasPartialTimeWindow =
    partialClosuresForSelectedDate.length > 0 ||
    (isBookingDisabled && hasPartialClosureTimeWindow(closureSettings));
  const allDayClosureMatch = useMemo(
    () => activeClosuresForSelectedDate.find((c) => !isClosurePartialWindow(c)) || null,
    [activeClosuresForSelectedDate]
  );
  const isCurrentCourtInMaintenance = selectedCourt?.isActive === 0;

  const hasValidBookingCutoff = useMemo(() => {
    if (Number(bookingCutoffEnabled) !== 1) return false;
    const startMins = parseTimeToMinutes(bookingCutoffStartTime);
    const endMins = parseTimeToMinutes(bookingCutoffEndTime);
    return startMins !== null && endMins !== null && startMins !== endMins;
  }, [bookingCutoffEnabled, bookingCutoffStartTime, bookingCutoffEndTime]);

  const isSameDayCutoffActive = useMemo(() => {
    void cutoffTick;
    if (!hasValidBookingCutoff || !selectedDate) return false;
    return isSameDayBookingBlockedByCutoff(selectedDate, {
      bookingCutoffEnabled,
      bookingCutoffStartTime,
      bookingCutoffEndTime
    });
  }, [hasValidBookingCutoff, selectedDate, bookingCutoffEnabled, bookingCutoffStartTime, bookingCutoffEndTime, cutoffTick]);

  const openPlaySettings = useMemo(
    () => ({
      openPlayEnabled: openPlayEnabled ?? 0,
      openPlayStartTime: openPlayStartTime || '06:00',
      openPlayEndTime: openPlayEndTime || '11:00',
      openPlayPrice: openPlayPrice !== undefined ? openPlayPrice : 130,
      openPlayCapacity: openPlayCapacity !== undefined ? openPlayCapacity : 16,
      openPlayCourtIds: openPlayCourtIds || 'all',
      openPlayDays: openPlayDays || '["MON","TUE","WED","THU","FRI","SAT","SUN"]'
    }),
    [openPlayEnabled, openPlayStartTime, openPlayEndTime, openPlayPrice, openPlayCapacity, openPlayCourtIds, openPlayDays]
  );

  const activePriceChange = useMemo(() => {
    if (!selectedDate || !scheduledPriceChanges) return null;
    return getActiveScheduledPriceChange(selectedDate, scheduledPriceChanges);
  }, [selectedDate, scheduledPriceChanges]);

  const effectiveOpenPlayPrice = useMemo(() => {
    return getEffectiveOpenPlayPrice(selectedDate, {
      openPlayPrice: openPlaySettings.openPlayPrice,
      scheduledPriceChanges
    });
  }, [selectedDate, openPlaySettings.openPlayPrice, scheduledPriceChanges]);

  const calculateSlotRate = useCallback(
    (slot: string) => {
      return getEffectiveSlotRate(selectedCourt, slot, selectedDate, { scheduledPriceChanges });
    },
    [selectedCourt, selectedDate, scheduledPriceChanges]
  );

  const isOpenPlayActive = useMemo(() => {
    return (
      isOpenPlayActiveOnDate(selectedDate, openPlaySettings) &&
      isCourtParticipatingInOpenPlay(selectedCourt?.id, openPlaySettings)
    );
  }, [selectedDate, selectedCourt?.id, openPlaySettings]);

  const isOpenPlayBlockedByClosure = useMemo(() => {
    return Boolean(
      getOverlappingClosureForRange(
        selectedDate,
        openPlaySettings.openPlayStartTime,
        openPlaySettings.openPlayEndTime,
        closureSettings,
        selectedCourt?.id
      )
    );
  }, [
    selectedDate,
    openPlaySettings.openPlayStartTime,
    openPlaySettings.openPlayEndTime,
    closureSettings,
    selectedCourt?.id
  ]);

  const openPlayHeadcount = useMemo(() => {
    return existingBookings.filter(
      (b) => b.bookingType === 'OPEN_PLAY' && b.bookingStatus !== 'CANCELLED'
    ).length;
  }, [existingBookings]);

  const openPlayCapacityLimit = openPlaySettings.openPlayCapacity;
  const spotsRemaining = Math.max(0, openPlayCapacityLimit - openPlayHeadcount);
  const isOpenPlayFull = spotsRemaining === 0;
  const openPlayFillPercent = Math.min(100, Math.round((openPlayHeadcount / Math.max(1, openPlayCapacityLimit)) * 100));

  // Build 14-day quick-select strip
  const upcomingDays = useMemo(() => {
    const items: Array<{ dateStr: string; weekday: string; dayNum: string; monthShort: string; isToday: boolean }> = [];
    for (let i = 0; i < 14; i++) {
      const dateStr = getLocalDateString(i);
      const [y, m, d] = dateStr.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      items.push({
        dateStr,
        weekday: i === 0 ? 'Today' : dt.toLocaleDateString('en-US', { weekday: 'short' }),
        dayNum: String(d),
        monthShort: dt.toLocaleDateString('en-US', { month: 'short' }),
        isToday: i === 0
      });
    }
    return items;
  }, []);

  useEffect(() => {
    if (initialOpenTime) setOpenTime(initialOpenTime);
    if (initialCloseTime) setCloseTime(initialCloseTime);
  }, [initialOpenTime, initialCloseTime]);

  useEffect(() => {
    const today = getLocalDateString(0);
    setSelectedDate(today);
    setLastRefreshed(new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
  }, []);

  const timeSlots = useMemo(() => {
    const startH = parseInt(openTime.split(':')[0], 10);
    let endH = parseInt(closeTime.split(':')[0], 10);
    if (closeTime === '24:00' || (closeTime === '00:00' && startH > 0)) {
      endH = 24;
    }
    const validStart = Number.isNaN(startH) ? 6 : startH;
    const validEnd = Number.isNaN(endH) ? 23 : endH;

    const slots: string[] = [];
    if (validStart < validEnd) {
      for (let h = validStart; h < validEnd; h++) {
        slots.push(`${String(h).padStart(2, '0')}:00`);
      }
    } else {
      for (let h = validStart; h < 24; h++) {
        slots.push(`${String(h).padStart(2, '0')}:00`);
      }
      for (let h = 0; h < validEnd; h++) {
        slots.push(`${String(h).padStart(2, '0')}:00`);
      }
    }
    return slots;
  }, [openTime, closeTime]);

  const fetchBookings = useCallback(async (silent = false) => {
    if (!selectedCourt?.id || !selectedDate) return;
    try {
      if (!silent) setLoadingBookings(true);
      setFetchError('');
      const res = await fetch(`/api/bookings?courtId=${selectedCourt.id}&date=${selectedDate}`, {
        cache: 'no-store'
      });
      const data = await res.json();
      if (data.success) {
        setExistingBookings(data.bookings || []);
      } else {
        setFetchError(data.error || 'Could not load slot availability.');
      }
      setLastRefreshed(new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
      setHasLoadedOnce(true);
    } catch {
      setFetchError('Unable to sync live court availability. Tap refresh to retry.');
    } finally {
      if (!silent) setLoadingBookings(false);
    }
  }, [selectedCourt?.id, selectedDate]);

  useEffect(() => {
    if (selectedDate && selectedCourt?.id) {
      fetchBookings(false);
      setSelectedSlots([]);
    }
  }, [fetchBookings, selectedDate, selectedCourt?.id]);

  // Live 8-second silent background sync (never unmounts or flickers the grid)
  useEffect(() => {
    if (!selectedDate || !selectedCourt?.id) return;
    const interval = setInterval(() => {
      fetchBookings(true);
      setCutoffTick((t) => t + 1);
    }, 8000);
    return () => clearInterval(interval);
  }, [fetchBookings, selectedDate, selectedCourt?.id]);

  const isSlotInPast = (slotHourStr: string) => {
    if (!selectedDate) return false;
    const today = getLocalDateString(0);
    if (selectedDate < today) return true;
    if (selectedDate > today) return false;

    const now = new Date();
    const currentHour = now.getHours();
    const startH = parseInt(openTime.split(':')[0], 10) || 6;
    if (currentHour < startH) return false;

    const slotH = parseInt(slotHourStr.split(':')[0], 10);
    const slotOffset = (slotH - startH + 24) % 24;
    const currentOffset = (currentHour - startH + 24) % 24;
    return slotOffset < currentOffset;
  };

  const isOpenPlayConcludedToday = useMemo(() => {
    if (selectedDate !== getLocalDateString(0)) return false;
    const now = new Date();
    const currentMins = now.getHours() * 60 + now.getMinutes();
    const endMins = parseTimeToMinutes(openPlaySettings.openPlayEndTime) ?? 660;
    return currentMins >= endMins;
  }, [selectedDate, openPlaySettings.openPlayEndTime]);

  const isSlotBooked = (slotHourStr: string) => {
    const slotH = parseInt(slotHourStr.split(':')[0], 10);
    return existingBookings.some((b) => {
      if (b.bookingStatus === 'CANCELLED' || b.bookingType === 'OPEN_PLAY') return false;
      if (b.courtId && selectedCourt?.id && b.courtId !== selectedCourt.id) return false;

      const bStartH = parseInt(b.startTime.split(':')[0], 10);
      let bEndH = parseInt(b.endTime.split(':')[0], 10);
      if (b.endTime === '24:00') bEndH = 24;

      if (bStartH < bEndH) {
        return slotH >= bStartH && slotH < bEndH;
      }
      return slotH >= bStartH || slotH < bEndH;
    });
  };

  const isSlotUnavailable = (slot: string) => {
    if (isCurrentCourtInMaintenance || isAllDayClosure || isSameDayCutoffActive) return true;
    if (isSlotClosedByClosures(selectedDate, slot, closureSettings, selectedCourt?.id)) return true;
    if (isOpenPlayActive && isHourInOpenPlayWindow(slot, openPlaySettings)) return true;
    if (isSlotInPast(slot)) return true;
    if (isSlotBooked(slot)) return true;
    return false;
  };

  // Toggle consecutive hourly slots cleanly (never silently bridge non-adjacent gaps)
  const handleSlotClick = (slot: string) => {
    if (isSlotUnavailable(slot)) return;

    const idx = timeSlots.indexOf(slot);
    if (idx === -1) return;
    setSlotNotice('');

    if (selectedSlots.length === 0) {
      setSelectedSlots([slot]);
      return;
    }

    // Deselect if clicking the only selected slot
    if (selectedSlots.length === 1 && selectedSlots[0] === slot) {
      setSelectedSlots([]);
      return;
    }

    const selectedIndices = selectedSlots.map((s) => timeSlots.indexOf(s)).sort((a, b) => a - b);
    const minIdx = selectedIndices[0];
    const maxIdx = selectedIndices[selectedIndices.length - 1];

    // If clicking an already-selected edge, shrink; if inside, reset to that single slot
    if (selectedSlots.includes(slot)) {
      if (idx === minIdx || idx === maxIdx) {
        setSelectedSlots(selectedSlots.filter((s) => s !== slot));
      } else {
        setSelectedSlots([slot]);
      }
      return;
    }

    // Only extend when tapping an immediately adjacent hour; otherwise start a fresh selection with clear feedback
    if (idx === minIdx - 1 || idx === maxIdx + 1) {
      const rangeStart = Math.min(minIdx, idx);
      const rangeEnd = Math.max(maxIdx, idx);
      setSelectedSlots(timeSlots.slice(rangeStart, rangeEnd + 1));
    } else {
      setSelectedSlots([slot]);
      setSlotNotice(
        `Bookings require consecutive hours — started a new selection at ${formatTime12h(slot)}. Tap adjacent hours to extend.`
      );
    }
  };

  const selectionSummary = useMemo(() => {
    if (selectedSlots.length === 0) return null;
    const sorted = [...selectedSlots].sort((a, b) => timeSlots.indexOf(a) - timeSlots.indexOf(b));
    const startTime = sorted[0];
    const lastSlot = sorted[sorted.length - 1];
    const lastH = parseInt(lastSlot.split(':')[0], 10);
    const endH = (lastH + 1) % 24;
    const endTime = endH === 0 && lastH === 23 ? '24:00' : `${String(endH).padStart(2, '0')}:00`;
    const totalAmount = sorted.reduce((sum, s) => sum + calculateSlotRate(s), 0);

    return {
      startTime,
      endTime,
      durationHours: sorted.length,
      totalAmount
    };
  }, [selectedSlots, timeSlots, calculateSlotRate]);

  const handleShiftDay = (delta: number) => {
    if (!selectedDate) return;
    const today = getLocalDateString(0);
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + delta);
    const next = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    if (next < today) return;
    setSelectedDate(next);
  };

  const dayRate = getEffectiveCourtHourlyRate(selectedDate, selectedCourt, { scheduledPriceChanges });
  const eveningRate = getEffectiveCourtEveningRate(selectedDate, selectedCourt, { scheduledPriceChanges });

  const formattedSelectedDate = useMemo(() => {
    if (!selectedDate) return '';
    const [y, m, d] = selectedDate.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric'
    });
  }, [selectedDate]);

  return (
    <div className="space-y-6">
      {/* Main Booking Container */}
      <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[0_12px_36px_-18px_rgba(13,37,63,0.14)] overflow-hidden">
        {/* Step 1: Court Tabs with spring layoutId indicator */}
        <div className="p-4 sm:p-6 border-b border-[var(--border-hairline)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)] leading-none">
                Reserve a Court
              </h2>
              <p className="text-sm text-[var(--ink-muted)] mt-1.5">
                Pick a court, choose your date, and tap consecutive hours to lock your slot.
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
              <span className="tabular-nums font-medium">Synced {lastRefreshed || 'now'}</span>
              <button
                type="button"
                onClick={() => fetchBookings(false)}
                disabled={loadingBookings}
                className="h-11 sm:h-9 px-3.5 sm:px-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--brand-teal)] hover:bg-[var(--bg-surface)] text-[var(--ink-primary)] font-semibold flex items-center gap-1.5 transition-all duration-200 ease-out cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingBookings ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {/* Animated Court Selector Rail */}
          <div
            role="tablist"
            aria-label="Select pickleball court"
            className={`grid gap-2.5 ${
              courts.length === 1
                ? 'grid-cols-1'
                : courts.length === 2
                ? 'grid-cols-1 sm:grid-cols-2'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {courts.map((court) => {
              const isSelected = selectedCourt?.id === court.id;
              const isMaintenance = court.isActive === 0;
              const cDayRate = getEffectiveCourtHourlyRate(selectedDate, court, { scheduledPriceChanges });
              const cEveRate = getEffectiveCourtEveningRate(selectedDate, court, { scheduledPriceChanges });

              return (
                <button
                  key={court.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => onSelectCourt(court)}
                  className={`relative text-left p-4 rounded-xl border transition-all duration-200 ease-out cursor-pointer overflow-hidden ${
                    isSelected
                      ? 'border-[#0d253f] dark:border-[var(--brand-teal)] text-[#f7f4ec] shadow-[0_10px_24px_-12px_rgba(13,37,63,0.45)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--brand-teal)] hover:bg-[var(--bg-surface)] hover:-translate-y-0.5 hover:shadow-[0_10px_22px_-12px_rgba(13,37,63,0.2)] text-[var(--ink-primary)]'
                  }`}
                >
                  {isSelected && (
                    <motion.div
                      layoutId="active-court-tab"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-0 bg-[#0d253f] dark:bg-[#143752] z-0"
                    />
                  )}

                  <div className="relative z-10 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-display text-xl font-bold uppercase tracking-tight block truncate">
                        {court.name}
                      </span>
                      <span
                        className={`text-xs block mt-0.5 truncate ${
                          isSelected ? 'text-[#b5cedb]' : 'text-[var(--ink-muted)]'
                        }`}
                      >
                        {court.surfaceType || 'Pro Cushion Acrylic'}
                      </span>
                    </div>

                    {isMaintenance ? (
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-500/20 text-amber-300 flex items-center gap-1 flex-shrink-0">
                        <Wrench className="w-3 h-3" />
                        Maintenance
                      </span>
                    ) : (
                      <span
                        className={`text-xs font-bold tabular-nums flex-shrink-0 ${
                          isSelected ? 'text-[var(--brand-gold)]' : 'text-[var(--brand-teal)]'
                        }`}
                      >
                        {siteConfig.defaultCurrency}
                        {cDayRate}
                        {cEveRate && cEveRate !== cDayRate ? ` / ${siteConfig.defaultCurrency}${cEveRate}` : ''}/hr
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Horizontal 14-Day Date Strip */}
        <div className="px-4 sm:px-6 py-4 bg-[var(--bg-canvas)]/70 border-b border-[var(--border-hairline)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-[var(--brand-teal)]" />
              <span className="text-sm font-bold text-[var(--ink-primary)]">
                {formattedSelectedDate || 'Select a date'}
              </span>
              {activePriceChange && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--brand-gold-soft)] text-xs font-semibold text-[#7a5804] dark:text-[var(--brand-gold)]">
                  <Tag className="w-3 h-3" />
                  {activePriceChange.name}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleShiftDay(-1)}
                disabled={selectedDate <= getLocalDateString(0)}
                aria-label="Previous day"
                className="w-11 h-11 sm:w-9 sm:h-9 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] hover:border-[var(--brand-teal)] disabled:opacity-40 flex items-center justify-center text-[var(--ink-primary)] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setSelectedDate(getLocalDateString(0))}
                className="h-11 sm:h-9 px-3.5 sm:px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] hover:border-[var(--brand-teal)] text-xs font-semibold text-[var(--ink-primary)] transition-colors cursor-pointer"
              >
                Today
              </button>

              <button
                type="button"
                onClick={() => handleShiftDay(1)}
                aria-label="Next day"
                className="w-11 h-11 sm:w-9 sm:h-9 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] hover:border-[var(--brand-teal)] flex items-center justify-center text-[var(--ink-primary)] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <div className="relative">
                <input
                  ref={dateInputRef}
                  type="date"
                  min={getLocalDateString(0)}
                  value={selectedDate}
                  onChange={(e) => {
                    if (e.target.value) setSelectedDate(e.target.value);
                  }}
                  aria-label="Choose custom date"
                  className="h-11 sm:h-9 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--ink-primary)] cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Quick-tap 14-day rail */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 custom-scrollbar">
            {upcomingDays.map((day) => {
              const active = selectedDate === day.dateStr;
              return (
                <button
                  key={day.dateStr}
                  type="button"
                  onClick={() => setSelectedDate(day.dateStr)}
                  className={`relative flex-shrink-0 w-[68px] py-2.5 rounded-xl border text-center transition-all duration-200 ease-out cursor-pointer ${
                    active
                      ? 'border-[var(--brand-teal)] text-[#0d253f] shadow-[0_8px_18px_-8px_rgba(230,176,30,0.55)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--brand-teal)] hover:-translate-y-0.5 hover:shadow-xs text-[var(--ink-primary)]'
                  }`}
                >
                  {active && (
                    <motion.div
                      layoutId="active-date-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-[11px] bg-[var(--brand-gold)] z-0"
                    />
                  )}
                  <div className="relative z-10">
                    <span
                      className={`block text-[11px] font-semibold leading-tight ${
                        active ? 'text-[#0d253f]/80' : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {day.weekday}
                    </span>
                    <span className="font-display text-2xl font-extrabold leading-none block mt-0.5 tabular-nums">
                      {day.dayNum}
                    </span>
                    <span
                      className={`block text-[10px] font-medium leading-tight ${
                        active ? 'text-[#0d253f]/80' : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {day.monthShort}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 3: Morning Open Play Pass Banner (when active) */}
        {isOpenPlayActive && !isCurrentCourtInMaintenance && !isAllDayClosure && !isOpenPlayBlockedByClosure && (
          <div className="px-4 sm:px-6 pt-5">
            <div className="p-4 sm:p-5 rounded-xl bg-[var(--brand-teal-soft)] border border-[var(--brand-teal)]/35 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 font-display text-xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)]">
                    <Users className="w-5 h-5 text-[var(--brand-teal)]" />
                    Morning Open Play
                  </span>
                  <span className="text-xs font-bold text-[var(--brand-teal)] tabular-nums">
                    {formatTime12h(openPlaySettings.openPlayStartTime)} to {formatTime12h(openPlaySettings.openPlayEndTime)}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-[var(--ink-secondary)]">
                  Drop-in rotation play across participating courts.{' '}
                  <strong className="text-[var(--ink-primary)] tabular-nums">
                    {siteConfig.defaultCurrency}
                    {effectiveOpenPlayPrice.toLocaleString()}
                  </strong>{' '}
                  per player pass.
                </p>

                {/* Live Capacity Progress */}
                <div className="max-w-sm space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
                    <span className="text-[var(--ink-primary)]">
                      {isOpenPlayFull ? 'Session Full' : `${spotsRemaining} of ${openPlayCapacityLimit} spots open`}
                    </span>
                    <span className="text-[var(--ink-muted)]">{openPlayHeadcount} booked</span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--bg-surface)] overflow-hidden border border-[var(--border-hairline)]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${openPlayFillPercent}%` }}
                      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                      className={`h-full rounded-full ${
                        isOpenPlayFull ? 'bg-rose-500' : 'bg-[var(--brand-teal)]'
                      }`}
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={isOpenPlayFull || isSameDayCutoffActive || isOpenPlayConcludedToday}
                onClick={() =>
                  onProceedToBooking({
                    court: selectedCourt,
                    date: selectedDate,
                    startTime: openPlaySettings.openPlayStartTime,
                    endTime: openPlaySettings.openPlayEndTime,
                    durationHours: 5,
                    totalAmount: effectiveOpenPlayPrice,
                    bookingType: 'OPEN_PLAY',
                    scheduledRuleName: activePriceChange?.name
                  })
                }
                className="h-12 px-5 rounded-xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] disabled:opacity-50 text-[#0d253f] font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer flex-shrink-0"
              >
                <span>
                  {isOpenPlayConcludedToday
                    ? 'Ended Today'
                    : isOpenPlayFull
                    ? 'Sold Out'
                    : `Book Open Play (${siteConfig.defaultCurrency}${effectiveOpenPlayPrice})`}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Step 4: Alerts & Hourly Time Slot Grid */}
        <div className={`p-4 sm:p-6 space-y-4 transition-[padding] duration-200 ${selectionSummary ? 'pb-40 sm:pb-24' : ''}`}>
          {/* Rate Legend */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--ink-secondary)]">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Sun className="w-3.5 h-3.5 text-[var(--brand-gold)]" />
                Daytime: <strong className="text-[var(--ink-primary)]">{siteConfig.defaultCurrency}{dayRate}/hr</strong>
              </span>
              {eveningRate !== null && eveningRate !== dayRate && (
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Moon className="w-3.5 h-3.5 text-[var(--brand-teal)]" />
                  Evening: <strong className="text-[var(--ink-primary)]">{siteConfig.defaultCurrency}{eveningRate}/hr</strong>
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 font-medium text-[var(--ink-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-xs bg-[var(--bg-canvas)] border-2 border-[var(--border-strong)] dark:bg-[#183552] dark:border-[#6290b3]" />
                Available
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-xs bg-[var(--brand-gold)] border border-[#b9870c]" />
                Selected
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-xs bg-rose-100 dark:bg-rose-950 border border-rose-400 dark:border-rose-600" />
                Booked
              </span>
              {openPlaySettings.openPlayEnabled === 1 && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3.5 h-3.5 rounded-xs bg-[var(--brand-teal-soft)] border border-[var(--brand-teal)]/70" />
                  Open Play
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-xs bg-amber-100 dark:bg-amber-950 border border-amber-400 dark:border-amber-600" />
                Closed
              </span>
            </div>
          </div>

          {slotNotice && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[var(--brand-teal-soft)] border border-[var(--brand-teal)]/35 text-[var(--ink-primary)] text-xs font-medium flex items-center justify-between gap-2">
              <span>{slotNotice}</span>
              <button
                type="button"
                onClick={() => setSlotNotice('')}
                className="text-[var(--brand-teal)] font-bold hover:underline cursor-pointer flex-shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {fetchError && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-200 text-xs sm:text-sm flex items-center justify-between gap-3">
              <span>{fetchError}</span>
              <button
                type="button"
                onClick={() => fetchBookings(false)}
                className="font-bold underline cursor-pointer flex-shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {isSameDayCutoffActive && (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300/60 text-amber-950 dark:text-amber-200 text-xs sm:text-sm flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
              <span>
                Same-day online bookings are closed between {formatTime12h(bookingCutoffStartTime)} and{' '}
                {formatTime12h(bookingCutoffEndTime)} (PH time). Pick tomorrow or any upcoming date above.
              </span>
            </div>
          )}

          {hasPartialTimeWindow && !isAllDayClosure && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300/60 text-amber-950 dark:text-amber-200 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <span>
                Some hours on this date are blocked for scheduled maintenance or club events. Remaining open slots can still be booked.
              </span>
            </div>
          )}

          {isCurrentCourtInMaintenance ? (
            <div className="py-12 px-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-center space-y-2">
              <Wrench className="w-7 h-7 text-[var(--brand-teal)] mx-auto" />
              <p className="font-display text-2xl font-bold uppercase text-[var(--ink-primary)]">
                {selectedCourt.name} Under Maintenance
              </p>
              <p className="text-sm text-[var(--ink-muted)] max-w-md mx-auto">
                Select another active court tab above to check available hours.
              </p>
            </div>
          ) : isAllDayClosure ? (
            <div className="py-12 px-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-center space-y-2">
              <AlertTriangle className="w-7 h-7 text-amber-600 mx-auto" />
              <p className="font-display text-2xl font-bold uppercase text-[var(--ink-primary)]">
                {allDayClosureMatch?.name || 'Facility Closed on This Date'}
              </p>
              <p className="text-sm text-[var(--ink-muted)] max-w-md mx-auto">
                {allDayClosureMatch?.reason || closureBannerText || 'Choose another date on the calendar strip above to reserve your court.'}
              </p>
            </div>
          ) : !hasLoadedOnce ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
              {Array.from({ length: 12 }).map((_, i) => (
                <div
                  key={i}
                  className="h-[74px] rounded-xl ds-skeleton"
                />
              ))}
            </div>
          ) : (() => {
            const visibleSlots = timeSlots.filter((slot) => !isSlotInPast(slot));
            if (visibleSlots.length === 0) {
              return (
                <div className="py-10 px-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-center space-y-3">
                  <p className="font-display text-2xl font-bold uppercase text-[var(--ink-primary)] leading-none">
                    All Slots for Today Have Ended
                  </p>
                  <p className="text-sm text-[var(--ink-secondary)] max-w-md mx-auto">
                    Today&apos;s operating hours have passed. Jump to tomorrow to reserve your next session.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedDate(getLocalDateString(1))}
                    className="h-11 px-5 rounded-xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[#0d253f] font-bold text-sm inline-flex items-center gap-1.5 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
                  >
                    <span>View Tomorrow</span>
                    <ChevronRight className="w-4 h-4 stroke-[2.5]" />
                  </button>
                </div>
              );
            }
            return (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
              {visibleSlots.map((slot, idx) => {
                const booked = isSlotBooked(slot);
                const past = isSlotInPast(slot);
                const closed = isSlotClosedByClosures(selectedDate, slot, closureSettings, selectedCourt?.id);
                const inOpenPlay = isOpenPlayActive && isHourInOpenPlayWindow(slot, openPlaySettings);
                const unavailable = booked || past || closed || inOpenPlay || isSameDayCutoffActive;
                const isSelected = selectedSlots.includes(slot);
                const rate = calculateSlotRate(slot);
                const isEvening = Boolean(getSlotPricingRule(selectedCourt, slot));

                let statusLabel = `${siteConfig.defaultCurrency}${rate}`;
                let slotTone: 'selected' | 'booked' | 'openplay' | 'closed' | 'past' | 'available' = 'available';

                if (isSelected) {
                  slotTone = 'selected';
                } else if (past) {
                  statusLabel = 'Passed';
                  slotTone = 'past';
                } else if (booked) {
                  statusLabel = 'Booked';
                  slotTone = 'booked';
                } else if (closed || isSameDayCutoffActive) {
                  statusLabel = isSameDayCutoffActive ? 'Unavailable' : 'Closed';
                  slotTone = 'closed';
                } else if (inOpenPlay) {
                  statusLabel = 'Open Play';
                  slotTone = 'openplay';
                }

                const cardClasses: Record<typeof slotTone, string> = {
                  selected:
                    'bg-[var(--brand-gold)] border-[#b9870c] text-[#0d253f] shadow-[0_8px_20px_-6px_rgba(230,176,30,0.6)] -translate-y-0.5 cursor-pointer',
                  booked:
                    'bg-rose-50/95 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/70 text-rose-950/80 dark:text-rose-200 cursor-not-allowed',
                  openplay:
                    'bg-[var(--brand-teal-soft)]/80 dark:bg-[#123042]/80 border-[var(--brand-teal)]/35 text-[#134250] dark:text-[#cbe9f0] cursor-not-allowed',
                  closed:
                    'bg-amber-50/95 dark:bg-amber-950/35 border-amber-300/80 dark:border-amber-700/60 text-amber-950/80 dark:text-amber-200 cursor-not-allowed',
                  past:
                    'bg-[var(--bg-subtle)]/65 border-transparent text-[var(--ink-muted)] opacity-55 cursor-not-allowed',
                  available:
                    'bg-[var(--bg-canvas)] border-[var(--border-hairline)] hover:border-[var(--brand-teal)] hover:bg-[var(--bg-surface)] hover:-translate-y-0.5 hover:shadow-[0_10px_20px_-10px_rgba(13,37,63,0.22)] text-[var(--ink-primary)] cursor-pointer'
                };

                const labelClasses: Record<typeof slotTone, string> = {
                  selected: 'text-[#0d253f]',
                  booked: 'text-rose-700 dark:text-rose-400',
                  openplay: 'text-[var(--brand-teal)]',
                  closed: 'text-amber-800 dark:text-amber-400',
                  past: 'text-[var(--ink-muted)]',
                  available: 'text-[var(--brand-teal)]'
                };

                return (
                  <motion.button
                    key={slot}
                    type="button"
                    disabled={unavailable}
                    onClick={() => handleSlotClick(slot)}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.16, delay: Math.min(idx * 0.012, 0.16), ease: [0.22, 1, 0.36, 1] }}
                    whileTap={unavailable ? undefined : { scale: 0.96 }}
                    className={`min-h-[72px] p-3 rounded-xl border text-left transition-all duration-200 ease-out flex flex-col justify-between ${cardClasses[slotTone]}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-sm font-bold tabular-nums leading-none ${
                          slotTone === 'past' ? 'line-through' : ''
                        }`}
                      >
                        {formatTime12h(slot)}
                      </span>
                      {slotTone === 'selected' ? (
                        <Check className="w-4 h-4 text-[#0d253f] stroke-[2.5]" />
                      ) : slotTone === 'booked' ? (
                        <Lock className="w-3.5 h-3.5 text-rose-600/80 dark:text-rose-400/80" />
                      ) : slotTone === 'openplay' ? (
                        <Users className="w-3.5 h-3.5 text-[var(--brand-teal)]" />
                      ) : slotTone === 'closed' ? (
                        <Ban className="w-3.5 h-3.5 text-amber-700/80 dark:text-amber-400/80" />
                      ) : slotTone === 'available' && isEvening ? (
                        <Moon className="w-3.5 h-3.5 text-[var(--brand-teal)]" />
                      ) : null}
                    </div>

                    <span className={`text-xs font-semibold tabular-nums mt-2 ${labelClasses[slotTone]}`}>
                      {statusLabel}
                    </span>
                  </motion.button>
                );
              })}
            </div>
            );
          })()}
        </div>
      </div>

      {/* Spring-Animated Sticky Booking Summary Bar */}
      <AnimatePresence>
        {selectionSummary && (
          <motion.div
            initial={{ opacity: 0, y: 36 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 36 }}
            transition={{ type: 'spring', stiffness: 360, damping: 30 }}
            className="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:bottom-5 z-30"
          >
            <div className="p-4 sm:px-6 rounded-2xl bg-[#0d253f] text-[#f7f4ec] border border-[#2a4b6b] shadow-[0_18px_40px_-14px_rgba(8,21,35,0.6)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center justify-between sm:justify-start gap-4">
                <div>
                  <p className="text-xs text-[#9ec0d1] font-medium">
                    {selectedCourt.name} ({selectionSummary.durationHours}{' '}
                    {selectionSummary.durationHours === 1 ? 'hour' : 'hours'})
                  </p>
                  <p className="font-display text-xl sm:text-2xl font-extrabold tracking-tight tabular-nums leading-tight mt-0.5">
                    {formatTime12h(selectionSummary.startTime)} – {formatTime12h(selectionSummary.endTime)}
                  </p>
                </div>

                <div className="h-9 w-px bg-[#264766] hidden sm:block" />

                <div className="text-right sm:text-left">
                  <span className="text-xs text-[#9ec0d1] block">Estimated Total</span>
                  <span className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--brand-gold)] tabular-nums leading-none">
                    {siteConfig.defaultCurrency}
                    {selectionSummary.totalAmount.toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedSlots([])}
                  aria-label="Clear selected slots"
                  className="h-12 px-3.5 rounded-xl bg-[#163656] hover:bg-[#1e466e] text-[#d6e4ec] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span>Clear</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onProceedToBooking({
                      court: selectedCourt,
                      date: selectedDate,
                      startTime: selectionSummary.startTime,
                      endTime: selectionSummary.endTime,
                      durationHours: selectionSummary.durationHours,
                      totalAmount: selectionSummary.totalAmount,
                      bookingType: 'STANDARD',
                      scheduledRuleName: activePriceChange?.name
                    })
                  }
                  className="flex-1 sm:flex-none h-12 px-4 sm:px-6 rounded-xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[#0d253f] font-bold text-sm whitespace-nowrap flex items-center justify-center gap-2 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_12px_24px_-8px_rgba(230,176,30,0.75)] active:translate-y-0 active:scale-[0.98] cursor-pointer"
                >
                  <span className="sm:hidden">Checkout</span>
                  <span className="hidden sm:inline">Continue to Checkout</span>
                  <ChevronRight className="w-4 h-4 stroke-[2.5] flex-shrink-0" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
