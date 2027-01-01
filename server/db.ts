import { and, asc, count, desc, eq, gte, or, sum, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { ENV } from './_core/env';
import {
  Announcement,
  InsertAnnouncement,
  InsertPurchase,
  InsertTransaction,
  InsertUser,
  NetworkRouter,
  InsertNetworkRouter,
  adminAuditLogs,
  announcements,
  packages,
  purchases,
  transactions,
  users,
  wallets,
  networkRouters,
  notifications,
  InsertNotification,
  topUpRequests,
  InsertTopUpRequest,
  paymentMethods,
  PaymentMethod,
  InsertPaymentMethod,
  customerVouchers,
  CustomerVoucher,
  InsertCustomerVoucher,
  pushSubscriptions,
  PushSubscriptionRecord,
  InsertPushSubscriptionRecord,
  userReferrals,
} from "../drizzle/schema";

let _pool: mysql.Pool | null = null;
let _db: ReturnType<typeof drizzle> | null = null;

function createMysqlPoolFromUrl(databaseUrl: string): mysql.Pool {
  try {
    const parsed = new URL(databaseUrl);
    const sslParam = parsed.searchParams.get("ssl");
    let sslConfig: any = undefined;
    if (sslParam) {
      try {
        sslConfig = JSON.parse(sslParam);
      } catch {
        sslConfig = { rejectUnauthorized: true };
      }
    } else if (parsed.hostname.includes("tidbcloud.com")) {
      sslConfig = { rejectUnauthorized: true };
    }

    return mysql.createPool({
      host: parsed.hostname,
      port: Number(parsed.port || 3306),
      user: decodeURIComponent(parsed.username),
      password: decodeURIComponent(parsed.password),
      database: parsed.pathname.replace(/^\//, ""),
      ssl: sslConfig,
      connectionLimit: 8,
      maxIdle: 8,
      idleTimeout: 300_000,
      waitForConnections: true,
      queueLimit: 0,
      connectTimeout: 20_000,
      enableKeepAlive: true,
      keepAliveInitialDelay: 10_000,
    });
  } catch {
    return mysql.createPool({
      uri: databaseUrl,
      connectionLimit: 8,
      waitForConnections: true,
      connectTimeout: 20_000,
      enableKeepAlive: true,
      keepAliveInitialDelay: 10_000,
    });
  }
}

// Lazily create a pooled drizzle instance so queries run in parallel over warm sockets.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _pool = createMysqlPoolFromUrl(process.env.DATABASE_URL);
      _db = drizzle(_pool) as any;
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
      _pool = null;
    }
  }
  return _db;
}

export async function pingDatabase(): Promise<boolean> {
  try {
    await getDb();
    if (!_pool) return false;
    await _pool.query("SELECT 1");
    return true;
  } catch (err: any) {
    console.warn("[Database] Keep-alive ping warning:", err?.message || err);
    return false;
  }
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId || user.openId === 'admin-nabel-7720079495') {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export function normalizeIdentifier(val: string): string {
  if (!val) return "";
  let clean = val.trim().toLowerCase().replace(/[\s\-\(\)\+]/g, "");
  if (clean.includes("@")) return clean;
  // Replace eastern arabic numerals
  clean = clean.replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d).toString());

  // Handle Yemeni phone prefixes (+967, 00967, 967, leading 0)
  if (clean.startsWith("00967")) clean = clean.slice(5);
  else if (clean.startsWith("967") && clean.length >= 11) clean = clean.slice(3);
  else if (clean.startsWith("07")) clean = clean.slice(1);

  // Handle Saudi phone prefixes (+966, 00966, 966, leading 0)
  if (clean.startsWith("00966")) clean = clean.slice(5);
  else if (clean.startsWith("966") && clean.length >= 11) clean = clean.slice(3);
  else if (clean.startsWith("05")) clean = clean.slice(1);

  return clean;
}

export async function getUserByIdentifier(identifier: string) {
  const db = await getDb();
  if (!db) return undefined;

  const raw = identifier.trim().toLowerCase();
  const normalized = normalizeIdentifier(raw);

  // Search by exact match or normalized phone
  const allUsers = await db.select().from(users);
  return allUsers.find(u => {
    if (u.email) {
      const uEmail = u.email.toLowerCase().trim();
      const uNorm = normalizeIdentifier(uEmail);
      if (uEmail === raw || uNorm === normalized || uEmail === normalized) return true;
    }
    if (u.openId && (u.openId.toLowerCase() === raw || u.openId.toLowerCase() === normalized)) return true;
    if (u.name && u.name.toLowerCase().trim() === raw) return true;
    return false;
  });
}

/**
 * Normalizes Arabic text for duplicate checking:
 * - Strips diacritics / tashkeel
 * - Strips tatweel / kashida
 * - Unifies alefs (أ, إ, آ, ٱ -> ا)
 * - Unifies yaa / alif maqsura (ى -> ي)
 * - Unifies taa marbuta and haa (ة -> ه)
 * - Collapses whitespace
 */
