import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { SessionPayload } from './auth';

export const FREE_CHECKS_ALLOWANCE = 10;
export const PRICE_PER_CHECK_KES = 10;
export const SITE_LICENSE_PRICE_KES = Math.max(
  100,
  parseInt(process.env.SITE_LICENSE_PRICE_KES || '5000', 10) || 5000
);

export interface UserRecord {
  sub: string;
  email: string;
  name: string;
  picture?: string;
  isGuest?: boolean;
  freeChecksRemaining: number;
  paidChecksRemaining: number;
  totalChecksUsed: number;
  creditedRefs?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PaymentTransaction {
  reference: string;
  userSub: string;
  email: string;
  purchaseType: 'checks' | 'site_license';
  checksCount: number;
  amountKes: number;
  targetDomain?: string;
  licenseKey?: string;
  status: 'pending' | 'success' | 'failed';
  paystackStatus?: string;
  channel?: string;
  createdAt: string;
  verifiedAt?: string;
}

export interface SiteLicenseRecord {
  licenseKey: string;
  reference: string;
  email: string;
  targetDomain: string;
  amountKes: number;
  createdAt: string;
}

interface DatabaseSchema {
  users: Record<string, UserRecord>;
  transactions: Record<string, PaymentTransaction>;
  licenses: Record<string, SiteLicenseRecord>;
}

function resolveDataDir(): string {
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join('/tmp', 'kra-checker-data');
  }
  return path.join(process.cwd(), 'data');
}

let activeDataDir = resolveDataDir();
let diskPersistenceEnabled = true;

function getDbFilePath(): string {
  return path.join(activeDataDir, 'kra-checker-db.json');
}

let db: DatabaseSchema = {
  users: {},
  transactions: {},
  licenses: {},
};

let writeChain: Promise<void> = Promise.resolve();

function ensureDataDir(): boolean {
  if (!diskPersistenceEnabled) return false;
  try {
    if (!fs.existsSync(activeDataDir)) {
      fs.mkdirSync(activeDataDir, { recursive: true });
    }
    return true;
  } catch {
    const tmpFallback = path.join('/tmp', 'kra-checker-data');
    if (activeDataDir !== tmpFallback) {
      activeDataDir = tmpFallback;
      try {
        if (!fs.existsSync(activeDataDir)) {
          fs.mkdirSync(activeDataDir, { recursive: true });
        }
        return true;
      } catch {
        diskPersistenceEnabled = false;
        return false;
      }
    }
    diskPersistenceEnabled = false;
    return false;
  }
}

