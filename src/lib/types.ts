export interface PricingRule {
  id: string;
  startTime: string; // "HH:00", e.g. "15:00"
  endTime: string;   // "HH:00", e.g. "03:00"
  rate: number;      // rate in PHP
  label?: string;    // e.g. "Evening Rate"
}

export interface Court {
  id: string;
  name: string;
  description: string;
  surfaceType: string; // e.g. "Pro Cushion Indoor", "Outdoor Acrylic"
  hourlyRate: number; // in PHP
  pricingRules?: PricingRule[] | string;
  isActive: number; // 1 = active, 0 = inactive
  imageUrl?: string;
  createdAt: string;
}

export function parsePricingRules(rules: any): PricingRule[] {
  if (!rules) return [];
  if (Array.isArray(rules)) return rules;
  if (typeof rules === 'string') {
    try {
      const parsed = JSON.parse(rules);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function getSlotPricingRule(court: Court | null | undefined, slotHourStr: string): PricingRule | null {
  if (!court) return null;
  const rules = parsePricingRules(court.pricingRules);
  if (!rules || rules.length === 0) return null;

  const slotH = parseInt(slotHourStr.split(':')[0], 10);
  if (Number.isNaN(slotH)) return null;

  for (const rule of rules) {
    if (!rule.startTime || !rule.endTime || rule.rate === undefined || rule.rate === null) continue;
    const startH = parseInt(rule.startTime.split(':')[0], 10);
    const endH = parseInt(rule.endTime.split(':')[0], 10);
    if (Number.isNaN(startH) || Number.isNaN(endH)) continue;

    if (startH < endH) {
      if (slotH >= startH && slotH < endH) return rule;
    } else if (startH > endH) {
      if (slotH >= startH || slotH < endH) return rule;
    } else {
      return rule;
    }
  }
  return null;
}

export function getSlotRate(court: Court | null | undefined, slotHourStr: string): number {
  if (!court) return 0;
  const matchedRule = getSlotPricingRule(court, slotHourStr);
  if (matchedRule && matchedRule.rate !== undefined && matchedRule.rate !== null) {
    return Number(matchedRule.rate);
  }
  return Number(court.hourlyRate) || 0;
}

export interface Booking {
  id: string;
  bookingCode: string; // e.g. "PAD-8492"
  courtId: string;
  courtName?: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  bookingDate: string; // YYYY-MM-DD
  startTime: string; // HH:00 (e.g. "08:00")
  endTime: string; // HH:00 (e.g. "10:00")
  durationHours: number;
  totalAmount: number;
  paymentMethod: 'CASH' | 'GCASH';
  paymentStatus: 'UNPAID' | 'PAID' | 'VERIFICATION_PENDING';
  bookingStatus: 'CONFIRMED' | 'PENDING' | 'CANCELLED';
  gcashReference?: string;
  receiptUrl?: string;
  notes?: string;
  bookingType?: 'STANDARD' | 'OPEN_PLAY';
  createdAt: string;
}

export interface SystemSettings {
  id: string;
  gcashQrUrl: string;
  gcashAccountName: string;
  gcashNumber: string;
  courtOpenTime: string; // e.g. "06:00"
  courtCloseTime: string; // e.g. "22:00"
  adminPin: string;
  ownerPin?: string;
  updatedAt: string;
  isBookingDisabled?: number;
  closureReason?: string;
  closureBannerText?: string;
  closureStartDate?: string;
  closureEndDate?: string;
  closureStartTime?: string; // e.g. "05:00"
  closureEndTime?: string;   // e.g. "13:00"
  bookingCutoffEnabled?: number;   // 1 = enabled, 0 = disabled
  bookingCutoffStartTime?: string; // "HH:MM" (24h PH time), e.g. "22:00"
  bookingCutoffEndTime?: string;   // "HH:MM" (24h PH time), e.g. "06:00"
  openPlayEnabled?: number;   // 1 = enabled, 0 = disabled
  openPlayStartTime?: string; // e.g. "05:00"
  openPlayEndTime?: string;   // e.g. "11:00"
  openPlayPrice?: number;     // e.g. 130
  openPlayCapacity?: number;  // e.g. 16
  openPlayCourtIds?: string;  // "all" or JSON array e.g. '["court-1"]'
  openPlayDays?: string;      // JSON array e.g. '["MON","TUE","WED","THU","FRI","SAT","SUN"]'
  noticeBannerEnabled?: number; // 1 = enabled (visible on homepage), 0 = disabled (hidden)
  scheduledPriceChanges?: string; // JSON array of ScheduledPriceChange
  scheduledClosures?: string; // JSON array of ScheduledClosure
  heroImageUrl?: string;
  experienceTitle?: string;
  experienceDescription?: string;
  experienceImages?: string; // JSON array of up to 3 image URLs
}

export const DEFAULT_EXPERIENCE_TITLE = 'Experience the Kitchen.';
export const DEFAULT_EXPERIENCE_DESCRIPTION =
  'Built for fast rallies, morning open-play rotations, and weekend club matches. Enjoy pro-cushioned acrylic courts, anti-glare lighting, and a courtside pro shop stocked with paddles, balls, and cold drinks.';

export function parseExperienceImages(data?: unknown): string[] {
  if (!data) return [];
  if (Array.isArray(data)) return data.map((v) => String(v || ''));
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data);
      return Array.isArray(parsed) ? parsed.map((v) => String(v || '')) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export interface ScheduledClosure {
  id: string;
  name: string;        // e.g. "Christmas Break", "Private Tournament", "Late-Night Closure"
  startDate?: string;  // "YYYY-MM-DD" (omit for Every Day recurring hours)
  endDate?: string;    // "YYYY-MM-DD" (optional; single-day if omitted)
  startTime?: string;  // "HH:00" (omit for All-Day)
  endTime?: string;    // "HH:00" (omit for All-Day)
  courtIds?: string[]; // empty/undefined or ['all'] = All Courts; otherwise specific court IDs
  reason?: string;     // optional custom notice for clients
  isActive?: number;   // 1 = active (default), 0 = paused
  createdAt: string;
}

export interface ScheduledPriceChange {
  id: string;
  name: string;              // e.g. "December Rate Adjustment"
  startDate: string;         // "YYYY-MM-DD"
  endDate?: string;          // "YYYY-MM-DD" (optional: if omitted, applies indefinitely from startDate)
  isActive?: number;         // Optional for backwards compatibility (1 = active, 0 = inactive)
  courtHourlyRate?: number;  // Morning / Daytime court hourly rate in PHP
  courtEveningRate?: number; // Evening court hourly rate in PHP
  openPlayPrice?: number;    // Unli morning play price in PHP
  createdAt: string;
}

export function parseScheduledPriceChanges(data: any): ScheduledPriceChange[] {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function getActiveScheduledPriceChange(
  dateStr: string,
  rules?: ScheduledPriceChange[] | string
): ScheduledPriceChange | null {
  if (!dateStr) return null;
  const list = parseScheduledPriceChanges(rules);
  const matched = list.filter((rule) => {
    if (rule.isActive !== undefined && Number(rule.isActive) === 0) return false;
    if (!rule.startDate) return false;
    const start = rule.startDate;
    const end = rule.endDate || '9999-12-31';
    return dateStr >= start && dateStr <= end;
  });

  if (matched.length === 0) return null;
  if (matched.length === 1) return matched[0];

  // When rules overlap, sort by date span (narrower specific range first), then newest
  return matched.sort((a, b) => {
    const endA = a.endDate || '9999-12-31';
    const endB = b.endDate || '9999-12-31';
    const spanA = new Date(endA).getTime() - new Date(a.startDate).getTime();
    const spanB = new Date(endB).getTime() - new Date(b.startDate).getTime();
    if (spanA !== spanB) return spanA - spanB;
    return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
  })[0];
}

export function getEffectiveOpenPlayPrice(
  dateStr: string,
  settings: Partial<SystemSettings> | null | undefined
): number {
  const basePrice = Number(settings?.openPlayPrice !== undefined && settings?.openPlayPrice !== null ? settings.openPlayPrice : 130);
  if (!dateStr || !settings?.scheduledPriceChanges) return basePrice;
  const matched = getActiveScheduledPriceChange(dateStr, settings.scheduledPriceChanges);
  if (matched && matched.openPlayPrice !== undefined && matched.openPlayPrice !== null && matched.openPlayPrice > 0) {
    return Number(matched.openPlayPrice);
  }
  return basePrice;
}

export function getEffectiveCourtHourlyRate(
  dateStr: string,
  court: Court | null | undefined,
  settings?: Partial<SystemSettings> | null | undefined
): number {
  if (!court) return 0;
  const baseRate = Number(court.hourlyRate) || 0;
  if (!dateStr || !settings?.scheduledPriceChanges) return baseRate;
  const matched = getActiveScheduledPriceChange(dateStr, settings.scheduledPriceChanges);
  if (matched && matched.courtHourlyRate !== undefined && matched.courtHourlyRate !== null && matched.courtHourlyRate > 0) {
    return Number(matched.courtHourlyRate);
  }
  return baseRate;
}

export function getEffectiveCourtEveningRate(
  dateStr: string,
  court: Court | null | undefined,
  settings?: Partial<SystemSettings> | null | undefined
): number | null {
  if (!court) return null;
  const rules = parsePricingRules(court.pricingRules);
  const baseEveningRate = rules.length > 0 && rules[0].rate !== undefined ? Number(rules[0].rate) : null;
  if (!dateStr || !settings?.scheduledPriceChanges) return baseEveningRate;
  const matched = getActiveScheduledPriceChange(dateStr, settings.scheduledPriceChanges);
  if (matched && matched.courtEveningRate !== undefined && matched.courtEveningRate !== null && matched.courtEveningRate > 0) {
    return Number(matched.courtEveningRate);
  }
  return baseEveningRate;
}

export function getEffectiveSlotRate(
  court: Court | null | undefined,
  slotHourStr: string,
  dateStr?: string,
  settings?: Partial<SystemSettings> | null | undefined
): number {
  if (!court) return 0;
  if (dateStr && settings?.scheduledPriceChanges) {
    const matched = getActiveScheduledPriceChange(dateStr, settings.scheduledPriceChanges);
    if (matched) {
      const matchedRule = getSlotPricingRule(court, slotHourStr);
      // Evening slot: check court evening override
      if (matchedRule) {
        if (matched.courtEveningRate !== undefined && matched.courtEveningRate !== null && matched.courtEveningRate > 0) {
          return Number(matched.courtEveningRate);
        }
        return Number(matchedRule.rate);
      }
      // Daytime slot: check court daytime override
      if (matched.courtHourlyRate !== undefined && matched.courtHourlyRate !== null && matched.courtHourlyRate > 0) {
        return Number(matched.courtHourlyRate);
      }
    }
  }
  return getSlotRate(court, slotHourStr);
}

export function parseOpenPlayCourtIds(courtIds?: string): string[] {
  if (!courtIds || courtIds === 'all') return ['all'];
  try {
    const parsed = JSON.parse(courtIds);
    return Array.isArray(parsed) ? parsed : ['all'];
  } catch {
    return ['all'];
  }
}

export function parseOpenPlayDays(days?: string): string[] {
  const defaultDays = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
  if (!days) return defaultDays;
  try {
    const parsed = JSON.parse(days);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : defaultDays;
  } catch {
    return defaultDays;
  }
}

export function isOpenPlayActiveOnDate(dateStr: string, settings?: Partial<SystemSettings> | null): boolean {
  if (!settings) return false;
  if (settings.openPlayEnabled === 0) return false;
  if (!dateStr) return false;

  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return false;
  const dateObj = new Date(y, m - 1, d);
  const dayIndex = dateObj.getDay(); // 0 = SUN, 1 = MON, ...
  const dayCodes = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const currentDayCode = dayCodes[dayIndex];

  const allowedDays = parseOpenPlayDays(settings.openPlayDays);
  return allowedDays.includes(currentDayCode);
}

export function isCourtParticipatingInOpenPlay(courtId: string, settings?: Partial<SystemSettings> | null): boolean {
  if (!settings || settings.openPlayEnabled === 0) return false;
  const courtIds = parseOpenPlayCourtIds(settings.openPlayCourtIds);
  if (courtIds.includes('all')) return true;
  return courtIds.includes(courtId);
}

export function isHourInOpenPlayWindow(slotHourStr: string, settings?: Partial<SystemSettings> | null): boolean {
  if (!settings || settings.openPlayEnabled === 0) return false;
  const startTime = settings.openPlayStartTime || '05:00';
  const endTime = settings.openPlayEndTime || '11:00';

  const slotH = parseInt(slotHourStr.split(':')[0], 10);
  const startH = parseInt(startTime.split(':')[0], 10);
  const endH = parseInt(endTime.split(':')[0], 10);
  if (Number.isNaN(slotH) || Number.isNaN(startH) || Number.isNaN(endH)) return false;

  if (startH < endH) {
    return slotH >= startH && slotH < endH;
  } else {
    // Crosses midnight if ever configured that way
    return slotH >= startH || slotH < endH;
  }
}

export function isHourInClosureRange(
  slotHourStr: string,
  closureStartTime?: string,
  closureEndTime?: string
): boolean {
  if (!closureStartTime || !closureEndTime) return true; // entire day closed if not set
  if (closureStartTime === closureEndTime) return true;

  const slotH = parseInt(slotHourStr.split(':')[0], 10);
  const startH = parseInt(closureStartTime.split(':')[0], 10);
  const endH = parseInt(closureEndTime.split(':')[0], 10);
  if (Number.isNaN(slotH) || Number.isNaN(startH) || Number.isNaN(endH)) return true;

  if (startH < endH) {
    return slotH >= startH && slotH < endH;
  } else {
    // Crosses midnight, e.g. 22:00 to 05:00
    return slotH >= startH || slotH < endH;
  }
}

export function getHourlySlotsInRange(startTime: string, endTime: string): string[] {
  const startH = parseInt((startTime || '').split(':')[0], 10);
  let endH = parseInt((endTime || '').split(':')[0], 10);
  if (endTime === '24:00') endH = 24;
  if (Number.isNaN(startH) || Number.isNaN(endH)) return [];

  const slots: string[] = [];
  if (startH < endH) {
    for (let h = startH; h < endH; h++) {
      slots.push(`${String(h).padStart(2, '0')}:00`);
    }
  } else if (startH > endH) {
    for (let h = startH; h < 24; h++) {
      slots.push(`${String(h).padStart(2, '0')}:00`);
    }
    for (let h = 0; h < endH; h++) {
      slots.push(`${String(h).padStart(2, '0')}:00`);
    }
  } else {
    slots.push(`${String(startH).padStart(2, '0')}:00`);
  }
  return slots;
}

export function doesTimeRangeOverlapClosure(
  startTime: string,
  endTime: string,
  closureStartTime?: string,
  closureEndTime?: string
): boolean {
  if (!closureStartTime || !closureEndTime || closureStartTime === closureEndTime) {
    return true; // entire day closed if no partial time window
  }
  const slots = getHourlySlotsInRange(startTime, endTime);
  if (slots.length === 0) return isHourInClosureRange(startTime, closureStartTime, closureEndTime);
  return slots.some((slot) => isHourInClosureRange(slot, closureStartTime, closureEndTime));
}

export function hasPartialClosureTimeWindow(settings?: Partial<SystemSettings> | null): boolean {
  if (!settings) return false;
  return Boolean(
    settings.closureStartTime &&
    settings.closureEndTime &&
    settings.closureStartTime !== settings.closureEndTime
  );
}

export function isClosureActiveOnDate(
  dateStr: string,
  settings?: Partial<SystemSettings> | null
): boolean {
  if (!settings) return false;
  if (Number(settings.isBookingDisabled) === 1) return true;

  const hasDates = Boolean(settings.closureStartDate);
  if (hasDates) {
    if (settings.closureStartDate && settings.closureEndDate) {
      return Boolean(dateStr && dateStr >= settings.closureStartDate && dateStr <= settings.closureEndDate);
    }
    return Boolean(dateStr && dateStr === settings.closureStartDate);
  }

  // No specific dates configured: a partial time window applies daily
  return hasPartialClosureTimeWindow(settings);
}

export function parseScheduledClosures(data: unknown): ScheduledClosure[] {
  if (!data) return [];
  if (Array.isArray(data)) return data as ScheduledClosure[];
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data);
      return Array.isArray(parsed) ? (parsed as ScheduledClosure[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function isClosurePartialWindow(closure: Pick<ScheduledClosure, 'startTime' | 'endTime'>): boolean {
  return Boolean(closure.startTime && closure.endTime && closure.startTime !== closure.endTime);
}

export function getEffectiveScheduledClosures(settings?: Partial<SystemSettings> | null): ScheduledClosure[] {
  if (!settings) return [];
  const parsed = parseScheduledClosures(settings.scheduledClosures);
  if (parsed.length > 0) return parsed;

  // Backward-compatible fallback for legacy single-slot closure columns
  const hasLegacyDate = Boolean(settings.closureStartDate);
  const hasLegacyWindow = hasPartialClosureTimeWindow(settings);
  if (hasLegacyDate || hasLegacyWindow) {
    return [
      {
        id: 'legacy-closure',
        name: hasLegacyDate ? 'Scheduled Closure' : 'Daily Closed Hours',
        startDate: settings.closureStartDate || '',
        endDate: settings.closureEndDate || '',
        startTime: settings.closureStartTime || '',
        endTime: settings.closureEndTime || '',
        reason: settings.closureBannerText || settings.closureReason || '',
        isActive: 1,
        createdAt: settings.updatedAt || ''
      }
    ];
  }

  return [];
}

export function isScheduledClosureActiveOnDate(dateStr: string, closure: ScheduledClosure): boolean {
  if (closure.isActive !== undefined && Number(closure.isActive) === 0) return false;

  const hasStartDate = Boolean(closure.startDate);
  if (hasStartDate) {
    if (!dateStr) return false;
    if (closure.endDate) {
      return dateStr >= closure.startDate! && dateStr <= closure.endDate;
    }
    return dateStr === closure.startDate;
  }

  // Daily recurring schedule (no date specified) must have a valid time window
  return isClosurePartialWindow(closure);
}

export function doesClosureApplyToCourt(
  closure: Pick<ScheduledClosure, 'courtIds'>,
  courtId?: string
): boolean {
  if (!closure.courtIds || closure.courtIds.length === 0 || closure.courtIds.includes('all')) {
    return true;
  }
  if (!courtId) return true;
  return closure.courtIds.includes(courtId);
}

export function getActiveClosuresForDate(
  dateStr: string,
  settings?: Partial<SystemSettings> | null,
  courtId?: string
): ScheduledClosure[] {
  if (!settings) return [];
  const list = getEffectiveScheduledClosures(settings);
  return list.filter((c) => isScheduledClosureActiveOnDate(dateStr, c) && doesClosureApplyToCourt(c, courtId));
}

export function isDateAllDayClosed(
  dateStr: string,
  settings?: Partial<SystemSettings> | null,
  courtId?: string
): boolean {
  if (!settings) return false;
  if (Number(settings.isBookingDisabled) === 1 && !hasPartialClosureTimeWindow(settings)) {
    return true;
  }
  const activeForDate = getActiveClosuresForDate(dateStr, settings, courtId);
  return activeForDate.some((c) => !isClosurePartialWindow(c));
}

export function isSlotClosedByClosures(
  dateStr: string,
  slotHourStr: string,
  settings?: Partial<SystemSettings> | null,
  courtId?: string
): boolean {
  if (!settings) return false;
  if (Number(settings.isBookingDisabled) === 1) {
    if (!hasPartialClosureTimeWindow(settings)) return true;
    if (isHourInClosureRange(slotHourStr, settings.closureStartTime, settings.closureEndTime)) return true;
  }
  const activeForDate = getActiveClosuresForDate(dateStr, settings, courtId);
  for (const c of activeForDate) {
    if (!isClosurePartialWindow(c)) return true;
    if (isHourInClosureRange(slotHourStr, c.startTime, c.endTime)) return true;
  }
  return false;
}

export function getOverlappingClosureForRange(
  dateStr: string,
  startTime: string,
  endTime: string,
  settings?: Partial<SystemSettings> | null,
  courtId?: string
): ScheduledClosure | null {
  if (!settings) return null;

  if (Number(settings.isBookingDisabled) === 1) {
    const overlapsGlobal =
      !hasPartialClosureTimeWindow(settings) ||
      doesTimeRangeOverlapClosure(startTime, endTime, settings.closureStartTime, settings.closureEndTime);
    if (overlapsGlobal) {
      return {
        id: 'global-disable',
        name: 'Facility Closed',
        startTime: settings.closureStartTime || '',
        endTime: settings.closureEndTime || '',
        reason: settings.closureBannerText || settings.closureReason || '',
        isActive: 1,
        createdAt: ''
      };
    }
  }

  const activeForDate = getActiveClosuresForDate(dateStr, settings, courtId);
  for (const c of activeForDate) {
    if (!isClosurePartialWindow(c)) return c;
    if (doesTimeRangeOverlapClosure(startTime, endTime, c.startTime, c.endTime)) {
      return c;
    }
  }

  return null;
}

export interface PhilippineNow {
  dateStr: string;      // YYYY-MM-DD in Asia/Manila (UTC+8)
  hours: number;        // 0..23
  minutes: number;      // 0..59
  totalMinutes: number; // 0..1439
}

export function getPhilippineNow(now: Date = new Date()): PhilippineNow {
  const phTime = new Date(now.getTime() + (8 * 60 + now.getTimezoneOffset()) * 60000);
  const year = phTime.getFullYear();
  const month = String(phTime.getMonth() + 1).padStart(2, '0');
  const day = String(phTime.getDate()).padStart(2, '0');
  const hours = phTime.getHours();
  const minutes = phTime.getMinutes();

  return {
    dateStr: `${year}-${month}-${day}`,
    hours,
    minutes,
    totalMinutes: hours * 60 + minutes
  };
}

export function parseTimeToMinutes(timeStr?: string): number | null {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const trimmed = timeStr.trim();
  const match = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (!match) return null;

  const h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  if (Number.isNaN(h) || Number.isNaN(m) || m < 0 || m > 59) return null;
  if (h === 24 && m === 0) return 1440;
  if (h < 0 || h > 23) return null;

  return h * 60 + m;
}

export function formatTime12h(timeStr?: string): string {
  if (!timeStr) return '';
  const mins = parseTimeToMinutes(timeStr);
  if (mins === null) return timeStr;

  const normalized = mins === 1440 ? 0 : mins;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  const ampm = h >= 12 ? 'PM' : 'AM';
  const displayHour = h % 12 === 0 ? 12 : h % 12;
  return `${displayHour}:${String(m).padStart(2, '0')} ${ampm}`;
}

export function isCurrentTimeInBookingCutoff(
  settings?: Partial<SystemSettings> | null,
  now: Date = new Date()
): boolean {
  if (!settings || Number(settings.bookingCutoffEnabled) !== 1) return false;

  const startMins = parseTimeToMinutes(settings.bookingCutoffStartTime);
  const endMins = parseTimeToMinutes(settings.bookingCutoffEndTime);
  if (startMins === null || endMins === null || startMins === endMins) return false;

  const { totalMinutes } = getPhilippineNow(now);

  if (startMins < endMins) {
    return totalMinutes >= startMins && totalMinutes < endMins;
  }
  // Overnight window crossing midnight, e.g. 22:00 to 06:00
  return totalMinutes >= startMins || totalMinutes < endMins;
}

export function isSameDayBookingBlockedByCutoff(
  bookingDate: string,
  settings?: Partial<SystemSettings> | null,
  now: Date = new Date()
): boolean {
  if (!bookingDate) return false;
  const { dateStr } = getPhilippineNow(now);
  if (bookingDate !== dateStr) return false;
  return isCurrentTimeInBookingCutoff(settings, now);
}

export interface Product {
  id: string;
  name: string;
  category: 'DRINKS' | 'BALLS_GEAR' | 'RENTALS' | 'SNACKS' | 'OTHER' | (string & {});
  price: number; // Retail selling price PHP
  costPrice?: number; // Cost PHP
  stock: number;
  lowStockThreshold: number;
  imageUrl?: string;
  isActive: number;
  createdAt: string;
}

export interface PosOrderItem {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
}

export interface PosOrder {
  id: string;
  orderNumber: string; // e.g. "POS-1042"
  totalAmount: number;
  paymentMethod: 'CASH' | 'GCASH';
  cashTendered?: number;
  changeGiven?: number;
  gcashReference?: string;
  bookingId?: string;
  notes?: string;
  createdAt: string;
  items?: PosOrderItem[];
}

export interface NoticeBannerParams {
  noticeBannerEnabled?: boolean | number;
  isBookingDisabled: boolean;
  closureBannerText?: string;
  closureStartDate?: string;
  closureEndDate?: string;
  closureStartTime?: string;
  closureEndTime?: string;
  todayStr?: string;
  inactiveCourtNames?: string[];
  activeCourtCount?: number;
}

export function computeNoticeBannerText({
  noticeBannerEnabled,
  isBookingDisabled,
  closureBannerText = '',
  closureStartDate = '',
  closureEndDate = '',
  closureStartTime = '',
  closureEndTime = '',
  todayStr = '',
  inactiveCourtNames = [],
  activeCourtCount = 0
}: NoticeBannerParams): string {
  if (noticeBannerEnabled !== undefined && !noticeBannerEnabled) {
    return '';
  }

  const customBanner = (closureBannerText || '').trim();
  const hasPartialTimeWindow = Boolean(closureStartTime && closureEndTime && closureStartTime !== closureEndTime);
  
  const isScheduledClosedToday = Boolean(
    todayStr && (
      (closureStartDate && closureEndDate && todayStr >= closureStartDate && todayStr <= closureEndDate) ||
      (closureStartDate && !closureEndDate && todayStr === closureStartDate)
    )
  );

  const isFacilityClosed = isBookingDisabled || isScheduledClosedToday;

  if (isFacilityClosed) {
    if (customBanner) return customBanner;
    if (hasPartialTimeWindow) {
      return `Notice: Closed from ${closureStartTime} to ${closureEndTime} for reservations today. Remaining hours are open for booking!`;
    }
    return 'Notice: The facility is temporarily closed for vacation or maintenance. Online bookings will resume shortly!';
  }

  if (closureStartDate && closureEndDate && todayStr && todayStr < closureStartDate) {
    if (customBanner) return `Upcoming Notice: ${customBanner}`;
    return `Upcoming Notice: The facility will be closed ${hasPartialTimeWindow ? `(${closureStartTime} to ${closureEndTime}) ` : ''}from ${closureStartDate} to ${closureEndDate}. Advance bookings outside these dates remain available.`;
  }

  // If admin provided custom banner text, always display it
  if (customBanner) {
    return customBanner;
  }

  // If a time window closure is configured without specific dates, it's a daily time window
  if (hasPartialTimeWindow) {
    return `Notice: Closed from ${closureStartTime} to ${closureEndTime}. Remaining hours are open for booking!`;
  }

  if (inactiveCourtNames.length > 0 && activeCourtCount > 0) {
    return `Court Notice: ${inactiveCourtNames.join(', ')} is currently closed for maintenance. Remaining courts are available and accepting bookings!`;
  }

  return '';
}