export function normalizeArabicName(name: string): string {
  if (!name) return "";
  return name
    .trim()
    .replace(/[\u064B-\u065F\u0670]/g, "") // Diacritics
    .replace(/\u0640/g, "") // Tatweel
    .replace(/[أإآٱ]/g, "ا")
    .replace(/[ى]/g, "ي")
    .replace(/[ة]/g, "ه")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export async function findUserWithDuplicateName(
  name: string,
  excludeUserId?: number
): Promise<{ id: number; name: string | null } | undefined> {
  const normalizedTarget = normalizeArabicName(name);
  if (!normalizedTarget || normalizedTarget.length < 3) return undefined;

  const db = await getDb();
  if (!db) return undefined;

  const allUsers = await db.select({ id: users.id, name: users.name }).from(users);
  return allUsers.find((u) => {
    if (excludeUserId && u.id === excludeUserId) return false;
    if (!u.name) return false;
    return normalizeArabicName(u.name) === normalizedTarget;
  });
}

export async function createUserWithPassword(params: {
  name: string;
  phoneOrEmail: string;
  password?: string;
  role?: 'user' | 'admin';
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const openId = `user_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const clean = normalizeIdentifier(params.phoneOrEmail);
  const isEmail = clean.includes('@');
  await db.insert(users).values({
    openId,
    name: params.name,
    email: clean, // Always store normalized phone or email!
    password: params.password ?? null,
    loginMethod: isEmail ? 'email' : 'phone',
    role: params.role ?? 'user',
    lastSignedIn: new Date(),
  });
  return await getUserByOpenId(openId);
}

// Get all active packages
export async function getActivePackages() {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get packages: database not available");
    return [];
  }

  return await db.select().from(packages).where(eq(packages.isActive, 1));
}

// Get packages by category
export async function getPackagesByCategory(category: 'card' | 'subscription') {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get packages: database not available");
    return [];
  }

  return await db.select().from(packages).where(and(eq(packages.category, category), eq(packages.isActive, 1)));
}

export async function getAllPackagesForAdmin() {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(packages).orderBy(desc(packages.updatedAt));
}

type PackageAdminUpdate = {
  id: number;
  adminUserId: number;
  name: string;
  description: string;
  price: string;
  originalPrice?: string | null;
  promoLabel?: string | null;
  category: "card" | "subscription";
  size: "small" | "medium" | "large" | "huge";
  color: "green" | "blue" | "purple" | "gold";
  isActive: boolean;
  routerProfileName?: string | null;
  timeLimit?: string | null;
  dataLimit?: string | null;
};

export async function updatePackageFromAdmin(input: PackageAdminUpdate) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  const [before] = await db.select().from(packages).where(eq(packages.id, input.id)).limit(1);
  if (!before) throw new Error("Package not found");

  const normalizedOriginal =
    input.originalPrice && Number(input.originalPrice) > Number(input.price)
      ? Number(input.originalPrice).toFixed(2)
      : null;
  const normalizedPromoLabel = normalizedOriginal ? (input.promoLabel?.trim() || "عرض خاص") : null;

  const updateValues = {
    name: input.name,
    description: input.description,
    price: input.price,
    originalPrice: normalizedOriginal,
    promoLabel: normalizedPromoLabel,
    category: input.category,
    size: input.size,
    color: input.color,
    routerProfileName: input.routerProfileName ?? before.routerProfileName,
    timeLimit: input.timeLimit ?? before.timeLimit,
    dataLimit: input.dataLimit ?? before.dataLimit,
    isActive: input.isActive ? 1 : 0,
    updatedAt: new Date(),
  } as const;

  await db.transaction(async (tx) => {
    await tx.update(packages).set(updateValues).where(eq(packages.id, input.id));
    await tx.insert(adminAuditLogs).values({
      adminUserId: input.adminUserId,
      action: "package.updated",
      targetType: "package",
      targetId: input.id,
      details: JSON.stringify({
        before: {
          name: before.name,
          description: before.description,
          price: before.price,
          originalPrice: before.originalPrice,
          promoLabel: before.promoLabel,
          category: before.category,
          size: before.size,
          color: before.color,
          isActive: before.isActive,
        },
        after: updateValues,
      }),
    });
  });

  const [updated] = await db.select().from(packages).where(eq(packages.id, input.id)).limit(1);
  return updated;
}

type PackageAdminCreate = Omit<PackageAdminUpdate, "id">;

export async function createPackageFromAdmin(input: PackageAdminCreate) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  const normalizedOriginal =
    input.originalPrice && Number(input.originalPrice) > Number(input.price)
      ? Number(input.originalPrice).toFixed(2)
      : null;
  const normalizedPromoLabel = normalizedOriginal ? (input.promoLabel?.trim() || "عرض خاص") : null;

  const newPackageId = await db.transaction(async (tx) => {
    const result = await tx.insert(packages).values({
      name: input.name,
      description: input.description,
      price: input.price,
      originalPrice: normalizedOriginal,
      promoLabel: normalizedPromoLabel,
      category: input.category,
      size: input.size,
      color: input.color,
      icon: "Wifi",
      routerProfileName: input.routerProfileName || null,
      timeLimit: input.timeLimit || null,
      dataLimit: input.dataLimit || null,
      isActive: input.isActive ? 1 : 0,
    });
    const id = Number(result[0].insertId);
    await tx.insert(adminAuditLogs).values({
      adminUserId: input.adminUserId,
      action: "package.created",
      targetType: "package",
      targetId: id,
      details: JSON.stringify({ package: { ...input, price: input.price } }),
    });
    return id;
  });

  const [created] = await db.select().from(packages).where(eq(packages.id, newPackageId)).limit(1);
  return created;
}

export async function endPackageOfferFromAdmin(packageId: number, adminUserId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  const [pkg] = await db.select().from(packages).where(eq(packages.id, packageId)).limit(1);
  if (!pkg) throw new Error("الباقة غير موجودة");

  const restoredPrice =
    pkg.originalPrice && Number(pkg.originalPrice) > 0 ? Number(pkg.originalPrice).toFixed(2) : pkg.price;

  await db.transaction(async (tx) => {
    await tx
      .update(packages)
      .set({
        price: restoredPrice,
        originalPrice: null,
        promoLabel: null,
        updatedAt: new Date(),
      })
      .where(eq(packages.id, packageId));

    await tx.insert(adminAuditLogs).values({
      adminUserId,
      action: "package.offer_ended",
      targetType: "package",
      targetId: packageId,
      details: JSON.stringify({
        beforePrice: pkg.price,
        beforeOriginalPrice: pkg.originalPrice,
        beforePromoLabel: pkg.promoLabel,
        restoredPrice,
      }),
    });
  });

  const [updated] = await db.select().from(packages).where(eq(packages.id, packageId)).limit(1);
  return updated;
}

export async function clonePackageFromAdmin(sourceId: number, adminUserId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  const [source] = await db.select().from(packages).where(eq(packages.id, sourceId)).limit(1);
  if (!source) throw new Error("Package not found");

  const newPackageId = await db.transaction(async (tx) => {
    const result = await tx.insert(packages).values({
      name: `${source.name} - نسخة`,
      description: source.description,
      price: source.price,
      category: source.category,
      size: source.size,
      color: source.color,
      icon: source.icon || "Wifi",
      isActive: 0,
    });
    const id = Number(result[0].insertId);
    await tx.insert(adminAuditLogs).values({
      adminUserId,
      action: "package.cloned",
      targetType: "package",
      targetId: id,
      details: JSON.stringify({ sourcePackageId: sourceId, sourcePackageName: source.name }),
    });
    return id;
  });

  const [created] = await db.select().from(packages).where(eq(packages.id, newPackageId)).limit(1);
  return created;
}

export async function getActiveAnnouncements() {
  const db = await getDb();
  if (!db) return [];
  return await db
    .select()
    .from(announcements)
    .where(eq(announcements.isActive, 1))
    .orderBy(asc(announcements.sortOrder), desc(announcements.createdAt));
}

export async function getAllAnnouncements() {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(announcements).orderBy(asc(announcements.sortOrder), desc(announcements.updatedAt));
}

export async function createAnnouncement(announcement: InsertAnnouncement) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.insert(announcements).values(announcement);
}

export async function setAnnouncementActive(id: number, isActive: boolean) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(announcements).set({ isActive: isActive ? 1 : 0 }).where(eq(announcements.id, id));
}

export async function updateAnnouncement(id: number, data: Partial<InsertAnnouncement>) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(announcements).set(data).where(eq(announcements.id, id));
}

export async function deleteAnnouncement(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.delete(announcements).where(eq(announcements.id, id));
}

// Get user wallet
export async function getUserWallet(userId: number) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get wallet: database not available");
    return null;
  }

  const result = await db.select().from(wallets).where(eq(wallets.userId, userId)).limit(1);
  return result.length > 0 ? result[0] : null;
}

// Create or get user wallet
export async function getOrCreateWallet(userId: number) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot create wallet: database not available");
    return null;
  }

  let wallet = await getUserWallet(userId);
  if (!wallet) {
    await db.insert(wallets).values({
      userId,
      balance: '0',
      totalSpent: '0',
      totalTopUp: '0',
    });
    wallet = await getUserWallet(userId);
  }
  return wallet;
}

// Get user purchases
export async function getUserPurchases(userId: number) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get purchases: database not available");
    return [];
  }

  return await db
    .select({
      id: purchases.id,
      userId: purchases.userId,
      packageId: purchases.packageId,
      pinCode: purchases.pinCode,
      cardPassword: purchases.cardPassword,
      amount: purchases.amount,
      status: purchases.status,
      routerResponse: purchases.routerResponse,
      createdAt: purchases.createdAt,
      packageName: packages.name,
      packageCategory: packages.category,
      packageSize: packages.size,
      timeLimit: packages.timeLimit,
      dataLimit: packages.dataLimit,
    })
    .from(purchases)
    .innerJoin(packages, eq(purchases.packageId, packages.id))
    .where(eq(purchases.userId, userId))
    .orderBy(desc(purchases.createdAt));
}

// Get user transactions
export async function getUserTransactions(userId: number, limit: number = 50) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get transactions: database not available");
    return [];
  }

  return await db.select().from(transactions).where(eq(transactions.userId, userId)).limit(limit);
}

// Create purchase
export async function createPurchase(purchase: InsertPurchase) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot create purchase: database not available");
    return null;
  }

  const result = await db.insert(purchases).values(purchase);
  return result;
}

// Create transaction
export async function createTransaction(transaction: InsertTransaction) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot create transaction: database not available");
    return null;
  }

  return await db.insert(transactions).values(transaction);
}

// Update wallet balance
export async function updateWalletBalance(userId: number, newBalance: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot update wallet: database not available");
    return null;
  }

  return await db.update(wallets).set({ balance: newBalance }).where(eq(wallets.userId, userId));
}

export type AdminOverviewPeriod = "today" | "week" | "month" | "all";

export function getOverviewStart(period: AdminOverviewPeriod, now = new Date()): Date | undefined {
  if (period === "all") return undefined;
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  if (period === "week") start.setDate(start.getDate() - 6);
  if (period === "month") start.setDate(1);
  return start;
}

export function isDeferredCreditMethod(method?: string | null): boolean {
  if (!method) return false;
  const normalized = method.trim().toLowerCase();
  return (
    normalized.includes("آجل") ||
    normalized.includes("اجل") ||
    normalized.includes("بانتظار السداد")
  );
}

export function isPreviousDebtVoucher(voucher: {
  voucherNumber?: string | null;
  paymentMethod?: string | null;
}): boolean {
  if (voucher.voucherNumber?.startsWith("PREV-")) return true;
  const m = (voucher.paymentMethod || "").trim().toLowerCase();
  return m.includes("آجل سابق") || m.includes("اجل سابق") || m.includes("بدون محفظة");
}

const DEFERRED_VOUCHER_SUM_SQL = sum(
  sql`CASE WHEN ${customerVouchers.type} = 'deposit' AND (${customerVouchers.paymentMethod} LIKE '%آجل%' OR ${customerVouchers.paymentMethod} LIKE '%اجل%' OR ${customerVouchers.paymentMethod} LIKE '%بانتظار السداد%') THEN ${customerVouchers.amount} ELSE 0 END`
);

const RECEIPT_VOUCHER_SUM_SQL = sum(
  sql`CASE WHEN ${customerVouchers.type} = 'receipt' THEN ${customerVouchers.amount} ELSE 0 END`
);

const PREVIOUS_DEBT_VOUCHER_SUM_SQL = sum(
  sql`CASE WHEN ${customerVouchers.type} = 'deposit' AND (${customerVouchers.voucherNumber} LIKE 'PREV-%' OR ${customerVouchers.paymentMethod} LIKE '%آجل سابق%' OR ${customerVouchers.paymentMethod} LIKE '%اجل سابق%' OR ${customerVouchers.paymentMethod} LIKE '%بدون محفظة%') THEN ${customerVouchers.amount} ELSE 0 END`
);

export async function getCustomerDebtBreakdown(userId: number): Promise<{
  balanceOwed: number;
  previousDebtTotal: number;
  appDeferredTotal: number;
  totalReceipts: number;
}> {
  const db = await getDb();
  if (!db) {
    return { balanceOwed: 0, previousDebtTotal: 0, appDeferredTotal: 0, totalReceipts: 0 };
  }

  const [summary] = await db
    .select({
      deferredDeposits: DEFERRED_VOUCHER_SUM_SQL,
      previousDebt: PREVIOUS_DEBT_VOUCHER_SUM_SQL,
      totalReceipts: RECEIPT_VOUCHER_SUM_SQL,
    })
    .from(customerVouchers)
    .where(eq(customerVouchers.userId, userId));

  const totalDefDep = parseFloat(summary?.deferredDeposits?.toString() || "0");
  const previousDebtTotal = parseFloat(summary?.previousDebt?.toString() || "0");
  const appDeferredTotal = Math.max(0, totalDefDep - previousDebtTotal);
  const totalReceipts = parseFloat(summary?.totalReceipts?.toString() || "0");
  const balanceOwed = Math.max(0, totalDefDep - totalReceipts);

  return { balanceOwed, previousDebtTotal, appDeferredTotal, totalReceipts };
}

export async function getCustomerBalanceOwed(userId: number): Promise<number> {
  const breakdown = await getCustomerDebtBreakdown(userId);
  return breakdown.balanceOwed;
}

// Administrative overview from real application data; access is enforced in the router.
export async function getAdminOverview(period: AdminOverviewPeriod = "today") {
  const db = await getDb();
  if (!db) {
    return {
      totalPackages: 0,
      totalUsers: 0,
      totalOrders: 0,
      totalSales: "0",
      recentOrders: [],
      totalDeposits: "0",
      depositsCount: 0,
      totalDeferredOwed: "0",
      deferredCustomersCount: 0,
      circulatingBalance: "0",
      depositsByMethod: [] as Array<{ method: string; total: string; count: number }>,
      recentDeposits: [] as Array<{
        id: number;
        userId: number;
        amount: string;
        method: string;
        referenceNumber: string | null;
        senderName: string | null;
        createdAt: Date;
        reviewedAt: Date | null;
        userName: string | null;
        userPhone: string | null;
      }>,
    };
  }

  const periodStart = getOverviewStart(period);
  const purchaseFilter = periodStart ? gte(purchases.createdAt, periodStart) : undefined;

  // Cash treasury filter: only approved REAL cash/bank deposits & receipt settlements (strictly excludes unpaid deferred 'آجل')
  // Uses approval timestamp (reviewedAt) so previously submitted requests approved today count under today's cashbox!
  const notDeferredCond = sql`NOT (${topUpRequests.method} LIKE '%آجل%' OR ${topUpRequests.method} LIKE '%اجل%' OR ${topUpRequests.method} LIKE '%بانتظار السداد%')`;
  const effectiveDepositDateSql = sql`COALESCE(${topUpRequests.reviewedAt}, ${topUpRequests.createdAt})`;
  const depositFilter = periodStart
    ? and(eq(topUpRequests.status, "approved"), notDeferredCond, gte(effectiveDepositDateSql, periodStart))
    : and(eq(topUpRequests.status, "approved"), notDeferredCond);

  const [
    [packageCount],
    [userCount],
    [orderCount],
    [salesTotal],
    [depositTotal],
    [depositCount],
    [circulatingTotal],
    depositsByMethodRaw,
    recentOrders,
    recentDeposits,
    deferredByUserRows,
  ] = await Promise.all([
    db.select({ value: count() }).from(packages),
    db.select({ value: count() }).from(users),
    db.select({ value: count() }).from(purchases).where(purchaseFilter),
    db.select({ value: sum(purchases.amount) }).from(purchases).where(purchaseFilter),
    db.select({ value: sum(topUpRequests.amount) }).from(topUpRequests).where(depositFilter),
    db.select({ value: count() }).from(topUpRequests).where(depositFilter),
    db.select({ value: sum(wallets.balance) }).from(wallets),
    db
      .select({
        method: topUpRequests.method,
        total: sum(topUpRequests.amount),
        count: count(),
      })
      .from(topUpRequests)
      .where(depositFilter)
      .groupBy(topUpRequests.method),
    db
      .select({
        id: purchases.id,
        amount: purchases.amount,
        status: purchases.status,
        createdAt: purchases.createdAt,
        packageName: packages.name,
      })
      .from(purchases)
      .innerJoin(packages, eq(purchases.packageId, packages.id))
      .where(purchaseFilter)
      .orderBy(desc(purchases.createdAt))
      .limit(50),
    db
      .select({
        id: topUpRequests.id,
        userId: topUpRequests.userId,
        amount: topUpRequests.amount,
        method: topUpRequests.method,
        referenceNumber: topUpRequests.referenceNumber,
        senderName: topUpRequests.senderName,
        createdAt: topUpRequests.createdAt,
        reviewedAt: topUpRequests.reviewedAt,
        userName: users.name,
        userPhone: users.email,
      })
      .from(topUpRequests)
      .leftJoin(users, eq(topUpRequests.userId, users.id))
      .where(depositFilter)
      .orderBy(desc(effectiveDepositDateSql))
      .limit(1000),
    db
      .select({
        userId: customerVouchers.userId,
        deferredDeposits: DEFERRED_VOUCHER_SUM_SQL,
        totalReceipts: RECEIPT_VOUCHER_SUM_SQL,
      })
      .from(customerVouchers)
      .groupBy(customerVouchers.userId),
  ]);

  let totalDeferredOwedNum = 0;
  let deferredCustomersCount = 0;
  for (const row of deferredByUserRows) {
    const defDep = parseFloat(row.deferredDeposits?.toString() || "0");
    const rec = parseFloat(row.totalReceipts?.toString() || "0");
    const owed = Math.max(0, defDep - rec);
    if (owed > 0) {
      totalDeferredOwedNum += owed;
      deferredCustomersCount += 1;
    }
  }

  const depositsByMethod = depositsByMethodRaw.map((row) => ({
    method: row.method,
    total: row.total ?? "0",
    count: Number(row.count ?? 0),
  }));

  return {
    totalPackages: Number(packageCount?.value ?? 0),
    totalUsers: Number(userCount?.value ?? 0),
    totalOrders: Number(orderCount?.value ?? 0),
    totalSales: salesTotal?.value ?? "0",
    recentOrders,
    totalDeposits: depositTotal?.value ?? "0",
    depositsCount: Number(depositCount?.value ?? 0),
    totalDeferredOwed: totalDeferredOwedNum.toFixed(2),
    deferredCustomersCount,
    circulatingBalance: circulatingTotal?.value ?? "0",
    depositsByMethod,
    recentDeposits,
  };
}

// ==================== Router & UserManager Helpers ====================

export async function getDefaultRouter(): Promise<NetworkRouter | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const [res] = await db.select().from(networkRouters).where(eq(networkRouters.isDefault, true)).limit(1);
  if (res) return res;
  const [fallback] = await db.select().from(networkRouters).limit(1);
  return fallback;
}

export async function saveRouterSettings(input: {
  id?: number;
  name?: string;
  host: string;
  apiPort?: number;
  username: string;
  password?: string;
  customerPassword?: string;
  useTls?: boolean;
  mode?: "usermanager_v6" | "usermanager_v7" | "hotspot" | "web_api";
  customer?: string;
  loginUrl?: string;
}): Promise<NetworkRouter> {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  const port = input.apiPort || 8728;
  const mode = input.mode || "usermanager_v6";
  const customer = input.customer || "admin";
  const name = input.name || "خادم اليوزرمانجر الرئيسي";
  const loginUrl = input.loginUrl || "http://100.100.100.1";
  const customerPassword = input.customerPassword ?? "";

  if (input.id) {
    await db
      .update(networkRouters)
      .set({
        name,
        host: input.host,
        apiPort: port,
        username: input.username,
        password: input.password ?? "",
        customerPassword,
        useTls: input.useTls ?? false,
        mode,
        customer,
        loginUrl,
        updatedAt: new Date(),
      })
      .where(eq(networkRouters.id, input.id));

    const [updated] = await db.select().from(networkRouters).where(eq(networkRouters.id, input.id));
    return updated;
  } else {
    const existing = await getDefaultRouter();
    if (existing) {
      await db
        .update(networkRouters)
        .set({
          name,
          host: input.host,
          apiPort: port,
          username: input.username,
          password: input.password ?? "",
          customerPassword,
          useTls: input.useTls ?? false,
          mode,
          customer,
          loginUrl,
          updatedAt: new Date(),
        })
        .where(eq(networkRouters.id, existing.id));

      const [updated] = await db.select().from(networkRouters).where(eq(networkRouters.id, existing.id));
      return updated;
    }

    const result = await db.insert(networkRouters).values({
      name,
      host: input.host,
      apiPort: port,
      username: input.username,
      password: input.password ?? "",
      customerPassword,
      useTls: input.useTls ?? false,
      mode,
      customer,
      loginUrl,
      isDefault: true,
      status: "unknown",
    });

    const newId = Number(result[0].insertId);
    const [created] = await db.select().from(networkRouters).where(eq(networkRouters.id, newId));
    return created;
  }
}

export async function updateRouterStatus(
  id: number,
  data: {
    status: "online" | "offline" | "error" | "unknown";
    lastCheckedAt?: Date;
    lastError?: string | null;
    systemIdentity?: string;
    routerosVersion?: string;
    boardName?: string;
    uptime?: string;
  }
) {
  const db = await getDb();
  if (!db) return;
  await db.update(networkRouters).set(data).where(eq(networkRouters.id, id));
}

// ==========================================
// Notifications & Top-Up Requests Helpers
// ==========================================

export async function createNotification(input: InsertNotification) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.insert(notifications).values(input);
  return result;
}

export async function getAdminNotifications(limit: number = 40) {
  const db = await getDb();
  if (!db) return [];
  return await db
    .select()
    .from(notifications)
    .orderBy(desc(notifications.createdAt))
    .limit(limit);
}

export async function getUserNotifications(userId: number, limit: number = 20) {
  const db = await getDb();
  if (!db) return [];
  return await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(limit);
}

export async function markNotificationAsRead(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(notifications).set({ isRead: true }).where(eq(notifications.id, id));
}

export async function markAllNotificationsAsRead() {
  const db = await getDb();
  if (!db) return;
  await db.update(notifications).set({ isRead: true });
}

export async function markUserNotificationAsRead(id: number, userId: number) {
  const db = await getDb();
  if (!db) return;
  await db
    .update(notifications)
    .set({ isRead: true })
    .where(and(eq(notifications.id, id), eq(notifications.userId, userId)));
}

export async function markAllUserNotificationsAsRead(userId: number) {
  const db = await getDb();
  if (!db) return;
  await db
    .update(notifications)
    .set({ isRead: true })
    .where(eq(notifications.userId, userId));
}

export async function sendPackageOfferBroadcast(input: {
  adminId: number;
  packageId: number;
  title: string;
  body: string;
}) {
  const { broadcastPushToAllUsers } = await import("./pushService");
  const pushResult = await broadcastPushToAllUsers(
    {
      title: input.title,
      body: input.body,
      url: "/",
      tag: `offer-pkg-${input.packageId}-${Date.now()}`,
      data: { type: "package_offer", packageId: input.packageId },
    },
    true
  );
  await recordBroadcastCampaign({
    adminId: input.adminId,
    title: input.title,
    body: input.body,
    url: "/",
    deliveredPushCount: pushResult.deliveredCount,
    totalDevices: pushResult.totalDevices,
  });
  return {
    deliveredPushCount: pushResult.deliveredCount,
    totalDevices: pushResult.totalDevices,
  };
}

export async function createTopUpRequest(input: InsertTopUpRequest) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.insert(topUpRequests).values(input);
  return result;
}

export async function getTopUpRequests(status?: "pending" | "approved" | "rejected") {
  const db = await getDb();
  if (!db) return [];
  const query = db
    .select({
      id: topUpRequests.id,
      userId: topUpRequests.userId,
      amount: topUpRequests.amount,
      method: topUpRequests.method,
      referenceNumber: topUpRequests.referenceNumber,
      senderName: topUpRequests.senderName,
      notes: topUpRequests.notes,
      status: topUpRequests.status,
      adminNotes: topUpRequests.adminNotes,
      reviewedAt: topUpRequests.reviewedAt,
      createdAt: topUpRequests.createdAt,
      userName: users.name,
      userEmail: users.email,
    })
    .from(topUpRequests)
    .innerJoin(users, eq(topUpRequests.userId, users.id))
    .orderBy(desc(topUpRequests.createdAt));

  if (status) {
    return await query.where(eq(topUpRequests.status, status));
  }
  return await query;
}

export async function getUserTopUpRequests(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return await db
    .select()
    .from(topUpRequests)
    .where(eq(topUpRequests.userId, userId))
    .orderBy(desc(topUpRequests.createdAt));
}

/**
 * Calculate start of day in Yemen time (Asia/Aden, UTC+3)
 */
export function getYemenStartOfDay(date = new Date()): Date {
  const yemenOffsetMs = 3 * 60 * 60 * 1000;
  const yemenNow = new Date(date.getTime() + yemenOffsetMs);
  const yemenMidnight = new Date(
    Date.UTC(yemenNow.getUTCFullYear(), yemenNow.getUTCMonth(), yemenNow.getUTCDate(), 0, 0, 0, 0)
  );
  return new Date(yemenMidnight.getTime() - yemenOffsetMs);
}

export async function getTodayUserTopUpCount(userId: number, date = new Date()): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  const startOfDay = getYemenStartOfDay(date);
  const rows = await db
    .select({ id: topUpRequests.id })
    .from(topUpRequests)
    .where(
      and(
        eq(topUpRequests.userId, userId),
        gte(topUpRequests.createdAt, startOfDay)
      )
    );
  return rows.length;
}

export async function approveTopUpRequest(
  requestId: number,
  adminId: number,
  adminNotes?: string
) {
  const db = await getDb();
  if (!db) throw new Error("قاعدة البيانات غير متاحة");

  const [request] = await db
    .select()
    .from(topUpRequests)
    .where(eq(topUpRequests.id, requestId))
    .limit(1);

  if (!request) throw new Error("طلب الشحن غير موجود");
  if (request.status !== "pending") throw new Error("تمت معالجة هذا الطلب مسبقاً");

  const amountNum = parseFloat(request.amount);
  const wallet = await getOrCreateWallet(request.userId);
  if (!wallet) throw new Error("تعذر جلب محفظة العميل");

  const currentBalance = parseFloat(wallet.balance);
  const newBalance = (currentBalance + amountNum).toFixed(2);
  const newTotalTopUp = (parseFloat(wallet.totalTopUp) + amountNum).toFixed(2);

  // Update wallet
  await updateWalletBalance(request.userId, newBalance);

  // Create transaction record
  await createTransaction({
    userId: request.userId,
    type: "topup",
    amount: request.amount,
    description: `شحن محفظة عبر ${request.method} (طلب رقم #${requestId})`,
    balanceBefore: wallet.balance,
    balanceAfter: newBalance,
  });

  // Mark request as approved
  await db
    .update(topUpRequests)
    .set({
      status: "approved",
      adminNotes: adminNotes || null,
      reviewedAt: new Date(),
      reviewedByAdminId: adminId,
    })
    .where(eq(topUpRequests.id, requestId));

  // Notify client
  await createNotification({
    userId: request.userId,
    type: "topup_request",
    title: "✅ تم شحن رصيد محفظتك",
    content: `تمت الموافقة على طلب الشحن وإضافة مبلغ ${amountNum} ر.ي إلى محفظتك بنجاح! رصيدك الحالي: ${newBalance} ر.ي`,
    data: JSON.stringify({ requestId, amount: amountNum, newBalance }),
  });

  // Send push notification to user's phone lockscreen
  try {
    const { notifyUserPush } = await import("./pushService");
    notifyUserPush(request.userId, {
      title: "✅ تم شحن رصيد محفظتك",
      body: `تمت الموافقة على طلب الشحن وإضافة مبلغ ${amountNum.toLocaleString("ar-YE")} ر.ي إلى محفظتك بنجاح! رصيدك الحالي: ${newBalance} ر.ي`,
      url: "/wallet",
      tag: `topup-approved-${requestId}`,
      data: { requestId, amount: amountNum, newBalance, status: "approved" },
    }).catch((err) => console.warn("[Push] Error notifying user on top-up approval:", err));
  } catch (e) {
    console.warn("[Push] Could not send user push on approval:", e);
  }

  return { success: true, newBalance };
}

export async function rejectTopUpRequest(
  requestId: number,
  adminId: number,
  reason: string
) {
  const db = await getDb();
  if (!db) throw new Error("قاعدة البيانات غير متاحة");

  const [request] = await db
    .select()
    .from(topUpRequests)
    .where(eq(topUpRequests.id, requestId))
    .limit(1);

  if (!request) throw new Error("طلب الشحن غير موجود");
  if (request.status !== "pending") throw new Error("تمت معالجة هذا الطلب مسبقاً");

  await db
    .update(topUpRequests)
    .set({
      status: "rejected",
      adminNotes: reason,
      reviewedAt: new Date(),
      reviewedByAdminId: adminId,
    })
    .where(eq(topUpRequests.id, requestId));

  // Notify client with admin contact number and WhatsApp metadata
  const adminPhone = "777600474";
  const adminWhatsApp = "967777600474";

  await createNotification({
    userId: request.userId,
    type: "topup_request",
    title: "❌ اعتذار بخصوص طلب شحن المحفظة",
    content: `تعذر قبول طلب الشحن بمبلغ ${request.amount} ر.ي. السبب: ${reason} — يمكنك التواصل مع الإدارة عبر الواتساب (${adminPhone}) لمراجعة وتأكيد طلبك.`,
    data: JSON.stringify({
      requestId,
      reason,
      amount: request.amount,
      adminPhone,
      adminWhatsApp,
      status: "rejected",
    }),
  });

  // Send push notification to user's phone lockscreen
  try {
    const { notifyUserPush } = await import("./pushService");
    notifyUserPush(request.userId, {
      title: "❌ تنبيه بخصوص طلب شحن المحفظة",
      body: `تعذر قبول طلب الشحن بمبلغ ${request.amount} ر.ي. السبب: ${reason}`,
      url: "/wallet",
      tag: `topup-rejected-${requestId}`,
      data: { requestId, reason, status: "rejected" },
    }).catch((err) => console.warn("[Push] Error notifying user on top-up rejection:", err));
  } catch (e) {
    console.warn("[Push] Could not send user push on rejection:", e);
  }

  return { success: true };
}

// ==========================================
// Customer / User Management for Admin
// ==========================================

export async function getAllUsersForAdmin() {
  const db = await getDb();
  if (!db) return [];

  // Run 5 batched aggregate queries in parallel instead of 4×N sequential queries (30x+ faster!)
  const [allUsers, allWallets, purchaseCounts, voucherSummaries, referralCounts] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        status: users.status,
        createdAt: users.createdAt,
        lastSignedIn: users.lastSignedIn,
      })
      .from(users)
      .orderBy(desc(users.createdAt)),
    db.select().from(wallets),
    db
      .select({
        userId: purchases.userId,
        count: count(),
      })
      .from(purchases)
      .groupBy(purchases.userId),
    db
      .select({
        userId: customerVouchers.userId,
        totalDeposits: sum(sql`CASE WHEN ${customerVouchers.type} = 'deposit' THEN ${customerVouchers.amount} ELSE 0 END`),
        deferredDeposits: DEFERRED_VOUCHER_SUM_SQL,
        totalReceipts: RECEIPT_VOUCHER_SUM_SQL,
        vouchersCount: count(),
      })
      .from(customerVouchers)
      .groupBy(customerVouchers.userId),
    db
      .select({
        referrerUserId: userReferrals.referrerUserId,
        count: count(),
      })
      .from(userReferrals)
      .groupBy(userReferrals.referrerUserId)
      .catch(() => [] as Array<{ referrerUserId: number; count: number }>),
  ]);

  const walletMap = new Map(allWallets.map((w) => [w.userId, w]));
  const purchaseMap = new Map(purchaseCounts.map((p) => [p.userId, Number(p.count || 0)]));
  const voucherMap = new Map(voucherSummaries.map((v) => [v.userId, v]));
  const referralMap = new Map(referralCounts.map((r) => [r.referrerUserId, Number(r.count || 0)]));

  return allUsers.map((u) => {
    const w = walletMap.get(u.id);
    const voucherSummary = voucherMap.get(u.id);
    const totalDep = parseFloat(voucherSummary?.totalDeposits?.toString() || "0");
    const deferredDep = parseFloat((voucherSummary as any)?.deferredDeposits?.toString() || "0");
    const totalRec = parseFloat(voucherSummary?.totalReceipts?.toString() || "0");
    const balanceOwed = Math.max(0, deferredDep - totalRec);

    return {
      ...u,
      balance: w?.balance || "0.00",
      totalSpent: w?.totalSpent || "0.00",
      totalPurchases: purchaseMap.get(u.id) || 0,
      totalDeposited: totalDep.toFixed(2),
      totalReceipted: totalRec.toFixed(2),
      balanceOwed: balanceOwed.toFixed(2),
      hasVouchers: Number(voucherSummary?.vouchersCount || 0) > 0,
      referralsCount: referralMap.get(u.id) || 0,
    };
  });
}

