'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
  Court,
  Booking,
  SystemSettings,
  Product,
  PosOrder,
  PricingRule,
  parsePricingRules,
  computeNoticeBannerText,
  ScheduledPriceChange,
  parseScheduledPriceChanges,
  ScheduledClosure,
  parseScheduledClosures,
  getEffectiveScheduledClosures,
  isScheduledClosureActiveOnDate,
  isClosurePartialWindow,
  getEffectiveSlotRate,
  getEffectiveOpenPlayPrice,
  getEffectiveCourtHourlyRate,
  isCurrentTimeInBookingCutoff,
  formatTime12h,
  parseTimeToMinutes,
  DEFAULT_EXPERIENCE_TITLE,
  DEFAULT_EXPERIENCE_DESCRIPTION,
  parseExperienceImages
} from '@/lib/types';
import { siteConfig } from '@/lib/config';

const HOUR_OPTIONS = [
  { value: '06:00', label: '6:00 AM' },
  { value: '07:00', label: '7:00 AM' },
  { value: '08:00', label: '8:00 AM' },
  { value: '09:00', label: '9:00 AM' },
  { value: '10:00', label: '10:00 AM' },
  { value: '11:00', label: '11:00 AM' },
  { value: '12:00', label: '12:00 PM (Noon)' },
  { value: '13:00', label: '1:00 PM' },
  { value: '14:00', label: '2:00 PM' },
  { value: '15:00', label: '3:00 PM' },
  { value: '16:00', label: '4:00 PM' },
  { value: '17:00', label: '5:00 PM' },
  { value: '18:00', label: '6:00 PM' },
  { value: '19:00', label: '7:00 PM' },
  { value: '20:00', label: '8:00 PM' },
  { value: '21:00', label: '9:00 PM' },
  { value: '22:00', label: '10:00 PM' },
  { value: '23:00', label: '11:00 PM' },
  { value: '00:00', label: '12:00 AM (Midnight)' },
  { value: '01:00', label: '1:00 AM' },
  { value: '02:00', label: '2:00 AM' },
  { value: '03:00', label: '3:00 AM' },
  { value: '04:00', label: '4:00 AM' },
  { value: '05:00', label: '5:00 AM' },
];

