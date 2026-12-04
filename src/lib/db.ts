export interface DbExecuteResult {
  rows: any[];
  rowsAffected: number;
}

function getTursoConfig() {
  const rawUrl = (process.env.TURSO_DATABASE_URL || '').trim();
  const authToken = (process.env.TURSO_AUTH_TOKEN || '').trim();
  return {
    useTurso: Boolean(rawUrl && authToken),
    httpUrl: rawUrl.replace(/^libsql:\/\//, 'https://'),
    authToken
  };
}

// Lazy local SQLite singleton — only loaded in local Node dev when Turso env vars are unset.
// Never statically imported so Cloudflare Workers / Edge bundles cleanly without native addons.
let localDbInstance: any = null;

function getLocalDb(): any {
  if (localDbInstance) return localDbInstance;

  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  const dynamicRequire = eval('require');
  const Database = dynamicRequire('better-sqlite3');
  const path = dynamicRequire('path');

  const dbPath = path.join(process.cwd(), 'dinking-station.db');
  const sqlite = new Database(dbPath);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');

  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS courts (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      surfaceType TEXT DEFAULT 'Pro Cushion Acrylic',
      hourlyRate REAL NOT NULL DEFAULT 350,
      pricingRules TEXT DEFAULT '[]',
      isActive INTEGER DEFAULT 1,
      imageUrl TEXT DEFAULT '',
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bookings (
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
    );

    CREATE TABLE IF NOT EXISTS booked_slots (
      id TEXT PRIMARY KEY,
      bookingId TEXT NOT NULL,
      courtId TEXT NOT NULL,
      bookingDate TEXT NOT NULL,
      hourSlot TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      UNIQUE(courtId, bookingDate, hourSlot)
    );

    CREATE TABLE IF NOT EXISTS settings (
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
    );

    CREATE TABLE IF NOT EXISTS products (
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
    );

    CREATE TABLE IF NOT EXISTS pos_orders (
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
    );

    CREATE TABLE IF NOT EXISTS pos_order_items (
      id TEXT PRIMARY KEY,
      orderId TEXT NOT NULL,
      productId TEXT NOT NULL,
      productName TEXT NOT NULL,
      unitPrice REAL NOT NULL DEFAULT 0,
      quantity INTEGER NOT NULL DEFAULT 1,
      subtotal REAL NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS uploaded_files (
      id TEXT PRIMARY KEY,
      filename TEXT UNIQUE NOT NULL,
      mimeType TEXT NOT NULL,
      data TEXT NOT NULL,
      size INTEGER DEFAULT 0,
      createdAt TEXT NOT NULL
    );
  `);

  const existingSettings = sqlite.prepare('SELECT id FROM settings WHERE id = ?').get('default');
  if (!existingSettings) {
    const now = new Date().toISOString();
    sqlite
      .prepare(
        `INSERT INTO settings (
          id, gcashQrUrl, gcashAccountName, gcashNumber,
          courtOpenTime, courtCloseTime, adminPin, ownerPin,
          openPlayEnabled, openPlayStartTime, openPlayEndTime, openPlayPrice, openPlayCapacity,
          openPlayCourtIds, openPlayDays, noticeBannerEnabled,
          scheduledPriceChanges, scheduledClosures, updatedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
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
        now
      );
  }

  localDbInstance = sqlite;
  return sqlite;
}

function normalizeLocalArg(arg: any): any {
  if (arg === undefined) return null;
  if (typeof arg === 'boolean') return arg ? 1 : 0;
  return arg;
}

function executeLocalOne(sqlite: any, sql: string, args: any[] = []): DbExecuteResult {
  const trimmed = sql.trim().toUpperCase();
  const stmt = sqlite.prepare(sql);
  const safeArgs = args.map(normalizeLocalArg);

  if (trimmed.startsWith('SELECT') || trimmed.startsWith('PRAGMA') || trimmed.startsWith('WITH')) {
    const rows = stmt.all(...safeArgs);
    return { rows, rowsAffected: 0 };
  }

  const info = stmt.run(...safeArgs);
  return { rows: [], rowsAffected: info.changes || 0 };
}

function formatTursoValue(arg: any): any {
  if (arg === null || arg === undefined) return { type: 'null' };
  if (typeof arg === 'number') {
    return Number.isInteger(arg)
      ? { type: 'integer', value: String(arg) }
      : { type: 'float', value: arg };
  }
  if (typeof arg === 'boolean') {
    return { type: 'integer', value: arg ? '1' : '0' };
  }
  return { type: 'text', value: String(arg) };
}

function parseTursoRows(execResult: any): DbExecuteResult {
  if (!execResult) return { rows: [], rowsAffected: 0 };
  const columns = (execResult.cols || []).map((c: any) => c.name);
  const rows = (execResult.rows || []).map((row: any[]) => {
    const obj: Record<string, any> = {};
    row.forEach((cell: any, index: number) => {
      const colName = columns[index];
      if (cell.type === 'null') {
        obj[colName] = null;
      } else if (cell.type === 'integer') {
        const num = Number(cell.value);
        obj[colName] = Number.isNaN(num) ? cell.value : num;
      } else {
        obj[colName] = cell.value;
      }
    });
    return obj;
  });
  return {
    rows,
    rowsAffected: execResult.affected_row_count || 0
  };
}

export async function execute(query: string | { sql: string; args?: any[] }): Promise<DbExecuteResult> {
  const sql = typeof query === 'string' ? query : query.sql;
  const rawArgs = typeof query === 'string' ? [] : (query.args || []);
  const { useTurso, httpUrl, authToken } = getTursoConfig();

  if (!useTurso) {
    const sqlite = getLocalDb();
    return executeLocalOne(sqlite, sql, rawArgs);
  }

  const payload = {
    requests: [
      {
        type: 'execute',
        stmt: {
          sql,
          args: rawArgs.map(formatTursoValue)
        }
      },
      { type: 'close' }
    ]
  };

  const response = await fetch(`${httpUrl}/v2/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${authToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Turso HTTP Error (${response.status}): ${errText}`);
  }

  const data = (await response.json()) as any;
  const firstResult = data?.results?.[0];
  if (firstResult?.type === 'error') {
    throw new Error(`Turso Query Error: ${firstResult.error?.message || 'Unknown database error'}`);
  }
  return parseTursoRows(firstResult?.response?.result);
}

export async function executeBatch(
  statements: Array<string | { sql: string; args?: any[] }>
): Promise<DbExecuteResult[]> {
  const { useTurso, httpUrl, authToken } = getTursoConfig();

  if (!useTurso) {
    const sqlite = getLocalDb();
    const runTx = sqlite.transaction((stmts: Array<string | { sql: string; args?: any[] }>) => {
      return stmts.map((item) => {
        const sql = typeof item === 'string' ? item : item.sql;
        const args = typeof item === 'string' ? [] : (item.args || []);
        return executeLocalOne(sqlite, sql, args);
      });
    });
    return runTx(statements);
  }

  const requests: any[] = statements.map((item) => {
    const sql = typeof item === 'string' ? item : item.sql;
    const rawArgs = typeof item === 'string' ? [] : (item.args || []);
    return {
      type: 'execute',
      stmt: {
        sql,
        args: rawArgs.map(formatTursoValue)
      }
    };
  });
  requests.push({ type: 'close' });

  const response = await fetch(`${httpUrl}/v2/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${authToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ requests })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Turso HTTP Error (${response.status}): ${errText}`);
  }

  const data = (await response.json()) as any;
  const results: DbExecuteResult[] = [];
  for (let i = 0; i < statements.length; i++) {
    const resItem = data?.results?.[i];
    if (resItem?.type === 'error') {
      throw new Error(`Turso Query Error: ${resItem.error?.message || 'Unknown database error'}`);
    }
    results.push(parseTursoRows(resItem?.response?.result));
  }
  return results;
}

const db = { execute, executeBatch };
export default db;