export async function deleteUserFromAdmin(userId: number, adminId: number) {
  const db = await getDb();
  if (!db) throw new Error("قاعدة البيانات غير متاحة");

  const [target] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!target) throw new Error("المستخدم غير موجود");

  // Protect admin accounts from deletion
  if (target.role === "admin" || target.email === "nabel7720079495@gmail.com") {
    throw new Error("لا يمكن حذف حساب المدير الرئيسي لأسباب أمنية.");
  }

  // Delete associated user data
  await db.delete(purchases).where(eq(purchases.userId, userId));
  await db.delete(transactions).where(eq(transactions.userId, userId));
  await db.delete(wallets).where(eq(wallets.userId, userId));
  await db.delete(topUpRequests).where(eq(topUpRequests.userId, userId));
  await db.delete(notifications).where(eq(notifications.userId, userId));
  await db.delete(customerVouchers).where(eq(customerVouchers.userId, userId));
  await db.delete(pushSubscriptions).where(eq(pushSubscriptions.userId, userId));
  await db.delete(userReferrals).where(or(eq(userReferrals.referrerUserId, userId), eq(userReferrals.referredUserId, userId)));
  await db.delete(users).where(eq(users.id, userId));

  // Log notification to admin
  await createNotification({
    type: "system",
    title: "🗑️ تم إزالة حساب عميل",
    content: `قام المدير بإزالة حساب العميل (${target.name || target.email || userId}) نهائياً من النظام.`,
    data: JSON.stringify({ deletedUserId: userId, name: target.name }),
  });

  return {
    success: true,
    message: `تمت إزالة حساب العميل (${target.name || target.email || "المحدد"}) نهائياً بنجاح.`,
  };
}