function persistDbSync(): void {
  if (!ensureDataDir()) return;
  try {
    const dbFile = getDbFilePath();
    const tmpFile = `${dbFile}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
    fs.renameSync(tmpFile, dbFile);
  } catch (err) {
    console.warn('[Store] Sync persist skipped:', (err as Error).message);
  }
}

function loadDbFromDisk(): void {
  if (!ensureDataDir()) return;
  const dbFile = getDbFilePath();
  if (fs.existsSync(dbFile)) {
    try {
      const raw = fs.readFileSync(dbFile, 'utf8');
      const parsed = JSON.parse(raw);
      db = {
        users: parsed.users || {},
        transactions: parsed.transactions || {},
        licenses: parsed.licenses || {},
      };
    } catch (err) {
      console.warn('[Store] Failed to load DB file, initializing fresh store:', (err as Error).message);
      db = { users: {}, transactions: {}, licenses: {} };
    }
  } else {
    persistDbSync();
  }
}

function schedulePersist(): Promise<void> {
  if (!diskPersistenceEnabled) return Promise.resolve();
  writeChain = writeChain
    .then(async () => {
      if (!ensureDataDir()) return;
      const dbFile = getDbFilePath();
      const tmpFile = `${dbFile}.tmp`;
      await fs.promises.writeFile(tmpFile, JSON.stringify(db, null, 2), 'utf8');
      await fs.promises.rename(tmpFile, dbFile);
    })
    .catch((err) => {
      console.warn('[Store] Persist warning:', (err as Error).message);
    });
  return writeChain;
}

loadDbFromDisk();

export function getUserCreditsSummary(user: UserRecord) {
  const totalRemaining = user.freeChecksRemaining + user.paidChecksRemaining;
  return {
    freeChecksRemaining: user.freeChecksRemaining,
    paidChecksRemaining: user.paidChecksRemaining,
    totalRemaining,
    totalChecksUsed: user.totalChecksUsed,
    freeAllowance: user.isGuest ? 0 : FREE_CHECKS_ALLOWANCE,
    isGuest: Boolean(user.isGuest),
  };
}

export function getUserBySub(sub: string): UserRecord | null {
  return db.users[sub] || null;
}

export function hydrateUserFromSession(session: SessionPayload): UserRecord {
  const existing = db.users[session.sub];
  const sessionUpdatedMs = session.updatedAt ? Date.parse(session.updatedAt) : 0;
  const existingUpdatedMs = existing?.updatedAt ? Date.parse(existing.updatedAt) : 0;

  if (existing && (!sessionUpdatedMs || existingUpdatedMs >= sessionUpdatedMs)) {
    return existing;
  }

  const now = session.updatedAt || new Date().toISOString();
  const isGuest = Boolean(session.isGuest || session.sub.startsWith('guest:'));

  const hydrated: UserRecord = {
    sub: session.sub,
    email: session.email,
    name: session.name || (isGuest ? 'Paid Check Pass' : session.email.split('@')[0] || 'KRA Checker User'),
    picture: session.picture,
    isGuest,
    freeChecksRemaining:
      typeof session.freeChecksRemaining === 'number'
        ? Math.max(0, session.freeChecksRemaining)
        : isGuest
        ? 0
        : FREE_CHECKS_ALLOWANCE,
    paidChecksRemaining:
      typeof session.paidChecksRemaining === 'number'
        ? Math.max(0, session.paidChecksRemaining)
        : 0,
    totalChecksUsed:
      typeof session.totalChecksUsed === 'number'
        ? Math.max(0, session.totalChecksUsed)
        : 0,
    creditedRefs: Array.isArray(session.creditedRefs) ? [...session.creditedRefs] : existing?.creditedRefs || [],
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  db.users[session.sub] = hydrated;
  void schedulePersist();
  return hydrated;
}

export function upsertAuth0User(profile: {
  sub: string;
  email: string;
  name?: string;
  picture?: string;
}): UserRecord {
  const now = new Date().toISOString();
  const existing = db.users[profile.sub];

  if (existing) {
    existing.email = profile.email || existing.email;
    existing.name = profile.name || existing.name;
    if (profile.picture) existing.picture = profile.picture;
    existing.isGuest = false;
    existing.updatedAt = now;
    void schedulePersist();
    return existing;
  }

  const created: UserRecord = {
    sub: profile.sub,
    email: profile.email,
    name: profile.name || profile.email.split('@')[0] || 'KRA Checker User',
    picture: profile.picture,
    isGuest: false,
    freeChecksRemaining: FREE_CHECKS_ALLOWANCE,
    paidChecksRemaining: 0,
    totalChecksUsed: 0,
    creditedRefs: [],
    createdAt: now,
    updatedAt: now,
  };

  db.users[profile.sub] = created;
  void schedulePersist();
  return created;
}

export function ensureGuestUser(guestSub: string, email: string): UserRecord {
  const now = new Date().toISOString();
  const existing = db.users[guestSub];
  if (existing) {
    existing.email = email || existing.email;
    existing.updatedAt = now;
    void schedulePersist();
    return existing;
  }

  const created: UserRecord = {
    sub: guestSub,
    email,
    name: 'Paid Check Pass',
    isGuest: true,
    freeChecksRemaining: 0, // No free checks without login
    paidChecksRemaining: 0,
    totalChecksUsed: 0,
    creditedRefs: [],
    createdAt: now,
    updatedAt: now,
  };

  db.users[guestSub] = created;
  void schedulePersist();
  return created;
}

export function consumeCheckCredit(
  sub: string,
  count = 1
): { ok: true; user: UserRecord } | { ok: false; remaining: number } {
  const user = db.users[sub];
  if (!user) {
    return { ok: false, remaining: 0 };
  }

  const totalRemaining = user.freeChecksRemaining + user.paidChecksRemaining;
  if (totalRemaining < count) {
    return { ok: false, remaining: totalRemaining };
  }

  let toDeduct = count;
  if (user.freeChecksRemaining > 0) {
    const fromFree = Math.min(user.freeChecksRemaining, toDeduct);
    user.freeChecksRemaining -= fromFree;
    toDeduct -= fromFree;
  }

  if (toDeduct > 0) {
    user.paidChecksRemaining = Math.max(0, user.paidChecksRemaining - toDeduct);
  }

  user.totalChecksUsed += count;
  user.updatedAt = new Date().toISOString();
  void schedulePersist();

  return { ok: true, user };
}

export function createPendingTransaction(
  tx: Omit<PaymentTransaction, 'status' | 'createdAt'>
): PaymentTransaction {
  const record: PaymentTransaction = {
    ...tx,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  db.transactions[record.reference] = record;
  void schedulePersist();
  return record;
}

export function getTransaction(reference: string): PaymentTransaction | null {
  return db.transactions[reference] || null;
}

export function markTransactionVerified(
  reference: string,
  details: {
    userSub?: string;
    email?: string;
    purchaseType?: 'checks' | 'site_license';
    amountKes?: number;
    checksCount?: number;
    targetDomain?: string;
    paystackStatus?: string;
    channel?: string;
  }
): {
  alreadyProcessed: boolean;
  transaction: PaymentTransaction;
  user: UserRecord | null;
  license?: SiteLicenseRecord;
} {
  const now = new Date().toISOString();
  let tx = db.transactions[reference];

  if (!tx) {
    const purchaseType = details.purchaseType || 'checks';
    const checksCount =
      purchaseType === 'checks'
        ? details.checksCount || Math.max(1, Math.floor((details.amountKes || PRICE_PER_CHECK_KES) / PRICE_PER_CHECK_KES))
        : 0;

    tx = {
      reference,
      userSub: details.userSub || '',
      email: details.email || '',
      purchaseType,
      checksCount,
      amountKes: details.amountKes || (purchaseType === 'site_license' ? SITE_LICENSE_PRICE_KES : checksCount * PRICE_PER_CHECK_KES),
      targetDomain: details.targetDomain,
      status: 'pending',
      createdAt: now,
    };
    db.transactions[reference] = tx;
  }

  const targetUserSub = tx.userSub || details.userSub || '';
  let existingUser = targetUserSub ? db.users[targetUserSub] || null : null;

  if (tx.status === 'success' || (existingUser?.creditedRefs && existingUser.creditedRefs.includes(reference))) {
    const existingLicense = tx.licenseKey ? db.licenses[tx.licenseKey] : undefined;
    tx.status = 'success';
    return {
      alreadyProcessed: true,
      transaction: tx,
      user: existingUser,
      license: existingLicense,
    };
  }

  tx.status = 'success';
  tx.paystackStatus = details.paystackStatus || 'success';
  tx.channel = details.channel;
  tx.verifiedAt = now;

  if (tx.purchaseType === 'site_license') {
    const licenseKey = `KPC-${crypto.randomBytes(3).toString('hex').toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const license: SiteLicenseRecord = {
      licenseKey,
      reference: tx.reference,
      email: tx.email,
      targetDomain: tx.targetDomain || 'custom-domain',
      amountKes: tx.amountKes,
      createdAt: now,
    };
    tx.licenseKey = licenseKey;
    db.licenses[licenseKey] = license;
    void schedulePersist();

    return {
      alreadyProcessed: false,
      transaction: tx,
      user: existingUser,
      license,
    };
  }

  if (!existingUser && targetUserSub && targetUserSub.startsWith('guest:')) {
    existingUser = ensureGuestUser(targetUserSub, tx.email || details.email || '');
  }
  if (existingUser) {
    existingUser.paidChecksRemaining += tx.checksCount;
    const refs = existingUser.creditedRefs || [];
    if (!refs.includes(reference)) {
      refs.push(reference);
    }
    existingUser.creditedRefs = refs.slice(-25);
    existingUser.updatedAt = now;
  }

  void schedulePersist();

  return {
    alreadyProcessed: false,
    transaction: tx,
    user: existingUser,
  };
}

export function markTransactionFailed(reference: string, paystackStatus?: string): void {
  const tx = db.transactions[reference];
  if (tx && tx.status === 'pending') {
    tx.status = 'failed';
    tx.paystackStatus = paystackStatus;
    void schedulePersist();
  }
}

export function getUserTransactions(sub: string): PaymentTransaction[] {
  return Object.values(db.transactions)
    .filter((tx) => tx.userSub === sub)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 25);
}

