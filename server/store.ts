import fs from 'fs';
import path from 'path';

export const FREE_CHECKS_ALLOWANCE = 10;
export const PRICE_PER_PACK_KES = 20;
export const CHECKS_PER_PACK = 2;

export interface UserRecord {
  sub: string;
  email: string;
  name: string;
  picture?: string;
  freeChecksRemaining: number;
  paidChecksRemaining: number;
  totalChecksUsed: number;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentTransaction {
  reference: string;
  userSub: string;
  email: string;
  packs: number;
  amountKes: number;
  checksToCredit: number;
  status: 'pending' | 'success' | 'failed';
  paystackStatus?: string;
  channel?: string;
  createdAt: string;
  verifiedAt?: string;
}

interface DatabaseSchema {
  users: Record<string, UserRecord>;
  transactions: Record<string, PaymentTransaction>;
}

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'openkra-db.json');

let db: DatabaseSchema = {
  users: {},
  transactions: {},
};

let writeChain: Promise<void> = Promise.resolve();

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadDbFromDisk(): void {
  ensureDataDir();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      db = {
        users: parsed.users || {},
        transactions: parsed.transactions || {},
      };
    } catch (err) {
      console.error('[Store] Failed to load DB file, initializing fresh store:', err);
      db = { users: {}, transactions: {} };
    }
  } else {
    persistDbSync();
  }
}

function persistDbSync(): void {
  ensureDataDir();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

function schedulePersist(): Promise<void> {
  writeChain = writeChain
    .then(async () => {
      ensureDataDir();
      const tmpFile = `${DB_FILE}.tmp`;
      await fs.promises.writeFile(tmpFile, JSON.stringify(db, null, 2), 'utf8');
      await fs.promises.rename(tmpFile, DB_FILE);
    })
    .catch((err) => {
      console.error('[Store] Persist error:', err);
    });
  return writeChain;
}

// Initialize on module load
loadDbFromDisk();

export function getUserCreditsSummary(user: UserRecord) {
  const totalRemaining = user.freeChecksRemaining + user.paidChecksRemaining;
  return {
    freeChecksRemaining: user.freeChecksRemaining,
    paidChecksRemaining: user.paidChecksRemaining,
    totalRemaining,
    totalChecksUsed: user.totalChecksUsed,
    freeAllowance: FREE_CHECKS_ALLOWANCE,
  };
}

export function getUserBySub(sub: string): UserRecord | null {
  return db.users[sub] || null;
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
    existing.updatedAt = now;
    void schedulePersist();
    return existing;
  }

  const created: UserRecord = {
    sub: profile.sub,
    email: profile.email,
    name: profile.name || profile.email.split('@')[0] || 'OpenKRA User',
    picture: profile.picture,
    freeChecksRemaining: FREE_CHECKS_ALLOWANCE,
    paidChecksRemaining: 0,
    totalChecksUsed: 0,
    createdAt: now,
    updatedAt: now,
  };

  db.users[profile.sub] = created;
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

export function createPendingTransaction(tx: Omit<PaymentTransaction, 'status' | 'createdAt'>): PaymentTransaction {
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
    amountKes?: number;
    checksToCredit?: number;
    packs?: number;
    paystackStatus?: string;
    channel?: string;
  }
): { alreadyProcessed: boolean; transaction: PaymentTransaction; user: UserRecord | null } {
  const now = new Date().toISOString();
  let tx = db.transactions[reference];

  if (!tx) {
    // Reconstruct transaction from verified Paystack metadata if server restarted after initialize
    const packs = details.packs || Math.max(1, Math.floor((details.amountKes || PRICE_PER_PACK_KES) / PRICE_PER_PACK_KES));
    tx = {
      reference,
      userSub: details.userSub || '',
      email: details.email || '',
      packs,
      amountKes: details.amountKes || packs * PRICE_PER_PACK_KES,
      checksToCredit: details.checksToCredit || packs * CHECKS_PER_PACK,
      status: 'pending',
      createdAt: now,
    };
    db.transactions[reference] = tx;
  }

  if (tx.status === 'success') {
    return {
      alreadyProcessed: true,
      transaction: tx,
      user: db.users[tx.userSub] || null,
    };
  }

  tx.status = 'success';
  tx.paystackStatus = details.paystackStatus || 'success';
  tx.channel = details.channel;
  tx.verifiedAt = now;

  const user = db.users[tx.userSub] || null;
  if (user) {
    user.paidChecksRemaining += tx.checksToCredit;
    user.updatedAt = now;
  }

  void schedulePersist();

  return {
    alreadyProcessed: false,
    transaction: tx,
    user,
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