export async function toggleUserBlockStatus(
  userId: number,
  newStatus: "active" | "blocked",
  adminId: number
) {
  const db = await getDb();
  if (!db) throw new Error("قاعدة البيانات غير متاحة");

  const [target] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!target) throw new Error("المستخدم غير موجود");

  if (target.role === "admin" || target.email === "nabel7720079495@gmail.com") {
    throw new Error("لا يمكن حظر حساب المدير الرئيسي.");
  }

  await db.update(users).set({ status: newStatus }).where(eq(users.id, userId));

  // Log notification
  await createNotification({
    type: "system",
    title: newStatus === "blocked" ? "🚫 تم حظر حساب عميل" : "✅ تم فك الحظر عن عميل",
    content:
      newStatus === "blocked"
        ? `قام المدير بحظر حساب العميل (${target.name || target.email || userId}) ومنعه من الدخول للمتجر.`
        : `قام المدير بإلغاء الحظر عن حساب العميل (${target.name || target.email || userId}).`,
    data: JSON.stringify({ targetUserId: userId, newStatus }),
  });

  return {
    success: true,
    status: newStatus,
    message:
      newStatus === "blocked"
        ? `تم حظر العميل (${target.name || "المحدد"}) بنجاح ومنعه من تسجيل الدخول.`
        : `تم إلغاء الحظر عن العميل (${target.name || "المحدد"}) بنجاح.`,
  };
}