const BOOKING_TIME_OPTIONS = [
  { value: '05:00', label: '5:00 AM' },
  { value: '06:00', label: '6:00 AM' },
  { value: '07:00', label: '7:00 AM' },
  { value: '08:00', label: '8:00 AM' },
  { value: '09:00', label: '9:00 AM' },
  { value: '10:00', label: '10:00 AM' },
  { value: '11:00', label: '11:00 AM' },
  { value: '12:00', label: '12:00 PM (Noon)' },
  { value: '13:00', label: '1:00 PM' },
  { value: '14:00', label: '2:00 PM' },
  { value: '15:00', label: '3:00 PM' },
  { value: '16:00', label: '4:00 PM' },
  { value: '17:00', label: '5:00 PM' },
  { value: '18:00', label: '6:00 PM' },
  { value: '19:00', label: '7:00 PM' },
  { value: '20:00', label: '8:00 PM' },
  { value: '21:00', label: '9:00 PM' },
  { value: '22:00', label: '10:00 PM' },
  { value: '23:00', label: '11:00 PM' },
  { value: '00:00', label: '12:00 AM (Midnight)' },
  { value: '01:00', label: '1:00 AM' },
  { value: '02:00', label: '2:00 AM' },
  { value: '03:00', label: '3:00 AM' },
  { value: '04:00', label: '4:00 AM' },
];
import {
  ShieldCheck,
  Calendar,
  Layers,
  Settings,
  LogOut,
  Plus,
  Trash2,
  CheckCircle,
  XCircle,
  AlertCircle,
  QrCode,
  Upload,
  Copy,
  Check,
  Eye,
  RefreshCw,
  Search,
  Filter,
  DollarSign,
  TrendingUp,
  Clock,
  MapPin,
  X,
  Edit2,
  Sun,
  Moon,
  Bell,
  Volume2,
  VolumeX,
  FileCheck,
  Receipt,
  ExternalLink,
  ZoomIn,
  Info,
  ShoppingBag,
  BarChart3,
  Minus,
  ShoppingCart,
  Package,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  ArrowLeftRight,
  CalendarRange,
  CalendarDays,
  List,
  Users,
  Printer,
  Download,
  Wrench,
  AlertTriangle,
  Sparkles,
  Lock,
  KeyRound,
  EyeOff,
  Banknote,
  Wallet,
  LayoutDashboard,
  SlidersHorizontal,
  Image as ImageIcon
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

export default function AdminPage() {
  const { theme, toggleTheme } = useTheme();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [pinInput, setPinInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Active Tab: 'dashboard' | 'bookings' | 'proofs' | 'store' | 'settings'
  const [activeTab, setActiveTab] = useState<'dashboard' | 'bookings' | 'proofs' | 'store' | 'settings'>('dashboard');

  // Data states
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [courts, setCourts] = useState<Court[]>([]);
  const [settings, setSettings] = useState<SystemSettings | null>(null);

  // Filter states for bookings
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourtFilter, setSelectedCourtFilter] = useState('ALL');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('ALL');
  const [selectedDateFilter, setSelectedDateFilter] = useState('');
  const [bookingTypeFilter, setBookingTypeFilter] = useState<'ALL' | 'STANDARD' | 'OPEN_PLAY'>('ALL');
  const [selectedPaymentMethodFilter, setSelectedPaymentMethodFilter] = useState<'ALL' | 'CASH' | 'GCASH'>('ALL');
  const [rosterDate, setRosterDate] = useState<string>('');

  // Modals
  const [isAddCourtOpen, setIsAddCourtOpen] = useState(false);
  const [newCourtName, setNewCourtName] = useState('');
  const [newCourtRate, setNewCourtRate] = useState('400');
  const [newCourtSurface, setNewCourtSurface] = useState('Pro Cushion Indoor');
  const [newCourtDesc, setNewCourtDesc] = useState('');
  const [newCourtPricingRules, setNewCourtPricingRules] = useState<PricingRule[]>([]);
  const [courtSubmitting, setCourtSubmitting] = useState(false);

  // Edit Court Modal
  const [editingCourt, setEditingCourt] = useState<Court | null>(null);
  const [editCourtName, setEditCourtName] = useState('');
  const [editCourtRate, setEditCourtRate] = useState('');
  const [editCourtSurface, setEditCourtSurface] = useState('');
  const [editCourtDesc, setEditCourtDesc] = useState('');
  const [editCourtPricingRules, setEditCourtPricingRules] = useState<PricingRule[]>([]);
  const [editCourtSubmitting, setEditCourtSubmitting] = useState(false);

  // View Receipt Modal
  const [viewReceiptUrl, setViewReceiptUrl] = useState<string | null>(null);
  const [viewReceiptError, setViewReceiptError] = useState(false);

  // Dedicated Payment Proof Verification Center states
  const [proofFilter, setProofFilter] = useState<'ALL' | 'PENDING' | 'PAID' | 'CANCELLED'>('PENDING');
  const [bookingsViewMode, setBookingsViewMode] = useState<'timeline' | 'list'>('list');
  const [timelineDate, setTimelineDate] = useState<string>('');
  const [showEarlierTimelineHours, setShowEarlierTimelineHours] = useState<boolean>(false);

  // Scroll-immune horizontal gliding folder-tab refs & geometry (ResizeObserver keeps it pixel-locked when badges/fonts load)
  const desktopNavRef = useRef<HTMLElement | null>(null);
  const mobileNavRef = useRef<HTMLElement | null>(null);
  const desktopTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const mobileTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [desktopTabRect, setDesktopTabRect] = useState<{ left: number; width: number; animate: boolean } | null>(null);
  const [mobileTabRect, setMobileTabRect] = useState<{ left: number; width: number; animate: boolean } | null>(null);
  const prevMeasuredTabRef = useRef<string>(activeTab);

  useEffect(() => {
    if (!isAuthenticated) return;
    const isTabSwitch = prevMeasuredTabRef.current !== activeTab;
    prevMeasuredTabRef.current = activeTab;

    const measureTabs = (shouldAnimate: boolean) => {
      const dEl = desktopTabRefs.current[activeTab];
      if (dEl && dEl.offsetWidth > 0) {
        setDesktopTabRect((prev) =>
          prev && prev.left === dEl.offsetLeft && prev.width === dEl.offsetWidth
            ? prev
            : { left: dEl.offsetLeft, width: dEl.offsetWidth, animate: shouldAnimate && prev !== null }
        );
      }
      const mEl = mobileTabRefs.current[activeTab];
      if (mEl && mEl.offsetWidth > 0) {
        setMobileTabRect((prev) =>
          prev && prev.left === mEl.offsetLeft && prev.width === mEl.offsetWidth
            ? prev
            : { left: mEl.offsetLeft, width: mEl.offsetWidth, animate: shouldAnimate && prev !== null }
        );
      }
    };

    measureTabs(isTabSwitch);
    const raf = requestAnimationFrame(() => measureTabs(isTabSwitch));
    const snapMeasure = () => measureTabs(false);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(snapMeasure);
      if (desktopNavRef.current) ro.observe(desktopNavRef.current);
      if (mobileNavRef.current) ro.observe(mobileNavRef.current);
      Object.values(desktopTabRefs.current).forEach((el) => el && ro?.observe(el));
      Object.values(mobileTabRefs.current).forEach((el) => el && ro?.observe(el));
    }

    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready.then(snapMeasure).catch(() => {});
    }
    window.addEventListener('resize', snapMeasure);

    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener('resize', snapMeasure);
    };
  }, [activeTab, isAuthenticated, bookings.length]);
  const [verifyingBooking, setVerifyingBooking] = useState<Booking | null>(null);
  const [proofActionLoading, setProofActionLoading] = useState(false);
  const [proofNotes, setProofNotes] = useState('');
  const [copiedRef, setCopiedRef] = useState(false);
  const [failedReceipts, setFailedReceipts] = useState<Record<string, boolean>>({});
  const [uploadingReplacementProof, setUploadingReplacementProof] = useState<boolean>(false);
  const [uploadReplacementSuccess, setUploadReplacementSuccess] = useState<boolean>(false);

  // Payment Mode Switch Modal State
  const [paymentModeModal, setPaymentModeModal] = useState<{
    bookingId: string;
    bookingCode: string;
    clientName: string;
    totalAmount: number;
    currentMethod: 'CASH' | 'GCASH';
    targetMethod: 'CASH' | 'GCASH';
    currentStatus: string;
    currentRef?: string;
  } | null>(null);
  const [paymentModeRefInput, setPaymentModeRefInput] = useState('');
  const [paymentModeMarkPaid, setPaymentModeMarkPaid] = useState(false);
  const [paymentModeSubmitting, setPaymentModeSubmitting] = useState(false);

  // Store, POS & Inventory states
  const [products, setProducts] = useState<Product[]>([]);
  const [posOrders, setPosOrders] = useState<PosOrder[]>([]);
  const [storeSubTab, setStoreSubTab] = useState<'pos' | 'inventory' | 'history'>('pos');
  const [posCategoryFilter, setPosCategoryFilter] = useState<string>('ALL');
  const [posSearchQuery, setPosSearchQuery] = useState('');

  // POS History filtering, searching & pagination states
  const [posHistoryTimeFilter, setPosHistoryTimeFilter] = useState<'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH' | 'ALL' | 'CUSTOM'>('TODAY');
  const [posHistoryStartDate, setPosHistoryStartDate] = useState<string>('');
  const [posHistoryEndDate, setPosHistoryEndDate] = useState<string>('');
  const [posHistorySearch, setPosHistorySearch] = useState<string>('');
  const [posHistoryPaymentFilter, setPosHistoryPaymentFilter] = useState<'ALL' | 'CASH' | 'GCASH'>('ALL');
  const [posOrderReceiptModal, setPosOrderReceiptModal] = useState<PosOrder | null>(null);
  const [posServerHasMore, setPosServerHasMore] = useState<boolean>(false);
  const [posHistoryLoading, setPosHistoryLoading] = useState<boolean>(false);

  // Inventory filter & search states
  const [inventoryCategoryFilter, setInventoryCategoryFilter] = useState<string>('ALL');
  const [inventorySearchQuery, setInventorySearchQuery] = useState<string>('');
  const [customCategoryMode, setCustomCategoryMode] = useState<boolean>(false);
  const [prodFormCustomCategory, setProdFormCustomCategory] = useState<string>('');

  // POS Order Void Modal states (Protected by Owner Password)
  const [voidOrderModal, setVoidOrderModal] = useState<PosOrder | null>(null);
  const [voidPin, setVoidPin] = useState<string>('');
  const [voidError, setVoidError] = useState<string>('');
  const [voidLoading, setVoidLoading] = useState<boolean>(false);
  const [showVoidPin, setShowVoidPin] = useState<boolean>(false);

  // Void Booking Modal states (Protected by Owner Password)
  const [voidBookingModal, setVoidBookingModal] = useState<Booking | null>(null);
  const [voidBookingPin, setVoidBookingPin] = useState<string>('');
  const [voidBookingError, setVoidBookingError] = useState<string>('');
  const [voidBookingLoading, setVoidBookingLoading] = useState<boolean>(false);
  const [showVoidBookingPin, setShowVoidBookingPin] = useState<boolean>(false);

  // Add Booking Modal states
  const [isAddBookingModalOpen, setIsAddBookingModalOpen] = useState(false);
  const [addBookingType, setAddBookingType] = useState<'STANDARD' | 'OPEN_PLAY'>('STANDARD');
  const [addCourtId, setAddCourtId] = useState<string>('');
  const [addBookingDate, setAddBookingDate] = useState<string>('');
  const [addStartTime, setAddStartTime] = useState<string>('08:00');
  const [addEndTime, setAddEndTime] = useState<string>('10:00');
  const [addClientName, setAddClientName] = useState<string>('');
  const [addClientPhone, setAddClientPhone] = useState<string>('');
  const [addClientEmail, setAddClientEmail] = useState<string>('');
  const [addNotes, setAddNotes] = useState<string>('');
  const [addPaymentMethod, setAddPaymentMethod] = useState<'CASH' | 'GCASH'>('CASH');
  const [addPaymentStatus, setAddPaymentStatus] = useState<'PAID' | 'UNPAID'>('PAID');
  const [addGcashRef, setAddGcashRef] = useState<string>('');
  const [addIsCustomAmount, setAddIsCustomAmount] = useState<boolean>(false);
  const [addCustomAmount, setAddCustomAmount] = useState<string>('');
  const [addBookingSubmitting, setAddBookingSubmitting] = useState(false);
  const [addBookingError, setAddBookingError] = useState<string>('');
  
  // POS Cart State
  const [cart, setCart] = useState<Array<{ product: Product; quantity: number }>>([]);
  const [posPaymentMethod, setPosPaymentMethod] = useState<'CASH' | 'GCASH'>('CASH');
  const [posCashTendered, setPosCashTendered] = useState<string>('');
  const [posGcashRef, setPosGcashRef] = useState('');
  const [posSelectedBookingId, setPosSelectedBookingId] = useState('');
  const [posCheckoutLoading, setPosCheckoutLoading] = useState(false);
  const [lastCheckoutOrder, setLastCheckoutOrder] = useState<PosOrder | null>(null);

  // Product Add / Edit Modal states
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prodFormName, setProdFormName] = useState('');
  const [prodFormCategory, setProdFormCategory] = useState<'DRINKS' | 'BALLS_GEAR' | 'RENTALS' | 'SNACKS' | 'OTHER'>('DRINKS');
  const [prodFormPrice, setProdFormPrice] = useState('');
  const [prodFormCostPrice, setProdFormCostPrice] = useState('');
  const [prodFormStock, setProdFormStock] = useState('20');
  const [prodFormLowStock, setProdFormLowStock] = useState('5');
  const [productSubmitting, setProductSubmitting] = useState(false);

  // Settings form states
  const [settingsQrUrl, setSettingsQrUrl] = useState('');
  const [settingsAccountName, setSettingsAccountName] = useState('');
  const [settingsNumber, setSettingsNumber] = useState('');
  const [settingsOpenTime, setSettingsOpenTime] = useState('06:00');
  const [settingsCloseTime, setSettingsCloseTime] = useState('22:00');
  const [settingsIsBookingDisabled, setSettingsIsBookingDisabled] = useState(false);
  const [settingsClosureReason, setSettingsClosureReason] = useState('');
  const [settingsClosureBannerText, setSettingsClosureBannerText] = useState('');
  const [settingsClosureStartDate, setSettingsClosureStartDate] = useState('');
  const [settingsClosureEndDate, setSettingsClosureEndDate] = useState('');
  const [settingsClosureStartTime, setSettingsClosureStartTime] = useState('');
  const [settingsClosureEndTime, setSettingsClosureEndTime] = useState('');
  const [settingsBookingCutoffEnabled, setSettingsBookingCutoffEnabled] = useState(false);
  const [settingsBookingCutoffStartTime, setSettingsBookingCutoffStartTime] = useState('22:00');
  const [settingsBookingCutoffEndTime, setSettingsBookingCutoffEndTime] = useState('06:00');
  const [settingsScheduledClosures, setSettingsScheduledClosures] = useState<ScheduledClosure[]>([]);
  const [isClosureModalOpen, setIsClosureModalOpen] = useState<boolean>(false);
  const [editingClosureIndex, setEditingClosureIndex] = useState<number | null>(null);
  const [closureFormName, setClosureFormName] = useState('');
  const [closureFormScope, setClosureFormScope] = useState<'DATES' | 'DAILY'>('DATES');
  const [closureFormStartDate, setClosureFormStartDate] = useState('');
  const [closureFormEndDate, setClosureFormEndDate] = useState('');
  const [closureFormAllDay, setClosureFormAllDay] = useState(false);
  const [closureFormStartTime, setClosureFormStartTime] = useState('05:00');
  const [closureFormEndTime, setClosureFormEndTime] = useState('13:00');
  const [closureFormCourtIds, setClosureFormCourtIds] = useState<string[]>(['all']);
  const [closureFormReason, setClosureFormReason] = useState('');
  const [settingsNoticeBannerEnabled, setSettingsNoticeBannerEnabled] = useState(false);
  const [settingsPin, setSettingsPin] = useState('');
  const [settingsCurrentOwnerPin, setSettingsCurrentOwnerPin] = useState('');
  const [settingsNewOwnerPin, setSettingsNewOwnerPin] = useState('');
  const [settingsConfirmOwnerPin, setSettingsConfirmOwnerPin] = useState('');
  const [settingsOwnerPinError, setSettingsOwnerPinError] = useState('');
  const [showOwnerPinChange, setShowOwnerPinChange] = useState(false);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState('');
  const [uploadingQr, setUploadingQr] = useState(false);
  const [qrImgError, setQrImgError] = useState(false);

  // Scheduled Price Changes states
  const [settingsScheduledPriceChanges, setSettingsScheduledPriceChanges] = useState<ScheduledPriceChange[]>([]);
  const [isPriceChangeModalOpen, setIsPriceChangeModalOpen] = useState<boolean>(false);
  const [editingPriceChangeIndex, setEditingPriceChangeIndex] = useState<number | null>(null);
  const [priceChangeFormName, setPriceChangeFormName] = useState<string>('');
  const [priceChangeFormStartDate, setPriceChangeFormStartDate] = useState<string>('');
  const [priceChangeFormEndDate, setPriceChangeFormEndDate] = useState<string>('');
  const [priceChangeFormCourtRate, setPriceChangeFormCourtRate] = useState<string>('');
  const [priceChangeFormEveningRate, setPriceChangeFormEveningRate] = useState<string>('');
  const [priceChangeFormOpenPlayPrice, setPriceChangeFormOpenPlayPrice] = useState<string>('');

  // Morning Open Play states
  const [settingsOpenPlayEnabled, setSettingsOpenPlayEnabled] = useState(false);
  const [settingsOpenPlayStartTime, setSettingsOpenPlayStartTime] = useState('06:00');
  const [settingsOpenPlayEndTime, setSettingsOpenPlayEndTime] = useState('11:00');
  const [settingsOpenPlayPrice, setSettingsOpenPlayPrice] = useState('130');
  const [settingsOpenPlayCapacity, setSettingsOpenPlayCapacity] = useState('16');
  const [settingsOpenPlayCourtIds, setSettingsOpenPlayCourtIds] = useState('all');
  const [settingsOpenPlayDays, setSettingsOpenPlayDays] = useState<string[]>(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']);

  // Financial Analytics & Reporting states
  const [timeFilter, setTimeFilter] = useState<'TODAY' | 'DATE' | 'RANGE' | 'WEEK' | 'MONTH' | 'ALL'>('TODAY');
  const [selectedAnalyticsDate, setSelectedAnalyticsDate] = useState<string>('');
  const [selectedAnalyticsDateEnd, setSelectedAnalyticsDateEnd] = useState<string>('');
  const [syncTableWithDate, setSyncTableWithDate] = useState<boolean>(true);
  const [isAnalyticsExpanded, setIsAnalyticsExpanded] = useState<boolean>(true);
  const [settingsSection, setSettingsSection] = useState<'courts' | 'homepage' | 'payments' | 'availability' | 'openplay' | 'pricing' | 'security'>('courts');
  const [settingsHeroImageUrl, setSettingsHeroImageUrl] = useState<string>('');
  const [settingsExperienceTitle, setSettingsExperienceTitle] = useState<string>(DEFAULT_EXPERIENCE_TITLE);
  const [settingsExperienceDescription, setSettingsExperienceDescription] = useState<string>(DEFAULT_EXPERIENCE_DESCRIPTION);
  const [settingsExperienceImages, setSettingsExperienceImages] = useState<string[]>(['', '', '']);
  const [uploadingHomeAsset, setUploadingHomeAsset] = useState<string | null>(null);
  const [currentDate, setCurrentDate] = useState<Date | null>(null);

  // Day navigation helper for specific date analytics
  const stepAnalyticsDay = (offset: number) => {
    const base = selectedAnalyticsDate || todayStr || getLocalDateStr(new Date());
    const [y, m, d] = base.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    dateObj.setDate(dateObj.getDate() + offset);
    const newStr = getLocalDateStr(dateObj);
    setSelectedAnalyticsDate(newStr);
    setTimeFilter('DATE');
  };

  // Check auth cookie/local storage
  const [todayStr, setTodayStr] = useState('');
  const [lastSynced, setLastSynced] = useState<string>('');
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [newBookingAlert, setNewBookingAlert] = useState<Booking | null>(null);

  // Play subtle chime using Web Audio API (zero external assets needed)
  const playChime = () => {
    try {
      if (typeof window === 'undefined') return;
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      
      const now = ctx.currentTime;
      // High chime tone
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(587.33, now); // D5
      osc1.frequency.exponentialRampToValueAtTime(880, now + 0.15); // A5
      gain1.gain.setValueAtTime(0.18, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.5);

      // Harmony tone
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(880, now + 0.1);
      osc2.frequency.exponentialRampToValueAtTime(1174.66, now + 0.3); // D6
      gain2.gain.setValueAtTime(0.15, now + 0.1);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.1);
      osc2.stop(now + 0.6);
    } catch (e) {
      console.warn('Audio chime note failed:', e);
    }
  };

  // Helper to format local date YYYY-MM-DD (immune to UTC date shift)
  const getLocalDateStr = (d: Date = new Date()) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  useEffect(() => {
    const today = new Date();
    setCurrentDate(today);
    const localToday = getLocalDateStr(today);
    setTodayStr(localToday);
    setSelectedAnalyticsDate((prev) => prev || localToday);
    setSelectedAnalyticsDateEnd((prev) => prev || localToday);
    setPosHistoryStartDate((prev) => prev || localToday);
    setPosHistoryEndDate((prev) => prev || localToday);
    const saved = localStorage.getItem('ds_admin_logged_in');
    if (saved === 'true') {
      setIsAuthenticated(true);
    }
    const savedSound = localStorage.getItem('ds_admin_sound');
    if (savedSound !== null) {
      setSoundEnabled(savedSound === 'true');
    }
  }, []);

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      localStorage.setItem('ds_admin_sound', String(next));
      if (next) playChime();
      return next;
    });
  };

  // Fetch data with silent auto-refresh capability
  const fetchData = async (isBackground = false) => {
    try {
      if (!isBackground) setIsSyncing(true);

      // Fetch courts (all, including inactive)
      const courtsRes = await fetch('/api/courts?all=true');
      const courtsData = await courtsRes.json();
      if (courtsData.success) {
        setCourts(courtsData.courts);
      }

      // Fetch bookings
      const bookingsRes = await fetch('/api/bookings');
      const bookingsData = await bookingsRes.json();
      if (bookingsData.success) {
        setBookings((prevBookings) => {
          const freshList: Booking[] = bookingsData.bookings || [];
          
          // If running in background and we have previous bookings, detect brand-new bookings
          if (isBackground && prevBookings.length > 0) {
            const prevIds = new Set(prevBookings.map((b) => b.id));
            const newArrivals = freshList.filter((b) => !prevIds.has(b.id) && b.bookingStatus !== 'CANCELLED');

            if (newArrivals.length > 0) {
              const latest = newArrivals[0];
              setNewBookingAlert(latest);
              if (soundEnabled) {
                playChime();
              }
              // Automatically hide toast after 8 seconds
              setTimeout(() => {
                setNewBookingAlert((curr) => (curr?.id === latest.id ? null : curr));
              }, 8000);
            }
          }
          return freshList;
        });
      }

      // Fetch settings (only update editable input state if NOT background polling, so user inputs are never overwritten/reverted while typing or selecting)
      if (!isBackground) {
        const settingsRes = await fetch('/api/settings', { cache: 'no-store' });
        const settingsData = await settingsRes.json();
        if (settingsData.success && settingsData.settings) {
          setSettings(settingsData.settings);
          setSettingsQrUrl(settingsData.settings.gcashQrUrl || '');
          setSettingsAccountName(settingsData.settings.gcashAccountName || '');
          setSettingsNumber(settingsData.settings.gcashNumber || '');
          setSettingsOpenTime(settingsData.settings.courtOpenTime || '06:00');
          setSettingsCloseTime(settingsData.settings.courtCloseTime || '22:00');
          setSettingsIsBookingDisabled(Number(settingsData.settings.isBookingDisabled) === 1);
          setSettingsClosureReason(settingsData.settings.closureReason || '');
          setSettingsClosureBannerText(settingsData.settings.closureBannerText || '');
          setSettingsClosureStartDate(settingsData.settings.closureStartDate || '');
          setSettingsClosureEndDate(settingsData.settings.closureEndDate || '');
          setSettingsClosureStartTime(settingsData.settings.closureStartTime || '');
          setSettingsClosureEndTime(settingsData.settings.closureEndTime || '');
          setSettingsBookingCutoffEnabled(Number(settingsData.settings.bookingCutoffEnabled) === 1);
          setSettingsBookingCutoffStartTime(settingsData.settings.bookingCutoffStartTime || '22:00');
          setSettingsBookingCutoffEndTime(settingsData.settings.bookingCutoffEndTime || '06:00');
          setSettingsScheduledClosures(getEffectiveScheduledClosures(settingsData.settings));
          setSettingsNoticeBannerEnabled(Number(settingsData.settings.noticeBannerEnabled) === 1);
          setSettingsOpenPlayEnabled(settingsData.settings.openPlayEnabled !== 0);
          setSettingsOpenPlayStartTime(settingsData.settings.openPlayStartTime || '05:00');
          setSettingsOpenPlayEndTime(settingsData.settings.openPlayEndTime || '11:00');
          setSettingsOpenPlayPrice(String(settingsData.settings.openPlayPrice !== undefined ? settingsData.settings.openPlayPrice : '130'));
          setSettingsOpenPlayCapacity(String(settingsData.settings.openPlayCapacity !== undefined ? settingsData.settings.openPlayCapacity : '16'));
          setSettingsOpenPlayCourtIds(settingsData.settings.openPlayCourtIds || 'all');
          setSettingsHeroImageUrl(settingsData.settings.heroImageUrl || '');
          setSettingsExperienceTitle(settingsData.settings.experienceTitle || DEFAULT_EXPERIENCE_TITLE);
          setSettingsExperienceDescription(settingsData.settings.experienceDescription || DEFAULT_EXPERIENCE_DESCRIPTION);
          const parsedExpImgs = parseExperienceImages(settingsData.settings.experienceImages);
          setSettingsExperienceImages([
            parsedExpImgs[0] || '',
            parsedExpImgs[1] || '',
            parsedExpImgs[2] || ''
          ]);
          try {
            const parsedDays = JSON.parse(settingsData.settings.openPlayDays || '[]');
            setSettingsOpenPlayDays(Array.isArray(parsedDays) && parsedDays.length > 0 ? parsedDays : ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']);
          } catch {
            setSettingsOpenPlayDays(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']);
          }
          if (settingsData.settings.scheduledPriceChanges) {
            setSettingsScheduledPriceChanges(parseScheduledPriceChanges(settingsData.settings.scheduledPriceChanges));
          } else {
            setSettingsScheduledPriceChanges([]);
          }
        }
      }

      // Fetch products
      const productsRes = await fetch('/api/products?all=true');
      const productsData = await productsRes.json();
      if (productsData.success) {
        setProducts(productsData.products || []);
      }

      // Fetch POS orders
      const posRes = await fetch('/api/pos/orders?limit=500');
      const posData = await posRes.json();
      if (posData.success) {
        setPosOrders(posData.orders || []);
        setPosServerHasMore(Boolean(posData.pagination?.hasMore));
      }

      setLastSynced(new Date().toLocaleTimeString());
    } catch (err) {
      console.error('Failed to fetch admin data:', err);
    } finally {
      if (!isBackground) setIsSyncing(false);
    }
  };

  // Initial fetch on login
  useEffect(() => {
    if (isAuthenticated) {
      fetchData(false);
    }
  }, [isAuthenticated]);

  // Real-Time Background Polling: auto-refresh bookings every 4.5 seconds
  useEffect(() => {
    if (!isAuthenticated) return;

    const intervalId = setInterval(() => {
      // Don't poll aggressively if the window/tab is completely hidden
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchData(true);
    }, 4500);

    // Refresh immediately whenever user tabs back to the Admin dashboard
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchData(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isAuthenticated, soundEnabled]);

  // Handle Login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pinInput })
      });
      const data = await res.json();

      if (data.success) {
        setIsAuthenticated(true);
        localStorage.setItem('ds_admin_logged_in', 'true');
      } else {
        setAuthError(data.error || 'Invalid Admin PIN.');
      }
    } catch (err) {
      console.error(err);
      setAuthError('Connection error. Please try again.');
    } finally {
      setAuthLoading(false);
    }
  };

  // Handle Logout
  const handleLogout = () => {
    localStorage.removeItem('ds_admin_logged_in');
    setIsAuthenticated(false);
  };

  // Update Booking Status
  const updateBookingStatus = async (
    bookingId: string,
    updates: {
      bookingStatus?: 'CONFIRMED' | 'CANCELLED';
      paymentStatus?: 'PAID' | 'UNPAID' | 'VERIFICATION_PENDING';
      paymentMethod?: 'CASH' | 'GCASH';
      notes?: string;
      gcashReference?: string;
      receiptUrl?: string;
    }
  ) => {
    try {
      const res = await fetch(`/api/bookings/${bookingId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
      const data = await res.json();
      if (data.success && data.booking) {
        setBookings((prev) =>
          prev.map((b) => (b.id === bookingId ? data.booking : b))
        );
        if (verifyingBooking && verifyingBooking.id === bookingId) {
          setVerifyingBooking(data.booking);
        }
        // Re-sync all state and financial totals
        fetchData(true);
        return data.booking;
      }
    } catch (err) {
      console.error('Failed to update booking:', err);
    }
    return null;
  };

  // Open Verification Modal for a Booking
  const openVerificationModal = (booking: Booking) => {
    setVerifyingBooking(booking);
    setProofNotes(booking.notes || '');
    setCopiedRef(false);
  };

  // Quick Action in Verification Modal: Approve
  const handleApproveProof = async (booking: Booking) => {
    try {
      setProofActionLoading(true);
      await updateBookingStatus(booking.id, {
        paymentStatus: 'PAID',
        bookingStatus: 'CONFIRMED',
        notes: proofNotes.trim() || booking.notes
      });
      setVerifyingBooking(null);
      await fetchData(true);
    } catch (err) {
      console.error(err);
    } finally {
      setProofActionLoading(false);
    }
  };

  // Quick Action in Verification Modal: Reject & Release Slots
  const handleRejectProof = async (booking: Booking) => {
    if (!confirm(`Are you sure you want to REJECT payment proof for ${booking.bookingCode}? This will cancel the booking and immediately release the court slot for other players.`)) {
      return;
    }
    try {
      setProofActionLoading(true);
      await updateBookingStatus(booking.id, {
        paymentStatus: 'UNPAID',
        bookingStatus: 'CANCELLED',
        notes: proofNotes.trim() ? `[REJECTED]: ${proofNotes.trim()}` : '[REJECTED]: Payment proof invalid'
      });
      setVerifyingBooking(null);
      await fetchData(true);
    } catch (err) {
      console.error(err);
    } finally {
      setProofActionLoading(false);
    }
  };

  // Save admin notes without changing status
  const handleSaveProofNotes = async (booking: Booking) => {
    try {
      setProofActionLoading(true);
      await updateBookingStatus(booking.id, {
        notes: proofNotes.trim()
      });
      alert('Verification notes saved!');
    } catch (err) {
      console.error(err);
    } finally {
      setProofActionLoading(false);
    }
  };

  // Upload or replace customer payment proof from verification modal
  const handleReplaceProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !verifyingBooking) return;

    try {
      setUploadingReplacementProof(true);
      setUploadReplacementSuccess(false);

      // Lightweight client-side compression
      let fileToUpload = file;
      if (file.type.startsWith('image/')) {
        fileToUpload = await new Promise<File>((resolve) => {
          const reader = new FileReader();
          reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
              const MAX_DIM = 1400;
              let width = img.width;
              let height = img.height;
              if (width > height && width > MAX_DIM) {
                height = Math.round((height * MAX_DIM) / width);
                width = MAX_DIM;
              } else if (height > MAX_DIM) {
                width = Math.round((width * MAX_DIM) / height);
                height = MAX_DIM;
              }
              const canvas = document.createElement('canvas');
              canvas.width = width;
              canvas.height = height;
              const ctx = canvas.getContext('2d');
              if (!ctx) return resolve(file);
              ctx.drawImage(img, 0, 0, width, height);
              canvas.toBlob(
                (blob) => {
                  if (!blob) return resolve(file);
                  resolve(new File([blob], file.name.replace(/\.[^/.]+$/, '.jpg'), { type: 'image/jpeg' }));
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
      }

      const formData = new FormData();
      formData.append('file', fileToUpload);

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();

      if (data.success && data.url) {
        await updateBookingStatus(verifyingBooking.id, {
          receiptUrl: data.url
        });

        const updatedUrl = data.url;
        setVerifyingBooking((prev) => (prev ? { ...prev, receiptUrl: updatedUrl } : null));
        setBookings((prev) =>
          prev.map((b) => (b.id === verifyingBooking.id ? { ...b, receiptUrl: updatedUrl } : b))
        );
        setFailedReceipts((prev) => ({ ...prev, [verifyingBooking.id]: false }));
        setUploadReplacementSuccess(true);
        setTimeout(() => setUploadReplacementSuccess(false), 3000);
      } else {
        alert(data.error || 'Failed to upload replacement proof.');
      }
    } catch (err) {
      console.error('Error replacing proof screenshot:', err);
      alert('Failed to upload proof screenshot.');
    } finally {
      setUploadingReplacementProof(false);
    }
  };

  // Open Payment Mode Switch Modal
  const openPaymentModeSwitchModal = (booking: {
    id: string;
    bookingCode: string;
    clientName: string;
    totalAmount: number;
    paymentMethod: string;
    paymentStatus: string;
    gcashReference?: string | null;
  }) => {
    const currentMethod = booking.paymentMethod === 'GCASH' ? 'GCASH' : 'CASH';
    const targetMethod = currentMethod === 'GCASH' ? 'CASH' : 'GCASH';
    const existingRef = booking.gcashReference || '';

    setPaymentModeModal({
      bookingId: booking.id,
      bookingCode: booking.bookingCode,
      clientName: booking.clientName,
      totalAmount: Number(booking.totalAmount || 0),
      currentMethod,
      targetMethod,
      currentStatus: booking.paymentStatus,
      currentRef: existingRef
    });
    setPaymentModeRefInput(existingRef);
    setPaymentModeMarkPaid(Boolean(existingRef) || booking.paymentStatus === 'PAID');
  };

  // Submit Payment Mode Switch
  const handleConfirmPaymentModeSwitch = async () => {
    if (!paymentModeModal) return;

    try {
      setPaymentModeSubmitting(true);
      const { bookingId, targetMethod } = paymentModeModal;

      const updates: {
        paymentMethod: 'CASH' | 'GCASH';
        gcashReference?: string;
        paymentStatus?: 'PAID' | 'UNPAID' | 'VERIFICATION_PENDING';
      } = {
        paymentMethod: targetMethod
      };

      if (targetMethod === 'GCASH') {
        const trimmedRef = paymentModeRefInput.trim();
        if (trimmedRef) {
          updates.gcashReference = trimmedRef;
        }
        if (paymentModeMarkPaid) {
          updates.paymentStatus = 'PAID';
        }
      }

      const updated = await updateBookingStatus(bookingId, updates);
      if (updated) {
        if (verifyingBooking && verifyingBooking.id === bookingId) {
          setVerifyingBooking(updated);
        }
      }
      setPaymentModeModal(null);
    } catch (err) {
      console.error('Error switching payment mode:', err);
      alert('Failed to update payment mode.');
    } finally {
      setPaymentModeSubmitting(false);
    }
  };

  // --- POS CART ACTIONS ---
  const addToCart = (product: Product) => {
    if (product.stock <= 0) {
      alert(`${product.name} is currently out of stock!`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          alert(`Cannot add more than available stock (${product.stock})`);
          return prev;
        }
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateCartQuantity = (productId: string, delta: number) => {
    setCart((prev) => {
      return prev
        .map((item) => {
          if (item.product.id === productId) {
            const nextQty = item.quantity + delta;
            if (nextQty > item.product.stock) {
              alert(`Cannot exceed available stock (${item.product.stock})`);
              return item;
            }
            return { ...item, quantity: nextQty };
          }
          return item;
        })
        .filter((item) => item.quantity > 0);
    });
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const clearCart = () => {
    setCart([]);
    setPosCashTendered('');
    setPosGcashRef('');
    setPosSelectedBookingId('');
  };

  const cartTotal = cart.reduce((sum, it) => sum + it.product.price * it.quantity, 0);
  const changeDue = posPaymentMethod === 'CASH' && posCashTendered
    ? Math.max(0, Number(posCashTendered) - cartTotal)
    : 0;

  // Submit POS Checkout
  const handlePosCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;

    if (posPaymentMethod === 'CASH') {
      const tendered = Number(posCashTendered);
      if (isNaN(tendered) || tendered < cartTotal) {
        alert(`Insufficient cash tendered. Total is ₱${cartTotal.toLocaleString()}.`);
        return;
      }
    }

    try {
      setPosCheckoutLoading(true);
      const itemsPayload = cart.map((it) => ({
        productId: it.product.id,
        productName: it.product.name,
        unitPrice: it.product.price,
        quantity: it.quantity,
        subtotal: it.product.price * it.quantity
      }));

      const res = await fetch('/api/pos/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: itemsPayload,
          paymentMethod: posPaymentMethod,
          cashTendered: posPaymentMethod === 'CASH' ? Number(posCashTendered) : null,
          changeGiven: posPaymentMethod === 'CASH' ? changeDue : null,
          gcashReference: posPaymentMethod === 'GCASH' ? posGcashRef.trim() : null,
          bookingId: posSelectedBookingId || null
        })
      });

      const data = await res.json();
      if (data.success && data.order) {
        setLastCheckoutOrder(data.order);
        // Refresh product stock and order list
        setPosOrders((prev) => [data.order, ...prev]);
        setProducts((prev) =>
          prev.map((p) => {
            const bought = cart.find((c) => c.product.id === p.id);
            return bought ? { ...p, stock: Math.max(0, p.stock - bought.quantity) } : p;
          })
        );
        clearCart();
        if (soundEnabled) playChime();
      } else {
        alert(data.error || 'Failed to complete checkout');
      }
    } catch (err) {
      console.error('POS Checkout failed:', err);
      alert('Checkout failed. Please try again.');
    } finally {
      setPosCheckoutLoading(false);
    }
  };

  // --- PRODUCT INVENTORY ACTIONS ---
  const STANDARD_CATEGORIES = ['DRINKS', 'BALLS_GEAR', 'RENTALS', 'SNACKS', 'OTHER'];

  const openNewProductModal = () => {
    setEditingProduct(null);
    setProdFormName('');
    setProdFormCategory('DRINKS');
    setCustomCategoryMode(false);
    setProdFormCustomCategory('');
    setProdFormPrice('');
    setProdFormCostPrice('');
    setProdFormStock('20');
    setProdFormLowStock('5');
    setIsProductModalOpen(true);
  };

  const openEditProductModal = (product: Product) => {
    setEditingProduct(product);
    setProdFormName(product.name);
    if (STANDARD_CATEGORIES.includes(product.category)) {
      setProdFormCategory(product.category as any);
      setCustomCategoryMode(false);
      setProdFormCustomCategory('');
    } else {
      setProdFormCategory('OTHER');
      setCustomCategoryMode(true);
      setProdFormCustomCategory(product.category);
    }
    setProdFormPrice(product.price.toString());
    setProdFormCostPrice((product.costPrice || 0).toString());
    setProdFormStock(product.stock.toString());
    setProdFormLowStock(product.lowStockThreshold.toString());
    setIsProductModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodFormName.trim() || !prodFormPrice) return;

    const resolvedCategory = customCategoryMode && prodFormCustomCategory.trim()
      ? prodFormCustomCategory.trim().toUpperCase().replace(/\s+/g, '_')
      : prodFormCategory;

    try {
      setProductSubmitting(true);
      if (editingProduct) {
        // Update product
        const res = await fetch(`/api/products/${editingProduct.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: prodFormName.trim(),
            category: resolvedCategory,
            price: Number(prodFormPrice),
            costPrice: Number(prodFormCostPrice || 0),
            stock: Number(prodFormStock),
            lowStockThreshold: Number(prodFormLowStock)
          })
        });
        const data = await res.json();
        if (data.success && data.product) {
          setProducts((prev) => prev.map((p) => (p.id === editingProduct.id ? data.product : p)));
          setIsProductModalOpen(false);
        }
      } else {
        // Create product
        const res = await fetch('/api/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: prodFormName.trim(),
            category: resolvedCategory,
            price: Number(prodFormPrice),
            costPrice: Number(prodFormCostPrice || 0),
            stock: Number(prodFormStock),
            lowStockThreshold: Number(prodFormLowStock)
          })
        });
        const data = await res.json();
        if (data.success && data.product) {
          setProducts((prev) => [...prev, data.product]);
          setIsProductModalOpen(false);
        }
      }
    } catch (err) {
      console.error('Error saving product:', err);
    } finally {
      setProductSubmitting(false);
    }
  };

  // Void POS Order with Owner Password
  const handleVoidOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidOrderModal || !voidPin.trim()) return;

    try {
      setVoidLoading(true);
      setVoidError('');

      const res = await fetch(`/api/pos/orders/${voidOrderModal.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ownerPin: voidPin.trim() })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setVoidError(data.error || 'Failed to void order. Invalid Owner Password.');
        return;
      }

      // Order successfully deleted from DB & stock restored
      // 1. Remove from posOrders state (immediately deducts from store revenue & analytics)
      setPosOrders((prev) => prev.filter((o) => o.id !== voidOrderModal.id));
      setVoidOrderModal(null);
      setVoidPin('');
      setShowVoidPin(false);

      // 2. Re-fetch products to reflect the restored stock in the UI
      const productsRes = await fetch('/api/products?all=true');
      const productsData = await productsRes.json();
      if (productsData.success) {
        setProducts(productsData.products || []);
      }
    } catch (err: any) {
      setVoidError(err.message || 'Error occurred while voiding order');
    } finally {
      setVoidLoading(false);
    }
  };

  const handleQuickRestock = async (product: Product, amount: number) => {
    const newStock = product.stock + amount;
    if (!confirm(`Restock "${product.name}" by +${amount} units? (Stock: ${product.stock} → ${newStock})`)) {
      return;
    }
    try {
      const res = await fetch(`/api/products/${product.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stock: newStock })
      });
      const data = await res.json();
      if (data.success) {
        setProducts((prev) =>
          prev.map((p) => (p.id === product.id ? { ...p, stock: newStock } : p))
        );
      }
    } catch (err) {
      console.error('Failed to restock:', err);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!confirm('Are you sure you want to delete this product?')) return;
    try {
      const res = await fetch(`/api/products/${productId}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        setProducts((prev) => prev.filter((p) => p.id !== productId));
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Void Booking with Owner Password
  const handleVoidBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidBookingModal || !voidBookingPin.trim()) return;

    try {
      setVoidBookingLoading(true);
      setVoidBookingError('');

      const res = await fetch(`/api/bookings/${voidBookingModal.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ownerPin: voidBookingPin.trim() })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setVoidBookingError(data.error || 'Failed to void booking. Invalid Owner Password.');
        return;
      }

      // Booking successfully deleted from DB & slots released
      setBookings((prev) => prev.filter((b) => b.id !== voidBookingModal.id));
      setVoidBookingModal(null);
      setVoidBookingPin('');
      setShowVoidBookingPin(false);

      // Re-fetch active bookings & slots in background
      fetchData(false);
    } catch (err: any) {
      setVoidBookingError(err.message || 'Error occurred while voiding booking');
    } finally {
      setVoidBookingLoading(false);
    }
  };

  // Open Add Booking Modal
  const openAddBookingModal = () => {
    const defaultDate = selectedDateFilter || (timeFilter === 'DATE' && selectedAnalyticsDate ? selectedAnalyticsDate : (todayStr || getLocalDateStr()));
    setAddBookingType('STANDARD');
    setAddCourtId(courts.length > 0 ? courts[0].id : '');
    setAddBookingDate(defaultDate);
    setAddStartTime('08:00');
    setAddEndTime('10:00');
    setAddClientName('');
    setAddClientPhone('');
    setAddClientEmail('');
    setAddNotes('');
    setAddPaymentMethod('CASH');
    setAddPaymentStatus('PAID');
    setAddGcashRef('');
    setAddIsCustomAmount(false);
    setAddCustomAmount('');
    setAddBookingError('');
    setIsAddBookingModalOpen(true);
  };

  // Derived slot hours for Add Booking
  const addBookingSlotHours = useMemo(() => {
    if (addBookingType === 'OPEN_PLAY') return [];
    const startH = parseInt(addStartTime.split(':')[0], 10);
    let endH = parseInt(addEndTime.split(':')[0], 10);
    if (addEndTime === '24:00') endH = 24;
    if (Number.isNaN(startH) || Number.isNaN(endH) || addStartTime === addEndTime) return [];

    const slots: string[] = [];
    if (startH < endH) {
      for (let h = startH; h < endH; h++) {
        slots.push(`${h.toString().padStart(2, '0')}:00`);
      }
    } else {
      for (let h = startH; h < 24; h++) {
        slots.push(`${h.toString().padStart(2, '0')}:00`);
      }
      for (let h = 0; h < endH; h++) {
        slots.push(`${h.toString().padStart(2, '0')}:00`);
      }
    }
    return slots;
  }, [addBookingType, addStartTime, addEndTime]);

  // Derived duration hours for Add Booking
  const addBookingDurationHours = useMemo(() => {
    if (addBookingType === 'OPEN_PLAY') {
      const startH = parseInt((settings?.openPlayStartTime || '05:00').split(':')[0], 10);
      const endH = parseInt((settings?.openPlayEndTime || '11:00').split(':')[0], 10);
      return endH > startH ? endH - startH : 6;
    }
    return addBookingSlotHours.length;
  }, [addBookingType, addBookingSlotHours, settings]);

  // Derived auto-calculated amount for Add Booking
  const addBookingAutoAmount = useMemo(() => {
    if (addBookingType === 'OPEN_PLAY') {
      return getEffectiveOpenPlayPrice(addBookingDate, settings);
    }
    const selectedCourtObj = courts.find((c) => c.id === addCourtId);
    if (!selectedCourtObj || addBookingSlotHours.length === 0) return 0;
    let total = 0;
    for (const slot of addBookingSlotHours) {
      total += getEffectiveSlotRate(selectedCourtObj, slot, addBookingDate, settings);
    }
    return total > 0 ? total : addBookingSlotHours.length * getEffectiveCourtHourlyRate(addBookingDate, selectedCourtObj, settings);
  }, [addBookingType, addBookingDate, addCourtId, addBookingSlotHours, courts, settings]);

  const addBookingFinalAmount = useMemo(() => {
    if (addIsCustomAmount) {
      const parsed = parseFloat(addCustomAmount);
      return isNaN(parsed) ? 0 : Math.max(0, parsed);
    }
    return addBookingAutoAmount;
  }, [addIsCustomAmount, addCustomAmount, addBookingAutoAmount]);

  // Quick duration helper
  const handleSetAddBookingDuration = (hours: number) => {
    const startH = parseInt(addStartTime.split(':')[0], 10);
    const endH = (startH + hours) % 24;
    setAddEndTime(`${endH.toString().padStart(2, '0')}:00`);
  };

  // Submit Add Booking
  const handleCreateManualBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addClientName.trim()) {
      setAddBookingError('Please enter player / client name.');
      return;
    }
    if (!addBookingDate) {
      setAddBookingError('Please select a booking date.');
      return;
    }
    if (addBookingType === 'STANDARD') {
      if (!addCourtId) {
        setAddBookingError('Please select a court.');
        return;
      }
      if (addBookingSlotHours.length === 0) {
        setAddBookingError('End time must be after start time.');
        return;
      }
    }

    try {
      setAddBookingSubmitting(true);
      setAddBookingError('');

      const payload: any = {
        isAdmin: true,
        bookingType: addBookingType,
        courtId: addBookingType === 'OPEN_PLAY' ? (courts[0]?.id || 'court-1') : addCourtId,
        bookingDate: addBookingDate,
        startTime: addBookingType === 'OPEN_PLAY' ? (settings?.openPlayStartTime || '05:00') : addStartTime,
        endTime: addBookingType === 'OPEN_PLAY' ? (settings?.openPlayEndTime || '11:00') : addEndTime,
        clientName: addClientName.trim(),
        clientPhone: addClientPhone.trim() || '09000000000',
        clientEmail: addClientEmail.trim(),
        notes: addNotes.trim() ? `${addNotes.trim()} (Admin Manual Entry)` : 'Admin Manual Entry',
        paymentMethod: addPaymentMethod,
        paymentStatus: addPaymentStatus,
        gcashReference: addGcashRef.trim(),
        overrideTotalAmount: addIsCustomAmount ? parseFloat(addCustomAmount) || 0 : undefined
      };

      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setAddBookingError(data.error || 'Failed to create booking.');
        setAddBookingSubmitting(false);
        return;
      }

      // Refresh table & analytics
      await fetchData(true);
      setIsAddBookingModalOpen(false);
      setAddBookingSubmitting(false);
    } catch (err: any) {
      console.error('Error creating manual booking:', err);
      setAddBookingError(err.message || 'An unexpected network error occurred.');
      setAddBookingSubmitting(false);
    }
  };

  // Add court
  const handleAddCourt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCourtName.trim() || !newCourtRate) return;

    try {
      setCourtSubmitting(true);
      const res = await fetch('/api/courts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newCourtName.trim(),
          hourlyRate: Number(newCourtRate),
          surfaceType: 'Regulation Court',
          description: newCourtDesc.trim(),
          pricingRules: newCourtPricingRules,
          isActive: 1
        })
      });
      const data = await res.json();
      if (data.success) {
        setCourts((prev) => [...prev, data.court]);
        setIsAddCourtOpen(false);
        setNewCourtName('');
        setNewCourtRate('400');
        setNewCourtDesc('');
        setNewCourtPricingRules([]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setCourtSubmitting(false);
    }
  };

  // Open Edit Court Modal
  const openEditCourtModal = (court: Court) => {
    setEditingCourt(court);
    setEditCourtName(court.name);
    setEditCourtRate(court.hourlyRate.toString());
    setEditCourtSurface(court.surfaceType || 'Regulation Court');
    setEditCourtDesc(court.description || '');
    setEditCourtPricingRules(parsePricingRules(court.pricingRules));
  };

  // Submit Court Edit
  const handleUpdateCourt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCourt || !editCourtName.trim() || !editCourtRate) return;

    try {
      setEditCourtSubmitting(true);
      const res = await fetch(`/api/courts/${editingCourt.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editCourtName.trim(),
          hourlyRate: Number(editCourtRate),
          description: editCourtDesc.trim(),
          pricingRules: editCourtPricingRules
        })
      });
      const data = await res.json();
      if (data.success && data.court) {
        setCourts((prev) =>
          prev.map((c) => (c.id === editingCourt.id ? data.court : c))
        );
        setEditingCourt(null);
      } else {
        alert(data.error || 'Failed to update court');
      }
    } catch (err) {
      console.error('Error updating court:', err);
      alert('Failed to update court');
    } finally {
      setEditCourtSubmitting(false);
    }
  };

  // Delete / Toggle Court
  const handleDeleteCourt = async (courtId: string) => {
    if (!confirm('Are you sure you want to delete this court?')) return;
    try {
      const res = await fetch(`/api/courts/${courtId}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.success) {
        setCourts((prev) => prev.filter((c) => c.id !== courtId));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleCourtActive = async (court: Court) => {
    const newStatus = court.isActive === 1 ? 0 : 1;
    try {
      const res = await fetch(`/api/courts/${court.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: newStatus })
      });
      const data = await res.json();
      if (data.success) {
        setCourts((prev) =>
          prev.map((c) => (c.id === court.id ? data.court : c))
        );
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Upload Admin QR Code
  const handleQrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingQr(true);
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (data.success) {
        setSettingsQrUrl(data.url);
        setQrImgError(false);
        const saveRes = await fetch('/api/settings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ gcashQrUrl: data.url })
        });
        const saveData = await saveRes.json();
        if (saveData.success) {
          setSettings(saveData.settings);
          setSettingsSavedMsg('QR Code uploaded and activated on the booking site!');
          setTimeout(() => setSettingsSavedMsg(''), 4000);
        }
      } else {
        alert(data.error || 'Failed to upload QR image.');
      }
    } catch (err) {
      console.error(err);
      alert('Failed to upload image.');
    } finally {
      setUploadingQr(false);
    }
  };

  // Upload Home Page Hero or Experience Gallery Photo
  const handleUploadHomePhoto = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'hero' | 0 | 1 | 2
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const key = String(target);
    try {
      setUploadingHomeAsset(key);
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (data.success && data.url) {
        if (target === 'hero') {
          setSettingsHeroImageUrl(data.url);
        } else {
          setSettingsExperienceImages((prev) => {
            const next = [prev[0] || '', prev[1] || '', prev[2] || ''];
            next[target] = data.url;
            return next;
          });
        }
      } else {
        alert(data.error || 'Failed to upload photo.');
      }
    } catch (err) {
      console.error(err);
      alert('Failed to upload photo.');
    } finally {
      setUploadingHomeAsset(null);
      e.target.value = '';
    }
  };

  // Save Settings
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsSavedMsg('');

    try {
      if (settingsNewOwnerPin.trim()) {
        if (!settingsCurrentOwnerPin.trim()) {
          setSettingsOwnerPinError('Please enter your Current Owner Password to verify.');
          return;
        }
        if (settingsNewOwnerPin.trim() !== settingsConfirmOwnerPin.trim()) {
          setSettingsOwnerPinError('New Owner Passwords do not match.');
          return;
        }
      }

      setSettingsOwnerPinError('');

      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gcashQrUrl: settingsQrUrl,
          gcashAccountName: settingsAccountName.trim(),
          gcashNumber: settingsNumber.trim(),
          courtOpenTime: settingsOpenTime,
          courtCloseTime: settingsCloseTime,
          isBookingDisabled: settingsIsBookingDisabled ? 1 : 0,
          closureReason: settingsClosureReason.trim(),
          closureBannerText: settingsClosureBannerText.trim(),
          closureStartDate: settingsClosureStartDate,
          closureEndDate: settingsClosureEndDate,
          closureStartTime: settingsClosureStartTime,
          closureEndTime: settingsClosureEndTime,
          bookingCutoffEnabled: settingsBookingCutoffEnabled ? 1 : 0,
          bookingCutoffStartTime: settingsBookingCutoffStartTime,
          bookingCutoffEndTime: settingsBookingCutoffEndTime,
          scheduledClosures: JSON.stringify(settingsScheduledClosures),
          noticeBannerEnabled: settingsNoticeBannerEnabled ? 1 : 0,
          openPlayEnabled: settingsOpenPlayEnabled ? 1 : 0,
          openPlayStartTime: settingsOpenPlayStartTime,
          openPlayEndTime: settingsOpenPlayEndTime,
          openPlayPrice: parseFloat(settingsOpenPlayPrice) || 130,
          openPlayCapacity: parseInt(settingsOpenPlayCapacity, 10) || 16,
          openPlayCourtIds: settingsOpenPlayCourtIds,
          openPlayDays: JSON.stringify(settingsOpenPlayDays),
          scheduledPriceChanges: JSON.stringify(settingsScheduledPriceChanges),
          heroImageUrl: settingsHeroImageUrl,
          experienceTitle: settingsExperienceTitle.trim() || DEFAULT_EXPERIENCE_TITLE,
          experienceDescription: settingsExperienceDescription.trim(),
          experienceImages: JSON.stringify(settingsExperienceImages),
          ...(settingsPin.trim() ? { adminPin: settingsPin.trim() } : {}),
          ...(settingsNewOwnerPin.trim()
            ? {
                ownerPin: settingsNewOwnerPin.trim(),
                currentOwnerPin: settingsCurrentOwnerPin.trim()
              }
            : {})
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setSettingsOwnerPinError(data.error || 'Failed to update settings');
        return;
      }

      if (data.success) {
        setSettings(data.settings);
        if (data.settings.scheduledPriceChanges) {
          setSettingsScheduledPriceChanges(parseScheduledPriceChanges(data.settings.scheduledPriceChanges));
        }
        setSettingsPin('');
        setSettingsCurrentOwnerPin('');
        setSettingsNewOwnerPin('');
        setSettingsConfirmOwnerPin('');
        setSettingsOwnerPinError('');
        setShowOwnerPinChange(false);
        setSettingsSavedMsg('Settings saved successfully!');
        setTimeout(() => setSettingsSavedMsg(''), 3000);
      }
    } catch (err: any) {
      console.error(err);
      setSettingsOwnerPinError(err.message || 'Failed to update settings');
    }
  };

  // Direct persistence for scheduled blocking schedules (instant add / edit / toggle / delete)
  const persistScheduledClosures = async (updatedList: ScheduledClosure[]) => {
    try {
      setSettingsScheduledClosures(updatedList);
      setSettingsClosureStartDate('');
      setSettingsClosureEndDate('');
      setSettingsClosureStartTime('');
      setSettingsClosureEndTime('');
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scheduledClosures: JSON.stringify(updatedList),
          closureStartDate: '',
          closureEndDate: '',
          closureStartTime: '',
          closureEndTime: ''
        })
      });
      const data = await res.json();
      if (data.success && data.settings) {
        setSettings(data.settings);
        setSettingsScheduledClosures(parseScheduledClosures(data.settings.scheduledClosures));
        setSettingsSavedMsg('Blocking schedule updated!');
        setTimeout(() => setSettingsSavedMsg(''), 2500);
      }
    } catch (err) {
      console.error('Failed to persist scheduled closures:', err);
    }
  };

  const openNewClosureModal = () => {
    setEditingClosureIndex(null);
    setClosureFormName('');
    setClosureFormScope('DATES');
    setClosureFormStartDate(todayStr || '');
    setClosureFormEndDate('');
    setClosureFormAllDay(false);
    setClosureFormStartTime('00:00');
    setClosureFormEndTime('03:00');
    setClosureFormCourtIds(['all']);
    setClosureFormReason('');
    setIsClosureModalOpen(true);
  };

  const openEditClosureModal = (closure: ScheduledClosure, idx: number) => {
    setEditingClosureIndex(idx);
    setClosureFormName(closure.name || '');
    setClosureFormScope(closure.startDate ? 'DATES' : 'DAILY');
    setClosureFormStartDate(closure.startDate || '');
    setClosureFormEndDate(closure.endDate || '');
    const isPartial = isClosurePartialWindow(closure);
    setClosureFormAllDay(closure.startDate ? !isPartial : false);
    setClosureFormStartTime(closure.startTime || '00:00');
    setClosureFormEndTime(closure.endTime || '03:00');
    setClosureFormCourtIds(
      closure.courtIds && closure.courtIds.length > 0 && !closure.courtIds.includes('all')
        ? closure.courtIds
        : ['all']
    );
    setClosureFormReason(closure.reason || '');
    setIsClosureModalOpen(true);
  };

  const handleSaveScheduledClosure = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!closureFormName.trim()) {
      alert('Please enter a schedule name (e.g. Holiday Break, Private Event, Late-Night Maintenance).');
      return;
    }
    if (closureFormScope === 'DATES' && !closureFormStartDate) {
      alert('Please select a From Date for this blocking schedule.');
      return;
    }
    if (closureFormScope === 'DATES' && closureFormEndDate && closureFormEndDate < closureFormStartDate) {
      alert('To Date cannot be earlier than From Date.');
      return;
    }
    const needsTimeRange = closureFormScope === 'DAILY' || !closureFormAllDay;
    if (needsTimeRange) {
      if (!closureFormStartTime || !closureFormEndTime || closureFormStartTime === closureFormEndTime) {
        alert('Please select different Closed From and Closed Until hours.');
        return;
      }
    }

    const existing = editingClosureIndex !== null ? settingsScheduledClosures[editingClosureIndex] : null;
    const newEntry: ScheduledClosure = {
      id: existing?.id && existing.id !== 'legacy-closure' ? existing.id : `block-${Date.now()}`,
      name: closureFormName.trim(),
      startDate: closureFormScope === 'DATES' ? closureFormStartDate : '',
      endDate: closureFormScope === 'DATES' ? closureFormEndDate : '',
      startTime: needsTimeRange ? closureFormStartTime : '',
      endTime: needsTimeRange ? closureFormEndTime : '',
      courtIds: closureFormCourtIds.length === 0 || closureFormCourtIds.includes('all') ? ['all'] : closureFormCourtIds,
      reason: closureFormReason.trim(),
      isActive: existing?.isActive !== undefined ? existing.isActive : 1,
      createdAt: existing?.createdAt || new Date().toISOString()
    };

    let updatedList: ScheduledClosure[];
    if (editingClosureIndex !== null) {
      updatedList = [...settingsScheduledClosures];
      updatedList[editingClosureIndex] = newEntry;
    } else {
      updatedList = [...settingsScheduledClosures, newEntry];
    }

    await persistScheduledClosures(updatedList);
    setIsClosureModalOpen(false);
  };

  // Direct persistence for scheduled price changes (for instant toggle / add / delete without full page form submission)
  const persistScheduledPriceChanges = async (updatedList: ScheduledPriceChange[]) => {
    try {
      setSettingsScheduledPriceChanges(updatedList);
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scheduledPriceChanges: JSON.stringify(updatedList)
        })
      });
      const data = await res.json();
      if (data.success && data.settings) {
        setSettings(data.settings);
        if (data.settings.scheduledPriceChanges) {
          setSettingsScheduledPriceChanges(parseScheduledPriceChanges(data.settings.scheduledPriceChanges));
        }
      }
    } catch (err) {
      console.error('Failed to persist scheduled price change:', err);
    }
  };

  const handleSaveScheduledPriceChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!priceChangeFormName.trim() || !priceChangeFormStartDate) {
      alert('Please provide a schedule name and start date.');
      return;
    }

    const courtRate = priceChangeFormCourtRate !== '' ? parseFloat(priceChangeFormCourtRate) : undefined;
    const courtEveRate = priceChangeFormEveningRate !== '' ? parseFloat(priceChangeFormEveningRate) : undefined;
    const openPlayRate = priceChangeFormOpenPlayPrice !== '' ? parseFloat(priceChangeFormOpenPlayPrice) : undefined;

    if (courtRate === undefined && courtEveRate === undefined && openPlayRate === undefined) {
      alert('Please specify at least one price override (Morning/Daytime Court Rate, Evening Court Rate, or Morning Open Play Pass).');
      return;
    }

    const newRule: ScheduledPriceChange = {
      id: editingPriceChangeIndex !== null && settingsScheduledPriceChanges[editingPriceChangeIndex]?.id
        ? settingsScheduledPriceChanges[editingPriceChangeIndex].id
        : `spc_${Date.now()}`,
      name: priceChangeFormName.trim(),
      startDate: priceChangeFormStartDate,
      endDate: priceChangeFormEndDate.trim() || undefined,
      courtHourlyRate: courtRate,
      courtEveningRate: courtEveRate,
      openPlayPrice: openPlayRate,
      createdAt: editingPriceChangeIndex !== null && settingsScheduledPriceChanges[editingPriceChangeIndex]?.createdAt
        ? settingsScheduledPriceChanges[editingPriceChangeIndex].createdAt
        : new Date().toISOString()
    };

    let updatedList: ScheduledPriceChange[];
    if (editingPriceChangeIndex !== null) {
      updatedList = [...settingsScheduledPriceChanges];
      updatedList[editingPriceChangeIndex] = newRule;
    } else {
      updatedList = [...settingsScheduledPriceChanges, newRule];
    }

    await persistScheduledPriceChanges(updatedList);
    setIsPriceChangeModalOpen(false);
  };

  // Format 24h to 12h
  const formatTime = (time: string) => {
    if (!time) return '';
    const [h] = time.split(':');
    const hour = parseInt(h, 10);
    if (hour === 24 || hour === 0) return '12:00 AM';
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 === 0 ? 12 : hour % 12;
    return `${displayHour}:00 ${ampm}`;
  };

  // Dynamically resolve the court evening start time label for hints/subtext
  const courtsEveningStartLabel = useMemo(() => {
    for (const c of courts) {
      const rules = parsePricingRules(c.pricingRules);
      if (rules.length > 0 && rules[0].startTime) {
        return formatTime(rules[0].startTime);
      }
    }
    return '3:00 PM';
  }, [courts]);

  // Dynamically resolve the morning open play hours label for hints/subtext
  const openPlayHoursLabel = useMemo(() => {
    const start = settingsOpenPlayStartTime || settings?.openPlayStartTime || '05:00';
    const end = settingsOpenPlayEndTime || settings?.openPlayEndTime || '11:00';
    return `${formatTime(start)} – ${formatTime(end)}`;
  }, [settingsOpenPlayStartTime, settingsOpenPlayEndTime, settings?.openPlayStartTime, settings?.openPlayEndTime]);

  // Filtered Bookings
  const filteredBookings = bookings.filter((b) => {
    const matchesSearch =
      !searchQuery ||
      b.bookingCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.clientName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.clientPhone.includes(searchQuery) ||
      (b.gcashReference && b.gcashReference.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesCourt = selectedCourtFilter === 'ALL' || b.courtId === selectedCourtFilter;
    const matchesStatus = selectedStatusFilter === 'ALL' || b.bookingStatus === selectedStatusFilter;

    // Date matching: manual filter in toolbar takes priority, else sync with analytics timeframe if enabled
    let matchesDate = true;
    if (selectedDateFilter) {
      matchesDate = b.bookingDate === selectedDateFilter;
    } else if (syncTableWithDate) {
      if (timeFilter === 'TODAY') {
        matchesDate = todayStr ? b.bookingDate === todayStr : true;
      } else if (timeFilter === 'DATE') {
        matchesDate = selectedAnalyticsDate ? b.bookingDate === selectedAnalyticsDate : true;
      } else if (timeFilter === 'RANGE') {
        const end = selectedAnalyticsDateEnd || selectedAnalyticsDate;
        matchesDate = b.bookingDate >= selectedAnalyticsDate && b.bookingDate <= end;
      }
    }

    const matchesType =
      bookingTypeFilter === 'ALL' ||
      (bookingTypeFilter === 'OPEN_PLAY' && b.bookingType === 'OPEN_PLAY') ||
      (bookingTypeFilter === 'STANDARD' && b.bookingType !== 'OPEN_PLAY');

    const matchesPaymentMethod =
      selectedPaymentMethodFilter === 'ALL' ||
      (b.paymentMethod || 'CASH') === selectedPaymentMethodFilter;

    return matchesSearch && matchesCourt && matchesStatus && matchesDate && matchesType && matchesPaymentMethod;
  });

  // Action required helper: non-cancelled booking with unpaid balance or unconfirmed status
  const isBookingActionRequired = (bk: Booking) => {
    return bk.bookingStatus !== 'CANCELLED' && (bk.paymentStatus !== 'PAID' || bk.bookingStatus !== 'CONFIRMED');
  };

  // Priority-sorted bookings: pending verifications and unpaid desk collections floated to the top
  const prioritizedBookings = useMemo(() => {
    return [...filteredBookings].sort((a, b) => {
      const getRank = (bk: Booking) => {
        if (bk.bookingStatus === 'CANCELLED') return 3;
        if (bk.paymentStatus === 'VERIFICATION_PENDING') return 0;
        if (bk.paymentStatus === 'UNPAID' || bk.bookingStatus === 'PENDING') return 1;
        return 2;
      };
      const rankA = getRank(a);
      const rankB = getRank(b);
      if (rankA !== rankB) return rankA - rankB;

      // Tiebreaker: Booking date descending, then start time ascending
      const dateCompare = (b.bookingDate || '').localeCompare(a.bookingDate || '');
      if (dateCompare !== 0) return dateCompare;
      return (a.startTime || '').localeCompare(b.startTime || '');
    });
  }, [filteredBookings]);

  // Count of bookings awaiting action within the currently filtered table view
  const viewAwaitingActionCount = useMemo(() => {
    return prioritizedBookings.filter(isBookingActionRequired).length;
  }, [prioritizedBookings]);

  // Total bookings awaiting action across the entire database
  const totalAwaitingActionCount = useMemo(() => {
    return bookings.filter(isBookingActionRequired).length;
  }, [bookings]);

  // Live financial totals for the currently filtered bookings table
  const visiblePaidBookings = useMemo(() => {
    return prioritizedBookings.filter((b) => b.paymentStatus === 'PAID');
  }, [prioritizedBookings]);
  const visiblePaidTotal = useMemo(() => {
    return visiblePaidBookings.reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);
  }, [visiblePaidBookings]);
  const visibleCashTotal = useMemo(() => {
    return visiblePaidBookings.filter((b) => (b.paymentMethod || 'CASH') === 'CASH').reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);
  }, [visiblePaidBookings]);
  const visibleGcashTotal = useMemo(() => {
    return visiblePaidBookings.filter((b) => b.paymentMethod === 'GCASH').reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);
  }, [visiblePaidBookings]);

  // Live financial totals for POS store orders table
  const posTotalSales = useMemo(() => {
    return posOrders.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
  }, [posOrders]);
  const posCashSales = useMemo(() => {
    return posOrders.filter((o) => (o.paymentMethod || 'CASH') === 'CASH').reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
  }, [posOrders]);
  const posGcashSales = useMemo(() => {
    return posOrders.filter((o) => o.paymentMethod === 'GCASH').reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
  }, [posOrders]);

  // Filtered orders for POS History tab
  const posFilteredOrders = useMemo(() => {
    return posOrders.filter((o) => {
      // 1. Payment filter
      if (posHistoryPaymentFilter !== 'ALL' && (o.paymentMethod || 'CASH') !== posHistoryPaymentFilter) {
        return false;
      }

      // 2. Date filter
      if (o.createdAt) {
        const orderDate = getLocalDateStr(new Date(o.createdAt));
        if (posHistoryTimeFilter === 'TODAY') {
          if (todayStr && orderDate !== todayStr) return false;
        } else if (posHistoryTimeFilter === 'YESTERDAY') {
          const yest = new Date();
          yest.setDate(yest.getDate() - 1);
          const yestStr = getLocalDateStr(yest);
          if (orderDate !== yestStr) return false;
        } else if (posHistoryTimeFilter === 'WEEK') {
          const d7 = new Date();
          d7.setDate(d7.getDate() - 6);
          const d7Str = getLocalDateStr(d7);
          if (orderDate < d7Str || orderDate > (todayStr || '9999-99-99')) return false;
        } else if (posHistoryTimeFilter === 'MONTH') {
          const m1 = new Date();
          m1.setDate(1);
          const m1Str = getLocalDateStr(m1);
          if (orderDate < m1Str || orderDate > (todayStr || '9999-99-99')) return false;
        } else if (posHistoryTimeFilter === 'CUSTOM') {
          if (posHistoryStartDate && orderDate < posHistoryStartDate) return false;
          if (posHistoryEndDate && orderDate > posHistoryEndDate) return false;
        }
      }

      // 3. Search query
      if (posHistorySearch.trim()) {
        const q = posHistorySearch.toLowerCase().trim();
        const matchesOrderNum = (o.orderNumber || '').toLowerCase().includes(q);
        const matchesGcash = (o.gcashReference || '').toLowerCase().includes(q);
        const matchesNotes = (o.notes || '').toLowerCase().includes(q);
        const matchesBooking = (o.bookingId || '').toLowerCase().includes(q);
        const matchesItems = (o.items || []).some((it) => (it.productName || '').toLowerCase().includes(q));

        if (!matchesOrderNum && !matchesGcash && !matchesNotes && !matchesBooking && !matchesItems) {
          return false;
        }
      }

      return true;
    });
  }, [posOrders, posHistoryPaymentFilter, posHistoryTimeFilter, posHistoryStartDate, posHistoryEndDate, posHistorySearch, todayStr]);

  const posFilteredTotalSales = useMemo(() => {
    return posFilteredOrders.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
  }, [posFilteredOrders]);

  const posFilteredCashSales = useMemo(() => {
    return posFilteredOrders.filter((o) => (o.paymentMethod || 'CASH') === 'CASH').reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
  }, [posFilteredOrders]);

  const posFilteredGcashSales = useMemo(() => {
    return posFilteredOrders.filter((o) => o.paymentMethod === 'GCASH').reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
  }, [posFilteredOrders]);

  const posFilteredTotalItems = useMemo(() => {
    return posFilteredOrders.reduce((sum, o) => {
      const itemsCount = (o.items || []).reduce((iSum, it) => iSum + Number(it.quantity || 0), 0);
      return sum + itemsCount;
    }, 0);
  }, [posFilteredOrders]);

  const handlePrintPosReceipt = (order: PosOrder) => {
    const printWindow = window.open('', '_blank', 'width=420,height=600');
    if (!printWindow) {
      alert('Please allow popups to print receipts.');
      return;
    }
    const itemsHtml = (order.items || [])
      .map(
        (it) => `
      <div style="display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 6px;">
        <span>${it.quantity}x ${it.productName}</span>
        <span style="font-family: monospace;">₱${(it.unitPrice * it.quantity).toLocaleString()}</span>
      </div>
    `
      )
      .join('');

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Receipt - ${order.orderNumber}</title>
          <style>
            body { font-family: monospace, -apple-system, sans-serif; padding: 24px; color: #111; max-width: 320px; margin: 0 auto; }
            .header { text-align: center; border-bottom: 1px dashed #ccc; padding-bottom: 12px; margin-bottom: 12px; }
            .title { font-size: 18px; font-weight: bold; margin-bottom: 4px; }
            .subtitle { font-size: 11px; color: #666; }
            .details { font-size: 12px; margin-bottom: 12px; border-bottom: 1px dashed #ccc; padding-bottom: 12px; line-height: 1.6; }
            .items { border-bottom: 1px dashed #ccc; padding-bottom: 12px; margin-bottom: 12px; }
            .total { font-size: 16px; font-weight: bold; display: flex; justify-content: space-between; margin-bottom: 6px; }
            .footer { text-align: center; font-size: 11px; color: #888; margin-top: 24px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="title">DINKING STATION</div>
            <div class="subtitle">Club POS Receipt</div>
          </div>
          <div class="details">
            <div><strong>Order:</strong> ${order.orderNumber}</div>
            <div><strong>Date:</strong> ${new Date(order.createdAt).toLocaleString('en-US')}</div>
            <div><strong>Payment:</strong> ${order.paymentMethod}</div>
            ${order.gcashReference ? `<div><strong>GCash Ref:</strong> ${order.gcashReference}</div>` : ''}
            ${order.bookingId ? `<div><strong>Court Ref:</strong> ${order.bookingId}</div>` : ''}
            ${order.notes ? `<div><strong>Notes:</strong> ${order.notes}</div>` : ''}
          </div>
          <div class="items">
            ${itemsHtml}
          </div>
          <div class="total">
            <span>TOTAL:</span>
            <span>₱${Number(order.totalAmount).toLocaleString()}</span>
          </div>
          ${
            order.paymentMethod === 'CASH' && order.cashTendered !== undefined && order.cashTendered !== null
              ? `
            <div style="display: flex; justify-content: space-between; font-size: 12px; color: #555;">
              <span>Cash Tendered:</span>
              <span>₱${Number(order.cashTendered).toLocaleString()}</span>
            </div>
            <div style="display: flex; justify-content: space-between; font-size: 12px; color: #555;">
              <span>Change:</span>
              <span>₱${Number(order.changeGiven || 0).toLocaleString()}</span>
            </div>
          `
              : ''
          }
          <div class="footer">
            <p>Thank you for playing at Dinking Station!</p>
          </div>
          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handleExportPosCsv = () => {
    if (posFilteredOrders.length === 0) {
      alert('No orders to export for the selected filter.');
      return;
    }

    const headers = [
      'Order Number',
      'Date',
      'Time',
      'Payment Method',
      'Total Amount (PHP)',
      'Cash Tendered',
      'Change Given',
      'GCash Reference',
      'Booking ID',
      'Notes',
      'Items Purchased'
    ];

    const rows = posFilteredOrders.map((o) => {
      const d = new Date(o.createdAt);
      const datePart = d.toLocaleDateString('en-US');
      const timePart = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
      const itemsStr = (o.items || [])
        .map((it) => `${it.quantity}x ${it.productName} (₱${it.unitPrice})`)
        .join('; ');

      return [
        `"${o.orderNumber}"`,
        `"${datePart}"`,
        `"${timePart}"`,
        `"${o.paymentMethod}"`,
        o.totalAmount,
        o.cashTendered !== null && o.cashTendered !== undefined ? o.cashTendered : '',
        o.changeGiven !== null && o.changeGiven !== undefined ? o.changeGiven : '',
        `"${(o.gcashReference || '').replace(/"/g, '""')}"`,
        `"${(o.bookingId || '').replace(/"/g, '""')}"`,
        `"${(o.notes || '').replace(/"/g, '""')}"`,
        `"${itemsStr.replace(/"/g, '""')}"`
      ].join(',');
    });

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `dinking-station-pos-orders-${todayStr || 'export'}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleLoadMorePosOrders = async () => {
    try {
      setPosHistoryLoading(true);
      const offset = posOrders.length;
      const res = await fetch(`/api/pos/orders?limit=200&offset=${offset}`);
      const data = await res.json();
      if (data.success && data.orders) {
        setPosOrders((prev) => {
          const existingIds = new Set(prev.map((o) => o.id));
          const newOrders = data.orders.filter((o: PosOrder) => !existingIds.has(o.id));
          return [...prev, ...newOrders];
        });
        setPosServerHasMore(Boolean(data.pagination?.hasMore));
      }
    } catch (err) {
      console.error('Error loading more POS orders:', err);
    } finally {
      setPosHistoryLoading(false);
    }
  };

  // Calculate statistics
  const todayBookingsCount = todayStr ? bookings.filter((b) => b.bookingStatus !== 'CANCELLED' && b.bookingDate === todayStr).length : 0;
  const pendingPaymentCount = totalAwaitingActionCount;
  const pendingProofsCount = bookings.filter((b) => b.bookingStatus !== 'CANCELLED' && (b.paymentStatus === 'VERIFICATION_PENDING' || (b.paymentMethod === 'GCASH' && b.paymentStatus !== 'PAID' && b.receiptUrl))).length;

  // Live banner preview calculation using shared computeNoticeBannerText
  const previewBannerText = computeNoticeBannerText({
    noticeBannerEnabled: true,
    isBookingDisabled: settingsIsBookingDisabled,
    closureBannerText: settingsClosureBannerText,
    closureStartDate: settingsClosureStartDate,
    closureEndDate: settingsClosureEndDate,
    closureStartTime: settingsClosureStartTime,
    closureEndTime: settingsClosureEndTime,
    todayStr,
    inactiveCourtNames: courts.filter((c) => c.isActive === 0).map((c) => c.name),
    activeCourtCount: courts.filter((c) => c.isActive === 1).length,
  });
  const getFilterStartDate = () => {
    if (!currentDate) return '1970-01-01';
    const d = new Date(currentDate.getTime());
    if (timeFilter === 'TODAY') {
      return todayStr || getLocalDateStr(d);
    }
    if (timeFilter === 'DATE') {
      return selectedAnalyticsDate || todayStr || getLocalDateStr(d);
    }
    if (timeFilter === 'RANGE') {
      return selectedAnalyticsDate || todayStr || getLocalDateStr(d);
    }
    if (timeFilter === 'WEEK') {
      d.setDate(d.getDate() - 6); // Last 7 days
      return getLocalDateStr(d);
    }
    if (timeFilter === 'MONTH') {
      d.setDate(1); // Start of current month
      return getLocalDateStr(d);
    }
    return '1970-01-01'; // ALL
  };

  const filterStartDateStr = getFilterStartDate();

  // Filtered Bookings for the selected timeframe - includes all non-cancelled bookings on the reservation date
  const analyticsBookings = bookings.filter((b) => {
    if (b.bookingStatus === 'CANCELLED') return false;

    if (timeFilter === 'TODAY') {
      return todayStr ? b.bookingDate === todayStr : true;
    }
    if (timeFilter === 'DATE') {
      return selectedAnalyticsDate ? b.bookingDate === selectedAnalyticsDate : true;
    }
    if (timeFilter === 'RANGE') {
      if (!selectedAnalyticsDate) return true;
      const end = selectedAnalyticsDateEnd || selectedAnalyticsDate;
      return b.bookingDate >= selectedAnalyticsDate && b.bookingDate <= end;
    }
    if (timeFilter === 'WEEK') {
      return b.bookingDate >= filterStartDateStr && b.bookingDate <= (todayStr || '9999-99-99');
    }
    if (timeFilter === 'MONTH') {
      if (!currentDate) return true;
      const curYear = currentDate.getFullYear();
      const curMonth = String(currentDate.getMonth() + 1).padStart(2, '0');
      return (b.bookingDate || '').startsWith(`${curYear}-${curMonth}`);
    }
    return true; // ALL
  });

  // Filtered Store Orders for the selected timeframe (attributed to purchase date)
  const analyticsOrders = posOrders.filter((o) => {
    if (!o.createdAt) return false;
    const orderDate = o.createdAt.split('T')[0];
    if (timeFilter === 'TODAY') return todayStr ? orderDate === todayStr : true;
    if (timeFilter === 'DATE') return selectedAnalyticsDate ? orderDate === selectedAnalyticsDate : true;
    if (timeFilter === 'RANGE') {
      if (!selectedAnalyticsDate) return true;
      const end = selectedAnalyticsDateEnd || selectedAnalyticsDate;
      return orderDate >= selectedAnalyticsDate && orderDate <= end;
    }
    if (timeFilter === 'WEEK') return orderDate >= filterStartDateStr && orderDate <= (todayStr || '9999-99-99');
    if (timeFilter === 'MONTH') {
      if (!currentDate) return true;
      const curYear = currentDate.getFullYear();
      const curMonth = String(currentDate.getMonth() + 1).padStart(2, '0');
      return orderDate.startsWith(`${curYear}-${curMonth}`);
    }
    return true; // ALL
  });

  // Breakdown: Regular Hourly Court Rentals
  const standardBookings = analyticsBookings.filter((b) => b.bookingType !== 'OPEN_PLAY');
  const standardCourtRev = standardBookings.reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);
  const standardPaidBookings = standardBookings.filter((b) => b.paymentStatus === 'PAID');
  const standardCourtPaidRev = standardPaidBookings.reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);

  // Breakdown: Morning Open Play Passes (130/pass)
  const openPlayBookings = analyticsBookings.filter((b) => b.bookingType === 'OPEN_PLAY');
  const openPlayRev = openPlayBookings.reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);
  const openPlayPaidBookings = openPlayBookings.filter((b) => b.paymentStatus === 'PAID');
  const openPlayPaidRev = openPlayPaidBookings.reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);

  // Confirmed Court & Open Play Revenue (Headline figure)
  const analyticsCourtPaidRev = standardCourtPaidRev + openPlayPaidRev;

  // Pending Collections at Desk / Counter (kept strictly separate)
  const pendingCourtBookings = analyticsBookings.filter((b) => b.paymentStatus !== 'PAID');
  const analyticsCourtPendingRev = pendingCourtBookings.reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);
  const analyticsCourtRev = standardCourtRev + openPlayRev;

  // Mini Store Sales & Combined Total Confirmed Revenue
  const analyticsStoreRev = analyticsOrders.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
  const analyticsTotalPaidRev = analyticsCourtPaidRev + analyticsStoreRev;
  const analyticsTotalRev = analyticsCourtRev + analyticsStoreRev;

  // Separate Cash vs GCash Collections (Strictly Confirmed Paid for 100% Reconciliation with analyticsTotalPaidRev)
  const analyticsPaidBookings = analyticsBookings.filter((b) => b.paymentStatus === 'PAID');
  const analyticsCashPaidCourt = analyticsPaidBookings.filter((b) => (b.paymentMethod || 'CASH') === 'CASH').reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);
  const analyticsCashPaidStore = analyticsOrders.filter((o) => (o.paymentMethod || 'CASH') === 'CASH').reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
  const analyticsCashPaidTotal = analyticsCashPaidCourt + analyticsCashPaidStore;

  const analyticsGcashPaidCourt = analyticsPaidBookings.filter((b) => b.paymentMethod === 'GCASH').reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);
  const analyticsGcashPaidStore = analyticsOrders.filter((o) => o.paymentMethod === 'GCASH').reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
  const analyticsGcashPaidTotal = analyticsGcashPaidCourt + analyticsGcashPaidStore;

  // Pending Collections at Counter / Verification (Isolated, never added into confirmed revenue)
  const analyticsPendingCashCourt = pendingCourtBookings.filter((b) => (b.paymentMethod || 'CASH') === 'CASH').reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);
  const analyticsPendingGcashCourt = pendingCourtBookings.filter((b) => b.paymentMethod === 'GCASH').reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);

  // Chart Series generator (Responsive for mobile screens)
  const chartDays: Array<{ label: string; mobileLabel: string; dateStr: string; courtRev: number; storeRev: number; total: number }> = [];
  if (timeFilter === 'TODAY' || timeFilter === 'DATE') {
    // 5 contiguous intervals covering 6:00 AM – 12:00 AM with zero gaps
    const intervals = [
      { label: '6AM–10AM', mobileLabel: '6–10a', startH: 6, endH: 10 },
      { label: '10AM–2PM', mobileLabel: '10–2p', startH: 10, endH: 14 },
      { label: '2PM–6PM', mobileLabel: '2–6p', startH: 14, endH: 18 },
      { label: '6PM–10PM', mobileLabel: '6–10p', startH: 18, endH: 22 },
      { label: '10PM–12AM', mobileLabel: '10–12a', startH: 22, endH: 24 }
    ];
    intervals.forEach(({ label, mobileLabel, startH, endH }) => {
      const cRev = analyticsBookings
        .filter((b) => {
          const h = parseInt((b.startTime || '0').split(':')[0], 10);
          return h >= startH && h < endH;
        })
        .reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);

      const sRev = analyticsOrders
        .filter((o) => {
          if (!o.createdAt) return false;
          const timePart = o.createdAt.split('T')[1] || '';
          const h = parseInt(timePart.split(':')[0] || '0', 10);
          return h >= startH && h < endH;
        })
        .reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);

      chartDays.push({ label, mobileLabel, dateStr: label, courtRev: cRev, storeRev: sRev, total: cRev + sRev });
    });
  } else if (timeFilter === 'RANGE' && selectedAnalyticsDate) {
    // Daily series across the chosen date range
    const startObj = new Date(selectedAnalyticsDate + 'T00:00:00');
    const endObj = new Date((selectedAnalyticsDateEnd || selectedAnalyticsDate) + 'T00:00:00');
    const diffDays = Math.min(31, Math.max(1, Math.round((endObj.getTime() - startObj.getTime()) / (1000 * 60 * 60 * 24)) + 1));

    for (let i = 0; i < diffDays; i++) {
      const d = new Date(startObj.getTime());
      d.setDate(d.getDate() + i);
      const dStr = getLocalDateStr(d);
      const shortLabel = d.toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric' });
      const mobileLabel = `${d.toLocaleDateString('en-US', { weekday: 'narrow' })} ${d.getDate()}`;

      const cRev = analyticsBookings
        .filter((b) => b.bookingDate === dStr)
        .reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);

      const sRev = analyticsOrders
        .filter((o) => (o.createdAt || '').split('T')[0] === dStr)
        .reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);

      chartDays.push({ label: shortLabel, mobileLabel, dateStr: dStr, courtRev: cRev, storeRev: sRev, total: cRev + sRev });
    }
  } else if (timeFilter === 'MONTH' && currentDate) {
    // 4 Weeks of the current month (fits mobile screen perfectly)
    const curYear = currentDate.getFullYear();
    const curMonth = currentDate.getMonth();
    const lastDayOfMonth = new Date(curYear, curMonth + 1, 0).getDate();

    const weeks = [
      { label: 'Days 1-7', mobileLabel: 'Wk 1', startDay: 1, endDay: 7 },
      { label: 'Days 8-14', mobileLabel: 'Wk 2', startDay: 8, endDay: 14 },
      { label: 'Days 15-21', mobileLabel: 'Wk 3', startDay: 15, endDay: 21 },
      { label: `Days 22-${lastDayOfMonth}`, mobileLabel: 'Wk 4', startDay: 22, endDay: lastDayOfMonth }
    ];

    weeks.forEach(({ label, mobileLabel, startDay, endDay }) => {
      const cRev = bookings
        .filter((b) => {
          if (b.bookingStatus === 'CANCELLED') return false;
          const targetDate = b.bookingDate;
          if (!targetDate) return false;
          const [by, bm, bd] = targetDate.split('-').map(Number);
          return by === curYear && bm === curMonth + 1 && bd >= startDay && bd <= endDay;
        })
        .reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);

      const sRev = posOrders
        .filter((o) => {
          if (!o.createdAt) return false;
          const targetDate = o.createdAt.split('T')[0];
          const [oy, om, od] = targetDate.split('-').map(Number);
          return oy === curYear && om === curMonth + 1 && od >= startDay && od <= endDay;
        })
        .reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);

      chartDays.push({ label, mobileLabel, dateStr: label, courtRev: cRev, storeRev: sRev, total: cRev + sRev });
    });
  } else if (currentDate) {
    // Past 7 days (WEEK and ALL)
    for (let i = 6; i >= 0; i--) {
      const d = new Date(currentDate.getTime());
      d.setDate(d.getDate() - i);
      const dStr = getLocalDateStr(d);
      const shortLabel = d.toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric' });
      const mobileLabel = `${d.toLocaleDateString('en-US', { weekday: 'narrow' })} ${d.getDate()}`;

      const cRev = bookings
        .filter((b) => {
          if (b.bookingStatus === 'CANCELLED') return false;
          return b.bookingDate === dStr;
        })
        .reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);

      const sRev = posOrders
        .filter((o) => o.createdAt && o.createdAt.startsWith(dStr))
        .reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);

      chartDays.push({ label: shortLabel, mobileLabel, dateStr: dStr, courtRev: cRev, storeRev: sRev, total: cRev + sRev });
    }
  }

  // Store Gross, COGS & Net Profit (computed from each sold item's product costPrice)
  const productCostById = new Map<string, number>();
  products.forEach((p) => {
    productCostById.set(p.id, Number(p.costPrice || 0));
  });

  const analyticsStoreCost = analyticsOrders.reduce((orderSum, order) => {
    const itemsCost = (order.items || []).reduce((itemSum, item) => {
      const unitCost = productCostById.get(item.productId) || 0;
      return itemSum + unitCost * Number(item.quantity || 0);
    }, 0);
    return orderSum + itemsCost;
  }, 0);

  const analyticsStoreNet = analyticsStoreRev - analyticsStoreCost;
  const analyticsStoreMarginPct =
    analyticsStoreRev > 0 ? Math.round((analyticsStoreNet / analyticsStoreRev) * 100) : 0;
  const analyticsTotalNetRev = analyticsTotalPaidRev - analyticsStoreCost;

  const maxChartBar = Math.max(...chartDays.map((c) => c.total), 100);

  // All-time Grand Total Revenues (ONLY verified & paid bookings count as income)
  const courtRevenue = bookings
    .filter((b) => b.bookingStatus !== 'CANCELLED' && b.paymentStatus === 'PAID')
    .reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);
  const storeRevenue = posOrders.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
  const combinedTotalRevenue = courtRevenue + storeRevenue;

  // Inventory stats
  const lowStockProducts = products.filter((p) => p.isActive === 1 && p.stock <= p.lowStockThreshold);
  const lowStockCount = lowStockProducts.length;

  // Inventory filter & categories
  const inventoryCategories = useMemo(() => {
    const defaultCats = ['DRINKS', 'BALLS_GEAR', 'RENTALS', 'SNACKS', 'OTHER'];
    const cats = new Set<string>(defaultCats);
    products.forEach((p) => {
      if (p.category) cats.add(p.category);
    });
    return Array.from(cats);
  }, [products]);

  const filteredInventoryProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesCat = inventoryCategoryFilter === 'ALL' || p.category === inventoryCategoryFilter;
      const matchesQuery = !inventorySearchQuery.trim() || p.name.toLowerCase().includes(inventorySearchQuery.toLowerCase());
      return matchesCat && matchesQuery;
    });
  }, [products, inventoryCategoryFilter, inventorySearchQuery]);

  // Filtered Proofs for Payment Proof Center
  const filteredProofs = bookings.filter((b) => {
    // Only bookings that paid via GCASH or have a receipt uploaded or are pending verification
    const hasProofOrGcash = b.paymentMethod === 'GCASH' || Boolean(b.receiptUrl) || b.paymentStatus === 'VERIFICATION_PENDING';
    if (!hasProofOrGcash) return false;

    if (proofFilter === 'PENDING') {
      return b.bookingStatus !== 'CANCELLED' && (b.paymentStatus === 'VERIFICATION_PENDING' || (b.paymentStatus !== 'PAID' && b.paymentMethod === 'GCASH'));
    }
    if (proofFilter === 'PAID') {
      return b.paymentStatus === 'PAID';
    }
    if (proofFilter === 'CANCELLED') {
      return b.bookingStatus === 'CANCELLED';
    }
    return true; // 'ALL'
  });

  // If Not Authenticated, show Login Form
  if (!isAuthenticated) {
    return (
      <div className="admin-ds-theme min-h-screen bg-[var(--bg-canvas)] flex flex-col items-center justify-center p-4 transition-colors">
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-6 sm:p-8 shadow-[0_20px_50px_-24px_rgba(13,37,63,0.3)]"
        >
          <div className="flex justify-between items-center mb-6">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={siteConfig.logo}
                alt={siteConfig.brandName}
                className="h-12 w-12 object-contain"
              />
              <div>
                <span className="font-display text-2xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)] block leading-none">
                  {siteConfig.brandName}
                </span>
                <span className="text-xs text-[var(--brand-teal)] font-medium">
                  Club Operations
                </span>
              </div>
            </div>

            {/* Theme Toggle Button */}
            <button
              onClick={toggleTheme}
              className="w-10 h-10 rounded-xl bg-[var(--bg-canvas)] text-[var(--ink-primary)] border border-[var(--border-hairline)] hover:border-[var(--brand-teal)] flex items-center justify-center transition-colors cursor-pointer"
              title="Toggle Theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-[var(--brand-gold)]" /> : <Moon className="w-4 h-4 text-[var(--brand-teal)]" />}
            </button>
          </div>

          <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)]">
            Admin Portal
          </h2>
          <p className="text-xs text-[var(--ink-muted)] mt-1">
            Enter your staff or owner passcode to manage bookings, courts, and POS.
          </p>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Admin Passcode / PIN
              </label>
              <input
                type="password"
                required
                autoFocus
                placeholder="Enter Admin PIN"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                className="w-full h-12 px-4 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] rounded-xl text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--brand-teal)] text-center tracking-widest text-base"
              />
            </div>

            {authError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full h-12 rounded-xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[#0d253f] font-bold text-sm transition-colors cursor-pointer"
            >
              {authLoading ? 'Verifying...' : 'Unlock Dashboard'}
            </button>

            <div className="text-center pt-2">
              <Link href="/" className="text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors">
                Back to Booking Page
              </Link>
            </div>
          </form>
        </motion.div>
      </div>
    );
  }

  // Admin Dashboard
  const inactiveCourtsList = courts.filter((c) => c.isActive === 0);
  const normalizedGcashDigits = (settingsNumber || settings?.gcashNumber || '').replace(/\D/g, '');
  const isGcashPlaceholder =
    !(settingsQrUrl || settings?.gcashQrUrl) &&
    (!normalizedGcashDigits || normalizedGcashDigits === '09170000000');

  const formatAdminDate = (dateStr?: string) => {
    if (!dateStr) return 'this date';
    const parts = dateStr.split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
    return new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  // Real-time overlap check for the Add Booking modal
  const addBookingConflict = (() => {
    if (!isAddBookingModalOpen || addBookingType !== 'STANDARD' || !addCourtId || !addBookingDate) return null;
    const newStart = parseTimeToMinutes(addStartTime);
    const newEnd = parseTimeToMinutes(addEndTime);
    if (newStart === null || newEnd === null || newEnd <= newStart) return null;
    return bookings.find((b) => {
      if (b.bookingStatus === 'CANCELLED' || b.bookingType === 'OPEN_PLAY') return false;
      if (b.courtId !== addCourtId || b.bookingDate !== addBookingDate) return false;
      const bStart = parseTimeToMinutes(b.startTime);
      const bEnd = parseTimeToMinutes(b.endTime);
      if (bStart === null || bEnd === null) return false;
      return newStart < bEnd && newEnd > bStart;
    }) || null;
  })();

  const urgentAlertsCount =
    (pendingProofsCount > 0 ? 1 : 0) +
    (isGcashPlaceholder ? 1 : 0) +
    (lowStockCount > 0 ? 1 : 0) +
    (analyticsPendingCashCourt > 0 ? 1 : 0) +
    (settingsIsBookingDisabled || inactiveCourtsList.length > 0 ? 1 : 0);

  // Next upcoming non-cancelled standard court bookings (today onward, sorted chronologically)
  const upcomingBookings = (() => {
    const now = new Date();
    const phNow = new Date(now.getTime() + (8 * 60 + now.getTimezoneOffset()) * 60000);
    const currentDateStr =
      todayStr ||
      `${phNow.getFullYear()}-${String(phNow.getMonth() + 1).padStart(2, '0')}-${String(phNow.getDate()).padStart(2, '0')}`;
    const currentMinutes = phNow.getHours() * 60 + phNow.getMinutes();

    return bookings
      .filter((b) => {
        if (b.bookingStatus === 'CANCELLED') return false;
        if (b.bookingType === 'OPEN_PLAY') return false;
        if (!b.bookingDate || b.bookingDate < currentDateStr) return false;
        if (b.bookingDate === currentDateStr) {
          const endMins = parseTimeToMinutes(b.endTime);
          if (endMins !== null && endMins <= currentMinutes) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.bookingDate !== b.bookingDate) return a.bookingDate.localeCompare(b.bookingDate);
        return (a.startTime || '').localeCompare(b.startTime || '');
      })
      .slice(0, 6);
  })();

  // Today's Unli / Morning Open Play live details
  const todayOpenPlayBookings = todayStr
    ? bookings.filter(
        (b) => b.bookingStatus !== 'CANCELLED' && b.bookingType === 'OPEN_PLAY' && b.bookingDate === todayStr
      )
    : [];

  const openPlayCapacityNum = Math.max(1, Number(settingsOpenPlayCapacity || settings?.openPlayCapacity || 16));
  const openPlayPriceNum = Number(settingsOpenPlayPrice || settings?.openPlayPrice || 130);
  const openPlayStartLabel = formatTime12h(settingsOpenPlayStartTime || settings?.openPlayStartTime || '06:00');
  const openPlayEndLabel = formatTime12h(settingsOpenPlayEndTime || settings?.openPlayEndTime || '11:00');
  const openPlayFillPct = Math.min(100, Math.round((todayOpenPlayBookings.length / openPlayCapacityNum) * 100));
  const openPlaySpotsLeft = Math.max(0, openPlayCapacityNum - todayOpenPlayBookings.length);

  const adminNavTabs: Array<{
    id: 'dashboard' | 'bookings' | 'proofs' | 'store' | 'settings';
    label: string;
    icon: React.ReactNode;
    badge?: number;
    badgeTone?: 'amber' | 'rose';
  }> = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: <LayoutDashboard className="w-4 h-4 flex-shrink-0" />,
      badge: urgentAlertsCount > 0 ? urgentAlertsCount : undefined,
      badgeTone: pendingProofsCount > 0 || lowStockCount > 0 ? 'rose' : 'amber'
    },
    { id: 'bookings', label: 'Bookings', icon: <Calendar className="w-4 h-4 flex-shrink-0" /> },
    {
      id: 'proofs',
      label: 'Payment Proofs',
      icon: <Receipt className="w-4 h-4 flex-shrink-0" />,
      badge: pendingProofsCount > 0 ? pendingProofsCount : undefined,
      badgeTone: 'amber'
    },
    {
      id: 'store',
      label: 'Store & POS',
      icon: <ShoppingBag className="w-4 h-4 flex-shrink-0" />,
      badge: lowStockCount > 0 ? lowStockCount : undefined,
      badgeTone: 'rose'
    },
    { id: 'settings', label: 'Settings', icon: <SlidersHorizontal className="w-4 h-4 flex-shrink-0" /> }
  ];

  const hasChartActivity = chartDays.some((b) => b.total > 0);
  const courtSharePct = analyticsTotalRev > 0 ? Math.round((analyticsCourtRev / analyticsTotalRev) * 100) : 0;
  const storeSharePct = analyticsTotalRev > 0 ? Math.max(0, 100 - courtSharePct) : 0;
  const cashSharePct = analyticsTotalPaidRev > 0 ? Math.round((analyticsCashPaidTotal / analyticsTotalPaidRev) * 100) : 0;
  const gcashSharePct = analyticsTotalPaidRev > 0 ? Math.max(0, 100 - cashSharePct) : 0;

  return (
    <div className="admin-ds-theme min-h-screen bg-[var(--bg-canvas)] text-[var(--ink-primary)] flex flex-col transition-colors duration-200">
      {/* Sculpted Topbar with Gliding Curved Folder-Tab Highlight (Deep Navy in Light, Elevated Court-Blue in Dark) */}
      <header className="sticky top-0 z-30 bg-[#0d253f] dark:bg-[#173652] text-[#f7f4ec] transition-colors duration-200">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 flex items-stretch justify-between gap-3">
          {/* Brand Identity directly on the deep-navy header */}
          <div className="flex items-center py-2.5 flex-shrink-0">
            <Link href="/" className="flex items-center gap-2.5 hover:opacity-90 transition-opacity">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={siteConfig.logo}
                alt={siteConfig.brandName}
                className="h-9 w-9 sm:h-10 sm:w-10 object-contain flex-shrink-0 drop-shadow-[0_3px_10px_rgba(0,0,0,0.35)]"
              />
              <div className="min-w-0">
                <span className="font-display text-xl sm:text-2xl font-extrabold uppercase tracking-tight leading-none text-[#f7f4ec] block whitespace-nowrap">
                  {siteConfig.brandName}
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#7ec5d4] block mt-0.5">
                  Admin Desk
                </span>
              </div>
            </Link>
          </div>

          {/* Center Gliding Sculpted Tab Rail (Desktop inline, flush to bottom edge, scroll-immune horizontal spring) */}
          <nav
            ref={desktopNavRef}
            aria-label="Admin sections"
            className="relative hidden xl:flex items-end gap-1 pt-2.5 flex-1 justify-center"
          >
            {desktopTabRect && (
              <motion.div
                initial={false}
                animate={{ x: desktopTabRect.left, width: desktopTabRect.width }}
                transition={
                  desktopTabRect.animate
                    ? { type: 'spring', stiffness: 420, damping: 34 }
                    : { duration: 0 }
                }
                className="absolute left-0 h-12 -bottom-[1px] bg-[var(--bg-canvas)] rounded-t-[20px] z-0 pointer-events-none"
              >
                {/* Left concave fillet */}
                <svg
                  viewBox="0 0 18 18"
                  aria-hidden="true"
                  className="w-[18px] h-[18px] absolute -left-[17px] bottom-0 text-[var(--bg-canvas)]"
                >
                  <path d="M18 0 L18 18 L0 18 A18 18 0 0 0 18 0 Z" fill="currentColor" />
                </svg>
                {/* Right concave fillet */}
                <svg
                  viewBox="0 0 18 18"
                  aria-hidden="true"
                  className="w-[18px] h-[18px] absolute -right-[17px] bottom-0 text-[var(--bg-canvas)]"
                >
                  <path d="M0 0 L0 18 L18 18 A18 18 0 0 1 0 0 Z" fill="currentColor" />
                </svg>
              </motion.div>
            )}
            {adminNavTabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    desktopTabRefs.current[tab.id] = el;
                  }}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
                  }}
                  className={`relative h-12 px-5 rounded-t-[20px] text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
                    isActive
                      ? 'text-[var(--ink-primary)] z-10'
                      : 'text-[#c9dae8] hover:text-white hover:bg-white/8'
                  }`}
                >
                  <span className="relative z-10 flex items-center gap-2">
                    <span className={isActive ? 'text-[var(--brand-teal)]' : ''}>{tab.icon}</span>
                    <span>{tab.label}</span>
                    {tab.badge !== undefined && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none tabular-nums ${
                          tab.badgeTone === 'rose'
                            ? 'bg-rose-600 text-white'
                            : 'bg-[#e6b01e] text-[#0d253f]'
                        }`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Right Utility Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 py-2.5 flex-shrink-0">
            <div
              className="hidden 2xl:flex items-center justify-center gap-1.5 w-[108px] px-2.5 h-9 rounded-full bg-white/8 text-[11px] text-[#bfd2e0] tabular-nums"
              title={lastSynced ? `Last synced at ${lastSynced}` : 'Syncing live data...'}
            >
              <span className={`w-2 h-2 rounded-full flex-shrink-0 ${isSyncing || !lastSynced ? 'bg-[#f2c138]' : 'bg-emerald-400'}`} />
              <span className="truncate">{lastSynced || 'Syncing...'}</span>
            </div>

            <button
              type="button"
              onClick={toggleSound}
              className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                soundEnabled
                  ? 'bg-[#e6b01e]/20 text-[#f2c138] border border-[#e6b01e]/35 hover:bg-[#e6b01e]/30'
                  : 'bg-white/10 text-[#9db4c7] hover:bg-white/15'
              }`}
              title={soundEnabled ? 'Booking chime is ON' : 'Booking chime is MUTED'}
              aria-label="Toggle Sound"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/18 text-[#f7f4ec] flex items-center justify-center transition-colors cursor-pointer"
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
              aria-label="Toggle Theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-[#f2c138]" /> : <Moon className="w-4 h-4 text-[#b7d6e3]" />}
            </button>

            <Link
              href="/"
              className="h-9 px-3 rounded-full bg-white/10 hover:bg-white/18 text-xs font-semibold text-[#f7f4ec] flex items-center transition-colors"
            >
              <span className="hidden sm:inline">View Site</span>
              <span className="sm:hidden">Site</span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              title="Log Out"
              aria-label="Log Out"
              className="h-9 px-3 rounded-full bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Log Out</span>
            </button>
          </div>
        </div>

        {/* Tablet & Mobile Gliding Sculpted Tab Rail (below 1280px, flush to bottom edge, scroll-immune horizontal spring) */}
        <nav
          ref={mobileNavRef}
          aria-label="Admin sections"
          className="relative xl:hidden border-t border-white/10 px-4 sm:px-6 pt-2 flex items-end gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {mobileTabRect && (
            <motion.div
              initial={false}
              animate={{ x: mobileTabRect.left, width: mobileTabRect.width }}
              transition={
                mobileTabRect.animate
                  ? { type: 'spring', stiffness: 420, damping: 34 }
                  : { duration: 0 }
              }
              className="absolute left-0 h-11 -bottom-[1px] bg-[var(--bg-canvas)] rounded-t-[18px] z-0 pointer-events-none"
            >
              <svg
                viewBox="0 0 14 14"
                aria-hidden="true"
                className="w-[14px] h-[14px] absolute -left-[13px] bottom-0 text-[var(--bg-canvas)]"
              >
                <path d="M14 0 L14 14 L0 14 A14 14 0 0 0 14 0 Z" fill="currentColor" />
              </svg>
              <svg
                viewBox="0 0 14 14"
                aria-hidden="true"
                className="w-[14px] h-[14px] absolute -right-[13px] bottom-0 text-[var(--bg-canvas)]"
              >
                <path d="M0 0 L0 14 L14 14 A14 14 0 0 1 0 0 Z" fill="currentColor" />
              </svg>
            </motion.div>
          )}
          {adminNavTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  mobileTabRefs.current[tab.id] = el;
                }}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
                }}
                className={`relative h-11 px-4 rounded-t-[18px] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap flex-shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[var(--ink-primary)] z-10'
                    : 'text-[#c9dae8] hover:text-white hover:bg-white/8'
                }`}
              >
                <span className="relative z-10 flex items-center gap-1.5">
                  <span className={isActive ? 'text-[var(--brand-teal)]' : ''}>{tab.icon}</span>
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none tabular-nums ${
                        tab.badgeTone === 'rose'
                          ? 'bg-rose-600 text-white'
                          : 'bg-[#e6b01e] text-[#0d253f]'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Floating Real-Time Toast for New Booking */}
      {newBookingAlert && (
        <div className="fixed top-20 right-4 z-50 max-w-sm w-full bg-white dark:bg-slate-900 border-2 border-lime-500 rounded-2xl shadow-2xl p-4 animate-in slide-in-from-top-4 fade-in duration-300">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-lime-500 text-slate-950 flex items-center justify-center flex-shrink-0 shadow-md">
                <Bell className="w-5 h-5 animate-bounce" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-black text-lime-600 dark:text-lime-400 uppercase tracking-wide">
                    New Booking Received!
                  </span>
                  <span className="w-2 h-2 rounded-full bg-lime-500 animate-ping" />
                </div>
                <h4 className="font-bold text-slate-900 dark:text-white text-sm truncate mt-0.5">
                  {newBookingAlert.clientName}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  {newBookingAlert.bookingDate} • {newBookingAlert.startTime} ({newBookingAlert.bookingCode})
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold">
                    ₱{newBookingAlert.totalAmount}
                  </span>
                  <button
                    onClick={() => {
                      setActiveTab('bookings');
                      setSearchQuery(newBookingAlert.bookingCode);
                      setNewBookingAlert(null);
                    }}
                    className="text-[11px] font-bold text-lime-600 dark:text-lime-400 hover:underline cursor-pointer"
                  >
                    View in Table →
                  </button>
                </div>
              </div>
            </div>
            <button
              onClick={() => setNewBookingAlert(null)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Admin Content */}
      <main className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-7 w-full flex-1">
        {/* TAB 0: DASHBOARD (Actionable Alerts + Revenue & Operations + Upcoming Schedules + Unli Play) */}
        {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {/* Actionable Alerts Rail */}
          {urgentAlertsCount > 0 ? (
            <section aria-label="Operational alerts" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {isGcashPlaceholder && (
                <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-400/70 dark:border-amber-600/50 flex items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-amber-500 text-[#0d253f] flex items-center justify-center flex-shrink-0">
                      <QrCode className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-amber-950 dark:text-amber-200">
                        GCash payment destination not set
                      </p>
                      <p className="text-xs text-amber-800/90 dark:text-amber-300/85 mt-0.5 truncate">
                        Placeholder number (0917-000-0000) &amp; no QR code uploaded yet.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsSection('payments');
                      setActiveTab('settings');
                    }}
                    className="h-9 px-3.5 rounded-xl bg-[#0d253f] text-[#f7f4ec] hover:opacity-90 text-xs font-bold flex-shrink-0 cursor-pointer transition-opacity"
                  >
                    Set Up
                  </button>
                </div>
              )}

              {pendingProofsCount > 0 && (
                <div className="p-4 rounded-2xl bg-[var(--brand-gold-soft)] border border-[var(--brand-gold)]/50 flex items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[var(--brand-gold)] text-[#0d253f] flex items-center justify-center flex-shrink-0">
                      <Receipt className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#5a3f03] dark:text-[var(--brand-gold)]">
                        {pendingProofsCount} GCash {pendingProofsCount === 1 ? 'proof needs' : 'proofs need'} verification
                      </p>
                      <p className="text-xs text-[#6f5212] dark:text-[#d8c48a] mt-0.5 truncate">
                        Review receipts to confirm pending court bookings.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('proofs')}
                    className="h-9 px-3.5 rounded-xl bg-[#0d253f] text-[#f7f4ec] hover:opacity-90 text-xs font-bold flex-shrink-0 cursor-pointer transition-opacity"
                  >
                    Verify
                  </button>
                </div>
              )}

              {lowStockCount > 0 && (
                <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/70 flex items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center flex-shrink-0">
                      <Package className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-rose-800 dark:text-rose-200">
                        {lowStockCount} store {lowStockCount === 1 ? 'item needs' : 'items need'} restock
                      </p>
                      <p className="text-xs text-rose-700/85 dark:text-rose-300/85 mt-0.5 truncate">
                        {lowStockProducts.slice(0, 2).map((p) => `${p.name} (${p.stock})`).join(', ')}
                        {lowStockProducts.length > 2 ? ` +${lowStockProducts.length - 2} more` : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('store');
                      setStoreSubTab('inventory');
                    }}
                    className="h-9 px-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex-shrink-0 cursor-pointer transition-colors"
                  >
                    Restock
                  </button>
                </div>
              )}

              {analyticsPendingCashCourt > 0 && (
                <div className="p-4 rounded-2xl bg-[var(--brand-teal-soft)] border border-[var(--brand-teal)]/35 flex items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[var(--brand-teal)] text-white flex items-center justify-center flex-shrink-0">
                      <Banknote className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[var(--ink-primary)] tabular-nums">
                        ₱{analyticsPendingCashCourt.toLocaleString()} cash to collect at desk
                      </p>
                      <p className="text-xs text-[var(--ink-secondary)] mt-0.5 truncate">
                        Unpaid cash reservations in current window.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPaymentMethodFilter('CASH');
                      setActiveTab('bookings');
                    }}
                    className="h-9 px-3.5 rounded-xl bg-[#0d253f] text-[#f7f4ec] hover:opacity-90 text-xs font-bold flex-shrink-0 cursor-pointer transition-opacity"
                  >
                    View
                  </button>
                </div>
              )}

              {(settingsIsBookingDisabled || inactiveCourtsList.length > 0) && (
                <div className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-amber-400/50 flex items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center flex-shrink-0">
                      <Wrench className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[var(--ink-primary)]">
                        {settingsIsBookingDisabled
                          ? 'Online bookings are paused'
                          : `${inactiveCourtsList.length} ${inactiveCourtsList.length === 1 ? 'court' : 'courts'} in maintenance`}
                      </p>
                      <p className="text-xs text-[var(--ink-muted)] mt-0.5 truncate">
                        {settingsIsBookingDisabled
                          ? 'Players cannot book slots until resumed.'
                          : inactiveCourtsList.map((c) => c.name).join(', ')}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsSection(settingsIsBookingDisabled ? 'availability' : 'courts');
                      setActiveTab('settings');
                    }}
                    className="h-9 px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--brand-teal)] text-[var(--ink-primary)] text-xs font-bold flex-shrink-0 cursor-pointer transition-colors"
                  >
                    Manage
                  </button>
                </div>
              )}
            </section>
          ) : (
            <div className="px-4 py-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-[var(--ink-secondary)]">
                <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
                <span className="font-semibold text-[var(--ink-primary)]">All operations clear</span>
                <span className="text-[var(--ink-muted)]">No pending GCash proofs, low-stock alerts, or court pauses.</span>
              </div>
              <span className="text-[var(--ink-muted)] tabular-nums">
                {courts.filter((c) => c.isActive === 1).length} of {courts.length} courts active
              </span>
            </div>
          )}

        {/* Consolidated Executive Financial & Analytics Command Center */}
        <section
          aria-label="Revenue and operations"
          className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-4 sm:p-6 shadow-[0_10px_30px_-18px_rgba(13,37,63,0.16)] mb-6 transition-colors"
        >
          {/* Top Row: Title, Compact KPI Summary (when collapsed), Timeframe Filter, & Collapse Toggle */}
          <div className={`flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${isAnalyticsExpanded ? 'pb-4 mb-5 border-b border-[var(--border-hairline)]' : ''}`}>
            <div className="flex flex-wrap items-center gap-3 min-w-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[var(--brand-teal-soft)] text-[var(--brand-teal)] flex items-center justify-center flex-shrink-0">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)] leading-none">
                    Revenue &amp; Operations
                  </h2>
                  {isAnalyticsExpanded && (
                    <p className="text-xs text-[var(--ink-muted)] mt-1">
                      Court bookings, mini store retail sales, and cash flow reconciliation.
                    </p>
                  )}
                </div>
              </div>

              {/* Compact Inline Summary Strip when collapsed */}
              {!isAnalyticsExpanded && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-0 sm:pl-4 sm:border-l border-[var(--border-hairline)] text-xs tabular-nums">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[var(--ink-muted)] font-medium">Paid:</span>
                    <span className="font-bold text-[var(--ink-primary)] text-sm">₱{analyticsTotalPaidRev.toLocaleString()}</span>
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[var(--ink-muted)] font-medium">Cash:</span>
                    <span className="font-semibold text-[var(--ink-primary)]">₱{analyticsCashPaidTotal.toLocaleString()}</span>
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[var(--ink-muted)] font-medium">GCash:</span>
                    <span className="font-semibold text-[var(--brand-teal)]">₱{analyticsGcashPaidTotal.toLocaleString()}</span>
                  </div>
                  {analyticsCourtPendingRev > 0 && (
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-[var(--ink-muted)] font-medium">Pending:</span>
                      <span className="font-semibold text-amber-700 dark:text-amber-400">₱{analyticsCourtPendingRev.toLocaleString()}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Timeframe Filter Controls & Expand/Collapse */}
            <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
              <div className="inline-flex items-center p-1 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                {(['TODAY', 'WEEK', 'MONTH', 'ALL'] as const).map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => {
                      setTimeFilter(tf);
                      if (tf === 'TODAY' && todayStr) setSelectedAnalyticsDate(todayStr);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      timeFilter === tf
                        ? 'bg-[#0d253f] dark:bg-[var(--brand-gold)] text-[#f7f4ec] dark:text-[#0d253f]'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {tf === 'TODAY' ? 'Today' : tf === 'WEEK' ? '7 Days' : tf === 'MONTH' ? 'Month' : 'All Time'}
                  </button>
                ))}
              </div>

              <div
                className={`inline-flex items-center gap-1 px-1.5 py-1 rounded-xl border transition-colors ${
                  timeFilter === 'DATE'
                    ? 'bg-[var(--brand-teal-soft)] border-[var(--brand-teal)] text-[var(--brand-teal)]'
                    : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--ink-secondary)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => stepAnalyticsDay(-1)}
                  className="p-1.5 rounded-lg hover:bg-[var(--bg-surface)] transition-colors cursor-pointer text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  title="Previous Day"
                  aria-label="Previous Day"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <input
                  type="date"
                  value={selectedAnalyticsDate || todayStr}
                  onChange={(e) => {
                    setSelectedAnalyticsDate(e.target.value);
                    setTimeFilter('DATE');
                  }}
                  className="bg-transparent font-bold text-xs text-[var(--ink-primary)] focus:outline-none cursor-pointer tabular-nums [color-scheme:light] dark:[color-scheme:dark]"
                  title="Pick a specific date"
                />
                <button
                  type="button"
                  onClick={() => stepAnalyticsDay(1)}
                  className="p-1.5 rounded-lg hover:bg-[var(--bg-surface)] transition-colors cursor-pointer text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  title="Next Day"
                  aria-label="Next Day"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (timeFilter === 'RANGE') {
                    setTimeFilter('TODAY');
                  } else {
                    setTimeFilter('RANGE');
                    if (!selectedAnalyticsDateEnd) setSelectedAnalyticsDateEnd(todayStr);
                  }
                }}
                className={`h-9 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer flex items-center gap-1.5 ${
                  timeFilter === 'RANGE'
                    ? 'bg-[var(--brand-gold)] text-[#0d253f] border-[#c4920f]'
                    : 'bg-[var(--bg-canvas)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:border-[var(--brand-teal)]'
                }`}
                title={timeFilter === 'RANGE' ? 'Close Range View' : 'Multi-day Date Range Audit'}
              >
                <CalendarRange className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Range</span>
              </button>
            </div>
          </div>

          {/* Range Picker Bar */}
          {timeFilter === 'RANGE' && (
            <div className="mb-5 p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-[var(--ink-primary)] flex items-center gap-1.5">
                  <CalendarRange className="w-3.5 h-3.5 text-[var(--brand-teal)]" />
                  Date Range:
                </span>
                <input
                  type="date"
                  value={selectedAnalyticsDate || todayStr}
                  onChange={(e) => setSelectedAnalyticsDate(e.target.value)}
                  className="px-2.5 py-1.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-lg text-xs font-bold text-[var(--ink-primary)] focus:outline-none focus:border-[var(--brand-teal)]"
                />
                <span className="text-[var(--ink-muted)] font-semibold">to</span>
                <input
                  type="date"
                  value={selectedAnalyticsDateEnd || selectedAnalyticsDate || todayStr}
                  onChange={(e) => setSelectedAnalyticsDateEnd(e.target.value)}
                  className="px-2.5 py-1.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-lg text-xs font-bold text-[var(--ink-primary)] focus:outline-none focus:border-[var(--brand-teal)]"
                />
              </div>

              <button
                type="button"
                onClick={() => setSyncTableWithDate(!syncTableWithDate)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer flex items-center gap-1.5 ${
                  syncTableWithDate
                    ? 'bg-[var(--brand-teal-soft)] border-[var(--brand-teal)] text-[var(--brand-teal)]'
                    : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--ink-muted)]'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${syncTableWithDate ? 'bg-[var(--brand-teal)]' : 'bg-[var(--ink-muted)]'}`} />
                Sync Table: {syncTableWithDate ? 'Active' : 'Off'}
              </button>
            </div>
          )}

          {/* Unified Brand-Harmonized KPI Strip (Zero Rainbow Drift) */}
          {isAnalyticsExpanded && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4 tabular-nums">
            {/* Card 1: Total Paid Revenue */}
            <button
              type="button"
              onClick={() => setSelectedPaymentMethodFilter('ALL')}
              className={`col-span-2 sm:col-span-1 min-h-[144px] text-left p-4 sm:p-5 rounded-xl border flex flex-col justify-between cursor-pointer transition-colors ${
                selectedPaymentMethodFilter === 'ALL'
                  ? 'bg-[#0d253f] dark:bg-[#143554] border-[#0d253f] dark:border-[var(--brand-teal)] text-[#f7f4ec]'
                  : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-[var(--ink-primary)]'
              }`}
              title="Click to show all payment methods in table"
            >
              <div>
                <div className={`flex items-center justify-between text-xs ${selectedPaymentMethodFilter === 'ALL' ? 'text-[#b5cedb]' : 'text-[var(--ink-muted)]'}`}>
                  <span className="font-semibold">
                    {timeFilter === 'TODAY'
                      ? "Today's revenue"
                      : timeFilter === 'DATE'
                      ? `Revenue (${selectedAnalyticsDate})`
                      : timeFilter === 'RANGE'
                      ? 'Period revenue'
                      : timeFilter === 'WEEK'
                      ? '7-day revenue'
                      : timeFilter === 'MONTH'
                      ? 'Monthly revenue'
                      : 'All-time revenue'}
                  </span>
                  <DollarSign className={`w-4 h-4 flex-shrink-0 ${selectedPaymentMethodFilter === 'ALL' ? 'text-[var(--brand-gold)]' : 'text-[var(--brand-teal)]'}`} />
                </div>
                <div className="flex items-baseline gap-1.5 mt-2.5">
                  <span className="font-display text-3xl sm:text-[2.15rem] font-extrabold tracking-tight leading-none">
                    ₱{analyticsTotalPaidRev.toLocaleString()}
                  </span>
                  <span className={`text-xs font-medium ${selectedPaymentMethodFilter === 'ALL' ? 'text-[#9cb9c9]' : 'text-[var(--ink-muted)]'}`}>gross</span>
                </div>
                <p className={`text-xs font-semibold mt-1 tabular-nums ${selectedPaymentMethodFilter === 'ALL' ? 'text-[var(--brand-gold)]' : 'text-[var(--brand-teal)]'}`}>
                  Net: ₱{analyticsTotalNetRev.toLocaleString()}
                </p>
              </div>
              <div className={`mt-3 pt-2.5 border-t text-xs space-y-1 ${selectedPaymentMethodFilter === 'ALL' ? 'border-white/15 text-[#d1e2ec]' : 'border-[var(--border-hairline)] text-[var(--ink-secondary)]'}`}>
                <div className="flex items-center justify-between font-medium">
                  <span>Cash: ₱{analyticsCashPaidTotal.toLocaleString()}</span>
                  <span>GCash: ₱{analyticsGcashPaidTotal.toLocaleString()}</span>
                </div>
                {analyticsCourtPendingRev > 0 && (
                  <p className="text-[var(--brand-gold)] font-semibold truncate">
                    Pending at desk: ₱{analyticsCourtPendingRev.toLocaleString()}
                  </p>
                )}
              </div>
            </button>

            {/* Card 2: Cash Revenue */}
            <button
              type="button"
              onClick={() => setSelectedPaymentMethodFilter((prev) => (prev === 'CASH' ? 'ALL' : 'CASH'))}
              className={`min-h-[144px] text-left p-4 sm:p-5 rounded-xl border flex flex-col justify-between cursor-pointer transition-colors ${
                selectedPaymentMethodFilter === 'CASH'
                  ? 'bg-[var(--brand-teal-soft)] border-[var(--brand-teal)]'
                  : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] hover:border-[var(--brand-teal)]'
              }`}
              title="Click to filter table to Cash bookings"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
                  <span className="font-semibold text-[var(--ink-secondary)]">Cash revenue</span>
                  <Banknote className="w-4 h-4 text-[var(--brand-teal)] flex-shrink-0" />
                </div>
                <span className="font-display text-3xl sm:text-[2.15rem] font-extrabold text-[var(--ink-primary)] mt-2.5 block tracking-tight leading-none">
                  ₱{analyticsCashPaidTotal.toLocaleString()}
                </span>
              </div>
              <div className="mt-4 pt-2.5 border-t border-[var(--border-hairline)] space-y-1 text-xs text-[var(--ink-secondary)]">
                <div className="flex items-center justify-between">
                  <span>Courts: ₱{analyticsCashPaidCourt.toLocaleString()}</span>
                  <span>Store: ₱{analyticsCashPaidStore.toLocaleString()}</span>
                </div>
                {analyticsPendingCashCourt > 0 ? (
                  <p className="text-amber-700 dark:text-amber-400 font-semibold truncate">
                    Uncollected: ₱{analyticsPendingCashCourt.toLocaleString()}
                  </p>
                ) : (
                  <p className="text-[var(--ink-muted)]">
                    {analyticsCashPaidTotal > 0 ? 'All cash collected' : 'No uncollected cash'}
                  </p>
                )}
              </div>
            </button>

            {/* Card 3: GCash Revenue */}
            <button
              type="button"
              onClick={() => setSelectedPaymentMethodFilter((prev) => (prev === 'GCASH' ? 'ALL' : 'GCASH'))}
              className={`min-h-[144px] text-left p-4 sm:p-5 rounded-xl border flex flex-col justify-between cursor-pointer transition-colors ${
                selectedPaymentMethodFilter === 'GCASH'
                  ? 'bg-[var(--brand-teal-soft)] border-[var(--brand-teal)]'
                  : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] hover:border-[var(--brand-teal)]'
              }`}
              title="Click to filter table to GCash bookings"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
                  <span className="font-semibold text-[var(--ink-secondary)]">GCash revenue</span>
                  <QrCode className="w-4 h-4 text-[var(--brand-teal)] flex-shrink-0" />
                </div>
                <span className="font-display text-3xl sm:text-[2.15rem] font-extrabold text-[var(--ink-primary)] mt-2.5 block tracking-tight leading-none">
                  ₱{analyticsGcashPaidTotal.toLocaleString()}
                </span>
              </div>
              <div className="mt-4 pt-2.5 border-t border-[var(--border-hairline)] space-y-1 text-xs text-[var(--ink-secondary)]">
                <div className="flex items-center justify-between">
                  <span>Courts: ₱{analyticsGcashPaidCourt.toLocaleString()}</span>
                  <span>Store: ₱{analyticsGcashPaidStore.toLocaleString()}</span>
                </div>
                {pendingProofsCount > 0 ? (
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveTab('proofs');
                    }}
                    className="text-amber-700 dark:text-amber-400 hover:underline cursor-pointer font-semibold block truncate"
                  >
                    {pendingProofsCount} proof{pendingProofsCount === 1 ? '' : 's'} to verify →
                  </span>
                ) : (
                  <p className="text-[var(--ink-muted)]">
                    {analyticsGcashPaidTotal > 0 ? 'All proofs verified' : 'No pending proofs'}
                  </p>
                )}
              </div>
            </button>

            {/* Card 4: Court & Open Play Revenue */}
            <div className="min-h-[144px] p-4 sm:p-5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
                  <span className="font-semibold text-[var(--ink-secondary)]">Court &amp; Open Play</span>
                  <Calendar className="w-4 h-4 text-[var(--brand-gold)] flex-shrink-0" />
                </div>
                <div className="flex items-baseline gap-1.5 mt-2.5">
                  <span className="font-display text-3xl sm:text-[2.15rem] font-extrabold text-[var(--ink-primary)] tracking-tight leading-none">
                    ₱{analyticsCourtPaidRev.toLocaleString()}
                  </span>
                  <span className="text-xs font-medium text-[var(--ink-muted)]">paid</span>
                </div>
              </div>
              <div className="mt-4 pt-2.5 border-t border-[var(--border-hairline)] space-y-1 text-xs text-[var(--ink-secondary)]">
                <div className="flex items-center justify-between">
                  <span>Hourly</span>
                  <span className="font-semibold text-[var(--ink-primary)]">₱{standardCourtPaidRev.toLocaleString()}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Open Play</span>
                  <span className="font-semibold text-[var(--ink-primary)]">₱{openPlayPaidRev.toLocaleString()}</span>
                </div>
              </div>
            </div>

            {/* Card 5: Mini Store Sales (Gross, COGS & Net Profit) */}
            <div className="min-h-[144px] p-4 sm:p-5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
                  <span className="font-semibold text-[var(--ink-secondary)]">Mini Store sales</span>
                  <ShoppingBag className="w-4 h-4 text-[var(--brand-teal)] flex-shrink-0" />
                </div>
                <div className="flex items-baseline gap-1.5 mt-2.5">
                  <span className="font-display text-3xl sm:text-[2.15rem] font-extrabold text-[var(--ink-primary)] tracking-tight leading-none">
                    ₱{analyticsStoreRev.toLocaleString()}
                  </span>
                  <span className="text-xs font-medium text-[var(--ink-muted)]">gross</span>
                </div>
                <p className="text-xs font-bold text-[var(--brand-teal)] mt-1 tabular-nums">
                  Net: ₱{analyticsStoreNet.toLocaleString()}
                  {analyticsStoreRev > 0 ? ` (${analyticsStoreMarginPct}%)` : ''}
                </p>
              </div>
              <div className="mt-3 pt-2.5 border-t border-[var(--border-hairline)] space-y-1 text-xs text-[var(--ink-secondary)]">
                <div className="flex items-center justify-between">
                  <span>Cost: ₱{analyticsStoreCost.toLocaleString()}</span>
                  <span>
                    {analyticsOrders.length} {analyticsOrders.length === 1 ? 'order' : 'orders'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[var(--ink-muted)]">
                  <span>Cash: ₱{analyticsCashPaidStore.toLocaleString()}</span>
                  <span>GCash: ₱{analyticsGcashPaidStore.toLocaleString()}</span>
                </div>
              </div>
            </div>
          </div>
          )}

          {/* Visual Graphs & Breakdown Row (Equal Height Alignment) */}
          {isAnalyticsExpanded && (
            <div className="mt-5 pt-5 border-t border-[var(--border-hairline)] grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Dual-Series Bar Graph (Gold for Courts, Teal for Store) */}
              <div className="lg:col-span-8 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <span className="text-sm font-bold text-[var(--ink-primary)]">
                      {timeFilter === 'TODAY'
                        ? "Today's Revenue by Time Window"
                        : timeFilter === 'DATE'
                        ? `${selectedAnalyticsDate} Revenue by Time Window`
                        : timeFilter === 'RANGE'
                        ? 'Period Revenue Trends'
                        : 'Daily Revenue Trends'}
                    </span>
                    <span className="text-xs text-[var(--ink-muted)]">
                      Court Rentals &amp; Mini Store
                    </span>
                  </div>

                  <div className="flex items-center gap-4 text-xs font-semibold text-[var(--ink-secondary)]">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[var(--brand-gold)]" />
                      Courts
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[var(--brand-teal)]" />
                      Store
                    </span>
                  </div>
                </div>

                {/* Bar Graph Canvas — stretches cleanly to match the right breakdown stack */}
                <div className="w-full flex-1 flex overflow-x-auto custom-scrollbar">
                  <div className="relative min-h-[244px] flex-1 min-w-[280px] w-full rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-4 flex flex-col justify-end">
                    {/* Subtle horizontal reference lines */}
                    <div className="pointer-events-none absolute inset-x-4 top-5 bottom-10 flex flex-col justify-between">
                      <div className="border-t border-dashed border-[var(--border-hairline)]" />
                      <div className="border-t border-dashed border-[var(--border-hairline)]" />
                      <div className="border-t border-[var(--border-hairline)]" />
                    </div>

                    {!hasChartActivity ? (
                      <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center px-4">
                        <p className="text-sm font-semibold text-[var(--ink-primary)]">
                          No paid revenue recorded in this window yet
                        </p>
                        <p className="text-xs text-[var(--ink-muted)] mt-1">
                          Confirmed court bookings and POS checkout orders will chart automatically by time slot.
                        </p>
                      </div>
                    ) : (
                      <div className="relative z-10 flex-1 flex items-end justify-between gap-2 sm:gap-4 pb-1">
                        {chartDays.map((bar, idx) => {
                          const courtHeight = maxChartBar > 0 && bar.courtRev > 0 ? Math.max((bar.courtRev / maxChartBar) * 100, 6) : 0;
                          const storeHeight = maxChartBar > 0 && bar.storeRev > 0 ? Math.max((bar.storeRev / maxChartBar) * 100, 6) : 0;

                          return (
                            <div key={idx} className="flex-1 min-w-0 flex flex-col items-center h-full justify-end group px-0.5">
                              <div className="opacity-0 group-hover:opacity-100 transition-opacity bg-[#0d253f] text-[#f7f4ec] text-[11px] rounded-lg px-2 py-0.5 mb-1.5 pointer-events-none whitespace-nowrap shadow-md z-10 tabular-nums font-semibold">
                                ₱{bar.total.toLocaleString()}
                              </div>
                              <div className="w-full max-w-[34px] flex items-end justify-center gap-1 h-[78%]">
                                <div
                                  style={{ height: `${courtHeight}%` }}
                                  className="w-1/2 bg-[var(--brand-gold)] rounded-t-md transition-all duration-300"
                                  title={`Courts: ₱${bar.courtRev.toLocaleString()}`}
                                />
                                <div
                                  style={{ height: `${storeHeight}%` }}
                                  className="w-1/2 bg-[var(--brand-teal)] rounded-t-md transition-all duration-300"
                                  title={`Store: ₱${bar.storeRev.toLocaleString()}`}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* X-Axis Labels */}
                    <div className="relative z-10 flex items-center justify-between gap-2 sm:gap-4 pt-2 border-t border-[var(--border-hairline)]">
                      {chartDays.map((bar, idx) => (
                        <span
                          key={idx}
                          className="flex-1 text-[11px] text-[var(--ink-muted)] font-medium truncate text-center tabular-nums"
                        >
                          <span className="inline sm:hidden">{bar.mobileLabel}</span>
                          <span className="hidden sm:inline">{bar.label}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Honest Breakdown Meters & Inventory Status */}
              <div className="lg:col-span-4 flex flex-col justify-between gap-3.5">
                {/* Income Distribution */}
                <div className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[var(--ink-primary)]">
                      Income Distribution
                    </span>
                    <span className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                      {analyticsTotalRev > 0 ? `₱${analyticsTotalRev.toLocaleString()}` : 'No data yet'}
                    </span>
                  </div>

                  <div className="h-2.5 rounded-full overflow-hidden bg-[var(--bg-subtle)] flex">
                    {analyticsTotalRev > 0 && (
                      <>
                        <div
                          style={{ width: `${courtSharePct}%` }}
                          className="bg-[var(--brand-gold)] transition-all duration-500"
                        />
                        <div
                          style={{ width: `${storeSharePct}%` }}
                          className="bg-[var(--brand-teal)] transition-all duration-500"
                        />
                      </>
                    )}
                  </div>

                  <div className="flex justify-between text-xs tabular-nums">
                    <span className="flex items-center gap-1.5 text-[var(--ink-secondary)]">
                      <span className="w-2 h-2 rounded-full bg-[var(--brand-gold)]" />
                      Courts: <strong className="text-[var(--ink-primary)]">{courtSharePct}%</strong>
                    </span>
                    <span className="flex items-center gap-1.5 text-[var(--ink-secondary)]">
                      <span className="w-2 h-2 rounded-full bg-[var(--brand-teal)]" />
                      Store: <strong className="text-[var(--ink-primary)]">{storeSharePct}%</strong>
                    </span>
                  </div>
                </div>

                {/* Payment Method Share */}
                <div className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[var(--ink-primary)]">
                      Payment Method Share
                    </span>
                    <span className="text-[11px] text-[var(--ink-muted)]">
                      Paid only
                    </span>
                  </div>

                  <div className="h-2.5 rounded-full overflow-hidden bg-[var(--bg-subtle)] flex">
                    {analyticsTotalPaidRev > 0 && (
                      <>
                        <div
                          style={{ width: `${cashSharePct}%` }}
                          className="bg-[#0d253f] dark:bg-[var(--brand-gold)] transition-all duration-500"
                        />
                        <div
                          style={{ width: `${gcashSharePct}%` }}
                          className="bg-[var(--brand-teal)] transition-all duration-500"
                        />
                      </>
                    )}
                  </div>

                  <div className="flex justify-between text-xs tabular-nums">
                    <span className="flex items-center gap-1.5 text-[var(--ink-secondary)]">
                      <span className="w-2 h-2 rounded-full bg-[#0d253f] dark:bg-[var(--brand-gold)]" />
                      Cash: <strong className="text-[var(--ink-primary)]">{cashSharePct}%</strong>
                    </span>
                    <span className="flex items-center gap-1.5 text-[var(--ink-secondary)]">
                      <span className="w-2 h-2 rounded-full bg-[var(--brand-teal)]" />
                      GCash: <strong className="text-[var(--ink-primary)]">{gcashSharePct}%</strong>
                    </span>
                  </div>
                </div>

                {/* Store Inventory Status */}
                <div className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-[var(--ink-primary)] block">
                      Store Inventory Status
                    </span>
                    <span className="text-xs text-[var(--ink-muted)] block mt-0.5 truncate">
                      {lowStockCount > 0 ? `${lowStockCount} items at low stock` : 'All items sufficiently stocked'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('store');
                      setStoreSubTab('inventory');
                    }}
                    className={`h-9 px-3.5 rounded-xl text-xs font-bold transition-colors cursor-pointer flex-shrink-0 ${
                      lowStockCount > 0
                        ? 'bg-rose-600 text-white hover:bg-rose-700'
                        : 'bg-[var(--bg-surface)] border border-[var(--border-hairline)] hover:border-[var(--brand-teal)] text-[var(--ink-primary)]'
                    }`}
                  >
                    {lowStockCount > 0 ? 'Restock Now' : 'View Store'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

          {/* Live Operations Split Grid: Equal-Height Next Booking Schedules + Today's Unli / Open Play */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Left (7 cols): Next Upcoming Bookings Schedule */}
            <section
              aria-label="Next booking schedules"
              className="lg:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-4 sm:p-5 shadow-[0_10px_30px_-18px_rgba(13,37,63,0.14)] flex flex-col"
            >
              <div className="flex items-center justify-between gap-3 pb-3.5 mb-4 border-b border-[var(--border-hairline)]">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[var(--brand-teal-soft)] text-[var(--brand-teal)] flex items-center justify-center flex-shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-display text-xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)] leading-none">
                      Next Booking Schedules
                    </h3>
                    <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                      Upcoming private court sessions sorted chronologically.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setTimelineDate(todayStr || '');
                      setBookingsViewMode('timeline');
                      setActiveTab('bookings');
                    }}
                    className="h-9 px-3 rounded-xl bg-[var(--brand-teal-soft)] border border-[var(--brand-teal)]/40 hover:border-[var(--brand-teal)] text-xs font-bold text-[var(--brand-teal)] flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <CalendarRange className="w-3.5 h-3.5" />
                    <span>Timeline</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBookingTypeFilter('STANDARD');
                      setBookingsViewMode('list');
                      setActiveTab('bookings');
                    }}
                    className="h-9 px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--brand-teal)] text-xs font-semibold text-[var(--ink-primary)] flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <span>View All</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {upcomingBookings.length === 0 ? (
                <div className="flex-1 min-h-[180px] py-10 px-4 rounded-xl bg-[var(--bg-canvas)] border border-dashed border-[var(--border-hairline)] flex flex-col items-center justify-center text-center space-y-1.5">
                  <p className="text-sm font-semibold text-[var(--ink-primary)]">
                    No upcoming court bookings scheduled yet
                  </p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    New reservations from the client site or front desk will appear here automatically.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5 flex-1">
                  {upcomingBookings.map((b) => {
                    const isTodayBooking = b.bookingDate === todayStr;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => {
                          setSearchQuery(b.bookingCode);
                          setActiveTab('bookings');
                        }}
                        className="w-full text-left p-3.5 rounded-xl bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] border border-[var(--border-hairline)] hover:border-[var(--brand-teal)] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-display text-base font-extrabold text-[var(--ink-primary)] tabular-nums leading-none">
                              {formatTime12h(b.startTime)} – {formatTime12h(b.endTime)}
                            </span>
                            <span
                              className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                                isTodayBooking
                                  ? 'bg-[var(--brand-gold-soft)] text-[#6a4c04] dark:text-[var(--brand-gold)]'
                                  : 'bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--ink-muted)]'
                              }`}
                            >
                              {isTodayBooking ? 'Today' : formatAdminDate(b.bookingDate)}
                            </span>
                            <span className="text-xs font-semibold text-[var(--brand-teal)] truncate">
                              {b.courtName || b.courtId}
                            </span>
                          </div>

                          <div className="flex items-center gap-2.5 text-xs text-[var(--ink-secondary)] flex-wrap">
                            <span className="font-semibold text-[var(--ink-primary)]">{b.clientName}</span>
                            <span className="text-[var(--ink-muted)] tabular-nums">{b.bookingCode}</span>
                            {b.clientPhone && (
                              <span className="text-[var(--ink-muted)] tabular-nums">{b.clientPhone}</span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-2.5 flex-shrink-0">
                          <span className="text-xs font-bold text-[var(--ink-primary)] tabular-nums">
                            ₱{Number(b.totalAmount || 0).toLocaleString()}
                          </span>
                          <span
                            className={`text-[11px] font-bold px-2.5 py-1 rounded-lg ${
                              b.paymentStatus === 'PAID'
                                ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                                : b.paymentStatus === 'VERIFICATION_PENDING'
                                ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                : 'bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--ink-secondary)]'
                            }`}
                          >
                            {b.paymentStatus === 'PAID'
                              ? 'Paid'
                              : b.paymentStatus === 'VERIFICATION_PENDING'
                              ? 'Verify GCash'
                              : 'Pay at Desk'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Right (5 cols): Today's Unli / Morning Open Play Live Details */}
            <section
              aria-label="Morning Open Play live details"
              className="lg:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-4 sm:p-5 shadow-[0_10px_30px_-18px_rgba(13,37,63,0.14)] flex flex-col gap-4"
            >
              <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-[var(--border-hairline)]">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[var(--brand-gold-soft)] text-[#7a5804] dark:text-[var(--brand-gold)] flex items-center justify-center flex-shrink-0">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-display text-xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)] leading-none">
                      Unli / Open Play
                    </h3>
                    <p className="text-xs text-[var(--ink-muted)] mt-0.5 tabular-nums">
                      {openPlayStartLabel} to {openPlayEndLabel} · ₱{openPlayPriceNum.toLocaleString()}/player
                    </p>
                  </div>
                </div>

                <span
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex-shrink-0 ${
                    settingsOpenPlayEnabled
                      ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                      : 'bg-[var(--bg-subtle)] text-[var(--ink-muted)]'
                  }`}
                >
                  {settingsOpenPlayEnabled ? 'Active' : 'Disabled'}
                </span>
              </div>

              {/* Capacity Meter */}
              <div className="p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2 tabular-nums">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="font-semibold text-[var(--ink-secondary)]">Today&apos;s Headcount</span>
                  <span className="font-display text-2xl font-extrabold text-[var(--ink-primary)] leading-none">
                    {todayOpenPlayBookings.length} / {openPlayCapacityNum}
                  </span>
                </div>

                <div className="h-2.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                  <div
                    style={{ width: `${openPlayFillPct}%` }}
                    className={`h-full rounded-full transition-all duration-500 ${
                      openPlaySpotsLeft === 0 ? 'bg-rose-500' : 'bg-[var(--brand-teal)]'
                    }`}
                  />
                </div>

                <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
                  <span>
                    {openPlaySpotsLeft === 0 ? 'Session full' : `${openPlaySpotsLeft} spots remaining`}
                  </span>
                  <span>
                    Paid today: <strong className="text-[var(--ink-primary)]">₱{openPlayPaidRev.toLocaleString()}</strong>
                  </span>
                </div>
              </div>

              {/* Today's Open Play Player List */}
              {todayOpenPlayBookings.length === 0 ? (
                <div className="flex-1 py-6 px-3 rounded-xl bg-[var(--bg-canvas)] border border-dashed border-[var(--border-hairline)] flex items-center justify-center text-center text-xs text-[var(--ink-muted)]">
                  No Open Play passes booked for today yet.
                </div>
              ) : (
                <div className="flex-1 space-y-1.5 max-h-48 overflow-y-auto custom-scrollbar pr-1">
                  {todayOpenPlayBookings.slice(0, 8).map((p, idx) => (
                    <div
                      key={p.id}
                      className="px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-5 h-5 rounded-md bg-[var(--bg-subtle)] text-[var(--ink-muted)] font-bold text-[11px] flex items-center justify-center flex-shrink-0 tabular-nums">
                          {idx + 1}
                        </span>
                        <span className="font-semibold text-[var(--ink-primary)] truncate">{p.clientName}</span>
                      </div>
                      <span
                        className={`text-[11px] font-bold flex-shrink-0 ${
                          p.paymentStatus === 'PAID'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {p.paymentStatus === 'PAID' ? 'Paid' : p.paymentMethod}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setBookingTypeFilter('OPEN_PLAY');
                    setActiveTab('bookings');
                  }}
                  className="h-10 rounded-xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[#0d253f] text-xs font-bold transition-colors cursor-pointer"
                >
                  Open Play Roster
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSettingsSection('openplay');
                    setActiveTab('settings');
                  }}
                  className="h-10 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--brand-teal)] text-[var(--ink-primary)] text-xs font-semibold transition-colors cursor-pointer"
                >
                  Configure Schedule
                </button>
              </div>
            </section>
          </div>
        </div>
        )}

        {/* TAB 1: BOOKINGS */}
        {activeTab === 'bookings' && (
          <div className="space-y-4">
            {/* Top Bar: List Category Filters (List mode only) + Timeline/List Switcher + Quick Add */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pb-1">
              {bookingsViewMode === 'list' ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setBookingTypeFilter('ALL')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      bookingTypeFilter === 'ALL'
                        ? 'bg-lime-500 text-slate-950 shadow-sm'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    All Bookings ({bookings.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setBookingTypeFilter('STANDARD')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      bookingTypeFilter === 'STANDARD'
                        ? 'bg-lime-500 text-slate-950 shadow-sm'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    Regular Hourly Courts ({bookings.filter((b) => b.bookingType !== 'OPEN_PLAY').length})
                  </button>
                  {(settingsOpenPlayEnabled || bookings.some((b) => b.bookingType === 'OPEN_PLAY')) && (
                    <button
                      type="button"
                      onClick={() => setBookingTypeFilter('OPEN_PLAY')}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                        bookingTypeFilter === 'OPEN_PLAY'
                          ? 'bg-lime-500 text-slate-950 shadow-sm'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Morning Open Play Passes ({bookings.filter((b) => b.bookingType === 'OPEN_PLAY').length})</span>
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={openAddBookingModal}
                  className="h-9 px-4 rounded-xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[#0d253f] text-xs font-extrabold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>Add Booking</span>
                </button>
              )}

              {/* View Mode Switcher: Timeline vs List */}
              <div className="inline-flex items-center p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setBookingsViewMode('timeline')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                    bookingsViewMode === 'timeline'
                      ? 'bg-[#0d253f] text-[#f7f4ec] shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  <CalendarRange className="w-3.5 h-3.5" />
                  <span>Court Timeline</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBookingsViewMode('list')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                    bookingsViewMode === 'list'
                      ? 'bg-[#0d253f] text-[#f7f4ec] shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>Bookings List</span>
                </button>
              </div>
            </div>

            {/* COURT-BY-TIME DAY TIMELINE VIEW (Merged rowSpan blocks, NOW badge, collapsible earlier hours) */}
            {bookingsViewMode === 'timeline' && (() => {
              const activeDate = timelineDate || todayStr || new Date().toISOString().slice(0, 10);
              const openH = parseInt((settings?.courtOpenTime || '06:00').split(':')[0], 10) || 6;
              const closeRaw = settings?.courtCloseTime || '23:00';
              const closeH = closeRaw === '24:00' ? 24 : (parseInt(closeRaw.split(':')[0], 10) || 23);
              const allHours: string[] = [];
              for (let h = openH; h < closeH; h++) {
                allHours.push(`${String(h).padStart(2, '0')}:00`);
              }

              const shiftTimelineDay = (delta: number) => {
                const [y, m, d] = activeDate.split('-').map(Number);
                const dt = new Date(y, m - 1, d);
                dt.setDate(dt.getDate() + delta);
                setTimelineDate(
                  `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
                );
                setShowEarlierTimelineHours(false);
              };

              const dayBookings = bookings.filter(
                (b) => b.bookingDate === activeDate && b.bookingStatus !== 'CANCELLED' && b.bookingType !== 'OPEN_PLAY'
              );
              const totalBookedHours = dayBookings.reduce((sum, b) => sum + (Number(b.durationHours) || 1), 0);
              const pendingCount = dayBookings.filter((b) => b.paymentStatus !== 'PAID').length;

              const openPlayStartH = parseInt((settingsOpenPlayStartTime || settings?.openPlayStartTime || '06:00').split(':')[0], 10);
              const openPlayEndH = parseInt((settingsOpenPlayEndTime || settings?.openPlayEndTime || '11:00').split(':')[0], 10);
              const nowHour = new Date().getHours();
              const isTodayTimeline = Boolean(todayStr) && activeDate === todayStr;

              const earlierHours = isTodayTimeline
                ? allHours.filter((s) => parseInt(s.split(':')[0], 10) < nowHour)
                : [];
              const visibleHours =
                isTodayTimeline && !showEarlierTimelineHours && earlierHours.length > 0
                  ? allHours.filter((s) => parseInt(s.split(':')[0], 10) >= nowHour)
                  : allHours;

              return (
                <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl overflow-hidden shadow-xs">
                  {/* Timeline Header + Live Day Stats + Color Legend */}
                  <div className="p-4 sm:px-5 border-b border-[var(--border-hairline)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[var(--brand-teal-soft)] text-[var(--brand-teal)] flex items-center justify-center flex-shrink-0 mt-0.5">
                        <CalendarRange className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="font-display text-xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)] leading-none">
                          Court Schedule Timeline
                        </h3>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-[var(--ink-muted)] tabular-nums">
                          <span className="font-semibold text-[var(--ink-secondary)]">{formatAdminDate(activeDate)}</span>
                          <span>·</span>
                          <span>
                            {dayBookings.length} booking{dayBookings.length === 1 ? '' : 's'} ({totalBookedHours} hr{totalBookedHours === 1 ? '' : 's'})
                          </span>
                          {pendingCount > 0 && (
                            <span className="font-bold text-amber-700 dark:text-amber-400">
                              · {pendingCount} unpaid
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      {/* Compact Color Legend */}
                      <div className="hidden sm:flex items-center gap-3 text-[11px] font-semibold text-[var(--ink-secondary)] pr-2 border-r border-[var(--border-hairline)]">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-[var(--brand-teal)]" />
                          Paid
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                          Pending
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => shiftTimelineDay(-1)}
                          aria-label="Previous day"
                          className="w-8 h-8 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--brand-teal)] flex items-center justify-center text-[var(--ink-primary)] cursor-pointer transition-colors"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTimelineDate(todayStr || '');
                            setShowEarlierTimelineHours(false);
                          }}
                          className="h-8 px-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--brand-teal)] text-xs font-bold text-[var(--ink-primary)] cursor-pointer transition-colors"
                        >
                          Today
                        </button>
                        <button
                          type="button"
                          onClick={() => shiftTimelineDay(1)}
                          aria-label="Next day"
                          className="w-8 h-8 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--brand-teal)] flex items-center justify-center text-[var(--ink-primary)] cursor-pointer transition-colors"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        <input
                          type="date"
                          value={activeDate}
                          onChange={(e) => {
                            setTimelineDate(e.target.value);
                            setShowEarlierTimelineHours(false);
                          }}
                          aria-label="Select timeline date"
                          className="h-8 px-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--ink-primary)] [color-scheme:light] dark:[color-scheme:dark]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Collapsible Earlier Hours Banner (Today only) */}
                  {isTodayTimeline && earlierHours.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowEarlierTimelineHours((prev) => !prev)}
                      className="w-full px-4 py-2 bg-[var(--bg-canvas)]/70 hover:bg-[var(--bg-subtle)]/70 border-b border-[var(--border-hairline)] text-xs font-semibold text-[var(--ink-secondary)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {showEarlierTimelineHours ? (
                        <>
                          <ChevronUp className="w-3.5 h-3.5" />
                          <span>Hide {earlierHours.length} earlier passed hours ({formatTime12h(earlierHours[0])} – {formatTime12h(earlierHours[earlierHours.length - 1])})</span>
                        </>
                      ) : (
                        <>
                          <ChevronDown className="w-3.5 h-3.5" />
                          <span>Show {earlierHours.length} earlier passed hours ({formatTime12h(earlierHours[0])} – {formatTime12h(earlierHours[earlierHours.length - 1])})</span>
                        </>
                      )}
                    </button>
                  )}

                  {/* Timeline Grid */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[600px] table-fixed">
                      <thead>
                        <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/80 text-xs">
                          <th className="py-2.5 px-4 w-32 font-bold text-[var(--ink-muted)] uppercase tracking-wider">
                            Time
                          </th>
                          {courts.map((c) => (
                            <th key={c.id} className="py-2.5 px-3 font-bold text-[var(--ink-primary)] border-l border-[var(--border-hairline)]/60">
                              <div className="flex items-center justify-between gap-2">
                                <span>{c.name}</span>
                                {c.isActive === 0 && (
                                  <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                                    Maintenance
                                  </span>
                                )}
                              </div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-hairline)]/70 text-xs">
                        {visibleHours.map((slot, rowIdx) => {
                          const slotH = parseInt(slot.split(':')[0], 10);
                          const nextSlot = slotH === 23 ? '24:00' : `${String(slotH + 1).padStart(2, '0')}:00`;
                          const inOpenPlay = settingsOpenPlayEnabled && slotH >= openPlayStartH && slotH < openPlayEndH;
                          const isCurrentHour = isTodayTimeline && slotH === nowHour;
                          const isPassedSlot =
                            Boolean(todayStr) &&
                            (activeDate < todayStr || (activeDate === todayStr && slotH < nowHour));
                          const firstVisibleH = parseInt(visibleHours[0].split(':')[0], 10);
                          const lastVisibleEndH = parseInt(visibleHours[visibleHours.length - 1].split(':')[0], 10) + 1;

                          return (
                            <tr
                              key={slot}
                              className={isCurrentHour ? 'bg-[var(--brand-teal-soft)]/25' : ''}
                            >
                              <td
                                className={`py-2.5 px-4 font-bold tabular-nums whitespace-nowrap align-middle ${
                                  isCurrentHour
                                    ? 'text-[var(--brand-teal)]'
                                    : isPassedSlot
                                    ? 'text-[var(--ink-muted)] line-through opacity-70'
                                    : 'text-[var(--ink-secondary)]'
                                }`}
                              >
                                <div className="flex items-center gap-1.5">
                                  <span>{formatTime12h(slot)}</span>
                                  {isCurrentHour && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-[var(--brand-teal)] text-white text-[9px] font-extrabold uppercase tracking-wider leading-none">
                                      Now
                                    </span>
                                  )}
                                </div>
                              </td>
                              {courts.map((court) => {
                                const booking = dayBookings.find((b) => {
                                  if (b.courtId !== court.id) return false;
                                  const bStart = parseInt((b.startTime || '0').split(':')[0], 10);
                                  const bEnd = b.endTime === '24:00' ? 24 : parseInt((b.endTime || '0').split(':')[0], 10);
                                  return slotH >= bStart && slotH < bEnd;
                                });

                                if (booking) {
                                  const bStart = parseInt((booking.startTime || '0').split(':')[0], 10);
                                  const bEnd = booking.endTime === '24:00' ? 24 : parseInt((booking.endTime || '0').split(':')[0], 10);
                                  const effectiveStart = Math.max(bStart, firstVisibleH);
                                  const effectiveEnd = Math.min(bEnd, lastVisibleEndH);

                                  // Skip continuation rows covered by rowSpan from the booking's start row
                                  if (slotH > effectiveStart) {
                                    return null;
                                  }

                                  const spanRows = Math.max(1, effectiveEnd - effectiveStart);
                                  const durationHrs = Math.max(1, bEnd - bStart);
                                  const isPaid = booking.paymentStatus === 'PAID';

                                  return (
                                    <td
                                      key={court.id}
                                      rowSpan={spanRows}
                                      className="p-1.5 align-stretch border-l border-[var(--border-hairline)]/60"
                                    >
                                      <div
                                        onClick={() => {
                                          setSearchQuery(booking.bookingCode);
                                          setBookingsViewMode('list');
                                        }}
                                        role="button"
                                        tabIndex={0}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            setSearchQuery(booking.bookingCode);
                                            setBookingsViewMode('list');
                                          }
                                        }}
                                        className={`h-full min-h-[54px] px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                                          isPaid
                                            ? 'bg-[var(--brand-teal-soft)] border-[var(--brand-teal)]/50 hover:border-[var(--brand-teal)] text-[var(--ink-primary)]'
                                            : 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 hover:border-amber-500 text-amber-950 dark:text-amber-100'
                                        }`}
                                      >
                                        <div className="flex items-start justify-between gap-2">
                                          <div className="min-w-0">
                                            <span className="font-bold text-[13px] block truncate leading-snug">
                                              {booking.clientName}
                                            </span>
                                            <span className="text-[11px] opacity-85 tabular-nums block">
                                              {formatTime12h(booking.startTime)} – {formatTime12h(booking.endTime)} ({durationHrs} {durationHrs === 1 ? 'hr' : 'hrs'}) · {booking.bookingCode}
                                            </span>
                                          </div>
                                          <span className="font-extrabold text-sm tabular-nums flex-shrink-0">
                                            ₱{(booking.totalAmount || 0).toLocaleString()}
                                          </span>
                                        </div>

                                        <div className="flex items-center justify-between gap-2 pt-0.5">
                                          <span className="text-[11px] font-semibold opacity-85">
                                            {booking.paymentMethod} · {isPaid ? 'Paid' : 'Pending'}
                                          </span>
                                          {!isPaid && (
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                updateBookingStatus(booking.id, { paymentStatus: 'PAID' });
                                              }}
                                              className="px-2.5 py-1 rounded-lg bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[#0d253f] text-[11px] font-extrabold transition-colors cursor-pointer"
                                            >
                                              Mark Paid
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    </td>
                                  );
                                }

                                if (inOpenPlay) {
                                  return (
                                    <td key={court.id} className="p-1.5 align-middle border-l border-[var(--border-hairline)]/60">
                                      <div className="px-3 py-2 rounded-xl bg-[var(--brand-teal-soft)]/45 text-[var(--brand-teal)] font-semibold">
                                        Morning Open Play ({openPlayStartLabel} – {openPlayEndLabel})
                                      </div>
                                    </td>
                                  );
                                }

                                return (
                                  <td key={court.id} className="p-1.5 align-middle border-l border-[var(--border-hairline)]/60">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setAddBookingType('STANDARD');
                                        setAddCourtId(court.id);
                                        setAddBookingDate(activeDate);
                                        setAddStartTime(slot);
                                        setAddEndTime(nextSlot);
                                        setAddBookingError('');
                                        setIsAddBookingModalOpen(true);
                                      }}
                                      className={`group w-full text-left px-3 py-2 rounded-xl font-medium transition-colors cursor-pointer flex items-center justify-between ${
                                        isPassedSlot
                                          ? 'bg-[var(--bg-subtle)]/40 text-[var(--ink-muted)] opacity-60 hover:opacity-100 hover:bg-[var(--bg-subtle)]'
                                          : 'hover:bg-[var(--brand-teal-soft)]/35 text-[var(--ink-muted)]/75 hover:text-[var(--brand-teal)]'
                                      }`}
                                    >
                                      <span>{isPassedSlot ? 'Passed' : 'Open'}</span>
                                      <span className="text-[11px] font-bold opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity">
                                        {isPassedSlot ? '+ Log past' : '+ Book'}
                                      </span>
                                    </button>
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}

            {/* BOOKINGS LIST VIEW (Roster + Search/Filter Toolbar + Table) */}
            {bookingsViewMode === 'list' && (
              <>
            {/* MORNING OPEN PLAY DAILY ROSTER CARD (Hidden on All/Regular when Open Play is disabled & 0 players) */}
            {(() => {
              const targetDate = rosterDate || todayStr || '';
              const openPlayBookings = bookings.filter(
                (b) => b.bookingType === 'OPEN_PLAY' && (!targetDate || b.bookingDate === targetDate) && b.bookingStatus !== 'CANCELLED'
              );
              if (!settingsOpenPlayEnabled && bookingTypeFilter !== 'OPEN_PLAY' && openPlayBookings.length === 0) {
                return null;
              }
              const capacity = Number(settings?.openPlayCapacity || 16);
              const spotsLeft = Math.max(0, capacity - openPlayBookings.length);
              const totalRevenue = openPlayBookings.reduce((sum, b) => sum + (b.totalAmount || 0), 0);
              const showCompactRoster = openPlayBookings.length === 0 && bookingTypeFilter !== 'OPEN_PLAY';

              if (showCompactRoster) {
                return (
                  <div className="px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums">
                      <span className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-lime-700 dark:text-lime-400" />
                        Morning Open Play Roster
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">{openPlayStartLabel} – {openPlayEndLabel}</span>
                      <span className="text-slate-700 dark:text-slate-300 font-medium">
                        0 / {capacity} players ({spotsLeft} spots open)
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="date"
                        value={targetDate}
                        onChange={(e) => setRosterDate(e.target.value)}
                        className="px-2.5 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-white [color-scheme:light] dark:[color-scheme:dark]"
                      />
                      {todayStr && targetDate !== todayStr && (
                        <button
                          type="button"
                          onClick={() => setRosterDate(todayStr)}
                          className="px-2.5 py-1 rounded-lg bg-lime-500 hover:bg-lime-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Today
                        </button>
                      )}
                    </div>
                  </div>
                );
              }

              return (
                <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-lime-600/30 dark:border-lime-500/30 shadow-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-slate-950 dark:text-white flex items-center gap-2">
                        <Users className="w-4 h-4 text-lime-700 dark:text-lime-400" />
                        <span>Morning Open Play Daily Roster</span>
                        {!settingsOpenPlayEnabled && (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-[10px] font-bold uppercase">
                            Disabled in Settings
                          </span>
                        )}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Registered players for the {openPlayStartLabel} – {openPlayEndLabel} unlimited morning session.
                      </p>
                    </div>

                    {/* Date Selector & Today Shortcut */}
                    <div className="flex items-center gap-2">
                      <input
                        type="date"
                        value={targetDate}
                        onChange={(e) => setRosterDate(e.target.value)}
                        className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white [color-scheme:light] dark:[color-scheme:dark]"
                      />
                      {todayStr && targetDate !== todayStr && (
                        <button
                          type="button"
                          onClick={() => setRosterDate(todayStr)}
                          className="px-2.5 py-1.5 rounded-xl bg-lime-500 hover:bg-lime-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Today
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Headcount & Revenue Summary (Flat divided strip) */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 py-3 tabular-nums">
                    <div className="px-3 py-1">
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
                        Registered players
                      </span>
                      <span className="text-base sm:text-lg font-bold text-slate-950 dark:text-white">
                        {openPlayBookings.length} / {capacity}
                      </span>
                    </div>

                    <div className="px-3 py-1">
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
                        Remaining spots
                      </span>
                      <span className={`text-base sm:text-lg font-bold ${spotsLeft === 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                        {spotsLeft === 0 ? 'Sold out' : `${spotsLeft} spots`}
                      </span>
                    </div>

                    <div className="px-3 py-1">
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
                        Session revenue
                      </span>
                      <span className="text-base sm:text-lg font-bold text-slate-950 dark:text-white">
                        ₱{totalRevenue.toLocaleString()}
                      </span>
                    </div>

                    <div className="px-3 py-1">
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
                        Session hours
                      </span>
                      <span className="text-sm font-semibold text-slate-800 dark:text-slate-200 mt-0.5 block">
                        {openPlayStartLabel} – {openPlayEndLabel}
                      </span>
                    </div>
                  </div>

                  {/* Players List Table */}
                  <div className="mt-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
                    {openPlayBookings.length === 0 ? (
                      <div className="p-5 text-center text-slate-500 dark:text-slate-400 text-xs">
                        {`No players registered for Morning Open Play on ${formatAdminDate(targetDate)} yet.`}
                      </div>
                    ) : (
                      <div className="overflow-x-auto overflow-y-auto max-h-[360px] custom-scrollbar">
                        <table className="w-full text-left text-xs min-w-[550px]">
                          <thead className="sticky top-0 z-10 bg-slate-50/95 dark:bg-slate-800/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase font-bold tracking-wider text-[10px]">
                            <tr>
                              <th className="py-2 px-3">#</th>
                              <th className="py-2 px-3">Player Name</th>
                              <th className="py-2 px-3">Phone</th>
                              <th className="py-2 px-3">Booking Code</th>
                              <th className="py-2 px-3">Amount & Payment</th>
                              <th className="py-2 px-3">Payment Status</th>
                              <th className="py-2 px-3 text-right">Desk Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {openPlayBookings.map((p, idx) => (
                              <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                                <td className="py-2 px-3 text-slate-400 font-mono">{idx + 1}</td>
                                <td className="py-2 px-3 font-bold text-slate-900 dark:text-white">{p.clientName}</td>
                                <td className="py-2 px-3 text-slate-600 dark:text-slate-400 font-mono">{p.clientPhone}</td>
                                <td className="py-2 px-3 font-mono font-bold text-lime-600 dark:text-lime-400">{p.bookingCode}</td>
                                <td className="py-2 px-3">
                                  <div className="flex items-center gap-1">
                                    <span className="font-semibold text-slate-900 dark:text-white">₱{p.totalAmount}</span>
                                    <span className="text-[10px] text-slate-500 dark:text-slate-400">({p.paymentMethod})</span>
                                    <button
                                      type="button"
                                      onClick={() => openPaymentModeSwitchModal(p)}
                                      className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                                      title={`Switch to ${p.paymentMethod === 'GCASH' ? 'Cash' : 'GCash'}`}
                                    >
                                      <ArrowLeftRight className="w-2.5 h-2.5" />
                                    </button>
                                  </div>
                                </td>
                                <td className="py-2 px-3">
                                  <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                    p.paymentStatus === 'PAID'
                                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                                  }`}>
                                    {p.paymentStatus === 'PAID' ? 'Paid' : 'Unpaid (Collect ₱130)'}
                                  </span>
                                </td>
                                <td className="py-2 px-3 text-right">
                                  <div className="flex items-center justify-end gap-1.5">
                                    {p.paymentStatus !== 'PAID' ? (
                                      <button
                                        type="button"
                                        onClick={() => updateBookingStatus(p.id, { paymentStatus: 'PAID', bookingStatus: 'CONFIRMED' })}
                                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold transition-all cursor-pointer shadow-xs"
                                      >
                                        Mark Paid
                                      </button>
                                    ) : (
                                      <span className="text-emerald-600 dark:text-emerald-400 text-[11px] font-semibold flex items-center gap-1">
                                        <Check className="w-3.5 h-3.5" /> Verified
                                      </span>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setVoidBookingModal(p);
                                        setVoidBookingPin('');
                                        setVoidBookingError('');
                                        setShowVoidBookingPin(false);
                                      }}
                                      className="p-1 rounded text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 hover:text-rose-700 dark:hover:text-rose-300 transition-colors cursor-pointer"
                                      title="Void this pass (Requires Owner Password)"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Filter toolbar */}
            <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-2.5 sm:gap-3 items-stretch sm:items-center justify-between shadow-sm">
              <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 sm:gap-3 flex-1">
                {/* Search query */}
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search Code, Name, Phone..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-lime-500"
                  />
                </div>

                <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                  {/* Court filter */}
                  <select
                    value={selectedCourtFilter}
                    onChange={(e) => setSelectedCourtFilter(e.target.value)}
                    className="w-full sm:w-auto px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:border-lime-500"
                  >
                    <option value="ALL">All Courts</option>
                    {courts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>

                  {/* Status filter */}
                  <select
                    value={selectedStatusFilter}
                    onChange={(e) => setSelectedStatusFilter(e.target.value)}
                    className="w-full sm:w-auto px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:border-lime-500"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="CONFIRMED">Confirmed</option>
                    <option value="PENDING">Pending</option>
                    <option value="CANCELLED">Cancelled</option>
                  </select>

                  {/* Payment Method filter */}
                  <select
                    value={selectedPaymentMethodFilter}
                    onChange={(e) => setSelectedPaymentMethodFilter(e.target.value as 'ALL' | 'CASH' | 'GCASH')}
                    className="w-full sm:w-auto px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:border-lime-500 font-medium"
                  >
                    <option value="ALL">All Payment Methods</option>
                    <option value="CASH">Cash Only</option>
                    <option value="GCASH">GCash Only</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  {/* Date filter */}
                  <input
                    type="date"
                    value={selectedDateFilter}
                    onChange={(e) => setSelectedDateFilter(e.target.value)}
                    className="flex-1 sm:flex-none px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:border-lime-500"
                  />

                  {selectedDateFilter ? (
                    <button
                      onClick={() => setSelectedDateFilter('')}
                      className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white whitespace-nowrap"
                    >
                      Clear Date
                    </button>
                  ) : syncTableWithDate && (timeFilter === 'TODAY' || timeFilter === 'DATE' || timeFilter === 'RANGE') ? (
                    <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-lime-500/10 border border-lime-500/20 text-[11px] text-lime-700 dark:text-lime-400 font-bold whitespace-nowrap">
                      <span>
                        Synced ({timeFilter === 'TODAY' ? 'Today' : timeFilter === 'DATE' ? selectedAnalyticsDate : `${selectedAnalyticsDate} - ${selectedAnalyticsDateEnd}`})
                      </span>
                      <button
                        type="button"
                        onClick={() => setSyncTableWithDate(false)}
                        className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 ml-1 text-xs"
                        title="Unsync table to view all dates"
                      >
                        ×
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-auto">
                <button
                  type="button"
                  onClick={openAddBookingModal}
                  className="px-3.5 py-2 rounded-xl bg-lime-500 hover:bg-lime-400 text-slate-950 font-black text-xs shadow-sm transition-all flex items-center gap-1.5 cursor-pointer hover:scale-105 active:scale-95"
                  title="Add Booking (Present, Past, or Future)"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[3]" />
                  <span>Add Booking</span>
                </button>
                <button
                  onClick={() => fetchData(false)}
                  className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                  title="Refresh Table"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Bookings Table with fluid mobile horizontal scroll & bounded vertical scroll */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded-2xl overflow-hidden shadow-sm flex flex-col">
              <div className="overflow-x-auto overflow-y-auto max-h-[440px] sm:max-h-[520px] custom-scrollbar">
                <table className="w-full text-left text-xs min-w-[700px]">
                  <thead className="sticky top-0 z-10 bg-slate-50/95 dark:bg-slate-800/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-semibold text-xs">
                    <tr>
                      <th className="py-3 px-3.5">Code</th>
                      <th className="py-3 px-3.5">Player</th>
                      <th className="py-3 px-3.5">Court</th>
                      <th className="py-3 px-3.5">Date & Time</th>
                      <th className="py-3 px-3.5 text-right">Amount</th>
                      <th className="py-3 px-3.5">Payment</th>
                      <th className="py-3 px-3.5">Status</th>
                      <th className="py-3 px-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 tabular-nums">
                    {prioritizedBookings.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-slate-500 dark:text-slate-400">
                          No bookings found matching current filters.
                        </td>
                      </tr>
                    ) : (
                      prioritizedBookings.map((b) => {
                        const isActionRequired = isBookingActionRequired(b);
                        return (
                        <tr
                          key={b.id}
                          className={`transition-colors ${
                            isActionRequired
                              ? 'bg-amber-500/[0.03] dark:bg-amber-500/[0.07] hover:bg-amber-500/[0.06] dark:hover:bg-amber-500/[0.11] border-l-3 border-l-amber-500'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          {/* Code */}
                          <td className="py-3 px-3.5 font-semibold whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <span className="text-slate-900 dark:text-white">{b.bookingCode}</span>
                              {isActionRequired && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/15 text-amber-800 dark:text-amber-300">
                                  {b.paymentStatus === 'VERIFICATION_PENDING'
                                    ? 'Proof'
                                    : b.paymentStatus === 'UNPAID'
                                    ? 'Desk'
                                    : 'Confirm'}
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Player */}
                          <td className="py-3 px-3.5">
                            <span className="font-semibold text-slate-900 dark:text-white block">{b.clientName}</span>
                            <span className="text-slate-500 dark:text-slate-400 block text-xs">{b.clientPhone}</span>
                            {b.clientEmail && (
                              <span className="text-slate-400 dark:text-slate-500 block text-[11px]">{b.clientEmail}</span>
                            )}
                          </td>

                          {/* Court */}
                          <td className="py-3 px-3.5 whitespace-nowrap">
                            {b.bookingType === 'OPEN_PLAY' ? (
                              <div>
                                <span className="font-semibold text-lime-800 dark:text-lime-400 block">
                                  Open Play Pass
                                </span>
                                <span className="text-xs text-slate-500 dark:text-slate-400 block">
                                  All Courts
                                </span>
                              </div>
                            ) : (
                              <span className="font-medium text-slate-800 dark:text-slate-200">
                                {b.courtName || b.courtId}
                              </span>
                            )}
                          </td>

                          {/* Date & Time */}
                          <td className="py-3 px-3.5 whitespace-nowrap">
                            <span className="font-semibold text-slate-900 dark:text-white block">
                              {new Date(b.bookingDate).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric'
                              })}
                            </span>
                            <span className="text-slate-500 dark:text-slate-400 block text-xs">
                              {formatTime(b.startTime)} - {formatTime(b.endTime)}
                              {b.bookingType === 'OPEN_PLAY' && (
                                <span className="ml-1 text-lime-700 dark:text-lime-400 font-semibold">(Unlimited)</span>
                              )}
                            </span>
                          </td>

                          {/* Amount */}
                          <td className="py-3 px-3.5 text-right font-bold text-slate-950 dark:text-white whitespace-nowrap">
                            ₱{b.totalAmount.toLocaleString()}
                          </td>

                          {/* Payment */}
                          <td className="py-3 px-3.5 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <span className="font-medium text-slate-700 dark:text-slate-300">
                                {b.paymentMethod === 'GCASH' ? 'GCash' : 'Cash'}
                              </span>
                              <button
                                type="button"
                                onClick={() => openPaymentModeSwitchModal(b)}
                                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                                title={`Switch to ${b.paymentMethod === 'GCASH' ? 'Cash' : 'GCash'}`}
                              >
                                <ArrowLeftRight className="w-3 h-3" />
                              </button>
                            </div>
                            {b.gcashReference && (
                              <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                Ref: {b.gcashReference}
                              </span>
                            )}
                            {b.receiptUrl && (
                              <button
                                onClick={() => {
                                  setViewReceiptError(false);
                                  setViewReceiptUrl(b.receiptUrl || null);
                                }}
                                className="mt-1 flex items-center gap-1 text-xs text-blue-700 dark:text-blue-400 hover:underline font-medium cursor-pointer"
                              >
                                <Eye className="w-3 h-3" /> View Proof
                              </button>
                            )}
                          </td>

                          {/* Status */}
                          <td className="py-3 px-3.5 whitespace-nowrap">
                            <span className={`block font-semibold ${
                              b.bookingStatus === 'CONFIRMED'
                                ? 'text-slate-800 dark:text-slate-200'
                                : b.bookingStatus === 'CANCELLED'
                                ? 'text-rose-700 dark:text-rose-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }`}>
                              {b.bookingStatus === 'CONFIRMED' ? 'Confirmed' : b.bookingStatus === 'CANCELLED' ? 'Cancelled' : 'Pending'}
                            </span>
                            <span className={`block text-xs mt-0.5 font-medium ${
                              b.paymentStatus === 'PAID'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }`}>
                              {b.paymentStatus === 'PAID' ? 'Paid' : b.paymentStatus === 'VERIFICATION_PENDING' ? 'Pending verification' : 'Unpaid'}
                            </span>
                          </td>

                          {/* Actions */}
                          <td className="py-3 px-3.5 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              {b.bookingStatus !== 'CONFIRMED' && (
                                <button
                                  onClick={() => updateBookingStatus(b.id, { bookingStatus: 'CONFIRMED' })}
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600/15 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white text-xs font-semibold transition-colors cursor-pointer"
                                  title="Confirm Reservation"
                                >
                                  Confirm
                                </button>
                              )}

                              {b.paymentStatus !== 'PAID' && (
                                <button
                                  onClick={() => updateBookingStatus(b.id, { paymentStatus: 'PAID' })}
                                  className="px-2.5 py-1.5 rounded-lg bg-lime-500 hover:bg-lime-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
                                  title="Mark Payment as Received"
                                >
                                  Mark Paid
                                </button>
                              )}

                              <button
                                onClick={() => {
                                  setVoidBookingModal(b);
                                  setVoidBookingPin('');
                                  setVoidBookingError('');
                                  setShowVoidBookingPin(false);
                                }}
                                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-rose-500/15 hover:text-rose-700 dark:hover:text-rose-400 transition-colors cursor-pointer"
                                title="Void Booking (Requires Owner Password)"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Table Footer with Summary Counter & Live Financial Split */}
              <div className="px-4 py-2.5 bg-slate-50/80 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span>
                    Showing <strong className="text-slate-700 dark:text-slate-200">{prioritizedBookings.length}</strong> {prioritizedBookings.length === 1 ? 'booking' : 'bookings'}
                  </span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    • Paid: <strong className="text-lime-600 dark:text-lime-400 font-mono">₱{visiblePaidTotal.toLocaleString()}</strong>{' '}
                    <span className="font-normal text-slate-400">
                      (Cash: <strong className="text-emerald-600 dark:text-emerald-400 font-mono">₱{visibleCashTotal.toLocaleString()}</strong> • GCash: <strong className="text-blue-600 dark:text-blue-400 font-mono">₱{visibleGcashTotal.toLocaleString()}</strong>)
                    </span>
                  </span>
                  {viewAwaitingActionCount > 0 ? (
                    <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-bold">
                      • {viewAwaitingActionCount} awaiting action
                    </span>
                  ) : prioritizedBookings.length > 0 ? (
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                      • All confirmed
                    </span>
                  ) : null}
                  {prioritizedBookings.length < bookings.length && totalAwaitingActionCount > viewAwaitingActionCount && (
                    <span className="text-[10px] text-slate-400 dark:text-slate-500">
                      ({totalAwaitingActionCount} total awaiting in all dates)
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 hidden sm:inline">
                  Scroll table to view more • Pinned action items float to top
                </span>
              </div>
            </div>
              </>
            )}
          </div>
        )}

        {/* TAB 1.5: PAYMENT PROOFS & VERIFICATION CENTER */}
        {activeTab === 'proofs' && (
          <div className="space-y-4 sm:space-y-6 animate-in fade-in duration-200">
            {/* Header & Filter Bar */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-lime-500/15 text-lime-600 dark:text-lime-400">
                    <Receipt className="w-5 h-5" />
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-950 dark:text-white">
                    Payment Proof & Verification Center
                  </h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Inspect GCash transaction receipts side-by-side, match reference numbers, and approve or release reserved court slots with 1 click.
                </p>
              </div>

              {/* Status Filter Tabs */}
              <div className="grid grid-cols-2 sm:inline-flex sm:items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl w-full sm:w-auto max-w-full flex-shrink-0">
                <button
                  onClick={() => setProofFilter('PENDING')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                    proofFilter === 'PENDING'
                      ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>Pending ({pendingProofsCount})</span>
                </button>

                <button
                  onClick={() => setProofFilter('PAID')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                    proofFilter === 'PAID'
                      ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  <CheckCircle className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>Verified</span>
                </button>

                <button
                  onClick={() => setProofFilter('CANCELLED')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                    proofFilter === 'CANCELLED'
                      ? 'bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  <XCircle className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>Rejected</span>
                </button>

                <button
                  onClick={() => setProofFilter('ALL')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer flex items-center justify-center ${
                    proofFilter === 'ALL'
                      ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  All ({bookings.filter(b => b.paymentMethod === 'GCASH' || Boolean(b.receiptUrl)).length})
                </button>
              </div>
            </div>

            {/* Proofs Grid / List (Wide horizontal split cards for readable receipts) */}
            {filteredProofs.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center shadow-xs">
                <Receipt className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-700 mb-3" />
                <h4 className="text-base font-bold text-slate-900 dark:text-white">
                  No payment proofs in this queue
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                  {bookings.filter((b) => b.paymentMethod === 'GCASH' || Boolean(b.receiptUrl)).length === 0
                    ? 'No GCash payment proofs have been submitted yet.'
                    : proofFilter === 'PENDING'
                    ? 'All submitted GCash payments have been reviewed and verified.'
                    : 'No receipts match the selected filter category.'}
                </p>
              </div>
            ) : (
              <div className={`grid gap-4 sm:gap-5 ${filteredProofs.length === 1 ? 'grid-cols-1 max-w-3xl' : 'grid-cols-1 xl:grid-cols-2'}`}>
                {filteredProofs.map((booking) => {
                  const isPending = booking.paymentStatus === 'VERIFICATION_PENDING' || (booking.paymentStatus !== 'PAID' && booking.bookingStatus !== 'CANCELLED');
                  const isPaid = booking.paymentStatus === 'PAID';
                  const isCancelled = booking.bookingStatus === 'CANCELLED';

                  return (
                    <div
                      key={booking.id}
                      className={`bg-white dark:bg-slate-900 border rounded-2xl overflow-hidden shadow-xs flex flex-col sm:flex-row transition-colors ${
                        isPending
                          ? 'border-amber-400/70 dark:border-amber-500/40'
                          : isPaid
                          ? 'border-emerald-300 dark:border-emerald-800/60'
                          : 'border-slate-200 dark:border-slate-800 opacity-85'
                      }`}
                    >
                      {/* Left: Readable Receipt Preview */}
                      <div className="sm:w-52 md:w-60 flex-shrink-0 bg-slate-950 flex items-center justify-center relative group border-b sm:border-b-0 sm:border-r border-slate-200 dark:border-slate-800">
                        {booking.receiptUrl && !failedReceipts[booking.id] ? (
                          <div
                            onClick={() => openVerificationModal(booking)}
                            className="relative w-full h-56 sm:h-full min-h-[220px] cursor-pointer flex items-center justify-center overflow-hidden"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={booking.receiptUrl}
                              alt={`Receipt proof for ${booking.bookingCode}`}
                              onError={() => setFailedReceipts((prev) => ({ ...prev, [booking.id]: true }))}
                              className="h-full w-full object-contain"
                            />
                            <div className="absolute inset-0 bg-slate-950/0 group-hover:bg-slate-950/35 transition-colors flex items-end justify-center pb-3">
                              <span className="px-3 py-1.5 rounded-lg bg-slate-900/90 text-white text-xs font-semibold flex items-center gap-1.5 shadow-md opacity-90 group-hover:opacity-100">
                                <ZoomIn className="w-3.5 h-3.5" />
                                Inspect full image
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div
                            onClick={() => openVerificationModal(booking)}
                            className="w-full h-full min-h-[180px] bg-amber-50/70 dark:bg-amber-950/20 p-5 text-center cursor-pointer flex flex-col items-center justify-center"
                          >
                            <AlertCircle className="w-6 h-6 text-amber-600 dark:text-amber-400 mb-1.5" />
                            <p className="text-xs font-bold text-amber-900 dark:text-amber-300">
                              {failedReceipts[booking.id] ? 'Proof File Unavailable' : 'No Receipt Uploaded'}
                            </p>
                            <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
                              {failedReceipts[booking.id]
                                ? 'Click to review or attach.'
                                : booking.gcashReference
                                ? `Ref: ${booking.gcashReference}`
                                : 'Submitted without screenshot'}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Right: Booking Details & Actions */}
                      <div className="flex-1 p-4 sm:p-5 flex flex-col justify-between gap-4">
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 tabular-nums">
                                  {booking.bookingCode}
                                </span>
                                <span className={`text-xs font-semibold ${
                                  isPaid
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : isCancelled
                                    ? 'text-rose-700 dark:text-rose-400'
                                    : 'text-amber-700 dark:text-amber-400'
                                }`}>
                                  {isPaid ? 'Verified paid' : isCancelled ? 'Rejected' : 'Action needed'}
                                </span>
                              </div>
                              <h4 className="text-sm sm:text-base font-bold text-slate-950 dark:text-white mt-2">
                                {booking.clientName}
                              </h4>
                              <p className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                                {booking.clientPhone}
                              </p>
                            </div>

                            <div className="text-right flex-shrink-0 tabular-nums">
                              <span className="text-xs text-slate-500 dark:text-slate-400 block font-medium">Total due</span>
                              <span className="text-lg sm:text-xl font-bold text-slate-950 dark:text-white">
                                ₱{booking.totalAmount.toLocaleString()}
                              </span>
                            </div>
                          </div>

                          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs space-y-1.5 tabular-nums">
                            <div className="flex justify-between items-center text-slate-600 dark:text-slate-400">
                              <span>Court</span>
                              <span className="font-semibold text-slate-900 dark:text-white">{booking.courtName || 'Court'}</span>
                            </div>
                            <div className="flex justify-between items-center text-slate-600 dark:text-slate-400">
                              <span>Schedule</span>
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {booking.bookingDate} ({formatTime(booking.startTime)} - {formatTime(booking.endTime)})
                              </span>
                            </div>
                            {booking.gcashReference && (
                              <div className="flex justify-between items-center pt-1.5 border-t border-slate-100 dark:border-slate-800">
                                <span className="text-slate-500">GCash Ref #</span>
                                <span className="font-semibold text-blue-700 dark:text-blue-400">
                                  {booking.gcashReference}
                                </span>
                              </div>
                            )}
                          </div>

                          {booking.notes && (
                            <div className="text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/70 p-2.5 rounded-lg border border-slate-200/70 dark:border-slate-700/60">
                              <span className="font-semibold text-slate-800 dark:text-slate-200">Note: </span>
                              {booking.notes}
                            </div>
                          )}
                        </div>

                        {/* Actions */}
                        <div className="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                          {isPending ? (
                            <>
                              <button
                                onClick={() => openVerificationModal(booking)}
                                className="flex-1 py-2.5 rounded-xl bg-lime-500 hover:bg-lime-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                              >
                                <CheckCircle className="w-4 h-4" />
                                <span>Verify & Review</span>
                              </button>
                              <button
                                onClick={() => handleRejectProof(booking)}
                                className="px-3 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 dark:hover:bg-rose-950/50 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-900/40 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                                title="Reject & Release Slot"
                              >
                                <XCircle className="w-4 h-4" />
                                <span>Reject</span>
                              </button>
                            </>
                          ) : (
                            <button
                              onClick={() => openVerificationModal(booking)}
                              className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-slate-200 dark:border-slate-700"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>View Full Details</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 1.7: COURT STORE & POS */}
        {activeTab === 'store' && (
          <div className="space-y-4 sm:space-y-6 animate-in fade-in duration-200">
            {/* Top Store Sub-navigation & Header */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-lime-500/15 text-lime-600 dark:text-lime-400">
                    <ShoppingBag className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-950 dark:text-white">
                      Court Store & POS System
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Front-desk point-of-sale register, inventory controls, and retail orders.
                    </p>
                  </div>
                </div>
              </div>

              {/* Sub-Tabs: POS Register | Inventory | Sales History */}
              <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl self-start md:self-auto">
                <button
                  onClick={() => setStoreSubTab('pos')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    storeSubTab === 'pos'
                      ? 'bg-white dark:bg-slate-900 text-lime-600 dark:text-lime-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  <ShoppingCart className="w-3.5 h-3.5" />
                  <span>POS Register</span>
                </button>

                <button
                  onClick={() => setStoreSubTab('inventory')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    storeSubTab === 'inventory'
                      ? 'bg-white dark:bg-slate-900 text-lime-600 dark:text-lime-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>Inventory ({products.length})</span>
                  {lowStockCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-rose-500 text-white font-black">
                      {lowStockCount}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => setStoreSubTab('history')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    storeSubTab === 'history'
                      ? 'bg-white dark:bg-slate-900 text-lime-600 dark:text-lime-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span>Order History ({posFilteredOrders.length}{posOrders.length !== posFilteredOrders.length ? ` / ${posOrders.length}` : ''})</span>
                </button>
              </div>
            </div>

            {/* SUB-VIEW 1: POS REGISTER */}
            {storeSubTab === 'pos' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
                {/* Product Catalog & Selector (8 Columns) */}
                <div className="lg:col-span-7 xl:col-span-8 space-y-4">
                  {/* Category Filter Chips & Search */}
                  <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      {['ALL', 'DRINKS', 'BALLS_GEAR', 'RENTALS', 'SNACKS']
                        .filter((cat) => cat === 'ALL' || products.some((p) => p.isActive === 1 && p.category === cat))
                        .map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setPosCategoryFilter(cat)}
                          className={`h-9 px-3.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                            posCategoryFilter === cat
                              ? 'bg-[#0d253f] dark:bg-[var(--brand-gold)] text-[#f7f4ec] dark:text-[#0d253f]'
                              : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] border border-[var(--border-hairline)] hover:border-[var(--brand-teal)]'
                          }`}
                        >
                          {cat === 'ALL' ? 'All Items' : cat.replace('_', ' & ')}
                        </button>
                      ))}
                    </div>

                    <div className="relative min-w-[200px]">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
                      <input
                        type="text"
                        placeholder="Search product..."
                        value={posSearchQuery}
                        onChange={(e) => setPosSearchQuery(e.target.value)}
                        className="w-full h-9 pl-8 pr-3 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--brand-teal)]"
                      />
                    </div>
                  </div>

                  {/* Clean Product Cards Grid (No one-sided rainbow stripes or protruding badges) */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 tabular-nums">
                    {products
                      .filter((p) => p.isActive === 1)
                      .filter((p) => posCategoryFilter === 'ALL' || p.category === posCategoryFilter)
                      .filter((p) => !posSearchQuery || p.name.toLowerCase().includes(posSearchQuery.toLowerCase()))
                      .map((product) => {
                        const inCart = cart.find((it) => it.product.id === product.id);
                        const isOutOfStock = product.stock <= 0;

                        return (
                          <button
                            key={product.id}
                            type="button"
                            disabled={isOutOfStock}
                            onClick={() => !isOutOfStock && addToCart(product)}
                            className={`text-left p-3.5 rounded-xl border transition-colors flex flex-col justify-between min-h-[126px] group ${
                              isOutOfStock
                                ? 'opacity-50 cursor-not-allowed bg-[var(--bg-surface)] border-[var(--border-hairline)]'
                                : inCart
                                ? 'bg-[var(--brand-teal-soft)]/50 border-[var(--brand-teal)] cursor-pointer'
                                : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] hover:border-[var(--brand-teal)] cursor-pointer'
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-1.5 mb-2">
                                <span className="text-[11px] font-semibold text-[var(--ink-muted)] truncate capitalize">
                                  {product.category.toLowerCase().replace('_', ' & ')}
                                </span>
                                {inCart ? (
                                  <span className="px-2 py-0.5 rounded-full bg-[var(--brand-gold)] text-[#0d253f] font-extrabold text-[11px] leading-none flex-shrink-0">
                                    ×{inCart.quantity}
                                  </span>
                                ) : (
                                  <span
                                    className={`text-[11px] font-semibold flex-shrink-0 ${
                                      product.stock <= 0
                                        ? 'text-rose-700 dark:text-rose-400'
                                        : product.stock <= product.lowStockThreshold
                                        ? 'text-amber-700 dark:text-amber-400'
                                        : 'text-[var(--ink-muted)]'
                                    }`}
                                  >
                                    {product.stock <= 0 ? 'Out' : `${product.stock} left`}
                                  </span>
                                )}
                              </div>

                              <h4 className="text-xs sm:text-sm font-bold text-[var(--ink-primary)] line-clamp-2 leading-snug">
                                {product.name}
                              </h4>
                            </div>

                            <div className="mt-3 pt-2.5 border-t border-[var(--border-hairline)]/80 flex items-center justify-between">
                              <span
                                className={`font-display text-xl font-extrabold leading-none ${
                                  Number(product.price) === 0
                                    ? 'text-amber-700 dark:text-amber-400'
                                    : 'text-[var(--ink-primary)]'
                                }`}
                              >
                                ₱{product.price}
                              </span>
                              <span
                                className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                                  inCart
                                    ? 'bg-[var(--brand-teal)] text-white'
                                    : 'bg-[var(--bg-canvas)] text-[var(--ink-secondary)] group-hover:bg-[var(--brand-gold)] group-hover:text-[#0d253f]'
                                }`}
                              >
                                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                              </span>
                            </div>
                          </button>
                        );
                      })}
                  </div>
                </div>

                {/* Receipt-Style POS Checkout Dock (Single inner scroll zone — zero double scrollbars) */}
                <div className="lg:col-span-5 xl:col-span-4 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl shadow-[0_12px_32px_-18px_rgba(13,37,63,0.18)] flex flex-col overflow-hidden lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] tabular-nums">
                  {/* Pinned Header */}
                  <div className="flex-shrink-0 px-4 sm:px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ShoppingCart className="w-4 h-4 text-[var(--brand-teal)]" />
                      <h3 className="font-display text-xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)] leading-none">
                        Current Order
                      </h3>
                      {cart.length > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[11px] font-bold text-[var(--ink-secondary)]">
                          {cart.reduce((s, it) => s + it.quantity, 0)}
                        </span>
                      )}
                    </div>
                    {cart.length > 0 && (
                      <button
                        type="button"
                        onClick={clearCart}
                        className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  {/* Single Scrollable Receipt Items List */}
                  {cart.length === 0 ? (
                    <div className="py-14 px-5 text-center space-y-1.5">
                      <ShoppingBag className="w-9 h-9 mx-auto text-[var(--border-strong)] mb-1" />
                      <p className="text-sm font-semibold text-[var(--ink-primary)]">Order cart is empty</p>
                      <p className="text-xs text-[var(--ink-muted)]">Tap any item on the left to start a sale.</p>
                    </div>
                  ) : (
                    <>
                      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 divide-y divide-[var(--border-hairline)] custom-scrollbar">
                        {cart.map(({ product, quantity }) => (
                          <div key={product.id} className="py-2.5 flex items-center justify-between gap-2.5">
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-[var(--ink-primary)] truncate leading-snug">
                                {product.name}
                              </p>
                              <span className="text-[11px] text-[var(--ink-muted)]">
                                ₱{product.price.toLocaleString()} each
                              </span>
                            </div>

                            <div className="flex items-center gap-1 flex-shrink-0">
                              <button
                                type="button"
                                onClick={() => updateCartQuantity(product.id, -1)}
                                aria-label={`Decrease ${product.name}`}
                                className="w-6 h-6 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--brand-teal)] flex items-center justify-center text-[var(--ink-primary)] cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="w-6 text-center text-xs font-bold text-[var(--ink-primary)]">
                                {quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateCartQuantity(product.id, 1)}
                                aria-label={`Increase ${product.name}`}
                                className="w-6 h-6 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--brand-teal)] flex items-center justify-center text-[var(--ink-primary)] cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>

                            <div className="flex items-center gap-1.5 flex-shrink-0 min-w-[66px] justify-end">
                              <span className="text-xs font-bold text-[var(--ink-primary)]">
                                ₱{(product.price * quantity).toLocaleString()}
                              </span>
                              <button
                                type="button"
                                onClick={() => removeFromCart(product.id)}
                                aria-label={`Remove ${product.name}`}
                                className="p-1 text-[var(--ink-muted)] hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Pinned Checkout Footer */}
                      <form
                        onSubmit={handlePosCheckout}
                        className="flex-shrink-0 px-4 sm:px-5 py-4 bg-[var(--bg-canvas)] border-t border-[var(--border-hairline)] space-y-3"
                      >
                        {/* Executive Total Due */}
                        <div className="flex items-baseline justify-between">
                          <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                            Total Due
                          </span>
                          <span className="font-display text-3xl font-extrabold text-[var(--ink-primary)] leading-none">
                            ₱{cartTotal.toLocaleString()}
                          </span>
                        </div>

                        {/* Brand-Matched Segmented Payment Switch */}
                        <div className="grid grid-cols-2 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] gap-1">
                          <button
                            type="button"
                            onClick={() => setPosPaymentMethod('CASH')}
                            className={`h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                              posPaymentMethod === 'CASH'
                                ? 'bg-[#0d253f] dark:bg-[var(--brand-gold)] text-[#f7f4ec] dark:text-[#0d253f]'
                                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                            }`}
                          >
                            <Banknote className="w-3.5 h-3.5" />
                            <span>Cash</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPosPaymentMethod('GCASH')}
                            className={`h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                              posPaymentMethod === 'GCASH'
                                ? 'bg-[var(--brand-teal)] text-white'
                                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                            }`}
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            <span>GCash</span>
                          </button>
                        </div>

                        {/* Cash Input + 1-Tap Quick-Cash Chips */}
                        {posPaymentMethod === 'CASH' ? (
                          <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <label className="text-[11px] font-bold text-[var(--ink-secondary)]">
                                Cash Received (₱)
                              </label>
                              <div className="flex items-center gap-1">
                                {[
                                  { label: 'Exact', val: cartTotal },
                                  { label: '₱500', val: 500 },
                                  { label: '₱1,000', val: 1000 }
                                ]
                                  .filter((chip) => chip.val >= cartTotal)
                                  .map((chip) => (
                                    <button
                                      key={chip.label}
                                      type="button"
                                      onClick={() => setPosCashTendered(String(chip.val))}
                                      className="px-2 py-0.5 rounded-md bg-[var(--bg-canvas)] hover:bg-[var(--brand-teal-soft)] border border-[var(--border-hairline)] hover:border-[var(--brand-teal)] text-[11px] font-semibold text-[var(--ink-primary)] cursor-pointer transition-colors"
                                    >
                                      {chip.label}
                                    </button>
                                  ))}
                              </div>
                            </div>

                            <div className="flex items-center gap-2.5">
                              <input
                                type="number"
                                required
                                min={cartTotal}
                                placeholder={`Min ₱${cartTotal}`}
                                value={posCashTendered}
                                onChange={(e) => setPosCashTendered(e.target.value)}
                                className="flex-1 h-9 px-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--brand-teal)] rounded-lg text-sm font-bold text-[var(--ink-primary)] focus:outline-none"
                              />
                              <div className="text-right flex-shrink-0">
                                <span className="text-[10px] font-semibold uppercase text-[var(--ink-muted)] block leading-none">
                                  Change
                                </span>
                                <span className="font-display text-xl font-extrabold text-[var(--brand-teal)] leading-tight">
                                  ₱{changeDue.toLocaleString()}
                                </span>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1.5">
                            <label className="block text-[11px] font-bold text-[var(--ink-secondary)]">
                              GCash Reference # <span className="font-normal text-[var(--ink-muted)]">(Optional)</span>
                            </label>
                            <input
                              type="text"
                              placeholder="e.g. 90248271049"
                              value={posGcashRef}
                              onChange={(e) => setPosGcashRef(e.target.value)}
                              className="w-full h-9 px-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--brand-teal)] rounded-lg text-xs font-semibold text-[var(--ink-primary)] focus:outline-none"
                            />
                          </div>
                        )}

                        {/* Compact Optional Booking Tag */}
                        <select
                          value={posSelectedBookingId}
                          onChange={(e) => setPosSelectedBookingId(e.target.value)}
                          aria-label="Link to active court booking"
                          className="w-full h-9 px-3 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl text-xs text-[var(--ink-secondary)] focus:outline-none focus:border-[var(--brand-teal)]"
                        >
                          <option value="">Walk-in Customer (No Court Tag)</option>
                          {bookings
                            .filter((b) => b.bookingDate === todayStr && b.bookingStatus === 'CONFIRMED')
                            .map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.bookingCode} · {b.clientName} ({b.courtName})
                              </option>
                            ))}
                        </select>

                        {/* Primary Gold Charge Button */}
                        <button
                          type="submit"
                          disabled={posCheckoutLoading}
                          className="w-full h-12 rounded-xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] disabled:opacity-60 text-[#0d253f] font-bold text-sm transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-[0_10px_24px_-10px_rgba(230,176,30,0.6)]"
                        >
                          <CheckCircle className="w-4 h-4 stroke-[2.5]" />
                          <span>{posCheckoutLoading ? 'Processing Sale...' : `Charge ₱${cartTotal.toLocaleString()}`}</span>
                        </button>
                      </form>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* SUB-VIEW 2: INVENTORY & STOCK MANAGEMENT */}
            {storeSubTab === 'inventory' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-base font-bold text-slate-900 dark:text-white">Store Inventory Catalog</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Track stock counts, unit costs, categories, and profit margins.</p>
                  </div>

                  <button
                    onClick={openNewProductModal}
                    className="self-start sm:self-auto flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-lime-500 hover:bg-lime-400 text-slate-950 font-bold text-xs shadow-md shadow-lime-500/20 transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4 stroke-[3]" />
                    <span>Add New Product</span>
                  </button>
                </div>

                {/* Inventory Filter Bar: Categories + Real-time Search */}
                <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
                  {/* Category Filter Chips */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
                    <button
                      onClick={() => setInventoryCategoryFilter('ALL')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                        inventoryCategoryFilter === 'ALL'
                          ? 'bg-lime-500 text-slate-950 shadow-sm'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:border-slate-300'
                      }`}
                    >
                      <span>All Items</span>
                      <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                        inventoryCategoryFilter === 'ALL' ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                      }`}>
                        {products.length}
                      </span>
                    </button>

                    {inventoryCategories.map((cat) => {
                      const count = products.filter((p) => p.category === cat).length;
                      if (count === 0 && !['DRINKS', 'BALLS_GEAR', 'RENTALS', 'SNACKS'].includes(cat)) return null;

                      return (
                        <button
                          key={cat}
                          onClick={() => setInventoryCategoryFilter(cat)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                            inventoryCategoryFilter === cat
                              ? 'bg-lime-500 text-slate-950 shadow-sm'
                              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:border-slate-300'
                          }`}
                        >
                          <span>{cat.replace(/_/g, ' ')}</span>
                          <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                            inventoryCategoryFilter === cat ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                          }`}>
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Search Bar */}
                  <div className="relative min-w-[200px] sm:min-w-[240px]">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search inventory..."
                      value={inventorySearchQuery}
                      onChange={(e) => setInventorySearchQuery(e.target.value)}
                      className="w-full pl-8 pr-8 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-lime-500"
                    />
                    {inventorySearchQuery && (
                      <button
                        onClick={() => setInventorySearchQuery('')}
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Products Table Card */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm flex flex-col">
                  <div className="overflow-x-auto overflow-y-auto max-h-[440px] sm:max-h-[520px] custom-scrollbar">
                    <table className="w-full text-left border-collapse text-xs min-w-[700px]">
                      <thead className="sticky top-0 z-10 bg-slate-50/95 dark:bg-slate-800/95 backdrop-blur-sm">
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold tracking-wider uppercase text-[10px]">
                          <th className="py-3 px-4">Product Name</th>
                          <th className="py-3 px-4">Category</th>
                          <th className="py-3 px-4">Retail Price</th>
                          <th className="py-3 px-4">Cost Price</th>
                          <th className="py-3 px-4">Stock Level</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                        {filteredInventoryProducts.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-12 text-center text-slate-400">
                              No products found matching the selected category and search criteria.
                            </td>
                          </tr>
                        ) : (
                          filteredInventoryProducts.map((product) => {
                            const isLowStock = product.stock <= product.lowStockThreshold && product.stock > 0;
                            const isOut = product.stock <= 0;

                            return (
                              <tr key={product.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                                <td className="py-3 px-4 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                  {product.name}
                                </td>
                                <td className="py-3 px-4 whitespace-nowrap">
                                  <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold">
                                    {product.category.replace(/_/g, ' ')}
                                  </span>
                                </td>
                                <td className="py-3 px-4 font-black text-lime-600 dark:text-lime-400 whitespace-nowrap">
                                  ₱{product.price}
                                </td>
                                <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                                  ₱{product.costPrice || 0}
                                </td>
                                <td className="py-3 px-4 whitespace-nowrap">
                                  <div className="flex items-center gap-2">
                                    <span className={`font-mono font-bold text-sm ${
                                      isOut ? 'text-rose-500' : isLowStock ? 'text-amber-500' : 'text-slate-900 dark:text-white'
                                    }`}>
                                      {product.stock}
                                    </span>
                                    {/* Quick Restock Buttons */}
                                    <button
                                      onClick={() => handleQuickRestock(product, 12)}
                                      className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-[10px] font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
                                      title="Quick add +12 units"
                                    >
                                      +12
                                    </button>
                                    <button
                                      onClick={() => handleQuickRestock(product, 24)}
                                      className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-[10px] font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
                                      title="Quick add +24 units"
                                    >
                                      +24
                                    </button>
                                  </div>
                                </td>
                                <td className="py-3 px-4 whitespace-nowrap">
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                    isOut
                                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30'
                                      : isLowStock
                                      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 animate-pulse'
                                      : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                                  }`}>
                                    {isOut ? 'Out of Stock' : isLowStock ? 'Low Stock' : 'In Stock'}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-right whitespace-nowrap">
                                  <div className="flex items-center justify-end gap-1.5">
                                    <button
                                      onClick={() => openEditProductModal(product)}
                                      className="p-1.5 rounded-lg text-lime-600 dark:text-lime-400 hover:bg-lime-500/10 cursor-pointer"
                                      title="Edit product"
                                    >
                                      <Edit2 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() => handleDeleteProduct(product.id)}
                                      className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                                      title="Delete product"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Table Footer */}
                  <div className="px-4 py-2.5 bg-slate-50/80 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
                    <span>
                      Showing <strong className="text-slate-700 dark:text-slate-200">{filteredInventoryProducts.length}</strong> product{filteredInventoryProducts.length === 1 ? '' : 's'}
                    </span>
                    {filteredInventoryProducts.length > 6 && (
                      <span className="text-[10px] text-slate-400 dark:text-slate-500 hidden sm:inline">
                        Scroll to view all items
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* SUB-VIEW 3: SALES / ORDERS HISTORY */}
            {storeSubTab === 'history' && (
              <div className="space-y-4">
                {/* TOOLBAR: Date Presets, Custom Date, Search, Payment Filter & CSV Export */}
                <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm space-y-3">
                  <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
                    {/* Left: Quick Date Presets */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 scrollbar-none flex-wrap">
                      <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mr-1 flex items-center gap-1">
                        <CalendarDays className="w-3.5 h-3.5 text-lime-600 dark:text-lime-400" />
                        Time:
                      </span>
                      {[
                        { id: 'TODAY', label: 'Today' },
                        { id: 'YESTERDAY', label: 'Yesterday' },
                        { id: 'WEEK', label: 'Last 7 Days' },
                        { id: 'MONTH', label: 'This Month' },
                        { id: 'CUSTOM', label: 'Custom Range' },
                        { id: 'ALL', label: 'All Loaded' }
                      ].map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setPosHistoryTimeFilter(preset.id as any)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                            posHistoryTimeFilter === preset.id
                              ? 'bg-lime-500 text-slate-950 shadow-sm'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>

                    {/* Right: Payment Method Filter Chips & Export Button */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                        {[
                          { id: 'ALL', label: 'All Payments' },
                          { id: 'CASH', label: 'Cash' },
                          { id: 'GCASH', label: 'GCash' }
                        ].map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setPosHistoryPaymentFilter(m.id as any)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                              posHistoryPaymentFilter === m.id
                                ? 'bg-white dark:bg-slate-900 text-lime-600 dark:text-lime-400 shadow-sm'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={handleExportPosCsv}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 border border-slate-200 dark:border-slate-700"
                        title="Export filtered orders to CSV for bookkeeping"
                      >
                        <Download className="w-3.5 h-3.5 text-slate-500" />
                        <span className="hidden sm:inline">Export</span> CSV
                      </button>
                    </div>
                  </div>

                  {/* Second Row: Custom Date Pickers (if CUSTOM) & Search Input */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                    {/* Live Search Input */}
                    <div className="relative flex-1 max-w-md">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Search order #, GCash ref, product name..."
                        value={posHistorySearch}
                        onChange={(e) => setPosHistorySearch(e.target.value)}
                        className="w-full pl-9 pr-8 py-2 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-lime-500"
                      />
                      {posHistorySearch && (
                        <button
                          type="button"
                          onClick={() => setPosHistorySearch('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Custom Date Pickers */}
                    {posHistoryTimeFilter === 'CUSTOM' && (
                      <div className="flex items-center gap-2 flex-wrap text-xs">
                        <span className="text-slate-500 font-semibold text-[11px]">From:</span>
                        <input
                          type="date"
                          value={posHistoryStartDate}
                          onChange={(e) => setPosHistoryStartDate(e.target.value)}
                          className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:border-lime-500"
                        />
                        <span className="text-slate-500 font-semibold text-[11px]">To:</span>
                        <input
                          type="date"
                          value={posHistoryEndDate}
                          onChange={(e) => setPosHistoryEndDate(e.target.value)}
                          className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:border-lime-500"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* RECONCILIATION SUMMARY KPI CARDS */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Total Period Sales
                    </span>
                    <div className="mt-1 flex items-baseline justify-between">
                      <span className="text-lg sm:text-xl font-black font-mono text-lime-600 dark:text-lime-400">
                        ₱{posFilteredTotalSales.toLocaleString()}
                      </span>
                      <DollarSign className="w-4 h-4 text-lime-500/50" />
                    </div>
                    <span className="text-[10px] text-slate-400 mt-0.5">
                      {posFilteredOrders.length} order{posFilteredOrders.length === 1 ? '' : 's'} recorded
                    </span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Cash In Drawer
                    </span>
                    <div className="mt-1 flex items-baseline justify-between">
                      <span className="text-lg sm:text-xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                        ₱{posFilteredCashSales.toLocaleString()}
                      </span>
                      <Banknote className="w-4 h-4 text-emerald-500/50" />
                    </div>
                    <span className="text-[10px] text-slate-400 mt-0.5">
                      Physical cash tendered
                    </span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      GCash Received
                    </span>
                    <div className="mt-1 flex items-baseline justify-between">
                      <span className="text-lg sm:text-xl font-black font-mono text-blue-600 dark:text-blue-400">
                        ₱{posFilteredGcashSales.toLocaleString()}
                      </span>
                      <Wallet className="w-4 h-4 text-blue-500/50" />
                    </div>
                    <span className="text-[10px] text-slate-400 mt-0.5">
                      E-wallet merchant transfer
                    </span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Total Items Sold
                    </span>
                    <div className="mt-1 flex items-baseline justify-between">
                      <span className="text-lg sm:text-xl font-black font-mono text-slate-900 dark:text-white">
                        {posFilteredTotalItems} <span className="text-xs font-normal text-slate-400">pcs</span>
                      </span>
                      <Package className="w-4 h-4 text-slate-400/50" />
                    </div>
                    <span className="text-[10px] text-slate-400 mt-0.5">
                      Drinks, balls & rentals
                    </span>
                  </div>
                </div>

                {/* ORDERS TABLE */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm flex flex-col">
                  <div className="overflow-x-auto overflow-y-auto max-h-[440px] sm:max-h-[520px] custom-scrollbar">
                    <table className="w-full text-left border-collapse text-xs min-w-[700px]">
                      <thead className="sticky top-0 z-10 bg-slate-50/95 dark:bg-slate-800/95 backdrop-blur-sm">
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold tracking-wider uppercase text-[10px]">
                          <th className="py-3 px-4">Order #</th>
                          <th className="py-3 px-4">Date & Time</th>
                          <th className="py-3 px-4">Items Purchased</th>
                          <th className="py-3 px-4">Total Amount</th>
                          <th className="py-3 px-4">Payment</th>
                          <th className="py-3 px-4">Ref / Court</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                        {posFilteredOrders.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-12 text-center text-slate-400">
                              {posHistorySearch || posHistoryTimeFilter !== 'ALL' || posHistoryPaymentFilter !== 'ALL'
                                ? 'No store POS orders matching your active filters.'
                                : 'No store POS orders recorded yet.'}
                            </td>
                          </tr>
                        ) : (
                          posFilteredOrders.map((order) => (
                            <tr
                              key={order.id}
                              className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer group"
                              onClick={() => setPosOrderReceiptModal(order)}
                            >
                              <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                <span className="group-hover:text-lime-600 dark:group-hover:text-lime-400 underline-offset-2 group-hover:underline">
                                  {order.orderNumber}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                                {new Date(order.createdAt).toLocaleString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </td>
                              <td className="py-3 px-4">
                                <div className="space-y-0.5">
                                  {(order.items || []).map((it, idx) => (
                                    <div key={idx} className="text-[11px]">
                                      <span className="font-bold text-slate-900 dark:text-white">{it.quantity}x</span> {it.productName}
                                    </div>
                                  ))}
                                </div>
                              </td>
                              <td className="py-3 px-4 font-black text-lime-600 dark:text-lime-400 whitespace-nowrap font-mono">
                                ₱{Number(order.totalAmount).toLocaleString()}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  order.paymentMethod === 'GCASH'
                                    ? 'bg-blue-500/15 text-blue-600 border border-blue-500/30'
                                    : 'bg-emerald-500/15 text-emerald-600 border border-emerald-500/30'
                                }`}>
                                  {order.paymentMethod}
                                </span>
                              </td>
                              <td className="py-3 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                                {order.gcashReference || order.bookingId || '—'}
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setPosOrderReceiptModal(order)}
                                    className="px-2.5 py-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold text-[11px] transition-colors cursor-pointer inline-flex items-center gap-1 shadow-xs"
                                    title="View full receipt details and print"
                                  >
                                    <Receipt className="w-3 h-3 text-slate-500" />
                                    <span>Receipt</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setVoidOrderModal(order);
                                      setVoidPin('');
                                      setVoidError('');
                                    }}
                                    className="px-2.5 py-1 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 border border-rose-500/20 font-bold text-[11px] transition-colors cursor-pointer inline-flex items-center gap-1 shadow-xs"
                                    title="Void this order (deduct sales & return items to stock)"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    <span>Void</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Load Older Orders from Server if available */}
                  {posServerHasMore && (
                    <div className="p-3 bg-slate-50/50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 flex justify-center">
                      <button
                        type="button"
                        onClick={handleLoadMorePosOrders}
                        disabled={posHistoryLoading}
                        className="px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-lime-500 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-lime-600 dark:hover:text-lime-400 transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-xs disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${posHistoryLoading ? 'animate-spin' : ''}`} />
                        <span>{posHistoryLoading ? 'Loading Older Orders...' : 'Load Older Orders from Database'}</span>
                      </button>
                    </div>
                  )}

                  {/* Table Footer with Summary Counter & Sales Split */}
                  <div className="px-4 py-2.5 bg-slate-50/80 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span>
                        Showing <strong className="text-slate-700 dark:text-slate-200">{posFilteredOrders.length}</strong> of <strong className="text-slate-700 dark:text-slate-200">{posOrders.length}</strong> orders
                      </span>
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        • Filtered Sales: <strong className="text-teal-600 dark:text-teal-400 font-mono">₱{posFilteredTotalSales.toLocaleString()}</strong>{' '}
                        <span className="font-normal text-slate-400">
                          (Cash: <strong className="text-emerald-600 dark:text-emerald-400 font-mono">₱{posFilteredCashSales.toLocaleString()}</strong> • GCash: <strong className="text-blue-600 dark:text-blue-400 font-mono">₱{posFilteredGcashSales.toLocaleString()}</strong>)
                        </span>
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 hidden sm:inline">
                      Click any row to view & print receipt
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}



        {/* TAB 4: SETTINGS & COURTS (Full-width 2-column workspace with sticky Save bar) */}
        {activeTab === 'settings' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
            {/* Left Settings Navigation Sidebar */}
            <aside className="lg:col-span-3 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-2.5 shadow-xs lg:sticky lg:top-24">
              <div className="px-2.5 py-2 mb-1">
                <h3 className="font-display text-lg font-extrabold uppercase tracking-tight text-[var(--ink-primary)]">
                  Facility Settings
                </h3>
                <p className="text-xs text-[var(--ink-muted)]">Courts, payments, hours &amp; access</p>
              </div>
              <nav className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible custom-scrollbar">
                {[
                  {
                    id: 'courts' as const,
                    label: 'Courts & Pricing',
                    icon: Layers,
                    badge: {
                      text: String(courts.length),
                      cls: 'bg-[var(--brand-teal-soft)] text-[var(--brand-teal)]'
                    }
                  },
                  {
                    id: 'homepage' as const,
                    label: 'Home Page',
                    icon: ImageIcon,
                    badge: null
                  },
                  { id: 'payments' as const, label: 'GCash & Payments', icon: QrCode, badge: null },
                  {
                    id: 'availability' as const,
                    label: 'Hours & Blocking',
                    icon: Clock,
                    badge: settingsIsBookingDisabled
                      ? { text: 'Paused', cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-400' }
                      : settingsScheduledClosures.some((c) => isScheduledClosureActiveOnDate(todayStr, c))
                      ? { text: `${settingsScheduledClosures.filter((c) => c.isActive !== 0).length} Active`, cls: 'bg-amber-500/15 text-amber-800 dark:text-amber-300' }
                      : settingsScheduledClosures.some((c) => c.isActive !== 0 && c.startDate && todayStr && todayStr < c.startDate)
                      ? { text: `${settingsScheduledClosures.filter((c) => c.isActive !== 0).length} Scheduled`, cls: 'bg-amber-500/15 text-amber-800 dark:text-amber-300' }
                      : settingsBookingCutoffEnabled
                      ? { text: 'Cutoff On', cls: 'bg-amber-500/15 text-amber-800 dark:text-amber-300' }
                      : null
                  },
                  {
                    id: 'openplay' as const,
                    label: 'Morning Open Play',
                    icon: Users,
                    badge: settingsOpenPlayEnabled
                      ? { text: 'On', cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' }
                      : null
                  },
                  {
                    id: 'pricing' as const,
                    label: 'Scheduled Pricing',
                    icon: Calendar,
                    badge: settingsScheduledPriceChanges.length > 0
                      ? { text: String(settingsScheduledPriceChanges.length), cls: 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200' }
                      : null
                  },
                  { id: 'security' as const, label: 'Access & Security', icon: Lock, badge: null }
                ].map((item) => {
                  const Icon = item.icon;
                  const isActive = settingsSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSettingsSection(item.id)}
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer text-left ${
                        isActive
                          ? 'bg-lime-500/15 text-lime-900 dark:text-lime-300 border border-lime-600/30 dark:border-lime-500/30'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-white border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Icon className="w-4 h-4 flex-shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      {item.badge && (
                        <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold ${item.badge.cls}`}>
                          {item.badge.text}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </aside>

            {/* Right Settings Form Content */}
            <div className="lg:col-span-9">
              {settingsSection === 'courts' ? (
                <div className="space-y-4 sm:space-y-5">
                  <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-2xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)] leading-none">
                        Pickleball Courts &amp; Pricing
                      </h3>
                      <p className="text-xs text-[var(--ink-muted)] mt-1">
                        Add courts, configure daytime/evening rates, or toggle maintenance mode. Changes save immediately.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsAddCourtOpen(true)}
                      className="self-start sm:self-auto h-10 px-4 rounded-xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[#0d253f] font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer flex-shrink-0"
                    >
                      <Plus className="w-4 h-4 stroke-[2.5]" />
                      <span>Add New Court</span>
                    </button>
                  </div>

                  <div className={`grid gap-4 ${courts.length <= 2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'}`}>
                    {courts.map((court) => (
                      <div
                        key={court.id}
                        className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5 flex flex-col justify-between shadow-xs transition-colors"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="font-display text-xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)]">
                              {court.name}
                            </span>

                            <button
                              type="button"
                              onClick={() => handleToggleCourtActive(court)}
                              className={`text-xs px-2.5 py-1 rounded-full font-semibold cursor-pointer transition-colors flex items-center gap-1.5 flex-shrink-0 ${
                                court.isActive === 1
                                  ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-400 border border-emerald-500/30'
                                  : 'bg-amber-500/15 text-amber-800 dark:text-amber-400 border border-amber-500/30'
                              }`}
                              title="Click to toggle availability"
                            >
                              {court.isActive === 1 ? (
                                <>
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                                  <span>Active</span>
                                </>
                              ) : (
                                <>
                                  <Wrench className="w-3 h-3" />
                                  <span>Maintenance</span>
                                </>
                              )}
                            </button>
                          </div>

                          <p className="text-xs text-[var(--ink-muted)] mt-1 line-clamp-2">
                            {court.description || 'Pickleball court ready for play.'}
                          </p>

                          <div className="mt-4 pt-4 border-t border-[var(--border-hairline)] tabular-nums">
                            <div className="flex items-baseline justify-between">
                              <span className="text-xs font-medium text-[var(--ink-muted)]">Base hourly rate</span>
                              <span className="font-display text-2xl font-extrabold text-[var(--ink-primary)]">
                                ₱{court.hourlyRate}/hr
                              </span>
                            </div>

                            {parsePricingRules(court.pricingRules).length > 0 && (
                              <div className="mt-3 pt-3 border-t border-[var(--border-hairline)]/60 space-y-1.5">
                                <span className="text-xs font-medium text-[var(--ink-muted)] block">
                                  Time-range rates
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                  {parsePricingRules(court.pricingRules).map((r) => (
                                    <div
                                      key={r.id || r.startTime}
                                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--brand-teal-soft)] border border-[var(--brand-teal)]/25 text-[var(--ink-primary)] text-xs font-medium"
                                    >
                                      <Moon className="w-3 h-3 text-[var(--brand-teal)]" />
                                      <span>{r.label || 'Evening'}: {r.startTime} - {r.endTime}</span>
                                      <span className="font-bold text-[var(--brand-teal)]">₱{r.rate}/hr</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="mt-5 pt-4 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleCourtActive(court)}
                            className={`text-xs font-semibold px-3 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                              court.isActive === 1
                                ? 'bg-amber-50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-400 border-amber-200 dark:border-amber-900/40 hover:bg-amber-100'
                                : 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/40 hover:bg-emerald-100'
                            }`}
                          >
                            {court.isActive === 1 ? 'Set Maintenance' : 'Set Active'}
                          </button>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditCourtModal(court)}
                              className="flex items-center gap-1 text-xs text-[var(--ink-primary)] px-3 py-1.5 rounded-lg bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] border border-[var(--border-hairline)] transition-colors cursor-pointer font-semibold"
                              title="Edit court details and price"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteCourt(court.id)}
                              className="flex items-center gap-1 text-xs text-rose-700 dark:text-rose-400 px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/20 hover:bg-rose-100 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 transition-colors cursor-pointer font-semibold"
                              title="Delete court"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
              <form onSubmit={handleSaveSettings} className="space-y-5">
                {settingsSection === 'homepage' && (
                  <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 shadow-xs space-y-6">
                    <div>
                      <h3 className="font-display text-2xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)] leading-none">
                        Home Page Appearance
                      </h3>
                      <p className="text-xs text-[var(--ink-muted)] mt-1">
                        Upload your court hero photo, customize the Experience section copy, and manage the 3 facility gallery photos.
                      </p>
                    </div>

                    {/* Hero Background Photo */}
                    <div className="pt-4 border-t border-[var(--border-hairline)] space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <label className="block text-xs font-bold text-[var(--ink-primary)]">
                            Hero Court Background Photo
                          </label>
                          <p className="text-xs text-[var(--ink-muted)]">
                            Displayed full-width behind the hero headline with a soft left fade. Landscape (16:9) works best.
                          </p>
                        </div>
                        {settingsHeroImageUrl && (
                          <button
                            type="button"
                            onClick={() => setSettingsHeroImageUrl('')}
                            className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer flex-shrink-0"
                          >
                            Reset Default
                          </button>
                        )}
                      </div>

                      <div className="relative aspect-[16/7] w-full rounded-xl overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={settingsHeroImageUrl || '/images/hero-court.jpg'}
                          alt="Hero court preview"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#0d253f]/65 via-transparent to-transparent flex items-end justify-between p-3.5">
                          <span className="text-xs font-semibold text-[#f7f4ec]">
                            {settingsHeroImageUrl ? 'Custom uploaded photo' : 'Default starter court photo'}
                          </span>
                          <label className="h-9 px-3.5 rounded-xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[#0d253f] font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors">
                            <Upload className="w-3.5 h-3.5" />
                            <span>{uploadingHomeAsset === 'hero' ? 'Uploading...' : 'Upload Photo'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              disabled={uploadingHomeAsset !== null}
                              onChange={(e) => handleUploadHomePhoto(e, 'hero')}
                              className="hidden"
                            />
                          </label>
                        </div>
                      </div>
                    </div>

                    {/* Experience Section Heading & Description */}
                    <div className="pt-4 border-t border-[var(--border-hairline)] space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-[var(--ink-primary)] mb-1.5">
                          Experience Section Heading
                        </label>
                        <input
                          type="text"
                          value={settingsExperienceTitle}
                          onChange={(e) => setSettingsExperienceTitle(e.target.value)}
                          placeholder="Experience the Kitchen."
                          className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--brand-teal)] text-sm text-[var(--ink-primary)] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[var(--ink-primary)] mb-1.5">
                          Experience Section Description
                        </label>
                        <textarea
                          rows={3}
                          value={settingsExperienceDescription}
                          onChange={(e) => setSettingsExperienceDescription(e.target.value)}
                          placeholder={DEFAULT_EXPERIENCE_DESCRIPTION}
                          className="w-full p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--brand-teal)] text-sm text-[var(--ink-primary)] focus:outline-none resize-y"
                        />
                        <p className="text-[11px] text-[var(--ink-muted)] mt-1">
                          Keep it to 2–3 concise sentences highlighting your court surface, lighting, and club vibe.
                        </p>
                      </div>
                    </div>

                    {/* 3 Experience Gallery Photos */}
                    <div className="pt-4 border-t border-[var(--border-hairline)] space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-[var(--ink-primary)]">
                          Experience Gallery Photos (3 Slots)
                        </label>
                        <p className="text-xs text-[var(--ink-muted)]">
                          Shown side-by-side next to your Experience description on the home page.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                        {([0, 1, 2] as const).map((slotIdx) => {
                          const defaults = ['/images/exp-players.jpg', '/images/exp-surface.jpg', '/images/exp-lounge.jpg'];
                          const labels = ['Photo 1 (Players / Action)', 'Photo 2 (Court Surface)', 'Photo 3 (Club / Lounge)'];
                          const customUrl = settingsExperienceImages[slotIdx] || '';
                          const previewUrl = customUrl || defaults[slotIdx];
                          const isUploadingThis = uploadingHomeAsset === String(slotIdx);

                          return (
                            <div
                              key={slotIdx}
                              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden flex flex-col"
                            >
                              <div className="relative aspect-[4/3] bg-[var(--bg-subtle)]">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={previewUrl}
                                  alt={labels[slotIdx]}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="p-3 space-y-2">
                                <span className="text-xs font-semibold text-[var(--ink-primary)] block truncate">
                                  {labels[slotIdx]}
                                </span>
                                <div className="flex items-center justify-between gap-2">
                                  <label className="flex-1 h-8 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] hover:border-[var(--brand-teal)] text-xs font-semibold text-[var(--ink-primary)] flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
                                    <Upload className="w-3.5 h-3.5 text-[var(--brand-teal)]" />
                                    <span>{isUploadingThis ? 'Uploading...' : customUrl ? 'Replace' : 'Upload'}</span>
                                    <input
                                      type="file"
                                      accept="image/*"
                                      disabled={uploadingHomeAsset !== null}
                                      onChange={(e) => handleUploadHomePhoto(e, slotIdx)}
                                      className="hidden"
                                    />
                                  </label>
                                  {customUrl && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setSettingsExperienceImages((prev) => {
                                          const next = [prev[0] || '', prev[1] || '', prev[2] || ''];
                                          next[slotIdx] = '';
                                          return next;
                                        })
                                      }
                                      className="h-8 px-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-xs font-semibold cursor-pointer"
                                    >
                                      Reset
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {settingsSection === 'payments' && (
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
                    <div>
                      <h3 className="text-base sm:text-lg font-bold text-slate-950 dark:text-white">GCash & Payment Setup</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Upload your merchant QR code and account details shown to clients during checkout.
                      </p>
                    </div>

                    {/* QR Code Upload Section */}
                    <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3.5">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        GCash QR Code Image
                      </label>

                <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
                  {/* QR Preview Box */}
                  <div className="w-32 h-32 sm:w-40 sm:h-40 bg-white rounded-2xl p-2 flex items-center justify-center flex-shrink-0 shadow-md border border-slate-300 dark:border-slate-700">
                    {settingsQrUrl && !qrImgError ? (
                      <img
                        src={settingsQrUrl}
                        alt="Admin GCash QR"
                        onError={() => setQrImgError(true)}
                        className="w-full h-full object-contain rounded-xl"
                      />
                    ) : (
                      <div className="text-center p-2 text-slate-700">
                        <QrCode className="w-10 h-10 sm:w-12 sm:h-12 mx-auto text-blue-600 mb-1" />
                        <span className="text-[10px] sm:text-[11px] font-bold block">{qrImgError ? 'Image Not Found' : 'No QR Uploaded'}</span>
                        <span className="text-[9px] text-slate-500 block">Click upload below</span>
                      </div>
                    )}
                  </div>

                  {/* Upload button and tips */}
                  <div className="space-y-2.5 sm:space-y-3 w-full text-center sm:text-left">
                    <label className="flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-600/20 cursor-pointer transition-colors w-full sm:w-auto">
                      <Upload className="w-4 h-4" />
                      <span>{uploadingQr ? 'Uploading QR...' : 'Upload QR Code'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingQr}
                        onChange={handleQrUpload}
                        className="hidden"
                      />
                    </label>

                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      Download your merchant QR code from your GCash app and upload it here (JPG, PNG, or WebP). Clients will see this exact QR code during checkout.
                    </p>
                  </div>
                </div>
              </div>

              {/* GCash Account Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    GCash Account Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Dinking Station Pickleball Court"
                    value={settingsAccountName}
                    onChange={(e) => setSettingsAccountName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-lime-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    GCash Mobile Number
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 0917-888-7235"
                    value={settingsNumber}
                    onChange={(e) => setSettingsNumber(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-lime-500 tabular-nums"
                  />
                </div>
              </div>
                  </div>
                )}

                {settingsSection === 'availability' && (
                  <div className="space-y-5">
              {/* Operating Hours Configuration */}
              <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3.5">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-lime-600 dark:text-lime-400" />
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Facility Operating Hours
                  </label>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Configure the earliest opening time and latest closing time for court reservations.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 pt-1">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Opening Time
                    </label>
                    <select
                      value={settingsOpenTime}
                      onChange={(e) => setSettingsOpenTime(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-lime-500"
                    >
                      {Array.from({ length: 24 }).map((_, i) => {
                        const val = `${i.toString().padStart(2, '0')}:00`;
                        const hour = i % 12 === 0 ? 12 : i % 12;
                        const ampm = i >= 12 ? 'PM' : 'AM';
                        return (
                          <option key={val} value={val}>
                            {val} ({hour}:00 {ampm})
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Closing Time
                    </label>
                    <select
                      value={settingsCloseTime}
                      onChange={(e) => setSettingsCloseTime(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-lime-500"
                    >
                      {/* Hours 01:00 to 23:00 */}
                      {Array.from({ length: 23 }).map((_, idx) => {
                        const i = idx + 1;
                        const val = `${i.toString().padStart(2, '0')}:00`;
                        const hour = i % 12 === 0 ? 12 : i % 12;
                        const ampm = i >= 12 ? 'PM' : 'AM';
                        return (
                          <option key={val} value={val}>
                            {val} ({hour}:00 {ampm})
                          </option>
                        );
                      })}
                      {/* Explicit Midnight options */}
                      <option value="24:00">24:00 (12:00 AM Midnight)</option>
                      <option value="00:00">00:00 (12:00 AM Midnight)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Facility Status & Vacation / Maintenance Closure */}
              {(() => {
                const activeBlocksToday = settingsScheduledClosures.filter((c) => isScheduledClosureActiveOnDate(todayStr, c));
                const upcomingBlocks = settingsScheduledClosures.filter(
                  (c) => c.isActive !== 0 && c.startDate && todayStr && todayStr < c.startDate
                );

                return (
              <div className="p-4 sm:p-5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Wrench className="w-4 h-4 text-amber-500" />
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      Facility Status & Booking Availability
                    </label>
                  </div>
                  <span className={`text-[10px] sm:text-xs px-2.5 py-0.5 rounded-full font-bold ${
                    settingsIsBookingDisabled
                      ? 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30'
                      : activeBlocksToday.length > 0
                      ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30'
                      : upcomingBlocks.length > 0
                      ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30'
                      : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                  }`}>
                    {settingsIsBookingDisabled
                      ? '● Bookings Disabled'
                      : activeBlocksToday.length > 0
                      ? `● ${activeBlocksToday.length} Block${activeBlocksToday.length === 1 ? '' : 's'} Active Today`
                      : upcomingBlocks.length > 0
                      ? `● ${upcomingBlocks.length} Upcoming Block${upcomingBlocks.length === 1 ? '' : 's'}`
                      : '● Accepting Bookings'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Control whether clients can book courts online. Pause immediately or schedule multiple future date/time blocks below.
                </p>

                {/* Master Switch */}
                <div className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div>
                    <span className="text-xs font-bold text-slate-900 dark:text-white block">
                      Disable All Bookings Immediately
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                      Pauses all new online bookings right away and displays your closure notice on the client page.
                    </span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer ml-3 flex-shrink-0">
                    <input
                      type="checkbox"
                      checked={settingsIsBookingDisabled}
                      onChange={(e) => setSettingsIsBookingDisabled(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-slate-600 peer-checked:bg-rose-600"></div>
                  </label>
                </div>

                {/* Scheduled Booking Blocks List */}
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div>
                      <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-lime-700 dark:text-lime-400" />
                        Scheduled Booking Blocks
                      </span>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Add future dates, partial closed hours, or daily recurring maintenance blocks. Changes save immediately.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={openNewClosureModal}
                      className="self-start sm:self-auto px-3 py-1.5 rounded-xl bg-lime-500 hover:bg-lime-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Add Block Schedule</span>
                    </button>
                  </div>

                  {settingsScheduledClosures.length === 0 ? (
                    <div className="p-5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500 dark:text-slate-400">
                      No blocking schedules configured. All dates and operating hours are open for booking.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {settingsScheduledClosures.map((item, idx) => {
                        const isPaused = item.isActive !== undefined && Number(item.isActive) === 0;
                        const isDaily = !item.startDate;
                        const isActiveToday = !isPaused && isScheduledClosureActiveOnDate(todayStr, item);
                        const isUpcoming = !isPaused && Boolean(item.startDate && todayStr && todayStr < item.startDate);
                        const isEnded = !isPaused && Boolean(item.startDate && todayStr && todayStr > (item.endDate || item.startDate));
                        const isPartial = isClosurePartialWindow(item);

                        return (
                          <div
                            key={item.id || idx}
                            className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                              isPaused || isEnded
                                ? 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 opacity-70'
                                : isActiveToday
                                ? 'bg-amber-500/[0.06] dark:bg-amber-500/[0.08] border-amber-400/50 dark:border-amber-500/40'
                                : 'bg-slate-50/60 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/80'
                            }`}
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-xs sm:text-sm text-slate-950 dark:text-white">
                                  {item.name}
                                </span>
                                {isPaused ? (
                                  <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                                    Paused
                                  </span>
                                ) : isActiveToday ? (
                                  <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                                    {isDaily ? 'Daily Active' : 'Active Today'}
                                  </span>
                                ) : isUpcoming ? (
                                  <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-blue-500/15 text-blue-700 dark:text-blue-400 border border-blue-500/30">
                                    Upcoming
                                  </span>
                                ) : (
                                  <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400">
                                    Ended
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                                <span className="flex items-center gap-1 font-medium text-slate-800 dark:text-slate-200">
                                  <Calendar className="w-3 h-3 text-slate-400" />
                                  {isDaily
                                    ? 'Every Day'
                                    : item.endDate && item.endDate !== item.startDate
                                    ? `${item.startDate} to ${item.endDate}`
                                    : item.startDate}
                                </span>
                                <span className="flex items-center gap-1 font-medium text-slate-800 dark:text-slate-200">
                                  <Clock className="w-3 h-3 text-slate-400" />
                                  {isPartial
                                    ? `${formatTime12h(item.startTime)} - ${formatTime12h(item.endTime)}`
                                    : 'All Day'}
                                </span>
                                <span className="flex items-center gap-1 font-medium text-slate-800 dark:text-slate-200">
                                  <Layers className="w-3 h-3 text-slate-400" />
                                  {!item.courtIds || item.courtIds.length === 0 || item.courtIds.includes('all')
                                    ? 'All Courts'
                                    : item.courtIds
                                        .map((cid) => courts.find((ct) => ct.id === cid)?.name || cid)
                                        .join(', ')}
                                </span>
                              </div>

                              {item.reason && (
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-xl">
                                  Notice: {item.reason}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 self-end sm:self-center flex-shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  const updated = settingsScheduledClosures.map((c, i) =>
                                    i === idx ? { ...c, isActive: isPaused ? 1 : 0 } : c
                                  );
                                  persistScheduledClosures(updated);
                                }}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                                  isPaused
                                    ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200'
                                }`}
                              >
                                {isPaused ? 'Resume' : 'Pause'}
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditClosureModal(item, idx)}
                                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                                title="Edit schedule"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (confirm(`Delete blocking schedule "${item.name}"?`)) {
                                    const updated = settingsScheduledClosures.filter((_, i) => i !== idx);
                                    persistScheduledClosures(updated);
                                  }
                                }}
                                className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 transition-colors cursor-pointer"
                                title="Delete schedule"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Daily Same-Day Booking Cutoff (Current Clock Time / PH Time) */}
                {(() => {
                  const cutoffStartMins = parseTimeToMinutes(settingsBookingCutoffStartTime);
                  const cutoffEndMins = parseTimeToMinutes(settingsBookingCutoffEndTime);
                  const hasValidCutoffRange =
                    cutoffStartMins !== null &&
                    cutoffEndMins !== null &&
                    cutoffStartMins !== cutoffEndMins;
                  const isCutoffBlockingNow =
                    settingsBookingCutoffEnabled &&
                    hasValidCutoffRange &&
                    isCurrentTimeInBookingCutoff({
                      bookingCutoffEnabled: 1,
                      bookingCutoffStartTime: settingsBookingCutoffStartTime,
                      bookingCutoffEndTime: settingsBookingCutoffEndTime
                    });

                  return (
                    <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="space-y-0.5 pr-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-amber-500" />
                              Daily Same-Day Booking Cutoff (Optional)
                            </span>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                isCutoffBlockingNow
                                  ? 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30'
                                  : settingsBookingCutoffEnabled
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                                  : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-600'
                              }`}
                            >
                              {isCutoffBlockingNow
                                ? '● Active Now (Blocking Today)'
                                : settingsBookingCutoffEnabled
                                ? '● Scheduled (Enabled)'
                                : '○ Off'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Block clients from placing same-day bookings during this daily Philippine Time window (e.g. 10:00 PM – 6:00 AM). Clients can still book before the start time, and future dates remain open.
                          </p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer ml-2 flex-shrink-0">
                          <input
                            type="checkbox"
                            checked={settingsBookingCutoffEnabled}
                            onChange={(e) => setSettingsBookingCutoffEnabled(e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-slate-600 peer-checked:bg-amber-500"></div>
                        </label>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { label: '10:00 PM – 6:00 AM', start: '22:00', end: '06:00' },
                          { label: '9:00 PM – 5:00 AM', start: '21:00', end: '05:00' },
                          { label: '11:00 PM – 6:00 AM', start: '23:00', end: '06:00' }
                        ].map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => {
                              setSettingsBookingCutoffEnabled(true);
                              setSettingsBookingCutoffStartTime(preset.start);
                              setSettingsBookingCutoffEndTime(preset.end);
                            }}
                            className="px-2 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[10px] font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-500/20 transition-colors cursor-pointer"
                          >
                            + {preset.label}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                            Block Starts At (PH Time)
                          </label>
                          <input
                            type="time"
                            value={settingsBookingCutoffStartTime}
                            onChange={(e) => setSettingsBookingCutoffStartTime(e.target.value)}
                            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white [color-scheme:light] dark:[color-scheme:dark]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                            Block Ends At / Reopens (PH Time)
                          </label>
                          <input
                            type="time"
                            value={settingsBookingCutoffEndTime}
                            onChange={(e) => setSettingsBookingCutoffEndTime(e.target.value)}
                            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white [color-scheme:light] dark:[color-scheme:dark]"
                          />
                        </div>
                      </div>

                      {settingsBookingCutoffEnabled && !hasValidCutoffRange ? (
                        <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                          Start and end times must both be set and cannot be identical.
                        </p>
                      ) : settingsBookingCutoffEnabled && hasValidCutoffRange ? (
                        <p className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-lg px-2.5 py-1.5">
                          Every day from <strong>{formatTime12h(settingsBookingCutoffStartTime)}</strong> to{' '}
                          <strong>{formatTime12h(settingsBookingCutoffEndTime)}</strong> (PH Time), clients cannot place same-day bookings. Advance bookings for future dates stay open.
                        </p>
                      ) : null}
                    </div>
                  );
                })()}

                {/* Master Notice Banner Toggle */}
                <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                  <div className="space-y-0.5 pr-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        Show Notice Banner on Homepage
                      </span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                        settingsNoticeBannerEnabled
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-600'
                      }`}>
                        {settingsNoticeBannerEnabled ? '● Active on Homepage' : '○ Hidden (Disabled)'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Turn ON to display the announcement notice banner at the top of the client booking page, or turn OFF to keep the homepage header clean.
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer ml-3 flex-shrink-0">
                    <input
                      type="checkbox"
                      checked={settingsNoticeBannerEnabled}
                      onChange={(e) => setSettingsNoticeBannerEnabled(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-slate-600 peer-checked:bg-lime-500"></div>
                  </label>
                </div>

                {/* Announcement Message & Presets */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Client Notice & Banner Message
                    </label>
                    {settingsClosureBannerText && (
                      <button
                        type="button"
                        onClick={() => setSettingsClosureBannerText('')}
                        className="text-[10px] text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                      >
                        Clear Text
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5 mb-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsClosureStartTime('05:00');
                        setSettingsClosureEndTime('13:00');
                        setSettingsClosureBannerText('Notice: Closed in the morning (5:00 AM – 1:00 PM). Open from 1:00 PM onwards!');
                        setSettingsNoticeBannerEnabled(true);
                      }}
                      className="px-2 py-1 rounded-lg bg-lime-500/15 border border-lime-500/30 text-[10px] font-bold text-lime-800 dark:text-lime-300 hover:bg-lime-500/25 transition-colors cursor-pointer"
                    >
                      + Morning Closed (5 AM - 1 PM)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsClosureBannerText('We are closed for annual court resurfacing & maintenance. Regular games resume soon!');
                        setSettingsNoticeBannerEnabled(true);
                      }}
                      className="px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 text-[10px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                    >
                      + Maintenance Preset
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsClosureBannerText('We are currently on vacation / holiday break! Regular bookings will reopen shortly.');
                        setSettingsNoticeBannerEnabled(true);
                      }}
                      className="px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 text-[10px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                    >
                      + Vacation Preset
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsClosureBannerText('Temporarily closed today due to weather conditions. Stay tuned for updates!');
                        setSettingsNoticeBannerEnabled(true);
                      }}
                      className="px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 text-[10px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                    >
                      + Weather/Typhoon Preset
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={settingsClosureBannerText}
                    onChange={(e) => setSettingsClosureBannerText(e.target.value)}
                    placeholder="e.g. We are closed for maintenance from Oct 20 to Oct 25. See you on Oct 26!"
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-lime-500"
                  />
                </div>

                {/* Exact Client Banner Live Preview */}
                {previewBannerText && (
                  <div className="space-y-1.5 pt-1 animate-in fade-in">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <Eye className="w-3.5 h-3.5 text-lime-600 dark:text-lime-400" />
                        Client Banner Preview:
                      </span>
                      <span className={`text-[10px] font-semibold ${
                        settingsNoticeBannerEnabled
                          ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                          : 'text-slate-400 dark:text-slate-500 italic'
                      }`}>
                        {settingsNoticeBannerEnabled ? '● Visible on Homepage' : '○ Hidden from Clients (Toggle is OFF)'}
                      </span>
                    </div>
                    <div className={`rounded-xl overflow-hidden transition-all ${
                      settingsNoticeBannerEnabled
                        ? 'border border-amber-500/40 shadow-sm opacity-100'
                        : 'border border-dashed border-slate-300 dark:border-slate-700 opacity-60'
                    }`}>
                      <div className="bg-gradient-to-r from-amber-500/15 via-orange-500/15 to-amber-500/15 py-3 px-4 sm:px-6">
                        <div className="flex items-center justify-center gap-2.5 text-center text-xs sm:text-sm font-bold text-amber-950 dark:text-amber-200">
                          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 animate-pulse" />
                          <span>{previewBannerText}</span>
                        </div>
                      </div>
                    </div>
                    {!settingsNoticeBannerEnabled && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 italic text-center">
                        Notice banner is currently disabled and hidden from the homepage. Turn ON the toggle above to activate.
                      </p>
                    )}
                  </div>
                )}
              </div>
                );
              })()}
                  </div>
                )}

                {settingsSection === 'openplay' && (
              /* Morning Player-Based Open Play (Unlimited Pass) */
              <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-lime-600 dark:text-lime-400" />
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                      Morning Player-Based Open Play (Unlimited Pass)
                    </label>
                  </div>
                  <span className={`text-[10px] sm:text-xs px-2.5 py-0.5 rounded-full font-black ${
                    settingsOpenPlayEnabled
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-500 border border-slate-300 dark:border-slate-700'
                  }`}>
                    {settingsOpenPlayEnabled ? '● Enabled' : '● Disabled'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Allows individual players to buy an unlimited play pass for a designated morning time window (e.g. 5:00 AM – 11:00 AM for ₱130) across participating courts. Private hourly reservations are paused during these hours on participating courts.
                </p>

                {/* Master Switch */}
                <div className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div>
                    <span className="text-xs font-bold text-slate-900 dark:text-white block">
                      Enable Morning Open Play
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                      When active, clients see the morning unlimited play pass card instead of individual 1-hour slots.
                    </span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer ml-3 flex-shrink-0">
                    <input
                      type="checkbox"
                      checked={settingsOpenPlayEnabled}
                      onChange={(e) => setSettingsOpenPlayEnabled(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-slate-600 peer-checked:bg-lime-500"></div>
                  </label>
                </div>

                {/* Time Range */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Start Hour
                    </label>
                    <select
                      value={settingsOpenPlayStartTime}
                      onChange={(e) => setSettingsOpenPlayStartTime(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-lime-500"
                    >
                      {HOUR_OPTIONS.map((h) => (
                        <option key={h.value} value={h.value}>
                          {h.label} ({h.value})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      End Hour (Resumes Normal Booking)
                    </label>
                    <select
                      value={settingsOpenPlayEndTime}
                      onChange={(e) => setSettingsOpenPlayEndTime(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-lime-500"
                    >
                      {HOUR_OPTIONS.map((h) => (
                        <option key={h.value} value={h.value}>
                          {h.label} ({h.value})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Pricing & Capacity */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Price per Player (PHP)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      placeholder="130"
                      value={settingsOpenPlayPrice}
                      onChange={(e) => setSettingsOpenPlayPrice(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-lime-500 font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Player Capacity Cap (Max Spots)
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      placeholder="16"
                      value={settingsOpenPlayCapacity}
                      onChange={(e) => setSettingsOpenPlayCapacity(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-lime-500 font-bold"
                    />
                  </div>
                </div>

                {/* Participating Courts */}
                <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Participating Courts
                  </label>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Choose which courts are dedicated to Morning Open Play.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setSettingsOpenPlayCourtIds('all')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        settingsOpenPlayCourtIds === 'all'
                          ? 'bg-lime-500 text-slate-950 shadow-sm'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                      }`}
                    >
                      All Courts (Recommended)
                    </button>
                    {courts.map((court) => {
                      let selectedIds: string[] = [];
                      try {
                        const parsed = JSON.parse(settingsOpenPlayCourtIds);
                        if (Array.isArray(parsed)) selectedIds = parsed;
                      } catch {}

                      const isSelected = selectedIds.includes(court.id);
                      return (
                        <button
                          key={court.id}
                          type="button"
                          onClick={() => {
                            let next: string[];
                            if (settingsOpenPlayCourtIds === 'all') {
                              next = [court.id];
                            } else if (isSelected) {
                              next = selectedIds.filter((id) => id !== court.id);
                              if (next.length === 0) next = ['all'];
                            } else {
                              next = [...selectedIds, court.id];
                            }
                            setSettingsOpenPlayCourtIds(next.includes('all') ? 'all' : JSON.stringify(next));
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                            settingsOpenPlayCourtIds !== 'all' && isSelected
                              ? 'bg-lime-500 text-slate-950 shadow-sm'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                          }`}
                        >
                          {court.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Active Days */}
                <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Active Days of the Week
                  </label>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Select which days Morning Open Play runs.
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {[
                      { code: 'MON', label: 'Mon' },
                      { code: 'TUE', label: 'Tue' },
                      { code: 'WED', label: 'Wed' },
                      { code: 'THU', label: 'Thu' },
                      { code: 'FRI', label: 'Fri' },
                      { code: 'SAT', label: 'Sat' },
                      { code: 'SUN', label: 'Sun' },
                    ].map((d) => {
                      const isActive = settingsOpenPlayDays.includes(d.code);
                      return (
                        <button
                          key={d.code}
                          type="button"
                          onClick={() => {
                            if (isActive) {
                              if (settingsOpenPlayDays.length > 1) {
                                setSettingsOpenPlayDays(settingsOpenPlayDays.filter((x) => x !== d.code));
                              }
                            } else {
                              setSettingsOpenPlayDays([...settingsOpenPlayDays, d.code]);
                            }
                          }}
                          className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                            isActive
                              ? 'bg-lime-500 text-slate-950 shadow-xs'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                          }`}
                        >
                          {d.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Quick Presets */}
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsOpenPlayEnabled(true);
                      setSettingsOpenPlayStartTime('05:00');
                      setSettingsOpenPlayEndTime('11:00');
                      setSettingsOpenPlayPrice('130');
                      setSettingsOpenPlayCapacity('16');
                      setSettingsOpenPlayCourtIds('all');
                      setSettingsOpenPlayDays(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-lime-500/15 border border-lime-500/30 text-[11px] font-bold text-lime-800 dark:text-lime-300 hover:bg-lime-500/25 transition-colors cursor-pointer"
                  >
                    + Default Preset (5 AM - 11 AM • ₱130 • 16 Spots • All Courts • Daily)
                  </button>
                </div>
              </div>
                )}

                {settingsSection === 'pricing' && (
              /* SCHEDULED COURT & OPEN PLAY PRICE CHANGES */
              <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-lime-600 dark:text-lime-400" />
                      Scheduled Price Adjustments
                    </span>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Schedule future price changes for standard court hourly rates and morning unli play passes. Automatically takes effect on the chosen start date.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingPriceChangeIndex(null);
                      setPriceChangeFormName('');
                      setPriceChangeFormStartDate('');
                      setPriceChangeFormEndDate('');
                      setPriceChangeFormCourtRate('');
                      setPriceChangeFormEveningRate('');
                      setPriceChangeFormOpenPlayPrice('');
                      setIsPriceChangeModalOpen(true);
                    }}
                    className="self-start sm:self-auto px-3 py-1.5 rounded-xl bg-lime-500 hover:bg-lime-400 text-slate-950 text-xs font-bold transition-all shadow-sm flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[3]" />
                    <span>Schedule Price Change</span>
                  </button>
                </div>

                {settingsScheduledPriceChanges.length === 0 ? (
                  <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-400">
                    No scheduled price changes configured. Default rates apply.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {settingsScheduledPriceChanges.map((rule, idx) => {
                      const today = todayStr || new Date().toISOString().split('T')[0];
                      const isUpcoming = rule.startDate > today;
                      const isExpired = Boolean(rule.endDate && rule.endDate < today);
                      const isCurrent = !isUpcoming && !isExpired;

                      return (
                        <div
                          key={rule.id || idx}
                          className={`p-3 sm:p-3.5 rounded-xl bg-white dark:bg-slate-900 border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs ${
                            isCurrent
                              ? 'border-lime-500/50 dark:border-lime-500/40'
                              : isUpcoming
                              ? 'border-amber-500/40 dark:border-amber-500/30'
                              : 'border-slate-200 dark:border-slate-800 opacity-60'
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-xs text-slate-900 dark:text-white">
                                {rule.name}
                              </span>
                              {isCurrent ? (
                                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                                  ● Currently Active
                                </span>
                              ) : isUpcoming ? (
                                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                                  ⏳ Upcoming
                                </span>
                              ) : (
                                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700">
                                  ○ Concluded
                                </span>
                              )}
                              {rule.endDate ? (
                                <span className="text-[10px] text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md font-medium">
                                  Temporary Promo
                                </span>
                              ) : (
                                <span className="text-[10px] text-blue-600 dark:text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-md font-medium">
                                  Permanent Change
                                </span>
                              )}
                            </div>

                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              📅 {rule.startDate} {rule.endDate ? `to ${rule.endDate}` : 'onwards'}
                              {rule.courtHourlyRate !== undefined && (
                                <span className="font-semibold text-slate-700 dark:text-slate-300 ml-2">
                                  • Morning: ₱{rule.courtHourlyRate}/hr
                                </span>
                              )}
                              {rule.courtEveningRate !== undefined && (
                                <span className="font-semibold text-slate-700 dark:text-slate-300 ml-2">
                                  • Evening: ₱{rule.courtEveningRate}/hr
                                </span>
                              )}
                              {rule.openPlayPrice !== undefined && (
                                <span className="font-semibold text-slate-700 dark:text-slate-300 ml-2">
                                  • Unli Play: ₱{rule.openPlayPrice}/player
                                </span>
                              )}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 self-end sm:self-center">
                            {/* Edit */}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPriceChangeIndex(idx);
                                setPriceChangeFormName(rule.name);
                                setPriceChangeFormStartDate(rule.startDate);
                                setPriceChangeFormEndDate(rule.endDate || '');
                                setPriceChangeFormCourtRate(rule.courtHourlyRate !== undefined ? String(rule.courtHourlyRate) : '');
                                setPriceChangeFormEveningRate(rule.courtEveningRate !== undefined ? String(rule.courtEveningRate) : '');
                                setPriceChangeFormOpenPlayPrice(rule.openPlayPrice !== undefined ? String(rule.openPlayPrice) : '');
                                setIsPriceChangeModalOpen(true);
                              }}
                              className="p-1.5 rounded-lg text-lime-600 dark:text-lime-400 hover:bg-lime-500/10 cursor-pointer"
                              title="Edit rule"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            {/* Delete */}
                            <button
                              type="button"
                              onClick={() => {
                                if (confirm(`Delete scheduled price rule "${rule.name}"?`)) {
                                  const updated = settingsScheduledPriceChanges.filter((_, i) => i !== idx);
                                  persistScheduledPriceChanges(updated);
                                }
                              }}
                              className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                              title="Delete rule"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
                )}

                {settingsSection === 'security' && (
              /* Credentials & Access Management */
              <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  Access & Security Credentials
                </h4>

                {/* Staff PIN */}
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-slate-900 dark:text-white">
                      Staff Admin PIN
                    </label>
                    <span className="text-[10px] text-slate-400">Desk & POS Everyday Login</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Used by your employees to log into the desk dashboard. Staff PIN cannot authorize voiding.
                  </p>
                  <input
                    type="password"
                    placeholder="New Staff PIN (Leave blank to keep current)"
                    value={settingsPin}
                    onChange={(e) => setSettingsPin(e.target.value)}
                    className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-lime-500 font-mono tracking-wider"
                  />
                </div>

                {/* Owner Password */}
                <div className="p-3.5 rounded-2xl bg-amber-500/[0.06] dark:bg-amber-500/[0.08] border border-amber-500/30 space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-400 font-bold">
                        <KeyRound className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <h5 className="text-xs font-bold text-slate-950 dark:text-white">
                          Owner Password (Void Authorization)
                        </h5>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">
                          Required strictly to void bookings and POS orders. Keep secret from employees.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowOwnerPinChange(!showOwnerPinChange)}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      {showOwnerPinChange ? 'Hide' : 'Change Password'}
                    </button>
                  </div>

                  {showOwnerPinChange && (
                    <div className="space-y-2.5 pt-2 border-t border-amber-500/20 animate-in fade-in duration-200">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Current Owner Password <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="password"
                          placeholder="Enter Current Owner Password"
                          value={settingsCurrentOwnerPin}
                          onChange={(e) => {
                            setSettingsCurrentOwnerPin(e.target.value);
                            setSettingsOwnerPinError('');
                          }}
                          className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs font-mono focus:outline-none focus:border-amber-500"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            New Owner Password <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="password"
                            placeholder="New Owner Password"
                            value={settingsNewOwnerPin}
                            onChange={(e) => {
                              setSettingsNewOwnerPin(e.target.value);
                              setSettingsOwnerPinError('');
                            }}
                            className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs font-mono focus:outline-none focus:border-amber-500"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Confirm New Password <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="password"
                            placeholder="Confirm New Password"
                            value={settingsConfirmOwnerPin}
                            onChange={(e) => {
                              setSettingsConfirmOwnerPin(e.target.value);
                              setSettingsOwnerPinError('');
                            }}
                            className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs font-mono focus:outline-none focus:border-amber-500"
                          />
                        </div>
                      </div>

                      {settingsOwnerPinError && (
                        <div className="p-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-400 text-xs font-medium flex items-center gap-1.5">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{settingsOwnerPinError}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
                )}

                {/* Sticky Save Bar */}
                <div className="sticky bottom-3 z-20 p-3.5 sm:p-4 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    {settingsSavedMsg ? (
                      <div className="text-emerald-700 dark:text-emerald-400 text-xs font-semibold flex items-center gap-1.5">
                        <Check className="w-4 h-4 flex-shrink-0" />
                        <span>{settingsSavedMsg}</span>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Changes across all sections are saved together.
                      </p>
                    )}
                  </div>
                  <button
                    type="submit"
                    className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-lime-500 hover:bg-lime-400 text-slate-950 font-bold text-xs sm:text-sm shadow-sm transition-colors cursor-pointer flex-shrink-0"
                  >
                    Save Settings
                  </button>
                </div>
              </form>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Add Court Modal */}
      {isAddCourtOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/75 dark:bg-slate-950/85 backdrop-blur-sm overflow-hidden transition-colors">
          <div className="relative w-full max-w-md max-h-[92dvh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95">
            <div className="flex-shrink-0 flex items-center justify-between pb-3 sm:pb-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base sm:text-lg font-bold text-slate-950 dark:text-white">Add New Pickleball Court</h3>
              <button
                onClick={() => setIsAddCourtOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddCourt} className="flex-1 overflow-y-auto mt-4 space-y-4 pr-1 scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Court Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Court 4 (Indoor Blue)"
                  value={newCourtName}
                  onChange={(e) => setNewCourtName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-lime-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Standard Base Rate (₱/hr)</label>
                <input
                  type="number"
                  required
                  min="0"
                  placeholder="210"
                  value={newCourtRate}
                  onChange={(e) => setNewCourtRate(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-lime-500 font-mono"
                />
              </div>

              {/* Dynamic Time-Range Pricing Rules */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Moon className="w-4 h-4 text-indigo-500" />
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Time-Range Pricing (Evening/Peak)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setNewCourtPricingRules([
                        ...newCourtPricingRules,
                        {
                          id: 'rule-' + Math.random().toString(36).slice(2, 7),
                          startTime: '15:00',
                          endTime: '03:00',
                          rate: 260,
                          label: 'Evening Rate'
                        }
                      ]);
                    }}
                    className="flex items-center gap-1 text-[11px] font-bold text-lime-700 dark:text-lime-400 hover:text-lime-800 dark:hover:text-lime-300 px-2 py-1 rounded-lg bg-lime-500/10 hover:bg-lime-500/20 border border-lime-500/30 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Time Range</span>
                  </button>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                  Set custom rates for specific hours (e.g. 3:00 PM to 3:00 AM). Standard hours outside this range will automatically use the base rate.
                </p>

                {newCourtPricingRules.length === 0 ? (
                  <div className="py-2.5 px-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-center">
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">No custom time-range rates yet. Base rate applies all day.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setNewCourtPricingRules([
                          {
                            id: 'rule-' + Math.random().toString(36).slice(2, 7),
                            startTime: '15:00',
                            endTime: '03:00',
                            rate: 260,
                            label: 'Evening Rate'
                          }
                        ]);
                      }}
                      className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      <span>+ Quick Add: Evening Rate (3 PM – 3 AM @ ₱260)</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {newCourtPricingRules.map((rule, idx) => (
                      <div
                        key={rule.id || idx}
                        className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2 shadow-sm"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="text"
                            placeholder="Rate Name (e.g. Evening Rate)"
                            value={rule.label || ''}
                            onChange={(e) => {
                              const updated = [...newCourtPricingRules];
                              updated[idx] = { ...updated[idx], label: e.target.value };
                              setNewCourtPricingRules(updated);
                            }}
                            className="px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs text-slate-900 dark:text-white flex-1 focus:outline-none focus:border-lime-500"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setNewCourtPricingRules(newCourtPricingRules.filter((_, i) => i !== idx));
                            }}
                            className="p-1 text-rose-500 hover:text-rose-700 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                            title="Remove rate rule"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">Start Time</label>
                            <select
                              value={rule.startTime}
                              onChange={(e) => {
                                const updated = [...newCourtPricingRules];
                                updated[idx] = { ...updated[idx], startTime: e.target.value };
                                setNewCourtPricingRules(updated);
                              }}
                              className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-[11px] text-slate-900 dark:text-white focus:outline-none focus:border-lime-500"
                            >
                              {HOUR_OPTIONS.map((h) => (
                                <option key={h.value} value={h.value}>{h.label}</option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">End Time</label>
                            <select
                              value={rule.endTime}
                              onChange={(e) => {
                                const updated = [...newCourtPricingRules];
                                updated[idx] = { ...updated[idx], endTime: e.target.value };
                                setNewCourtPricingRules(updated);
                              }}
                              className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-[11px] text-slate-900 dark:text-white focus:outline-none focus:border-lime-500"
                            >
                              {HOUR_OPTIONS.map((h) => (
                                <option key={h.value} value={h.value}>{h.label}</option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">Rate (₱/hr)</label>
                            <input
                              type="number"
                              min="0"
                              value={rule.rate}
                              onChange={(e) => {
                                const updated = [...newCourtPricingRules];
                                updated[idx] = { ...updated[idx], rate: Number(e.target.value) };
                                setNewCourtPricingRules(updated);
                              }}
                              className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-lime-500 font-bold"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Description</label>
                <textarea
                  rows={2}
                  placeholder="Court details, lighting, or special features..."
                  value={newCourtDesc}
                  onChange={(e) => setNewCourtDesc(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-lime-500"
                />
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsAddCourtOpen(false)}
                  className="flex-1 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-300 text-xs font-bold transition-colors cursor-pointer border border-slate-200 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={courtSubmitting}
                  className="flex-1 py-3 rounded-xl bg-lime-500 hover:bg-lime-400 text-slate-950 font-black text-xs shadow-lg shadow-lime-500/20 transition-all cursor-pointer"
                >
                  {courtSubmitting ? 'Creating...' : 'Create Court'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Receipt Screenshot Modal */}
      {viewReceiptUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="relative max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">GCash Payment Proof</h3>
              <button
                onClick={() => {
                  setViewReceiptUrl(null);
                  setViewReceiptError(false);
                }}
                className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-4 max-h-[70vh] overflow-y-auto rounded-xl bg-black p-2 flex items-center justify-center">
              {viewReceiptError ? (
                <div className="text-center p-6 text-slate-400">
                  <AlertCircle className="w-10 h-10 mx-auto mb-2 text-amber-500" />
                  <p className="font-bold text-sm text-white">Proof Image Unavailable</p>
                  <p className="text-xs text-slate-400 mt-1 max-w-xs">
                    This screenshot was removed during a previous server restart before cloud persistence was enabled.
                  </p>
                </div>
              ) : (
                <img
                  src={viewReceiptUrl}
                  alt="Payment receipt proof"
                  onError={() => setViewReceiptError(true)}
                  className="max-h-[65vh] w-auto object-contain rounded-lg"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Court Modal */}
      {editingCourt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/75 dark:bg-slate-950/85 backdrop-blur-sm overflow-hidden transition-colors">
          <div className="relative w-full max-w-md max-h-[92dvh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95">
            <div className="flex-shrink-0 flex items-center justify-between pb-3 sm:pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-lime-600 dark:text-lime-400" />
                <h3 className="text-base sm:text-lg font-bold text-slate-950 dark:text-white">Edit Court Details</h3>
              </div>
              <button
                onClick={() => setEditingCourt(null)}
                className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateCourt} className="flex-1 overflow-y-auto mt-4 space-y-4 pr-1 scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Court Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Court 1 (Indoor Pro)"
                  value={editCourtName}
                  onChange={(e) => setEditCourtName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-lime-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Standard Base Rate (₱/hr)</label>
                <input
                  type="number"
                  required
                  min="0"
                  placeholder="e.g. 210"
                  value={editCourtRate}
                  onChange={(e) => setEditCourtRate(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-lime-500 font-mono"
                />
              </div>

              {/* Dynamic Time-Range Pricing Rules for Editing */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Moon className="w-4 h-4 text-indigo-500" />
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Time-Range Pricing (Evening/Peak)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditCourtPricingRules([
                        ...editCourtPricingRules,
                        {
                          id: 'rule-' + Math.random().toString(36).slice(2, 7),
                          startTime: '15:00',
                          endTime: '03:00',
                          rate: 260,
                          label: 'Evening Rate'
                        }
                      ]);
                    }}
                    className="flex items-center gap-1 text-[11px] font-bold text-lime-700 dark:text-lime-400 hover:text-lime-800 dark:hover:text-lime-300 px-2 py-1 rounded-lg bg-lime-500/10 hover:bg-lime-500/20 border border-lime-500/30 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Time Range</span>
                  </button>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                  Set custom rates for specific hours (e.g. 3:00 PM to 3:00 AM). Standard hours outside this range will automatically use the base rate.
                </p>

                {editCourtPricingRules.length === 0 ? (
                  <div className="py-2.5 px-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-center">
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">No custom time-range rates. Base rate applies all day.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setEditCourtPricingRules([
                          {
                            id: 'rule-' + Math.random().toString(36).slice(2, 7),
                            startTime: '15:00',
                            endTime: '03:00',
                            rate: 260,
                            label: 'Evening Rate'
                          }
                        ]);
                      }}
                      className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      <span>+ Quick Add: Evening Rate (3 PM – 3 AM @ ₱260)</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {editCourtPricingRules.map((rule, idx) => (
                      <div
                        key={rule.id || idx}
                        className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2 shadow-sm"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="text"
                            placeholder="Rate Name (e.g. Evening Rate)"
                            value={rule.label || ''}
                            onChange={(e) => {
                              const updated = [...editCourtPricingRules];
                              updated[idx] = { ...updated[idx], label: e.target.value };
                              setEditCourtPricingRules(updated);
                            }}
                            className="px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs text-slate-900 dark:text-white flex-1 focus:outline-none focus:border-lime-500"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setEditCourtPricingRules(editCourtPricingRules.filter((_, i) => i !== idx));
                            }}
                            className="p-1 text-rose-500 hover:text-rose-700 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                            title="Remove rate rule"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">Start Time</label>
                            <select
                              value={rule.startTime}
                              onChange={(e) => {
                                const updated = [...editCourtPricingRules];
                                updated[idx] = { ...updated[idx], startTime: e.target.value };
                                setEditCourtPricingRules(updated);
                              }}
                              className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-[11px] text-slate-900 dark:text-white focus:outline-none focus:border-lime-500"
                            >
                              {HOUR_OPTIONS.map((h) => (
                                <option key={h.value} value={h.value}>{h.label}</option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">End Time</label>
                            <select
                              value={rule.endTime}
                              onChange={(e) => {
                                const updated = [...editCourtPricingRules];
                                updated[idx] = { ...updated[idx], endTime: e.target.value };
                                setEditCourtPricingRules(updated);
                              }}
                              className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-[11px] text-slate-900 dark:text-white focus:outline-none focus:border-lime-500"
                            >
                              {HOUR_OPTIONS.map((h) => (
                                <option key={h.value} value={h.value}>{h.label}</option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">Rate (₱/hr)</label>
                            <input
                              type="number"
                              min="0"
                              value={rule.rate}
                              onChange={(e) => {
                                const updated = [...editCourtPricingRules];
                                updated[idx] = { ...updated[idx], rate: Number(e.target.value) };
                                setEditCourtPricingRules(updated);
                              }}
                              className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-lime-500 font-bold"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Description</label>
                <textarea
                  rows={2}
                  placeholder="Court details, lighting, or special features..."
                  value={editCourtDesc}
                  onChange={(e) => setEditCourtDesc(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-lime-500"
                />
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setEditingCourt(null)}
                  className="flex-1 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-300 text-xs font-bold transition-colors cursor-pointer border border-slate-200 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editCourtSubmitting}
                  className="flex-1 py-3 rounded-xl bg-lime-500 hover:bg-lime-400 text-slate-950 font-black text-xs shadow-lg shadow-lime-500/20 transition-all cursor-pointer"
                >
                  {editCourtSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Dedicated Payment Proof Verification Split-Screen Modal */}
      {verifyingBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-md overflow-hidden animate-in fade-in duration-200">
          <div className="relative w-full max-w-4xl max-h-[94vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95">
            {/* Modal Header */}
            <div className="flex-shrink-0 flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-lime-500/15 text-lime-600 dark:text-lime-400">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-slate-950 dark:text-white">
                      Payment Verification
                    </h3>
                    <span className="font-mono text-xs font-black px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700">
                      {verifyingBooking.bookingCode}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Review player payment receipt against reservation details
                  </p>
                </div>
              </div>

              <button
                onClick={() => setVerifyingBooking(null)}
                className="p-2 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body - 2 Columns on desktop */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
              {/* LEFT COLUMN: High-Res Zoomable Receipt Screenshot */}
              <div className="flex flex-col">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2 flex items-center justify-between">
                  <span>GCash Receipt Screenshot</span>
                  {verifyingBooking.receiptUrl && (
                    <a
                      href={verifyingBooking.receiptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 font-semibold"
                    >
                      <ExternalLink className="w-3 h-3" /> Full View
                    </a>
                  )}
                </span>

                <div className="flex-1 min-h-[300px] sm:min-h-[380px] rounded-2xl bg-black border border-slate-200 dark:border-slate-800 p-2 flex items-center justify-center overflow-hidden relative">
                  {verifyingBooking.receiptUrl && !failedReceipts[verifyingBooking.id] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={verifyingBooking.receiptUrl}
                      alt="GCash Payment Receipt"
                      onError={() => setFailedReceipts((prev) => ({ ...prev, [verifyingBooking.id]: true }))}
                      className="max-h-[50vh] sm:max-h-[55vh] w-auto object-contain rounded-xl hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="text-center p-6 text-slate-400">
                      <AlertCircle className="w-10 h-10 mx-auto mb-2 text-amber-500" />
                      <p className="font-bold text-sm text-white">
                        {failedReceipts[verifyingBooking.id] ? 'Proof File Unavailable' : 'No Image Receipt Uploaded'}
                      </p>
                      <p className="text-xs text-slate-400 mt-1 max-w-xs">
                        {failedReceipts[verifyingBooking.id]
                          ? 'This screenshot was removed during a previous server restart before cloud persistence was enabled. You can attach a screenshot below.'
                          : 'The player chose GCash at checkout but did not attach an image receipt screenshot.'}
                      </p>
                    </div>
                  )}
                </div>

                {/* Attach or Replace Screenshot Button */}
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 cursor-pointer transition-colors">
                    <Upload className="w-3.5 h-3.5 text-lime-600 dark:text-lime-400" />
                    <span>{uploadingReplacementProof ? 'Uploading...' : 'Attach / Replace Proof Screenshot'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingReplacementProof}
                      onChange={handleReplaceProofUpload}
                      className="hidden"
                    />
                  </label>
                  {uploadReplacementSuccess && (
                    <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> Proof saved!
                    </span>
                  )}
                </div>
              </div>

              {/* RIGHT COLUMN: Reservation & Payment Details, Reference Matching, Notes */}
              <div className="flex flex-col justify-between space-y-4">
                <div className="space-y-4">
                  {/* Amount Breakdown Box */}
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200/80 dark:border-slate-700/60">
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Expected Total</span>
                      <span className="text-2xl font-black text-lime-600 dark:text-lime-400 font-mono">
                        ₱{verifyingBooking.totalAmount.toLocaleString()}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-[11px] text-slate-400 block mb-1">Payment Method</span>
                        <div className="flex items-center gap-1.5">
                          <span className={`font-bold uppercase px-2 py-0.5 rounded text-[10px] ${
                            verifyingBooking.paymentMethod === 'GCASH'
                              ? 'bg-blue-500/15 text-blue-700 dark:text-blue-400 border border-blue-500/30'
                              : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                          }`}>
                            {verifyingBooking.paymentMethod}
                          </span>
                          <button
                            type="button"
                            disabled={proofActionLoading}
                            onClick={() => openPaymentModeSwitchModal(verifyingBooking)}
                            className="px-2 py-0.5 rounded bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-[10px] font-bold text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
                          >
                            Switch to {verifyingBooking.paymentMethod === 'GCASH' ? 'Cash' : 'GCash'}
                          </button>
                        </div>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400 block">Current Status</span>
                        <span className={`font-black uppercase text-[11px] ${
                          verifyingBooking.paymentStatus === 'PAID'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-500'
                        }`}>
                          {verifyingBooking.paymentStatus}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* GCash Reference Number Matcher */}
                  <div className="p-4 rounded-2xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/40 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-blue-950 dark:text-blue-300">
                        Player&apos;s Submitted GCash Ref #
                      </span>
                      {verifyingBooking.gcashReference && (
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(verifyingBooking.gcashReference || '');
                            setCopiedRef(true);
                            setTimeout(() => setCopiedRef(false), 2000);
                          }}
                          className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 font-bold cursor-pointer"
                        >
                          {copiedRef ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedRef ? 'Copied!' : 'Copy Ref'}</span>
                        </button>
                      )}
                    </div>

                    {verifyingBooking.gcashReference ? (
                      <div className="font-mono text-base font-black text-slate-900 dark:text-white tracking-wider bg-white dark:bg-slate-900 px-3 py-2 rounded-xl border border-blue-200 dark:border-blue-800">
                        {verifyingBooking.gcashReference}
                      </div>
                    ) : (
                      <p className="text-xs italic text-slate-500">
                        No reference number typed by customer (inspect receipt screenshot directly).
                      </p>
                    )}
                  </div>

                  {/* Reservation Details */}
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-xs space-y-2">
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Player Name:</span>
                      <span className="font-bold text-slate-900 dark:text-white">{verifyingBooking.clientName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Contact Number:</span>
                      <span className="font-semibold text-slate-900 dark:text-white">{verifyingBooking.clientPhone}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Court:</span>
                      <span className="font-bold text-slate-900 dark:text-white">{verifyingBooking.courtName || 'Court'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Date & Slot:</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {verifyingBooking.bookingDate} • {formatTime(verifyingBooking.startTime)} - {formatTime(verifyingBooking.endTime)} ({verifyingBooking.durationHours} hr)
                      </span>
                    </div>
                  </div>

                  {/* Verification Notes Input */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        Admin Audit Notes / Memo
                      </label>
                      <button
                        type="button"
                        onClick={() => handleSaveProofNotes(verifyingBooking)}
                        disabled={proofActionLoading}
                        className="text-[10px] text-lime-600 dark:text-lime-400 hover:underline font-bold cursor-pointer"
                      >
                        Save Note Only
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={proofNotes}
                      onChange={(e) => setProofNotes(e.target.value)}
                      placeholder="e.g. Verified on GCash app at 3:15 PM, Ref matched."
                      className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-lime-500"
                    />
                  </div>
                </div>

                {/* Primary Action Buttons */}
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex gap-2.5">
                    {/* Approve Button */}
                    <button
                      type="button"
                      disabled={proofActionLoading}
                      onClick={() => handleApproveProof(verifyingBooking)}
                      className="flex-1 py-3 rounded-xl bg-lime-500 hover:bg-lime-400 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-lime-500/25 transition-all cursor-pointer"
                    >
                      <CheckCircle className="w-4 h-4 stroke-[3]" />
                      <span>{proofActionLoading ? 'Processing...' : 'Approve & Confirm'}</span>
                    </button>

                    {/* Reject & Release Button */}
                    <button
                      type="button"
                      disabled={proofActionLoading}
                      onClick={() => handleRejectProof(verifyingBooking)}
                      className="py-3 px-4 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 dark:hover:bg-rose-950/50 text-rose-600 dark:text-rose-400 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 border border-rose-200 dark:border-rose-900/40 transition-colors cursor-pointer"
                      title="Reject proof, mark CANCELLED, and immediately release court slots"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Reject & Release Slot</span>
                    </button>
                  </div>

                  <p className="text-[10px] text-center text-slate-400">
                    💡 Approving marks payment as <strong>PAID</strong> & booking as <strong>CONFIRMED</strong>. Rejecting immediately releases court slot availability for other customers.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {isProductModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/75 dark:bg-slate-950/85 backdrop-blur-sm overflow-hidden transition-colors">
          <div className="relative w-full max-w-md max-h-[92dvh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95">
            <div className="flex-shrink-0 flex items-center justify-between pb-3 sm:pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-lime-600 dark:text-lime-400" />
                <h3 className="text-base sm:text-lg font-bold text-slate-950 dark:text-white">
                  {editingProduct ? 'Edit Product' : 'Add New Product'}
                </h3>
              </div>
              <button
                onClick={() => setIsProductModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="flex-1 overflow-y-auto mt-4 space-y-3.5 pr-1 scrollbar-thin">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Product Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Pocari Sweat 500ml"
                  value={prodFormName}
                  onChange={(e) => setProdFormName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-lime-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Category</label>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomCategoryMode(!customCategoryMode);
                      if (!customCategoryMode) setProdFormCustomCategory('');
                    }}
                    className="text-[10px] text-lime-600 dark:text-lime-400 font-bold hover:underline cursor-pointer"
                  >
                    {customCategoryMode ? '← Standard presets' : '+ Custom Category'}
                  </button>
                </div>

                {!customCategoryMode ? (
                  <select
                    value={prodFormCategory}
                    onChange={(e) => {
                      if (e.target.value === 'CUSTOM') {
                        setCustomCategoryMode(true);
                        setProdFormCustomCategory('');
                      } else {
                        setProdFormCategory(e.target.value as any);
                      }
                    }}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-lime-500"
                  >
                    <option value="DRINKS">Drinks & Hydration</option>
                    <option value="BALLS_GEAR">Balls & Gear</option>
                    <option value="RENTALS">Equipment Rentals</option>
                    <option value="SNACKS">Snacks & Bars</option>
                    <option value="OTHER">Other Merchandise</option>
                    <option value="CUSTOM">+ Enter Custom Category...</option>
                  </select>
                ) : (
                  <div className="space-y-1">
                    <input
                      type="text"
                      required={customCategoryMode}
                      placeholder="e.g. APPAREL, TOWELS, ACCESSORIES"
                      value={prodFormCustomCategory}
                      onChange={(e) => setProdFormCustomCategory(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm uppercase tracking-wider focus:outline-none focus:border-lime-500 font-bold"
                    />
                    <p className="text-[10px] text-slate-400">
                      Creates a reusable category for this product in inventory & POS.
                    </p>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Selling Price (₱)</label>
                  <input
                    type="number"
                    required
                    min="0"
                    placeholder="e.g. 65"
                    value={prodFormPrice}
                    onChange={(e) => setProdFormPrice(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm font-mono focus:outline-none focus:border-lime-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Cost Price (₱)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 45"
                    value={prodFormCostPrice}
                    onChange={(e) => setProdFormCostPrice(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm font-mono focus:outline-none focus:border-lime-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Stock Count</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={prodFormStock}
                    onChange={(e) => setProdFormStock(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm font-mono focus:outline-none focus:border-lime-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Low Stock Alert</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={prodFormLowStock}
                    onChange={(e) => setProdFormLowStock(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm font-mono focus:outline-none focus:border-lime-500"
                  />
                </div>
              </div>

              <div className="pt-3 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsProductModalOpen(false)}
                  className="flex-1 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-300 text-xs font-bold transition-colors cursor-pointer border border-slate-200 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={productSubmitting}
                  className="flex-1 py-3 rounded-xl bg-lime-500 hover:bg-lime-400 text-slate-950 font-black text-xs shadow-lg shadow-lime-500/20 transition-all cursor-pointer"
                >
                  {productSubmitting ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* POS Receipt / Sale Completed Modal */}
      {lastCheckoutOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl text-center animate-in zoom-in-95">
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-500 flex items-center justify-center mx-auto mb-3">
              <CheckCircle className="w-6 h-6 stroke-[3]" />
            </div>

            <h3 className="text-lg font-black text-slate-950 dark:text-white">Sale Completed!</h3>
            <p className="text-xs font-mono text-slate-500 mt-0.5">{lastCheckoutOrder.orderNumber}</p>

            <div className="my-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 text-left space-y-2 border border-slate-200 dark:border-slate-700">
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Total Charged:</span>
                <span className="font-mono font-black text-lime-600 dark:text-lime-400">
                  ₱{lastCheckoutOrder.totalAmount.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Payment:</span>
                <span className="font-bold uppercase text-slate-900 dark:text-white">
                  {lastCheckoutOrder.paymentMethod}
                </span>
              </div>
              {lastCheckoutOrder.cashTendered !== null && lastCheckoutOrder.cashTendered !== undefined && (
                <>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Cash Received:</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      ₱{lastCheckoutOrder.cashTendered}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Change Given:</span>
                    <span className="font-mono font-black text-emerald-600">
                      ₱{lastCheckoutOrder.changeGiven || 0}
                    </span>
                  </div>
                </>
              )}
            </div>

            <button
              onClick={() => setLastCheckoutOrder(null)}
              className="w-full py-3 rounded-xl bg-lime-500 hover:bg-lime-400 text-slate-950 font-black text-xs cursor-pointer shadow-md shadow-lime-500/20"
            >
              Done & Next Order
            </button>
          </div>
        </div>
      )}

      {/* POS Order Receipt & Itemized Details Modal */}
      {posOrderReceiptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl animate-in zoom-in-95">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 sm:pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-lime-500/15 text-lime-600 dark:text-lime-400 flex items-center justify-center">
                  <Receipt className="w-5 h-5 stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-950 dark:text-white">
                    Order #{posOrderReceiptModal.orderNumber}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {new Date(posOrderReceiptModal.createdAt).toLocaleString('en-US', {
                      dateStyle: 'medium',
                      timeStyle: 'short'
                    })}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPosOrderReceiptModal(null)}
                className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Receipt Body */}
            <div className="py-4 space-y-3.5 max-h-[60vh] overflow-y-auto custom-scrollbar">
              {/* Items List Table */}
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Purchased Items ({posOrderReceiptModal.items?.length || 0})
                </span>
                <div className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                  {(posOrderReceiptModal.items || []).map((it, idx) => (
                    <div key={idx} className="py-2 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-bold text-slate-900 dark:text-white">{it.quantity}x</span>{' '}
                        <span className="text-slate-700 dark:text-slate-300">{it.productName}</span>
                        <div className="text-[10px] text-slate-400 font-mono">₱{Number(it.unitPrice).toLocaleString()} each</div>
                      </div>
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        ₱{(Number(it.unitPrice) * Number(it.quantity)).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Financial Totals */}
              <div className="p-3.5 rounded-2xl bg-lime-500/5 dark:bg-lime-500/10 border border-lime-500/20 space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Payment Method:</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                    posOrderReceiptModal.paymentMethod === 'GCASH'
                      ? 'bg-blue-500/15 text-blue-600 border border-blue-500/30'
                      : 'bg-emerald-500/15 text-emerald-600 border border-emerald-500/30'
                  }`}>
                    {posOrderReceiptModal.paymentMethod}
                  </span>
                </div>

                {posOrderReceiptModal.paymentMethod === 'CASH' && posOrderReceiptModal.cashTendered !== undefined && posOrderReceiptModal.cashTendered !== null && (
                  <>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600 dark:text-slate-400">Cash Tendered:</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        ₱{Number(posOrderReceiptModal.cashTendered).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600 dark:text-slate-400">Change Given:</span>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        ₱{Number(posOrderReceiptModal.changeGiven || 0).toLocaleString()}
                      </span>
                    </div>
                  </>
                )}

                {posOrderReceiptModal.paymentMethod === 'GCASH' && posOrderReceiptModal.gcashReference && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600 dark:text-slate-400">GCash Reference:</span>
                    <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                      {posOrderReceiptModal.gcashReference}
                    </span>
                  </div>
                )}

                {posOrderReceiptModal.bookingId && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600 dark:text-slate-400">Court Booking:</span>
                    <span className="font-mono text-slate-700 dark:text-slate-300">
                      {posOrderReceiptModal.bookingId}
                    </span>
                  </div>
                )}

                {posOrderReceiptModal.notes && (
                  <div className="pt-1 text-[11px] text-slate-500 italic">
                    Note: {posOrderReceiptModal.notes}
                  </div>
                )}

                <div className="pt-2 border-t border-lime-500/20 flex justify-between items-center">
                  <span className="font-bold text-slate-900 dark:text-white">Total Amount:</span>
                  <span className="text-base font-black font-mono text-lime-600 dark:text-lime-400">
                    ₱{Number(posOrderReceiptModal.totalAmount).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => handlePrintPosReceipt(posOrderReceiptModal)}
                className="flex-1 py-2.5 rounded-xl bg-lime-500 hover:bg-lime-400 text-slate-950 font-bold text-xs cursor-pointer inline-flex items-center justify-center gap-1.5 shadow-sm shadow-lime-500/20"
              >
                <Printer className="w-4 h-4" />
                <span>Print Receipt</span>
              </button>
              <button
                type="button"
                onClick={() => setPosOrderReceiptModal(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Void POS Order Modal (Owner Password Protected) */}
      {voidOrderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-rose-500/30 rounded-3xl p-5 sm:p-6 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 sm:pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-600 flex items-center justify-center">
                  <Trash2 className="w-4 h-4 stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-950 dark:text-white">
                    Void POS Order #{voidOrderModal.orderNumber}
                  </h3>
                  <p className="text-[11px] text-slate-500">Owner Authorization Required (Staff PIN cannot void)</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setVoidOrderModal(null);
                  setVoidPin('');
                  setVoidError('');
                  setShowVoidPin(false);
                }}
                className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleVoidOrder} className="mt-4 space-y-4">
              <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-800 dark:text-rose-300 space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                  This action will permanently delete this checkout:
                </p>
                <ul className="list-disc list-inside text-[11px] space-y-0.5 pl-1 text-slate-600 dark:text-slate-400">
                  <li>
                    Deducts <strong>₱{voidOrderModal.totalAmount.toLocaleString()}</strong> from total store revenue and analytics charts.
                  </li>
                  <li>
                    Automatically restocks the purchased inventory units back into stock.
                  </li>
                </ul>
              </div>

              {/* Items Restock Breakdown */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Items Returning to Inventory Stock:
                </span>
                <div className="space-y-1 max-h-36 overflow-y-auto scrollbar-thin">
                  {(voidOrderModal.items || []).map((it, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs py-0.5">
                      <span className="text-slate-700 dark:text-slate-300">
                        {it.productName}
                      </span>
                      <span className="font-bold font-mono text-emerald-600 dark:text-emerald-400">
                        +{it.quantity} units
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Owner Password Confirmation Input */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Enter Owner Password to Confirm Void
                  </label>
                  <span className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold">Owner only</span>
                </div>
                <div className="relative">
                  <input
                    type={showVoidPin ? 'text' : 'password'}
                    required
                    autoFocus
                    placeholder="Owner Password"
                    value={voidPin}
                    onChange={(e) => {
                      setVoidPin(e.target.value);
                      setVoidError('');
                    }}
                    className="w-full px-3.5 py-2.5 pr-10 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-sm font-mono tracking-wider focus:outline-none focus:border-rose-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowVoidPin(!showVoidPin)}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    tabIndex={-1}
                  >
                    {showVoidPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[10px] text-slate-400">Staff Admin PIN cannot authorize voiding.</p>
              </div>

              {voidError && (
                <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-400 text-xs font-medium flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{voidError}</span>
                </div>
              )}

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setVoidOrderModal(null);
                    setVoidPin('');
                    setVoidError('');
                    setShowVoidPin(false);
                  }}
                  className="flex-1 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-300 text-xs font-bold transition-colors cursor-pointer border border-slate-200 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={voidLoading || !voidPin.trim()}
                  className="flex-1 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs shadow-lg shadow-rose-600/20 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{voidLoading ? 'Voiding Order...' : 'Confirm Void Order'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Void Booking Modal (Owner Password Protected) */}
      {voidBookingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-rose-500/30 rounded-3xl p-5 sm:p-6 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 sm:pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-600 flex items-center justify-center">
                  <Trash2 className="w-4 h-4 stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-950 dark:text-white">
                    Void Booking {voidBookingModal.bookingCode}
                  </h3>
                  <p className="text-[11px] text-slate-500">Owner Authorization Required (Staff PIN cannot void)</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setVoidBookingModal(null);
                  setVoidBookingPin('');
                  setVoidBookingError('');
                  setShowVoidBookingPin(false);
                }}
                className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleVoidBooking} className="mt-4 space-y-4">
              <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-800 dark:text-rose-300 space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                  This will permanently void & delete this booking:
                </p>
                <ul className="list-disc list-inside text-[11px] space-y-0.5 pl-1 text-slate-600 dark:text-slate-400">
                  <li>
                    Court slot <strong>{voidBookingModal.startTime} – {voidBookingModal.endTime}</strong> on <strong>{voidBookingModal.bookingDate}</strong> will be immediately released for other players.
                  </li>
                  <li>
                    Deducts <strong>₱{voidBookingModal.totalAmount.toLocaleString()}</strong> from total court revenue and analytics.
                  </li>
                  <li>
                    Player record for <strong>{voidBookingModal.clientName}</strong> will be permanently removed.
                  </li>
                </ul>
              </div>

              {/* Booking Summary details */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1 text-xs">
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Player:</span>
                  <span className="font-bold text-slate-900 dark:text-white">{voidBookingModal.clientName} ({voidBookingModal.clientPhone})</span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Court / Type:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {voidBookingModal.bookingType === 'OPEN_PLAY' ? 'Morning Open Play Pass' : voidBookingModal.courtName || voidBookingModal.courtId}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Amount & Method:</span>
                  <span className="font-mono font-bold text-lime-600 dark:text-lime-400">
                    ₱{voidBookingModal.totalAmount.toLocaleString()} ({voidBookingModal.paymentMethod})
                  </span>
                </div>
              </div>

              {/* Owner Password Input */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Enter Owner Password to Confirm Void
                  </label>
                  <span className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold">Owner only</span>
                </div>
                <div className="relative">
                  <input
                    type={showVoidBookingPin ? 'text' : 'password'}
                    required
                    autoFocus
                    placeholder="Owner Password"
                    value={voidBookingPin}
                    onChange={(e) => {
                      setVoidBookingPin(e.target.value);
                      setVoidBookingError('');
                    }}
                    className="w-full px-3.5 py-2.5 pr-10 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-sm font-mono tracking-wider focus:outline-none focus:border-rose-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowVoidBookingPin(!showVoidBookingPin)}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    tabIndex={-1}
                  >
                    {showVoidBookingPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[10px] text-slate-400">Staff Admin PIN cannot authorize voiding.</p>
              </div>

              {voidBookingError && (
                <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-400 text-xs font-medium flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{voidBookingError}</span>
                </div>
              )}

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setVoidBookingModal(null);
                    setVoidBookingPin('');
                    setVoidBookingError('');
                    setShowVoidBookingPin(false);
                  }}
                  className="flex-1 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-300 text-xs font-bold transition-colors cursor-pointer border border-slate-200 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={voidBookingLoading || !voidBookingPin.trim()}
                  className="flex-1 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs shadow-lg shadow-rose-600/20 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{voidBookingLoading ? 'Voiding Booking...' : 'Confirm Void Booking'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Schedule Price Change Modal */}
      {/* Add / Edit Scheduled Blocking Modal */}
      {isClosureModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/75 dark:bg-slate-950/85 backdrop-blur-sm overflow-hidden">
          <div className="relative w-full max-w-lg max-h-[92dvh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95">
            <div className="flex-shrink-0 flex items-center justify-between pb-3.5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-950 dark:text-white">
                  {editingClosureIndex !== null ? 'Edit Blocking Schedule' : 'Add Blocking Schedule'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Schedule future dates, partial closed hours, or daily recurring maintenance.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsClosureModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveScheduledClosure} className="mt-4 space-y-4 overflow-y-auto pr-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Schedule Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Christmas Break, Private Tournament, Late-Night Maintenance"
                  value={closureFormName}
                  onChange={(e) => setClosureFormName(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-lime-500"
                />
              </div>

              {/* Scope Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Apply To
                </label>
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setClosureFormScope('DATES')}
                    className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      closureFormScope === 'DATES'
                        ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Specific Date(s)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setClosureFormScope('DAILY');
                      setClosureFormAllDay(false);
                    }}
                    className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      closureFormScope === 'DAILY'
                        ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Every Day (Recurring)
                  </button>
                </div>
              </div>

              {/* Courts Affected Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Courts Affected
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setClosureFormCourtIds(['all'])}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      closureFormCourtIds.includes('all') || closureFormCourtIds.length === 0
                        ? 'bg-lime-500 text-slate-950 border-lime-500'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-slate-400'
                    }`}
                  >
                    All Courts ({courts.length})
                  </button>
                  {courts.map((court) => {
                    const isSelected = !closureFormCourtIds.includes('all') && closureFormCourtIds.includes(court.id);
                    return (
                      <button
                        key={court.id}
                        type="button"
                        onClick={() => {
                          if (courts.length <= 2) {
                            // With 2 courts, treat All Courts / Court 1 / Court 2 as direct options
                            setClosureFormCourtIds(isSelected ? ['all'] : [court.id]);
                            return;
                          }
                          if (closureFormCourtIds.includes('all')) {
                            setClosureFormCourtIds([court.id]);
                          } else if (isSelected) {
                            const next = closureFormCourtIds.filter((id) => id !== court.id);
                            setClosureFormCourtIds(next.length > 0 ? next : ['all']);
                          } else {
                            setClosureFormCourtIds([...closureFormCourtIds, court.id]);
                          }
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-amber-500 text-slate-950 border-amber-500'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-slate-400'
                        }`}
                      >
                        {court.name}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Choose All Courts or select specific court(s) only.
                </p>
              </div>

              {/* Date Range (when Specific Date(s)) */}
              {closureFormScope === 'DATES' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      From Date <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={closureFormStartDate}
                      onChange={(e) => setClosureFormStartDate(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white [color-scheme:light] dark:[color-scheme:dark]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      To Date (Optional)
                    </label>
                    <input
                      type="date"
                      value={closureFormEndDate}
                      min={closureFormStartDate || undefined}
                      onChange={(e) => setClosureFormEndDate(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white [color-scheme:light] dark:[color-scheme:dark]"
                    />
                  </div>
                </div>
              )}

              {/* Time Scope */}
              {closureFormScope === 'DATES' && (
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div>
                    <span className="text-xs font-semibold text-slate-900 dark:text-white block">
                      Block Entire Day (All-Day)
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Turn off to block only a specific time range on the selected date(s).
                    </span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer ml-3 flex-shrink-0">
                    <input
                      type="checkbox"
                      checked={closureFormAllDay}
                      onChange={(e) => setClosureFormAllDay(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-slate-600 peer-checked:bg-amber-500"></div>
                  </label>
                </div>
              )}

              {(closureFormScope === 'DAILY' || !closureFormAllDay) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Closed From
                    </label>
                    <select
                      value={closureFormStartTime}
                      onChange={(e) => setClosureFormStartTime(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"
                    >
                      {HOUR_OPTIONS.map((h) => (
                        <option key={h.value} value={h.value}>
                          {h.label} ({h.value})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Closed Until (Reopens at)
                    </label>
                    <select
                      value={closureFormEndTime}
                      onChange={(e) => setClosureFormEndTime(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"
                    >
                      {HOUR_OPTIONS.map((h) => (
                        <option key={h.value} value={h.value}>
                          {h.label} ({h.value})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Client Notice / Reason (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Closed for private tournament. Regular play resumes at 1:00 PM."
                  value={closureFormReason}
                  onChange={(e) => setClosureFormReason(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:border-lime-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsClosureModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-lime-500 hover:bg-lime-400 text-slate-950 font-bold text-xs shadow-sm cursor-pointer"
                >
                  {editingClosureIndex !== null ? 'Update Schedule' : 'Add Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isPriceChangeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 max-h-[92dvh]">
            <div className="flex-shrink-0 flex items-center justify-between pb-3 sm:pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-lime-500/15 text-lime-600 dark:text-lime-400 flex items-center justify-center">
                  <Sparkles className="w-4 h-4 stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-950 dark:text-white">
                    {editingPriceChangeIndex !== null ? 'Edit Scheduled Rate' : 'Schedule Price Adjustment'}
                  </h3>
                  <p className="text-[11px] text-slate-500">Court and Unli Play pricing schedules</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPriceChangeModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveScheduledPriceChange} className="flex-1 overflow-y-auto mt-4 space-y-3.5 pr-1 scrollbar-thin">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Schedule / Promotion Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. December Holiday Promo, Summer Peak Rates"
                  value={priceChangeFormName}
                  onChange={(e) => setPriceChangeFormName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-lime-500"
                />
              </div>

              {/* Start & End Dates */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Start Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={priceChangeFormStartDate}
                    onChange={(e) => setPriceChangeFormStartDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-lime-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    End Date <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="date"
                    min={priceChangeFormStartDate || undefined}
                    value={priceChangeFormEndDate}
                    onChange={(e) => setPriceChangeFormEndDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-lime-500"
                  />
                </div>
              </div>
              <p className="text-[10px] text-slate-400 -mt-1.5">
                💡 Leave End Date blank to make this a permanent rate change from Start Date onwards.
              </p>

              {/* Court Rates (Morning & Evening) and Open Play Rate overrides */}
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Morning / Daytime Rate (₱/hr)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      placeholder="e.g. 210"
                      value={priceChangeFormCourtRate}
                      onChange={(e) => setPriceChangeFormCourtRate(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm font-mono focus:outline-none focus:border-lime-500"
                    />
                    <span className="text-[10px] text-slate-400 block mt-0.5">Overrides standard daytime rate</span>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Evening Rate (₱/hr)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      placeholder="e.g. 260"
                      value={priceChangeFormEveningRate}
                      onChange={(e) => setPriceChangeFormEveningRate(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm font-mono focus:outline-none focus:border-lime-500"
                    />
                    <span className="text-[10px] text-slate-400 block mt-0.5">
                      Overrides evening rate (starts at {courtsEveningStartLabel} onwards)
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Morning Unli Play Pass (₱/player)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    placeholder="e.g. 130"
                    value={priceChangeFormOpenPlayPrice}
                    onChange={(e) => setPriceChangeFormOpenPlayPrice(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm font-mono focus:outline-none focus:border-lime-500"
                  />
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    Overrides Morning Open Play price ({openPlayHoursLabel})
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                  💡 Leave any rate blank to keep the court&apos;s standard price for that category.
                </div>
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsPriceChangeModalOpen(false)}
                  className="flex-1 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-300 text-xs font-bold transition-colors cursor-pointer border border-slate-200 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 rounded-xl bg-lime-500 hover:bg-lime-400 text-slate-950 font-black text-xs shadow-lg shadow-lime-500/20 transition-all cursor-pointer"
                >
                  {editingPriceChangeIndex !== null ? 'Update Schedule' : 'Save Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payment Mode Switch Modal */}
      {paymentModeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 dark:bg-slate-950/85 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="relative w-full max-w-sm sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className={`p-2 rounded-xl ${
                  paymentModeModal.targetMethod === 'GCASH'
                    ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                    : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                }`}>
                  <ArrowLeftRight className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-950 dark:text-white">
                    {paymentModeModal.targetMethod === 'GCASH' ? 'Switch Payment to GCash' : 'Switch Payment to Cash'}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Booking: <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{paymentModeModal.bookingCode}</span> • {paymentModeModal.clientName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPaymentModeModal(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-4 space-y-3.5">
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Current Method</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{paymentModeModal.currentMethod}</span>
                </div>
                <ArrowLeftRight className="w-3.5 h-3.5 text-slate-400" />
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">New Method</span>
                  <span className={`font-bold uppercase ${
                    paymentModeModal.targetMethod === 'GCASH' ? 'text-blue-600 dark:text-blue-400' : 'text-emerald-600 dark:text-emerald-400'
                  }`}>
                    {paymentModeModal.targetMethod}
                  </span>
                </div>
              </div>

              {paymentModeModal.targetMethod === 'GCASH' ? (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      GCash Reference Number <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      value={paymentModeRefInput}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPaymentModeRefInput(val);
                        if (val.trim() && !paymentModeMarkPaid) {
                          setPaymentModeMarkPaid(true);
                        }
                      }}
                      placeholder="e.g. 1002 984 12345 (Optional)"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                      autoFocus
                    />
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                      You can enter the reference number from the customer&apos;s GCash confirmation, or leave it blank.
                    </p>
                  </div>

                  {paymentModeModal.currentStatus !== 'PAID' && (
                    <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={paymentModeMarkPaid}
                        onChange={(e) => setPaymentModeMarkPaid(e.target.checked)}
                        className="mt-0.5 rounded text-lime-600 focus:ring-lime-500 cursor-pointer"
                      />
                      <div className="text-xs">
                        <span className="font-bold text-slate-800 dark:text-slate-200 block">Mark as PAID now</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          Payment has been confirmed received in the facility GCash account.
                        </span>
                      </div>
                    </label>
                  )}
                </>
              ) : (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-900 dark:text-emerald-300 text-xs leading-relaxed">
                  Switch this booking to <strong>Cash (Pay at counter)</strong>? The customer will settle the ₱{paymentModeModal.totalAmount} payment directly upon arrival at the desk.
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setPaymentModeModal(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={paymentModeSubmitting}
                onClick={handleConfirmPaymentModeSwitch}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer ${
                  paymentModeModal.targetMethod === 'GCASH'
                    ? 'bg-blue-600 hover:bg-blue-500 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                }`}
              >
                {paymentModeSubmitting
                  ? 'Updating...'
                  : paymentModeModal.targetMethod === 'GCASH'
                  ? 'Save & Switch to GCash'
                  : 'Confirm Switch to Cash'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Booking Modal (Universal Manual Entry: Past, Present, Future) */}
      {isAddBookingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 max-h-[90dvh]">
            {/* Sticky Modal Header */}
            <div className="flex-shrink-0 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-lime-500/15 text-lime-600 dark:text-lime-400 flex items-center justify-center">
                  <Plus className="w-4 h-4 stroke-[3]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-950 dark:text-white leading-tight">
                    Add Booking
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Walk-in, phone, or manual reservation entry
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddBookingModalOpen(false)}
                aria-label="Close add booking modal"
                className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form with Scrollable Body + Always-Visible Sticky Footer */}
            <form onSubmit={handleCreateManualBooking} className="flex-1 flex flex-col min-h-0 overflow-hidden">
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5 custom-scrollbar">
              {/* Type Switcher */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Booking Type
                </label>
                <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-800/70 rounded-2xl border border-slate-200 dark:border-slate-700/60">
                  <button
                    type="button"
                    onClick={() => setAddBookingType('STANDARD')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      addBookingType === 'STANDARD'
                        ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-sm border border-slate-200 dark:border-slate-700'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    <span>Regular Court Rental</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddBookingType('OPEN_PLAY')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      addBookingType === 'OPEN_PLAY'
                        ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-sm border border-slate-200 dark:border-slate-700'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>Open Play Pass</span>
                  </button>
                </div>
              </div>

              {/* Court (Full width so name never truncates) & Date Row */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                {addBookingType === 'STANDARD' ? (
                  <div className="sm:col-span-7">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Court <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={addCourtId}
                      onChange={(e) => setAddCourtId(e.target.value)}
                      required
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm font-semibold focus:outline-none focus:border-lime-500"
                    >
                      {courts.map((court) => (
                        <option key={court.id} value={court.id}>
                          {court.name} — ₱{court.hourlyRate}/hr
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="sm:col-span-7">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Session Window
                    </label>
                    <div className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-300 text-xs sm:text-sm font-medium">
                      All Courts ({openPlayStartLabel} – {openPlayEndLabel})
                    </div>
                  </div>
                )}

                <div className="sm:col-span-5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Booking Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={addBookingDate}
                    onChange={(e) => setAddBookingDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm font-semibold focus:outline-none focus:border-lime-500"
                  />
                </div>
              </div>

              {/* Real-Time Slot Overlap Conflict Warning */}
              {addBookingConflict && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-400/70 dark:border-amber-600/60 text-amber-950 dark:text-amber-200 text-xs font-semibold flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                  <span>
                    Slot conflict: overlaps with {addBookingConflict.clientName} ({addBookingConflict.bookingCode}, {formatTime12h(addBookingConflict.startTime)} – {formatTime12h(addBookingConflict.endTime)}).
                  </span>
                </div>
              )}

              {/* Out-of-Operating-Hours Warning (Standard) */}
              {addBookingType === 'STANDARD' && (() => {
                const openMin = parseTimeToMinutes(settings?.courtOpenTime || '06:00') ?? 360;
                const closeRaw = settings?.courtCloseTime || '23:00';
                const closeMin = closeRaw === '24:00' ? 1440 : (parseTimeToMinutes(closeRaw) ?? 1380);
                const sMin = parseTimeToMinutes(addStartTime);
                const eMin = addEndTime === '24:00' ? 1440 : parseTimeToMinutes(addEndTime);
                const isOutsideHours =
                  sMin !== null && eMin !== null && (sMin < openMin || eMin > closeMin);
                if (!isOutsideHours) return null;
                return (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300/80 dark:border-amber-700/60 text-amber-900 dark:text-amber-200 text-xs font-medium flex items-start gap-2">
                    <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                    <span>
                      Selected time is outside club operating hours ({formatTime12h(settings?.courtOpenTime || '06:00')} – {formatTime12h(closeRaw)}). You can still save as a manual admin override.
                    </span>
                  </div>
                );
              })()}

              {/* Open Play Disabled Warning */}
              {addBookingType === 'OPEN_PLAY' && !settingsOpenPlayEnabled && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300/80 dark:border-amber-700/60 text-amber-900 dark:text-amber-200 text-xs font-medium flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                  <span>
                    Morning Open Play is currently <strong>disabled</strong> in Settings. Players cannot book Open Play passes online until you enable it under Settings → Morning Open Play.
                  </span>
                </div>
              )}

              {/* Time Window (for Standard Court Rentals) */}
              {addBookingType === 'STANDARD' && (
                <div className="space-y-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Time Slot & Duration
                    </span>
                    <span className="text-[11px] font-bold text-lime-600 dark:text-lime-400 bg-lime-500/10 px-2 py-0.5 rounded-full border border-lime-500/20">
                      {addBookingDurationHours} hour{addBookingDurationHours === 1 ? '' : 's'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        Start Time
                      </label>
                      <select
                        value={addStartTime}
                        onChange={(e) => setAddStartTime(e.target.value)}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:border-lime-500"
                      >
                        {BOOKING_TIME_OPTIONS.map((opt) => (
                          <option key={`start-${opt.value}`} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        End Time
                      </label>
                      <select
                        value={addEndTime}
                        onChange={(e) => setAddEndTime(e.target.value)}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:border-lime-500"
                      >
                        {BOOKING_TIME_OPTIONS.map((opt) => (
                          <option key={`end-${opt.value}`} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Quick duration presets */}
                  <div className="flex items-center gap-1.5 pt-1">
                    <span className="text-[10px] text-slate-400 mr-1">Quick Presets:</span>
                    {[1, 2, 3, 4].map((hr) => (
                      <button
                        key={hr}
                        type="button"
                        onClick={() => handleSetAddBookingDuration(hr)}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-300 cursor-pointer transition-colors"
                      >
                        +{hr} hr{hr > 1 ? 's' : ''}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Player Details */}
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Player / Client Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Juan Dela Cruz"
                      value={addClientName}
                      onChange={(e) => setAddClientName(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-lime-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Phone Number <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="09000000000"
                      value={addClientPhone}
                      onChange={(e) => setAddClientPhone(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-lime-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Email <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      type="email"
                      placeholder="player@example.com"
                      value={addClientEmail}
                      onChange={(e) => setAddClientEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-lime-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Admin Notes <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Restored deleted booking"
                      value={addNotes}
                      onChange={(e) => setAddNotes(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-lime-500"
                    />
                  </div>
                </div>
              </div>

              {/* Payment Details */}
              <div className="space-y-3 pt-1 border-t border-slate-200 dark:border-slate-800">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Payment Method */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Payment Method
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setAddPaymentMethod('CASH')}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border ${
                          addPaymentMethod === 'CASH'
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-700 dark:text-emerald-300 shadow-sm'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        <Banknote className="w-3.5 h-3.5" />
                        <span>CASH</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setAddPaymentMethod('GCASH')}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border ${
                          addPaymentMethod === 'GCASH'
                            ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500 text-blue-700 dark:text-blue-300 shadow-sm'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        <span>GCASH</span>
                      </button>
                    </div>
                  </div>

                  {/* Payment Status */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Payment Status
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setAddPaymentStatus('PAID')}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border ${
                          addPaymentStatus === 'PAID'
                            ? 'bg-lime-50 dark:bg-lime-950/40 border-lime-500 text-lime-700 dark:text-lime-300 shadow-sm'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                        <span>PAID</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setAddPaymentStatus('UNPAID')}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border ${
                          addPaymentStatus === 'UNPAID'
                            ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-500 text-amber-700 dark:text-amber-300 shadow-sm'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span>UNPAID</span>
                      </button>
                    </div>
                  </div>
                </div>

                {addPaymentMethod === 'GCASH' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      GCash Reference / Transaction No. <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 1002 984 12345"
                      value={addGcashRef}
                      onChange={(e) => setAddGcashRef(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm font-mono focus:outline-none focus:border-blue-500"
                    />
                  </div>
                )}

                {/* Price Calculation Card with Override Option */}
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400">Standard Calculated Price:</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      ₱{addBookingAutoAmount.toLocaleString()}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={addIsCustomAmount}
                        onChange={(e) => {
                          setAddIsCustomAmount(e.target.checked);
                          if (e.target.checked && !addCustomAmount) {
                            setAddCustomAmount(String(addBookingAutoAmount));
                          }
                        }}
                        className="rounded text-lime-600 focus:ring-lime-500 cursor-pointer"
                      />
                      <span>Override Price (Custom Amount)</span>
                    </label>
                  </div>

                  {addIsCustomAmount && (
                    <div className="flex items-center gap-2 pt-1">
                      <span className="text-sm font-bold text-slate-500">₱</span>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        placeholder="0"
                        value={addCustomAmount}
                        onChange={(e) => setAddCustomAmount(e.target.value)}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs sm:text-sm font-bold focus:outline-none focus:border-lime-500"
                        autoFocus
                      />
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700/60 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Total Revenue Entry:
                    </span>
                    <span className="text-base font-black font-mono text-lime-600 dark:text-lime-400">
                      ₱{addBookingFinalAmount.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              {/* Inline Conflict / Validation Error Alert */}
              {addBookingError && (
                <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 text-xs font-semibold flex items-start gap-2 animate-in fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{addBookingError}</span>
                </div>
              )}
              </div>

              {/* Sticky Modal Footer — Live Total + Actions Always Visible */}
              <div className="flex-shrink-0 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block leading-tight">
                    Total Due
                  </span>
                  <span className="font-display text-2xl font-extrabold text-slate-950 dark:text-white tabular-nums leading-none">
                    ₱{addBookingFinalAmount.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAddBookingModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={addBookingSubmitting || Boolean(addBookingConflict)}
                    className="px-5 py-2.5 rounded-xl bg-lime-500 hover:bg-lime-400 text-slate-950 font-black text-xs shadow-md shadow-lime-500/20 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4 stroke-[3]" />
                    <span>{addBookingSubmitting ? 'Creating...' : 'Add Booking'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}


