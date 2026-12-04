// Idempotent Turso database schema & initial seed script for Dinking Station
// Run with: node scripts/init-turso.mjs

import fs from 'fs';
import path from 'path';

// Load .env.local if present
const envPath = path.join(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const match = /^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
    }
  }
}

const rawUrl = (process.env.TURSO_DATABASE_URL || '').trim();
const authToken = (process.env.TURSO_AUTH_TOKEN || '').trim();

if (!rawUrl || !authToken) {
  console.error('Missing TURSO_DATABASE_URL or TURSO_AUTH_TOKEN in environment or .env.local');
  process.exit(1);
}

const httpUrl = rawUrl.replace(/^libsql:\/\//, 'https://');

function formatArg(arg) {
  if (arg === null || arg === undefined) return { type: 'null' };
  if (typeof arg === 'number') {
    return Number.isInteger(arg)
      ? { type: 'integer', value: String(arg) }
      : { type: 'float', value: arg };
  }
  return { type: 'text', value: String(arg) };
}

async function execSql(sql, args = []) {
  const res = await fetch(`${httpUrl}/v2/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${authToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      requests: [
        { type: 'execute', stmt: { sql, args: args.map(formatArg) } },
        { type: 'close' }
      ]
    })
  });
  if (!res.ok) {
    throw new Error(`Turso HTTP ${res.status}: ${await res.text()}`);
  }
  const data = await res.json();
  const first = data?.results?.[0];
  if (first?.type === 'error') {
    throw new Error(`Turso SQL Error: ${first.error?.message}`);
  }
  return first?.response?.result || { cols: [], rows: [] };
}

async function main() {
  console.log(`Connecting to Turso: ${httpUrl}`);

  const ddlStatements = [
    `CREATE TABLE IF NOT EXISTS courts (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      surfaceType TEXT DEFAULT 'Pro Cushion Acrylic',
      hourlyRate REAL NOT NULL DEFAULT 350,
      pricingRules TEXT DEFAULT '[]',
      isActive INTEGER DEFAULT 1,
      imageUrl TEXT DEFAULT '',
      createdAt TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      bookingCode TEXT NOT NULL,
      courtId TEXT NOT NULL,
      clientName TEXT NOT NULL,
      clientEmail TEXT DEFAULT '',
      clientPhone TEXT DEFAULT '',
      bookingDate TEXT NOT NULL,
      startTime TEXT NOT NULL,
      endTime TEXT NOT NULL,
      durationHours INTEGER NOT NULL DEFAULT 1,
      totalAmount REAL NOT NULL DEFAULT 0,
      paymentMethod TEXT NOT NULL DEFAULT 'CASH',
      paymentStatus TEXT NOT NULL DEFAULT 'UNPAID',
      bookingStatus TEXT NOT NULL DEFAULT 'CONFIRMED',
      gcashReference TEXT DEFAULT '',
      receiptUrl TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      bookingType TEXT DEFAULT 'STANDARD',
      createdAt TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS booked_slots (
      id TEXT PRIMARY KEY,
      bookingId TEXT NOT NULL,
      courtId TEXT NOT NULL,
      bookingDate TEXT NOT NULL,
      hourSlot TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      UNIQUE(courtId, bookingDate, hourSlot)
    )`,
    `CREATE TABLE IF NOT EXISTS settings (
      id TEXT PRIMARY KEY,
      gcashQrUrl TEXT DEFAULT '',
      gcashAccountName TEXT DEFAULT 'Dinking Station Pickleball Court',
      gcashNumber TEXT DEFAULT '0917-000-0000',
      courtOpenTime TEXT DEFAULT '06:00',
      courtCloseTime TEXT DEFAULT '23:00',
      adminPin TEXT DEFAULT 'admin123',
      ownerPin TEXT DEFAULT 'owner123',
      isBookingDisabled INTEGER DEFAULT 0,
      closureReason TEXT DEFAULT '',
      closureBannerText TEXT DEFAULT '',
      closureStartDate TEXT DEFAULT '',
      closureEndDate TEXT DEFAULT '',
      closureStartTime TEXT DEFAULT '',
      closureEndTime TEXT DEFAULT '',
      bookingCutoffEnabled INTEGER DEFAULT 0,
      bookingCutoffStartTime TEXT DEFAULT '',
      bookingCutoffEndTime TEXT DEFAULT '',
      openPlayEnabled INTEGER DEFAULT 1,
      openPlayStartTime TEXT DEFAULT '06:00',
      openPlayEndTime TEXT DEFAULT '11:00',
      openPlayPrice REAL DEFAULT 130,
      openPlayCapacity INTEGER DEFAULT 16,
      openPlayCourtIds TEXT DEFAULT 'all',
      openPlayDays TEXT DEFAULT '["MON","TUE","WED","THU","FRI","SAT","SUN"]',
      noticeBannerEnabled INTEGER DEFAULT 0,
      scheduledPriceChanges TEXT DEFAULT '[]',
      scheduledClosures TEXT DEFAULT '[]',
      heroImageUrl TEXT DEFAULT '',
      experienceTitle TEXT DEFAULT 'Experience the Kitchen.',
      experienceDescription TEXT DEFAULT '',
      experienceImages TEXT DEFAULT '[]',
      updatedAt TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT DEFAULT 'DRINKS',
      price REAL NOT NULL DEFAULT 0,
      costPrice REAL DEFAULT 0,
      stock INTEGER DEFAULT 0,
      lowStockThreshold INTEGER DEFAULT 5,
      imageUrl TEXT DEFAULT '',
      isActive INTEGER DEFAULT 1,
      createdAt TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS pos_orders (
      id TEXT PRIMARY KEY,
      orderNumber TEXT NOT NULL,
      totalAmount REAL NOT NULL DEFAULT 0,
      paymentMethod TEXT NOT NULL DEFAULT 'CASH',
      cashTendered REAL,
      changeGiven REAL,
      gcashReference TEXT,
      bookingId TEXT,
      notes TEXT,
      createdAt TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS pos_order_items (
      id TEXT PRIMARY KEY,
      orderId TEXT NOT NULL,
      productId TEXT NOT NULL,
      productName TEXT NOT NULL,
      unitPrice REAL NOT NULL DEFAULT 0,
      quantity INTEGER NOT NULL DEFAULT 1,
      subtotal REAL NOT NULL DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS uploaded_files (
      id TEXT PRIMARY KEY,
      filename TEXT UNIQUE NOT NULL,
      mimeType TEXT NOT NULL,
      data TEXT NOT NULL,
      size INTEGER DEFAULT 0,
      createdAt TEXT NOT NULL
    )`
  ];

  for (const sql of ddlStatements) {
    await execSql(sql);
  }
  console.log('✓ All 8 tables verified/created.');

  const now = new Date().toISOString();

  // Seed default settings if missing
  const settingsCheck = await execSql('SELECT id FROM settings WHERE id = ?', ['default']);
  if (!settingsCheck.rows || settingsCheck.rows.length === 0) {
    await execSql(
      `INSERT INTO settings (
        id, gcashQrUrl, gcashAccountName, gcashNumber,
        courtOpenTime, courtCloseTime, adminPin, ownerPin,
        openPlayEnabled, openPlayStartTime, openPlayEndTime, openPlayPrice, openPlayCapacity,
        openPlayCourtIds, openPlayDays, noticeBannerEnabled,
        scheduledPriceChanges, scheduledClosures,
        heroImageUrl, experienceTitle, experienceDescription, experienceImages, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        'default',
        '',
        'Dinking Station Pickleball Court',
        '0917-000-0000',
        '06:00',
        '23:00',
        'admin123',
        'owner123',
        1,
        '06:00',
        '11:00',
        130,
        16,
        'all',
        '["MON","TUE","WED","THU","FRI","SAT","SUN"]',
        0,
        '[]',
        '[]',
        '',
        'Experience the Kitchen.',
        'Built for fast rallies, morning open-play rotations, and weekend club matches. Enjoy pro-cushioned acrylic courts, anti-glare lighting, and a courtside pro shop stocked with paddles, balls, and cold drinks.',
        '[]',
        now
      ]
    );
    console.log('✓ Seeded default facility settings.');
  } else {
    console.log('• Settings row already exists (skipped).');
  }

  // Seed starter courts if empty
  const courtsCheck = await execSql('SELECT COUNT(*) as count FROM courts');
  const courtCount = Number(courtsCheck.rows?.[0]?.[0]?.value || 0);
  if (courtCount === 0) {
    const eveningRule = JSON.stringify([
      {
        id: 'rule-evening-default',
        label: 'Evening Rate',
        startTime: '17:00',
        endTime: '23:00',
        rate: 500
      }
    ]);

    await execSql(
      `INSERT INTO courts (id, name, description, surfaceType, hourlyRate, pricingRules, isActive, imageUrl, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, 1, '', ?)`,
      [
        'court-1',
        'Court 1 (Championship)',
        'Tournament-spec cushioned acrylic court with anti-glare LED lighting and generous baseline run-off.',
        'Pro Cushion Acrylic',
        350,
        eveningRule,
        now
      ]
    );
    await execSql(
      `INSERT INTO courts (id, name, description, surfaceType, hourlyRate, pricingRules, isActive, imageUrl, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, 1, '', ?)`,
      [
        'court-2',
        'Court 2 (Club)',
        'Regulation indoor pickleball court ideal for doubles matches, drills, and open-play rotations.',
        'Pro Cushion Acrylic',
        350,
        eveningRule,
        now
      ]
    );
    console.log('✓ Seeded 2 default pickleball courts.');
  } else {
    console.log(`• ${courtCount} courts already exist (skipped).`);
  }

  // Seed starter POS items if empty
  const prodCheck = await execSql('SELECT COUNT(*) as count FROM products');
  const prodCount = Number(prodCheck.rows?.[0]?.[0]?.value || 0);
  if (prodCount === 0) {
    const starterProducts = [
      ['prod-water', 'Chilled Bottled Water (500ml)', 'DRINKS', 30, 15, 48, 10],
      ['prod-electro', 'Electrolyte Sports Drink', 'DRINKS', 65, 40, 24, 6],
      ['prod-ball', 'Pro Outdoor/Indoor Pickleball', 'BALLS_GEAR', 120, 75, 20, 5],
      ['prod-paddle', 'Carbon Paddle Rental (Per Session)', 'RENTALS', 100, 0, 12, 2]
    ];
    for (const [id, name, category, price, costPrice, stock, lowStockThreshold] of starterProducts) {
      await execSql(
        `INSERT INTO products (id, name, category, price, costPrice, stock, lowStockThreshold, imageUrl, isActive, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, '', 1, ?)`,
        [id, name, category, price, costPrice, stock, lowStockThreshold, now]
      );
    }
    console.log('✓ Seeded 4 starter POS products.');
  } else {
    console.log(`• ${prodCount} products already exist (skipped).`);
  }

  console.log('🎉 Turso initialization complete!');
}

main().catch((err) => {
  console.error('❌ Turso init failed:', err);
  process.exit(1);
});