// ==========================================
// Payment Methods / Bank Accounts
// ==========================================

export async function getAllActivePaymentMethods(): Promise<PaymentMethod[]> {
  const db = await getDb();
  if (!db) return [];

  return await db
    .select()
    .from(paymentMethods)
    .where(eq(paymentMethods.isActive, true))
    .orderBy(asc(paymentMethods.sortOrder), asc(paymentMethods.id));
}

export async function getAllPaymentMethodsForAdmin(): Promise<PaymentMethod[]> {
  const db = await getDb();
  if (!db) return [];

  return await db
    .select()
    .from(paymentMethods)
    .orderBy(asc(paymentMethods.sortOrder), asc(paymentMethods.id));
}

export async function createPaymentMethod(data: {
  name: string;
  type?: "bank" | "transfer" | "wallet" | "cash" | "other";
  accountNumber: string;
  accountHolder?: string;
  instructions?: string;
  icon?: string;
  isActive?: boolean;
  sortOrder?: number;
}): Promise<PaymentMethod> {
  const db = await getDb();
  if (!db) throw new Error("قاعدة البيانات غير متاحة");

  const [res] = await db.insert(paymentMethods).values({
    name: data.name,
    type: data.type || "bank",
    accountNumber: data.accountNumber,
    accountHolder: data.accountHolder || "",
    instructions: data.instructions || "",
    icon: data.icon || "🏦",
    isActive: data.isActive !== undefined ? data.isActive : true,
    sortOrder: data.sortOrder || 0,
  });

  const [created] = await db
    .select()
    .from(paymentMethods)
    .where(eq(paymentMethods.id, res.insertId))
    .limit(1);

  return created;
}

export async function updatePaymentMethod(
  id: number,
  data: Partial<{
    name: string;
    type: "bank" | "transfer" | "wallet" | "cash" | "other";
    accountNumber: string;
    accountHolder: string;
    instructions: string;
    icon: string;
    isActive: boolean;
    sortOrder: number;
  }>
) {
  const db = await getDb();
  if (!db) throw new Error("قاعدة البيانات غير متاحة");

  await db
    .update(paymentMethods)
    .set({
      ...data,
      updatedAt: new Date(),
    })
    .where(eq(paymentMethods.id, id));

  const [updated] = await db
    .select()
    .from(paymentMethods)
    .where(eq(paymentMethods.id, id))
    .limit(1);

  return updated;
}

export async function deletePaymentMethod(id: number) {
  const db = await getDb();
  if (!db) throw new Error("قاعدة البيانات غير متاحة");

  await db.delete(paymentMethods).where(eq(paymentMethods.id, id));
  return { success: true };
}

// ==========================================
// Customer Financial Vouchers & Accounting
// ==========================================