export function getLicenseByReference(reference: string): SiteLicenseRecord | null {
  return Object.values(db.licenses).find((l) => l.reference === reference) || null;
}

export function getAdminOverviewData() {
  const users = Object.values(db.users)
    .map((u) => ({
      sub: u.sub,
      email: u.email,
      name: u.name,
      picture: u.picture,
      isGuest: Boolean(u.isGuest),
      freeChecksRemaining: u.freeChecksRemaining,
      paidChecksRemaining: u.paidChecksRemaining,
      totalChecksUsed: u.totalChecksUsed,
      createdAt: u.createdAt,
      updatedAt: u.updatedAt,
    }))
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  const orders = Object.values(db.transactions).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const licenses = Object.values(db.licenses).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const paidOrders = orders.filter((o) => o.status === 'success');
  const pendingOrders = orders.filter((o) => o.status === 'pending');
  const failedOrders = orders.filter((o) => o.status === 'failed');

  return {
    stats: {
      totalUsers: users.length,
      registeredUsers: users.filter((u) => !u.isGuest).length,
      guestPasses: users.filter((u) => u.isGuest).length,
      totalOrders: orders.length,
      paidOrders: paidOrders.length,
      pendingOrders: pendingOrders.length,
      failedOrders: failedOrders.length,
      totalRevenueKes: paidOrders.reduce((sum, o) => sum + (Number(o.amountKes) || 0), 0),
      totalChecksUsed: users.reduce((sum, u) => sum + (Number(u.totalChecksUsed) || 0), 0),
      totalLicenses: licenses.length,
    },
    users,
    orders,
    licenses,
  };
}

