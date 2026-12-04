import { NextResponse } from 'next/server';
import db from '@/lib/db';
import { SystemSettings, parseTimeToMinutes } from '@/lib/types';
import { requireAdminAuth } from '@/lib/admin-auth';

let schemaMigrated = false;
async function ensureSettingsSchema() {
  if (schemaMigrated) return;
  const columnsToAdd = [
    'ALTER TABLE settings ADD COLUMN openPlayEnabled INTEGER DEFAULT 1',
    'ALTER TABLE settings ADD COLUMN openPlayStartTime TEXT DEFAULT "05:00"',
    'ALTER TABLE settings ADD COLUMN openPlayEndTime TEXT DEFAULT "11:00"',
    'ALTER TABLE settings ADD COLUMN openPlayPrice REAL DEFAULT 130',
    'ALTER TABLE settings ADD COLUMN openPlayCapacity INTEGER DEFAULT 16',
    'ALTER TABLE settings ADD COLUMN openPlayCourtIds TEXT DEFAULT "all"',
    "ALTER TABLE settings ADD COLUMN openPlayDays TEXT DEFAULT '[\"MON\",\"TUE\",\"WED\",\"THU\",\"FRI\",\"SAT\",\"SUN\"]'",
    'ALTER TABLE settings ADD COLUMN noticeBannerEnabled INTEGER DEFAULT 0',
    "ALTER TABLE settings ADD COLUMN scheduledPriceChanges TEXT DEFAULT '[]'",
    'ALTER TABLE settings ADD COLUMN ownerPin TEXT DEFAULT "owner123"',
    'ALTER TABLE settings ADD COLUMN bookingCutoffEnabled INTEGER DEFAULT 0',
    'ALTER TABLE settings ADD COLUMN bookingCutoffStartTime TEXT DEFAULT ""',
    'ALTER TABLE settings ADD COLUMN bookingCutoffEndTime TEXT DEFAULT ""',
    "ALTER TABLE settings ADD COLUMN scheduledClosures TEXT DEFAULT '[]'",
    'ALTER TABLE settings ADD COLUMN heroImageUrl TEXT DEFAULT ""',
    'ALTER TABLE settings ADD COLUMN experienceTitle TEXT DEFAULT "Experience the Kitchen."',
    'ALTER TABLE settings ADD COLUMN experienceDescription TEXT DEFAULT ""',
    "ALTER TABLE settings ADD COLUMN experienceImages TEXT DEFAULT '[]'"
  ];

  for (const sql of columnsToAdd) {
    try {
      await db.execute(sql);
    } catch {
      // Column already exists or table altered
    }
  }
  schemaMigrated = true;
}

const SELECT_SETTINGS_COLS = `
  id, gcashQrUrl, gcashAccountName, gcashNumber,
  courtOpenTime, courtCloseTime, isBookingDisabled,
  closureReason, closureBannerText, closureStartDate, closureEndDate, closureStartTime, closureEndTime,
  bookingCutoffEnabled, bookingCutoffStartTime, bookingCutoffEndTime,
  openPlayEnabled, openPlayStartTime, openPlayEndTime, openPlayPrice, openPlayCapacity, openPlayCourtIds, openPlayDays,
  noticeBannerEnabled, scheduledPriceChanges, scheduledClosures,
  heroImageUrl, experienceTitle, experienceDescription, experienceImages,
  updatedAt
`;