export async function createCustomerDirectDeposit(input: {
  userId: number;
  amount: number;
  paymentMethod?: string;
  notes?: string;
  adminId: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("قاعدة البيانات غير متاحة");

  const [user] = await db.select().from(users).where(eq(users.id, input.userId)).limit(1);
  if (!user) throw new Error("العميل غير موجود");

  const amountNum = input.amount;
  if (isNaN(amountNum) || amountNum <= 0) {
    throw new Error("يرجى إدخال مبلغ إيداع صحيح أكبر من صفر");
  }

  const wallet = await getOrCreateWallet(input.userId);
  if (!wallet) throw new Error("تعذر الوصول إلى محفظة العميل");

  const currentBalance = parseFloat(wallet.balance);
  const newBalance = (currentBalance + amountNum).toFixed(2);

  const voucherNumber = `DEP-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 900 + 100)}`;
  const method = input.paymentMethod || "نقداً / إيداع مباشر";

  // 1. Insert into customerVouchers
  await db.insert(customerVouchers).values({
    voucherNumber,
    userId: input.userId,
    type: "deposit",
    amount: amountNum.toFixed(2),
    paymentMethod: method,
    notes: input.notes || "إيداع رصيد مباشر من الإدارة",
    createdByAdminId: input.adminId,
  });

  // 2. Update wallet balance
  await updateWalletBalance(input.userId, newBalance);

  // 3. Record transaction
  await createTransaction({
    userId: input.userId,
    type: "topup",
    amount: amountNum.toFixed(2),
    description: `إيداع رصيد مباشر من الإدارة (${voucherNumber})${input.notes ? ` - ${input.notes}` : ""}`,
    balanceBefore: wallet.balance,
    balanceAfter: newBalance,
  });

  // 4. Record in Cash Treasury ONLY if payment was actually received (cash/bank).
  //    Deferred credit ('آجل / بانتظار السداد') stays OUT of Cash Treasury until settled via Receipt Voucher!
  const isDeferred = isDeferredCreditMethod(method);
  if (!isDeferred) {
    await db.insert(topUpRequests).values({
      userId: input.userId,
      amount: amountNum.toFixed(2),
      method,
      senderName: "إيداع مباشر (الإدارة)",
      notes: input.notes || "إيداع مباشر من لوحة التحكم",
      status: "approved",
      adminNotes: `سند إيداع رقم ${voucherNumber}`,
      reviewedAt: new Date(),
      reviewedByAdminId: input.adminId,
    });
  }

  // 5. Notify customer
  await createNotification({
    userId: input.userId,
    type: "topup_request",
    title: "💰 تم إيداع رصيد في محفظتك",
    content: `تم إيداع مبلغ ${amountNum.toLocaleString("ar-YE")} ر.ي في محفظتك بنجاح بواسطة الإدارة (سند رقم: ${voucherNumber}).`,
    data: JSON.stringify({ voucherNumber, amount: amountNum, type: "deposit" }),
  });

  // Send push notification to user's phone lockscreen
  try {
    const { notifyUserPush } = await import("./pushService");
    notifyUserPush(input.userId, {
      title: "💰 تم إيداع رصيد في محفظتك",
      body: `تم إيداع مبلغ ${amountNum.toLocaleString("ar-YE")} ر.ي في محفظتك بنجاح من الإدارة. رصيدك الحالي: ${newBalance} ر.ي`,
      url: "/wallet",
      tag: `deposit-${voucherNumber}`,
      data: { voucherNumber, amount: amountNum, newBalance },
    }).catch((err) => console.warn("[Push] Error notifying user on deposit:", err));
  } catch (e) {
    console.warn("[Push] Could not send user push on deposit:", e);
  }

  return {
    success: true,
    voucherNumber,
    newBalance,
    amount: amountNum,
    userName: user.name,
    userPhone: user.email,
  };
}

/**
 * Manual free gift deposit by admin.
 * Strictly adds balance to the customer's wallet ONLY:
 * - Does NOT insert into top_up_requests (Treasury / Cashbox totals remain 100% untouched).
 * - Does NOT insert into customer_vouchers (Customer debt / balanceOwed remains 100% untouched).
 */
export async function createCustomerFreeGiftDeposit(input: {
  userId: number;
  amount: number;
  notes?: string;
  adminId: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("قاعدة البيانات غير متاحة");

  const [user] = await db.select().from(users).where(eq(users.id, input.userId)).limit(1);
  if (!user) throw new Error("العميل غير موجود");

  const amountNum = input.amount;
  if (isNaN(amountNum) || amountNum <= 0) {
    throw new Error("يرجى إدخال مبلغ هدية صحيح أكبر من صفر");
  }

  const wallet = await getOrCreateWallet(input.userId);
  if (!wallet) throw new Error("تعذر الوصول إلى محفظة العميل");

  const currentBalance = parseFloat(wallet.balance);
  const newBalance = (currentBalance + amountNum).toFixed(2);
  const giftRef = `GIFT-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 900 + 100)}`;

  // 1. Update customer wallet balance ONLY (zero effect on treasury or customer debt)
  await updateWalletBalance(input.userId, newBalance);

  // 2. Record wallet transaction for customer clarity
  await createTransaction({
    userId: input.userId,
    type: "admin_adjustment",
    amount: amountNum.toFixed(2),
    description: `🎁 هدية رصيد مجاني من الإدارة (${giftRef})${input.notes ? ` - ${input.notes}` : ""}`,
    balanceBefore: wallet.balance,
    balanceAfter: newBalance,
  });

  // 3. Record immutable admin audit trail (no financial/treasury impact)
  try {
    await db.insert(adminAuditLogs).values({
      adminUserId: input.adminId,
      action: "free_gift_deposit",
      targetType: "user_wallet",
      targetId: input.userId,
      details: JSON.stringify({
        giftRef,
        userId: input.userId,
        userName: user.name,
        amount: amountNum,
        balanceBefore: wallet.balance,
        balanceAfter: newBalance,
        notes: input.notes || "هدية مجانية يدوية من الإدارة",
      }),
    });
  } catch (e) {
    console.warn("[GiftDeposit] Could not write audit log:", e);
  }

  // 4. Notify customer (in-app notification)
  await createNotification({
    userId: input.userId,
    type: "system",
    title: "🎁 مبروك! تم إضافة هدية رصيد مجاني لمحفظتك",
    content: `قدّمت لك إدارة الشامل رصيداً مجانياً (هدية) بمبلغ ${amountNum.toLocaleString("ar-YE")} ر.ي في محفظتك! رصيدك الحالي: ${parseFloat(newBalance).toLocaleString("ar-YE")} ر.ي.${input.notes ? ` (${input.notes})` : ""}`,
    data: JSON.stringify({ giftRef, amount: amountNum, newBalance, type: "free_gift" }),
  });

  // 5. Send push notification to customer's phone lockscreen
  try {
    const { notifyUserPush } = await import("./pushService");
    notifyUserPush(input.userId, {
      title: "🎁 مبروك! هدية رصيد مجاني من الشامل",
      body: `تم إضافة ${amountNum.toLocaleString("ar-YE")} ر.ي كهدية مجانية إلى محفظتك! رصيدك الحالي: ${parseFloat(newBalance).toLocaleString("ar-YE")} ر.ي`,
      url: "/",
      tag: `gift-${giftRef}`,
      data: { giftRef, amount: amountNum, newBalance, type: "free_gift" },
    }).catch((err) => console.warn("[Push] Error notifying user on free gift:", err));
  } catch (e) {
    console.warn("[Push] Could not send user push on free gift:", e);
  }

  return {
    success: true,
    giftRef,
    newBalance,
    amount: amountNum,
    userName: user.name,
    userPhone: user.email,
  };
}

export async function createCustomerReceiptVoucher(input: {
  userId: number;
  amount: number;
  paymentMethod?: string;
  referenceNumber?: string;
  notes?: string;
  adminId: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("قاعدة البيانات غير متاحة");

  const [user] = await db.select().from(users).where(eq(users.id, input.userId)).limit(1);
  if (!user) throw new Error("العميل غير موجود");

  const amountNum = input.amount;
  if (isNaN(amountNum) || amountNum <= 0) {
    throw new Error("يرجى إدخال مبلغ سداد صحيح أكبر من صفر");
  }

  const voucherNumber = `REC-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 900 + 100)}`;
  const method = input.paymentMethod || "نقداً / سداد مباشر";

  // 1. Insert into customerVouchers
  await db.insert(customerVouchers).values({
    voucherNumber,
    userId: input.userId,
    type: "receipt",
    amount: amountNum.toFixed(2),
    paymentMethod: method,
    referenceNumber: input.referenceNumber || null,
    notes: input.notes || "سند قبض / سداد حساب",
    createdByAdminId: input.adminId,
  });

  // 1b. Now that cash/bank payment is actually collected, enter it into the Cash Treasury!
  await db.insert(topUpRequests).values({
    userId: input.userId,
    amount: amountNum.toFixed(2),
    method,
    referenceNumber: input.referenceNumber || null,
    senderName: `سند قبض / سداد آجل (${user.name || "عميل"})`,
    notes: input.notes || `سداد حساب آجل - سند قبض رقم ${voucherNumber}`,
    status: "approved",
    adminNotes: `سند قبض رقم ${voucherNumber}`,
    reviewedAt: new Date(),
    reviewedByAdminId: input.adminId,
  });

  // 2. Notify customer
  await createNotification({
    userId: input.userId,
    type: "system",
    title: "🧾 سند قبض رسمي (إثبات سداد)",
    content: `تم استلام سدادكم بمبلغ ${amountNum.toLocaleString("ar-YE")} ر.ي بنجاح بموجب سند قبض رقم (${voucherNumber}). شكراً لكم.`,
    data: JSON.stringify({ voucherNumber, amount: amountNum, type: "receipt" }),
  });

  // Send push notification to user's phone lockscreen
  try {
    const { notifyUserPush } = await import("./pushService");
    notifyUserPush(input.userId, {
      title: "🧾 سند قبض رسمي (إثبات سداد)",
      body: `تم استلام سدادكم بمبلغ ${amountNum.toLocaleString("ar-YE")} ر.ي بنجاح بموجب سند قبض رقم (${voucherNumber}). شكراً لكم.`,
      url: "/wallet",
      tag: `receipt-${voucherNumber}`,
      data: { voucherNumber, amount: amountNum, type: "receipt" },
    }).catch((err) => console.warn("[Push] Error notifying user on receipt voucher:", err));
  } catch (e) {
    console.warn("[Push] Could not send user push on receipt voucher:", e);
  }

  // Calculate new balance owed after this receipt (deferred deposits minus receipts)
  const remainingOwed = await getCustomerBalanceOwed(input.userId);

  return {
    success: true,
    voucherNumber,
    amount: amountNum,
    remainingOwed,
    isFullyPaid: remainingOwed === 0,
    userName: user.name,
    userPhone: user.email,
  };
}

/**
 * Record a previous/opening deferred debt onto the customer's account ONLY:
 * - Does NOT add to wallet.balance (customer cannot buy cards with old debt)
 * - Does NOT insert into top_up_requests (Cash Treasury stays untouched until receipt settlement)
 * - Sums directly into balanceOwed alongside any in-app deferred credit
 */
export async function createCustomerPreviousDebt(input: {
  userId: number;
  amount: number;
  notes?: string;
  notifyCustomer?: boolean;
  adminId: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("قاعدة البيانات غير متاحة");

  const [user] = await db.select().from(users).where(eq(users.id, input.userId)).limit(1);
  if (!user) throw new Error("العميل غير موجود");

  const amountNum = input.amount;
  if (isNaN(amountNum) || amountNum <= 0) {
    throw new Error("يرجى إدخال مبلغ حساب آجل صحيح أكبر من صفر");
  }

  const voucherNumber = `PREV-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 900 + 100)}`;
  const method = "حساب آجل سابق (بدون محفظة)";
  const noteText = input.notes?.trim() || "رصيد آجل سابق (قبل التطبيق)";

  await db.insert(customerVouchers).values({
    voucherNumber,
    userId: input.userId,
    type: "deposit",
    amount: amountNum.toFixed(2),
    paymentMethod: method,
    notes: noteText,
    createdByAdminId: input.adminId,
  });

  const newBalanceOwed = await getCustomerBalanceOwed(input.userId);

  try {
    await db.insert(adminAuditLogs).values({
      adminUserId: input.adminId,
      action: "add_previous_debt",
      targetType: "customer_debt",
      targetId: input.userId,
      details: JSON.stringify({
        voucherNumber,
        userId: input.userId,
        userName: user.name,
        amount: amountNum,
        newBalanceOwed,
        notes: noteText,
      }),
    });
  } catch (e) {
    console.warn("[PreviousDebt] Could not write audit log:", e);
  }

  let deliveredPush = 0;
  if (input.notifyCustomer !== false) {
    const title = "📋 تقييد حساب آجل سابق على حسابك";
    const body = `تمت إضافة رصيد آجل سابق بمبلغ ${amountNum.toLocaleString("ar-YE")} ر.ي. إجمالي المبلغ المستحق للسداد الآن: ${newBalanceOwed.toLocaleString("ar-YE")} ر.ي.`;

    await createNotification({
      userId: input.userId,
      type: "system",
      title,
      content: `${body}${input.notes ? ` (${input.notes})` : ""}`,
      data: JSON.stringify({ voucherNumber, amount: amountNum, newBalanceOwed, type: "previous_debt" }),
    });

    try {
      const { notifyUserPush } = await import("./pushService");
      deliveredPush = await notifyUserPush(input.userId, {
        title,
        body,
        url: "/",
        tag: `prev-debt-${voucherNumber}`,
        data: { voucherNumber, amount: amountNum, newBalanceOwed, type: "previous_debt" },
      });
    } catch (e) {
      console.warn("[Push] Could not notify user on previous debt:", e);
    }
  }

  return {
    success: true,
    voucherNumber,
    amount: amountNum,
    newBalanceOwed,
    deliveredPush,
    userName: user.name,
    userPhone: user.email,
  };
}

/**
 * Send an individualized payment reminder notification (in-app + Web Push)
 * to a customer who has an unpaid deferred balance.
 */
export async function sendDebtReminderToCustomer(input: {
  userId: number;
  adminId: number;
  isAutomatic?: boolean;
}) {
  const db = await getDb();
  if (!db) throw new Error("قاعدة البيانات غير متاحة");

  const [user] = await db.select().from(users).where(eq(users.id, input.userId)).limit(1);
  if (!user) throw new Error("العميل غير موجود");

  const amountOwed = await getCustomerBalanceOwed(input.userId);
  if (amountOwed <= 0) {
    if (input.isAutomatic) {
      return { success: false, skipped: true, amountOwed: 0, deliveredPush: 0, userName: user.name, userPhone: user.email };
    }
    throw new Error("حساب العميل خالص حالياً (0 ر.ي) ولا يوجد عليه أي مبلغ مستحق للسداد.");
  }

  const firstName = (user.name || "عميلنا العزيز").trim();
  const formattedOwed = amountOwed.toLocaleString("ar-YE");
  const title = "⏳ تذكير لطيف بالسداد - شبكة الشامل نت";
  const body = `عزيزي ${firstName}، نذكّرك بأن إجمالي المبلغ المستحق للسداد (الآجل) على حسابك هو ${formattedOwed} ر.ي. يرجى السداد عند التيسير، وشكراً لتعاملك معنا 🌹`;

  await createNotification({
    userId: input.userId,
    type: "system",
    title,
    content: body,
    data: JSON.stringify({ amountOwed, type: "debt_reminder", isAutomatic: Boolean(input.isAutomatic) }),
  });

  let deliveredPush = 0;
  try {
    const { notifyUserPush } = await import("./pushService");
    deliveredPush = await notifyUserPush(input.userId, {
      title,
      body,
      url: "/",
      tag: `debt-reminder-${input.userId}-${new Date().toISOString().slice(0, 10)}`,
      data: { amountOwed, type: "debt_reminder" },
    });
  } catch (e) {
    console.warn("[Push] Could not send debt reminder push:", e);
  }

  if (!input.isAutomatic) {
    try {
      await db.insert(adminAuditLogs).values({
        adminUserId: input.adminId,
        action: "send_debt_reminder",
        targetType: "customer_debt",
        targetId: input.userId,
        details: JSON.stringify({ userId: input.userId, userName: user.name, amountOwed, deliveredPush }),
      });
    } catch (e) {
      console.warn("[DebtReminder] Audit log warning:", e);
    }
  }

  return {
    success: true,
    skipped: false,
    amountOwed,
    deliveredPush,
    userName: user.name,
    userPhone: user.email,
  };
}

/**
 * Send individualized payment reminders to ALL active customers who owe money (> 0).
 */
export async function sendBulkDebtReminders(input: {
  adminId: number;
  isAutomatic?: boolean;
}) {
  const allUsers = await getAllUsersForAdmin();
  const debtors = allUsers.filter(
    (u) => u.role !== "admin" && u.status !== "blocked" && Number(u.balanceOwed || 0) > 0
  );

  let notifiedCount = 0;
  let deliveredPushCount = 0;
  let totalOwedAmount = 0;

  for (const debtor of debtors) {
    const res = await sendDebtReminderToCustomer({
      userId: debtor.id,
      adminId: input.adminId,
      isAutomatic: input.isAutomatic,
    });
    if (res.success && !res.skipped) {
      notifiedCount += 1;
      deliveredPushCount += res.deliveredPush;
      totalOwedAmount += res.amountOwed;
    }
  }

  return {
    totalDebtors: debtors.length,
    notifiedCount,
    deliveredPushCount,
    totalOwedAmount,
  };
}

export async function getCustomerFinancialStatement(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("قاعدة البيانات غير متاحة");

  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) throw new Error("العميل غير موجود");

  const wallet = await getOrCreateWallet(userId);

  const vouchers = await db
    .select()
    .from(customerVouchers)
    .where(eq(customerVouchers.userId, userId))
    .orderBy(desc(customerVouchers.createdAt));

  let totalDeposits = 0;
  let totalPreviousDebt = 0;
  let totalAppDeferred = 0;
  let totalDeferredDeposits = 0;
  let totalImmediatePaid = 0;
  let totalReceiptVouchers = 0;

  for (const v of vouchers) {
    const val = parseFloat(v.amount);
    if (v.type === "deposit") {
      totalDeposits += val;
      if (isPreviousDebtVoucher(v)) {
        totalPreviousDebt += val;
        totalDeferredDeposits += val;
      } else if (isDeferredCreditMethod(v.paymentMethod)) {
        totalAppDeferred += val;
        totalDeferredDeposits += val;
      } else {
        totalImmediatePaid += val;
      }
    } else if (v.type === "receipt") {
      totalReceiptVouchers += val;
    }
  }

  const totalPaid = totalImmediatePaid + totalReceiptVouchers;
  const totalAppDeposits = Math.max(0, totalDeposits - totalPreviousDebt);
  const balanceOwed = Math.max(0, totalDeferredDeposits - totalReceiptVouchers);

  return {
    user: {
      id: user.id,
      name: user.name,
      phone: user.email,
      createdAt: user.createdAt,
    },
    walletBalance: wallet?.balance || "0.00",
    totalDeposits: totalDeposits.toFixed(2),
    totalAppDeposits: totalAppDeposits.toFixed(2),
    totalPreviousDebt: totalPreviousDebt.toFixed(2),
    totalAppDeferred: totalAppDeferred.toFixed(2),
    totalReceipts: totalPaid.toFixed(2),
    balanceOwed: balanceOwed.toFixed(2),
    isFullySettled: balanceOwed === 0,
    vouchers: vouchers.map((v) => ({
      ...v,
      isPreviousDebt: isPreviousDebtVoucher(v),
      amountFormatted: parseFloat(v.amount).toLocaleString("ar-YE"),
    })),
  };
}

export async function createCustomerAccountFromAdmin(input: {
  name: string;
  phone: string;
  password?: string;
  initialDeposit?: number;
  paymentMethod?: string;
  notes?: string;
  adminId: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("قاعدة البيانات غير متاحة");

  const cleanName = input.name.trim();
  if (cleanName.length < 3) throw new Error("يرجى إدخال اسم العميل كاملاً (3 أحرف على الأقل)");

  const cleanPhone = normalizeIdentifier(input.phone);
  if (!cleanPhone || cleanPhone.length < 6) throw new Error("يرجى إدخال رقم هاتف صحيح");

  // Check duplicate phone or name
  const existingUsers = await db.select().from(users);
  const normalizedTargetName = normalizeArabicName(cleanName);

  for (const u of existingUsers) {
    if (u.email && normalizeIdentifier(u.email) === cleanPhone) {
      throw new Error(`رقم الهاتف (${cleanPhone}) مسجل مسبقاً للعميل (${u.name || "مستخدم"}).`);
    }
    if (u.name && normalizeArabicName(u.name) === normalizedTargetName) {
      throw new Error(`الاسم (${cleanName}) مسجل مسبقاً بنفس الاسم بالكامل. يرجى إضافة تفريق (مثل اسم العائلة أو اللقب).`);
    }
  }

  const pwd = input.password && input.password.trim().length >= 4 ? input.password.trim() : "123456";
  const openId = `admin_created_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

  await db.insert(users).values({
    openId,
    name: cleanName,
    email: cleanPhone,
    password: pwd,
    role: "user",
    status: "active",
    loginMethod: "admin_manual",
  });

  const [newUser] = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  if (!newUser) throw new Error("تعذر إنشاء حساب العميل");

  await getOrCreateWallet(newUser.id);

  let initialVoucher = null;
  if (input.initialDeposit && input.initialDeposit > 0) {
    initialVoucher = await createCustomerDirectDeposit({
      userId: newUser.id,
      amount: input.initialDeposit,
      paymentMethod: input.paymentMethod || "نقداً / إيداع افتتاحي",
      notes: input.notes || "إيداع افتتاحي عند فتح الحساب",
      adminId: input.adminId,
    });
  }

  return {
    success: true,
    user: newUser,
    initialVoucher,
    message: `تم فتح الحساب بنجاح للعميل (${cleanName})${input.initialDeposit ? ` وتم إيداع ${input.initialDeposit} ر.ي في محفظته فوراً.` : "."}`,
  };
}

export async function savePushSubscription(data: {
  userId: number;
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent?: string;
}) {
  const db = await getDb();
  if (!db) return null;

  const [existing] = await db
    .select()
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.endpoint, data.endpoint))
    .limit(1);

  if (existing) {
    await db
      .update(pushSubscriptions)
      .set({
        userId: data.userId,
        p256dh: data.p256dh,
        auth: data.auth,
        userAgent: data.userAgent || existing.userAgent,
        updatedAt: new Date(),
      })
      .where(eq(pushSubscriptions.id, existing.id));
    return { ...existing, ...data };
  } else {
    await db.insert(pushSubscriptions).values({
      userId: data.userId,
      endpoint: data.endpoint,
      p256dh: data.p256dh,
      auth: data.auth,
      userAgent: data.userAgent || null,
    });
    const [inserted] = await db
      .select()
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.endpoint, data.endpoint))
      .limit(1);
    return inserted;
  }
}

export async function removePushSubscription(endpoint: string) {
  const db = await getDb();
  if (!db) return false;
  await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
  return true;
}

export async function getUserPushSubscriptions(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return await db
    .select()
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.userId, userId));
}

export async function getAdminPushSubscriptions() {
  const db = await getDb();
  if (!db) return [];
  const adminUsers = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.role, "admin"));

  if (!adminUsers.length) return [];
  const adminIds = adminUsers.map((u) => u.id);

  return await db
    .select()
    .from(pushSubscriptions)
    .where(sql`${pushSubscriptions.userId} IN (${sql.join(adminIds.map((id) => sql`${id}`), sql`, `)})`);
}

export async function getAllBroadcastPushSubscriptions(includeAdmins = true) {
  const db = await getDb();
  if (!db) return [];

  if (includeAdmins) {
    return await db.select().from(pushSubscriptions);
  }

  const activeCustomers = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.role, "user"), eq(users.status, "active")));

  if (!activeCustomers.length) return [];
  const customerIds = activeCustomers.map((u) => u.id);

  return await db
    .select()
    .from(pushSubscriptions)
    .where(sql`${pushSubscriptions.userId} IN (${sql.join(customerIds.map((id) => sql`${id}`), sql`, `)})`);
}

export async function getBroadcastOverviewStats() {
  const db = await getDb();
  if (!db) {
    return {
      totalCustomers: 0,
      subscribedDevices: 0,
      recentCampaigns: [] as Array<{
        id: number;
        title: string;
        body: string;
        deliveredPushCount: number;
        totalDevices: number;
        totalCustomersNotified: number;
        createdAt: Date;
      }>,
    };
  }

  const [customerCount] = await db
    .select({ count: count() })
    .from(users)
    .where(and(eq(users.role, "user"), eq(users.status, "active")));

  const [subCount] = await db.select({ count: count() }).from(pushSubscriptions);

  const logs = await db
    .select()
    .from(adminAuditLogs)
    .where(eq(adminAuditLogs.action, "broadcast_promotion"))
    .orderBy(desc(adminAuditLogs.createdAt))
    .limit(10);

  const recentCampaigns = logs.map((l) => {
    let parsed: any = {};
    try {
      parsed = JSON.parse(l.details);
    } catch {}
    return {
      id: l.id,
      title: parsed.title || "إشعار ترويجي",
      body: parsed.body || "",
      deliveredPushCount: Number(parsed.deliveredPushCount || 0),
      totalDevices: Number(parsed.totalDevices || 0),
      totalCustomersNotified: Number(parsed.totalCustomersNotified || 0),
      createdAt: l.createdAt,
    };
  });

  return {
    totalCustomers: Number(customerCount?.count || 0),
    subscribedDevices: Number(subCount?.count || 0),
    recentCampaigns,
  };
}

export async function recordBroadcastCampaign(input: {
  adminId: number;
  title: string;
  body: string;
  url?: string;
  deliveredPushCount: number;
  totalDevices: number;
}) {
  const db = await getDb();
  if (!db) return { totalCustomersNotified: 0 };

  const activeCustomers = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.role, "user"), eq(users.status, "active")));

  if (activeCustomers.length > 0) {
    const batch = activeCustomers.map((c) => ({
      userId: c.id,
      type: "system" as const,
      title: input.title,
      content: input.body,
      data: JSON.stringify({
        type: "broadcast_promotion",
        url: input.url || "/",
      }),
    }));
    await db.insert(notifications).values(batch);
  }

  await db.insert(adminAuditLogs).values({
    adminUserId: input.adminId,
    action: "broadcast_promotion",
    targetType: "all_customers",
    targetId: 0,
    details: JSON.stringify({
      title: input.title,
      body: input.body,
      url: input.url || "/",
      deliveredPushCount: input.deliveredPushCount,
      totalDevices: input.totalDevices,
      totalCustomersNotified: activeCustomers.length,
    }),
  });

  return { totalCustomersNotified: activeCustomers.length };
}

export async function recordUserReferral(referrerUserId: number, referredUserId: number) {
  const db = await getDb();
  if (!db) return { recorded: false as const };
  if (!referrerUserId || !referredUserId || referrerUserId === referredUserId) {
    return { recorded: false as const };
  }

  try {
    const [referrer] = await db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(eq(users.id, referrerUserId))
      .limit(1);

    if (!referrer) return { recorded: false as const };

    const [existing] = await db
      .select()
      .from(userReferrals)
      .where(eq(userReferrals.referredUserId, referredUserId))
      .limit(1);

    if (existing) return { recorded: false as const };

    await db.insert(userReferrals).values({
      referrerUserId,
      referredUserId,
    });

    return { recorded: true as const, referrerName: referrer.name || `عميل #${referrer.id}` };
  } catch (err) {
    console.warn("[Referrals] Could not record referral:", err);
    return { recorded: false as const };
  }
}

export async function getUserReferralStats(userId: number) {
  const db = await getDb();
  if (!db) {
    return {
      userId,
      referralsCount: 0,
      recentReferrals: [] as Array<{ id: number; name: string | null; createdAt: Date }>,
    };
  }

  const rows = await db
    .select({
      id: userReferrals.id,
      referredUserId: userReferrals.referredUserId,
      createdAt: userReferrals.createdAt,
      name: users.name,
    })
    .from(userReferrals)
    .leftJoin(users, eq(userReferrals.referredUserId, users.id))
    .where(eq(userReferrals.referrerUserId, userId))
    .orderBy(desc(userReferrals.createdAt))
    .limit(20);

  return {
    userId,
    referralsCount: rows.length,
    recentReferrals: rows.map((r) => ({
      id: r.referredUserId,
      name: r.name,
      createdAt: r.createdAt,
    })),
  };
}

export async function changeUserPassword(input: {
  userId: number;
  currentPassword: string;
  newPassword: string;
}) {
  const db = await getDb();
  if (!db) throw new Error("قاعدة البيانات غير متاحة");

  const nextPassword = input.newPassword.trim();
  if (nextPassword.length < 4) {
    throw new Error("كلمة المرور الجديدة يجب أن لا تقل عن 4 خانات");
  }

  const [user] = await db.select().from(users).where(eq(users.id, input.userId)).limit(1);
  if (!user) throw new Error("الحساب غير موجود");

  if (user.password && user.password !== input.currentPassword) {
    throw new Error("كلمة المرور الحالية غير صحيحة");
  }

  await db
    .update(users)
    .set({ password: nextPassword, updatedAt: new Date() })
    .where(eq(users.id, input.userId));

  try {
    await db.insert(adminAuditLogs).values({
      adminUserId: input.userId,
      action: "auth.password_changed",
      targetType: "user",
      targetId: input.userId,
      details: JSON.stringify({ userId: input.userId, selfService: true }),
    });
  } catch (e) {
    console.warn("[Auth] Audit log warning on password change:", e);
  }

  return { success: true as const };
}

export async function adminResetUserPassword(input: {
  userId: number;
  newPassword: string;
  adminId: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("قاعدة البيانات غير متاحة");

  const nextPassword = input.newPassword.trim();
  if (nextPassword.length < 4) {
    throw new Error("كلمة المرور الجديدة يجب أن لا تقل عن 4 خانات");
  }

  const [target] = await db.select().from(users).where(eq(users.id, input.userId)).limit(1);
  if (!target) throw new Error("العميل غير موجود");

  if (target.role === "admin" && target.id !== input.adminId) {
    throw new Error("لا يمكن تغيير كلمة مرور مدير آخر");
  }

  await db
    .update(users)
    .set({ password: nextPassword, updatedAt: new Date() })
    .where(eq(users.id, input.userId));

  try {
    await db.insert(adminAuditLogs).values({
      adminUserId: input.adminId,
      action: "admin.password_reset",
      targetType: "user",
      targetId: input.userId,
      details: JSON.stringify({ userId: input.userId, userName: target.name }),
    });
  } catch (e) {
    console.warn("[Admin] Audit log warning on password reset:", e);
  }

  await createNotification({
    userId: input.userId,
    type: "system",
    title: "🔑 تم تحديث كلمة مرور حسابك",
    content: "تم تعيين كلمة مرور جديدة لحسابك من قِبل إدارة الشبكة. يمكنك تسجيل الدخول بها الآن.",
    data: JSON.stringify({ type: "password_reset" }),
  });

  try {
    const { notifyUserPush } = await import("./pushService");
    notifyUserPush(input.userId, {
      title: "🔑 تم تحديث كلمة مرور حسابك",
      body: "تم تعيين كلمة مرور جديدة لحسابك من الإدارة — يمكنك استخدامها الآن لتسجيل الدخول.",
      url: "/settings",
      tag: `pwd-reset-${input.userId}`,
    }).catch(() => {});
  } catch {}

  return {
    success: true as const,
    userName: target.name,
    userPhone: target.email,
  };
}