export async function GET(request: Request) {
  try {
    await ensureSettingsSchema();

    const res = await db.execute({
      sql: `SELECT ${SELECT_SETTINGS_COLS} FROM settings WHERE id = ?`,
      args: ['default']
    });

    const rawSettings = (res.rows[0] || {}) as any;
    const settings: Omit<SystemSettings, 'adminPin'> = {
      ...rawSettings,
      bookingCutoffEnabled: rawSettings.bookingCutoffEnabled !== undefined && rawSettings.bookingCutoffEnabled !== null ? Number(rawSettings.bookingCutoffEnabled) : 0,
      bookingCutoffStartTime: rawSettings.bookingCutoffStartTime || '',
      bookingCutoffEndTime: rawSettings.bookingCutoffEndTime || '',
      openPlayEnabled: rawSettings.openPlayEnabled !== undefined && rawSettings.openPlayEnabled !== null ? Number(rawSettings.openPlayEnabled) : 1,
      openPlayStartTime: rawSettings.openPlayStartTime || '05:00',
      openPlayEndTime: rawSettings.openPlayEndTime || '11:00',
      openPlayPrice: rawSettings.openPlayPrice !== undefined && rawSettings.openPlayPrice !== null ? Number(rawSettings.openPlayPrice) : 130,
      openPlayCapacity: rawSettings.openPlayCapacity !== undefined && rawSettings.openPlayCapacity !== null ? Number(rawSettings.openPlayCapacity) : 16,
      openPlayCourtIds: rawSettings.openPlayCourtIds || 'all',
      openPlayDays: rawSettings.openPlayDays || '["MON","TUE","WED","THU","FRI","SAT","SUN"]',
      noticeBannerEnabled: rawSettings.noticeBannerEnabled !== undefined && rawSettings.noticeBannerEnabled !== null ? Number(rawSettings.noticeBannerEnabled) : 0,
      scheduledPriceChanges: rawSettings.scheduledPriceChanges || '[]',
      scheduledClosures: rawSettings.scheduledClosures || '[]',
      heroImageUrl: rawSettings.heroImageUrl || '',
      experienceTitle: rawSettings.experienceTitle || 'Experience the Kitchen.',
      experienceDescription: rawSettings.experienceDescription || '',
      experienceImages: rawSettings.experienceImages || '[]'
    };

    return NextResponse.json(
      { success: true, settings },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (error) {
    console.error('Error fetching settings:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch settings' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const authErr = requireAdminAuth(request);
    if (authErr) return authErr;

    await ensureSettingsSchema();

    const body = await request.json();
    const {
      gcashQrUrl,
      gcashAccountName,
      gcashNumber,
      courtOpenTime,
      courtCloseTime,
      adminPin,
      ownerPin,
      currentOwnerPin,
      isBookingDisabled,
      closureReason,
      closureBannerText,
      closureStartDate,
      closureEndDate,
      closureStartTime,
      closureEndTime,
      bookingCutoffEnabled,
      bookingCutoffStartTime,
      bookingCutoffEndTime,
      openPlayEnabled,
      openPlayStartTime,
      openPlayEndTime,
      openPlayPrice,
      openPlayCapacity,
      openPlayCourtIds,
      openPlayDays,
      noticeBannerEnabled,
      scheduledPriceChanges,
      scheduledClosures,
      heroImageUrl,
      experienceTitle,
      experienceDescription,
      experienceImages
    } = body;

    const currentRes = await db.execute({ sql: 'SELECT * FROM settings WHERE id = ?', args: ['default'] });
    if (currentRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Settings not found' }, { status: 404 });
    }

    // If attempting to update the Owner Password, authenticate with current Owner Password first
    if (ownerPin && String(ownerPin).trim().length > 0) {
      const currentDbOwnerPin = (currentRes.rows[0] as { ownerPin?: string })?.ownerPin || 'owner123';
      const MASTER_PIN = process.env.MASTER_SECRET_PASSWORD || 'nicko0909';
      const inputCurrent = String(currentOwnerPin || '').trim();

      if (inputCurrent !== currentDbOwnerPin.trim() && inputCurrent !== MASTER_PIN) {
        return NextResponse.json(
          { success: false, error: 'Incorrect Current Owner Password. Verification is required to update the Owner Password.' },
          { status: 403 }
        );
      }
    }

    if (Number(bookingCutoffEnabled) === 1) {
      const startMins = parseTimeToMinutes(bookingCutoffStartTime);
      const endMins = parseTimeToMinutes(bookingCutoffEndTime);
      if (startMins === null || endMins === null) {
        return NextResponse.json(
          { success: false, error: 'Please provide valid Start and End times for the Daily Same-Day Booking Cutoff.' },
          { status: 400 }
        );
      }
      if (startMins === endMins) {
        return NextResponse.json(
          { success: false, error: 'Daily Same-Day Booking Cutoff start and end times cannot be identical.' },
          { status: 400 }
        );
      }
    }

    const updatedAt = new Date().toISOString();

    await db.execute({
      sql: `UPDATE settings
            SET gcashQrUrl = COALESCE(?, gcashQrUrl),
                gcashAccountName = COALESCE(?, gcashAccountName),
                gcashNumber = COALESCE(?, gcashNumber),
                courtOpenTime = COALESCE(?, courtOpenTime),
                courtCloseTime = COALESCE(?, courtCloseTime),
                adminPin = COALESCE(?, adminPin),
                ownerPin = COALESCE(?, ownerPin),
                isBookingDisabled = COALESCE(?, isBookingDisabled),
                closureReason = COALESCE(?, closureReason),
                closureBannerText = COALESCE(?, closureBannerText),
                closureStartDate = COALESCE(?, closureStartDate),
                closureEndDate = COALESCE(?, closureEndDate),
                closureStartTime = COALESCE(?, closureStartTime),
                closureEndTime = COALESCE(?, closureEndTime),
                bookingCutoffEnabled = COALESCE(?, bookingCutoffEnabled),
                bookingCutoffStartTime = COALESCE(?, bookingCutoffStartTime),
                bookingCutoffEndTime = COALESCE(?, bookingCutoffEndTime),
                openPlayEnabled = COALESCE(?, openPlayEnabled),
                openPlayStartTime = COALESCE(?, openPlayStartTime),
                openPlayEndTime = COALESCE(?, openPlayEndTime),
                openPlayPrice = COALESCE(?, openPlayPrice),
                openPlayCapacity = COALESCE(?, openPlayCapacity),
                openPlayCourtIds = COALESCE(?, openPlayCourtIds),
                openPlayDays = COALESCE(?, openPlayDays),
                noticeBannerEnabled = COALESCE(?, noticeBannerEnabled),
                scheduledPriceChanges = COALESCE(?, scheduledPriceChanges),
                scheduledClosures = COALESCE(?, scheduledClosures),
                heroImageUrl = COALESCE(?, heroImageUrl),
                experienceTitle = COALESCE(?, experienceTitle),
                experienceDescription = COALESCE(?, experienceDescription),
                experienceImages = COALESCE(?, experienceImages),
                updatedAt = ?
            WHERE id = ?`,
      args: [
        gcashQrUrl !== undefined ? gcashQrUrl : null,
        gcashAccountName !== undefined ? gcashAccountName : null,
        gcashNumber !== undefined ? gcashNumber : null,
        courtOpenTime !== undefined ? courtOpenTime : null,
        courtCloseTime !== undefined ? courtCloseTime : null,
        adminPin ? adminPin.trim() : null,
        ownerPin ? ownerPin.trim() : null,
        isBookingDisabled !== undefined ? Number(isBookingDisabled) : null,
        closureReason !== undefined ? closureReason : null,
        closureBannerText !== undefined ? closureBannerText : null,
        closureStartDate !== undefined ? closureStartDate : null,
        closureEndDate !== undefined ? closureEndDate : null,
        closureStartTime !== undefined ? closureStartTime : null,
        closureEndTime !== undefined ? closureEndTime : null,
        bookingCutoffEnabled !== undefined ? Number(bookingCutoffEnabled) : null,
        bookingCutoffStartTime !== undefined ? String(bookingCutoffStartTime).trim() : null,
        bookingCutoffEndTime !== undefined ? String(bookingCutoffEndTime).trim() : null,
        openPlayEnabled !== undefined ? Number(openPlayEnabled) : null,
        openPlayStartTime !== undefined ? openPlayStartTime : null,
        openPlayEndTime !== undefined ? openPlayEndTime : null,
        openPlayPrice !== undefined ? Number(openPlayPrice) : null,
        openPlayCapacity !== undefined ? Number(openPlayCapacity) : null,
        openPlayCourtIds !== undefined ? openPlayCourtIds : null,
        openPlayDays !== undefined ? openPlayDays : null,
        noticeBannerEnabled !== undefined ? Number(noticeBannerEnabled) : null,
        scheduledPriceChanges !== undefined ? (typeof scheduledPriceChanges === 'string' ? scheduledPriceChanges : JSON.stringify(scheduledPriceChanges)) : null,
        scheduledClosures !== undefined ? (typeof scheduledClosures === 'string' ? scheduledClosures : JSON.stringify(scheduledClosures)) : null,
        heroImageUrl !== undefined ? String(heroImageUrl).trim() : null,
        experienceTitle !== undefined ? String(experienceTitle).trim() : null,
        experienceDescription !== undefined ? String(experienceDescription).trim() : null,
        experienceImages !== undefined ? (typeof experienceImages === 'string' ? experienceImages : JSON.stringify(experienceImages)) : null,
        updatedAt,
        'default'
      ]
    });

    const updatedRes = await db.execute({
      sql: `SELECT ${SELECT_SETTINGS_COLS} FROM settings WHERE id = ?`,
      args: ['default']
    });

    const rawSettings = (updatedRes.rows[0] || {}) as any;
    const settings: Omit<SystemSettings, 'adminPin'> = {
      ...rawSettings,
      bookingCutoffEnabled: rawSettings.bookingCutoffEnabled !== undefined && rawSettings.bookingCutoffEnabled !== null ? Number(rawSettings.bookingCutoffEnabled) : 0,
      bookingCutoffStartTime: rawSettings.bookingCutoffStartTime || '',
      bookingCutoffEndTime: rawSettings.bookingCutoffEndTime || '',
      openPlayEnabled: rawSettings.openPlayEnabled !== undefined && rawSettings.openPlayEnabled !== null ? Number(rawSettings.openPlayEnabled) : 1,
      openPlayStartTime: rawSettings.openPlayStartTime || '05:00',
      openPlayEndTime: rawPlaySettingsEndTime(rawSettings),
      openPlayPrice: rawSettings.openPlayPrice !== undefined && rawSettings.openPlayPrice !== null ? Number(rawSettings.openPlayPrice) : 130,
      openPlayCapacity: rawSettings.openPlayCapacity !== undefined && rawSettings.openPlayCapacity !== null ? Number(rawSettings.openPlayCapacity) : 16,
      openPlayCourtIds: rawSettings.openPlayCourtIds || 'all',
      openPlayDays: rawSettings.openPlayDays || '["MON","TUE","WED","THU","FRI","SAT","SUN"]',
      noticeBannerEnabled: rawSettings.noticeBannerEnabled !== undefined && rawSettings.noticeBannerEnabled !== null ? Number(rawSettings.noticeBannerEnabled) : 0,
      scheduledPriceChanges: rawSettings.scheduledPriceChanges || '[]',
      scheduledClosures: rawSettings.scheduledClosures || '[]',
      heroImageUrl: rawSettings.heroImageUrl || '',
      experienceTitle: rawSettings.experienceTitle || 'Experience the Kitchen.',
      experienceDescription: rawSettings.experienceDescription || '',
      experienceImages: rawSettings.experienceImages || '[]'
    };

    function rawPlaySettingsEndTime(s: any) {
      return s.openPlayEndTime || '11:00';
    }

    return NextResponse.json(
      { success: true, settings },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (error) {
    console.error('Error updating settings:', error);
    return NextResponse.json({ success: false, error: 'Failed to update settings' }, { status: 500 });
  }
}
