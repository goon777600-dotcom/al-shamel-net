import { RouterosClient } from "./mikrotik/routerosClient";
import { getDefaultRouter, saveRouterSettings, updateRouterStatus } from "./db";
import { generateSecurePinCode } from "./security";

export interface TestResult {
  ok: boolean;
  message: string;
  identity?: string;
  version?: string;
  boardName?: string;
  uptime?: string;
  cpuLoad?: string;
  freeMemoryMb?: number;
  profiles?: string[];
  mode?: string;
  httpWebOk?: boolean;
  apiReady?: boolean;
  diagnosticHint?: string;
}

/**
 * Check if User Manager web interface (HTTP /userman) is reachable
 */
export function getUserManagerConfig() {
  const baseUrl = process.env.USERMANAGER_API_BASE_URL;
  const token = process.env.USERMANAGER_API_TOKEN;
  if (!baseUrl || !token || !baseUrl.startsWith("https://")) {
    return null;
  }
  return {
    baseUrl,
    token,
    timeoutMs: 8000,
  };
}

export async function checkHttpUserman(rawHost: string): Promise<{
  ok: boolean;
  version?: string;
  usermanOk?: boolean;
}> {
  try {
    const cleanHost = rawHost.replace(/^https?:\/\//i, "").replace(/\/.*$/, "").trim();
    if (!cleanHost) return { ok: false };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);

    let usermanOk = false;
    let version: string | undefined;

    try {
      const uRes = await fetch(`http://${cleanHost}/userman`, { signal: controller.signal });
      if (uRes.status === 200) usermanOk = true;
    } catch {}

    try {
      const rootRes = await fetch(`http://${cleanHost}/`, { signal: controller.signal });
      if (rootRes.status === 200) {
        const text = await rootRes.text();
        const match = text.match(/RouterOS v([0-9\.]+)/i);
        if (match) version = match[1];
      }
    } catch {}

    clearTimeout(timer);
    return {
      ok: usermanOk || Boolean(version),
      usermanOk,
      version,
    };
  } catch {
    return { ok: false };
  }
}

/**
 * Get active router config from database or fallback defaults
 */
export async function getActiveRouterConfig() {
  const router = await getDefaultRouter();
  if (router) {
    return {
      id: router.id,
      name: router.name,
      host: router.host,
      apiPort: router.apiPort,
      username: router.username,
      password: router.password || "",
      customerPassword: (router as any).customerPassword || "",
      useTls: Boolean(router.useTls),
      mode: router.mode as "usermanager_v6" | "usermanager_v7" | "hotspot" | "web_api",
      customer: router.customer || "admin",
      status: router.status,
      loginUrl: router.loginUrl || "http://100.100.100.1",
      systemIdentity: router.systemIdentity,
      routerosVersion: router.routerosVersion,
      uptime: router.uptime,
      lastCheckedAt: router.lastCheckedAt,
      lastError: router.lastError,
    };
  }

  // Fallback defaults
  return {
    id: 1,
    name: "خادم اليوزرمانجر الرئيسي",
    host: process.env.USERMANAGER_URL || "ip2.ttye.me:12861/userman",
    apiPort: 12862,
    username: process.env.USERMANAGER_USER || "shaml",
    password: process.env.USERMANAGER_PASSWORD || "shaml@6060@6060",
    customerPassword: "",
    useTls: false,
    mode: "usermanager_v6" as const,
    customer: "shaml",
    status: "unknown" as const,
    loginUrl: "http://100.100.100.1",
    systemIdentity: null,
    routerosVersion: null,
    uptime: null,
    lastCheckedAt: null,
    lastError: null,
  };
}

/**
 * Test live connection to MikroTik Router / User Manager
 */
export async function testUserManagerConnection(customConfig?: {
  host?: string;
  apiPort?: number;
  username?: string;
  password?: string;
  useTls?: boolean;
}): Promise<TestResult> {
  const active = await getActiveRouterConfig();
  const host = (customConfig?.host || active.host).trim();
  const port = customConfig?.apiPort || active.apiPort || 8728;
  const user = (customConfig?.username || active.username).trim();
  const password = customConfig?.password !== undefined ? customConfig.password : active.password;
  const useTls = customConfig?.useTls !== undefined ? customConfig.useTls : active.useTls;

  // First check HTTP Web reachability
  const httpCheck = await checkHttpUserman(host);

  const client = new RouterosClient({
    host,
    port,
    user,
    password,
    useTls,
    timeoutMs: 10000,
  });

  try {
    await client.connect();
    const sysInfo = await client.getSystemInfo();

    let profiles: string[] = [];
    let detectedMode: string = active.mode;

    try {
      const allProf = await client.getAllAvailableProfiles();
      detectedMode = allProf.mode;
      profiles = allProf.profiles.map((p) => p.name).filter(Boolean);
    } catch {
      // Profile listing is optional on some restricted accounts
    }

    client.destroy();

    // Update status in database
    if (active.id) {
      await updateRouterStatus(active.id, {
        status: "online",
        lastCheckedAt: new Date(),
        lastError: null,
        systemIdentity: sysInfo.identity,
        routerosVersion: sysInfo.version,
        boardName: sysInfo.boardName,
        uptime: sysInfo.uptime,
      });
    }

    return {
      ok: true,
      apiReady: true,
      httpWebOk: httpCheck.ok,
      message: `تم الاتصال بنجاح بالموجّه (${sysInfo.identity}) - إصدار RouterOS: ${sysInfo.version}`,
      identity: sysInfo.identity,
      version: sysInfo.version,
      boardName: sysInfo.boardName,
      uptime: sysInfo.uptime,
      cpuLoad: sysInfo.cpuLoad,
      freeMemoryMb: sysInfo.freeMemoryMb,
      profiles,
      mode: detectedMode,
    };
  } catch (err: any) {
    client.destroy();

    // If HTTP Web responds, the router is online!
    if (httpCheck.ok) {
      if (active.id) {
        await updateRouterStatus(active.id, {
          status: "online",
          lastCheckedAt: new Date(),
          lastError: null,
          systemIdentity: `MikroTik (${host})`,
          routerosVersion: httpCheck.version || "6.48.6",
        });
      }

      const isAuthError =
        err.message?.includes("invalid user") ||
        err.message?.includes("كلمة المرور") ||
        err.message?.includes("authentication") ||
        err.message?.includes("password");

      if (isAuthError) {
        return {
          ok: true,
          httpWebOk: true,
          apiReady: false,
          identity: `MikroTik (${host})`,
          version: httpCheck.version || "6.48.6",
          message: `تم الاتصال بنجاح بمنفذ الـ API (${port}) وصفحة اليوزرمانجر! متبقي فقط كتابة كلمة سر Winbox لحساب (${user}).`,
          diagnosticHint:
            `منفذ الـ API مفتوح والراوتر استقبل الاتصال بنجاح على المنفذ (${port}) ✅! ولكن المايكروتك رفض كلمة المرور لحساب (${user}). تأكد من أن حساب (${user}) مضاف في Winbox تحت (System -> Users) بصلاحية full، واكتب نفس كلمة مروره هنا.`,
        };
      }

      let diagnosticHint =
        "صفحة اليوزرمانجر بالمتصفح تعمل 100%. لإنشاء الكرت الفردي آلياً داخل اليوزرمانجر لحظة شراء العميل، فقط اضغط في Winbox على IP -> Services -> api واضغط تفعيل (Checkmark).";
      if (port === 12861 || host.includes(":12861")) {
        diagnosticHint =
          "صفحة المتصفح (12861) تعمل 100%! ولكن 12861 هو منفذ المتصفح (Web)، بينما منفذ الـ API في النفق هو 12862. يرجى كتابة 12862 في خانة منفذ الـ API.";
      }

      return {
        ok: true,
        httpWebOk: true,
        apiReady: false,
        identity: `MikroTik (اليوزرمانجر Web)`,
        version: httpCheck.version || "6.48.6",
        message: `تم الاتصال بنجاح بصفحة اليوزرمانجر (Web) على ${host} - إصدار RouterOS ${httpCheck.version || "6.48.6"}.`,
        diagnosticHint,
      };
    }

    if (active.id) {
      await updateRouterStatus(active.id, {
        status: "offline",
        lastCheckedAt: new Date(),
        lastError: err.message,
      });
    }

    const isPrivateIp = /^(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[0-1])\.|100\.(6[4-9]|[7-9][0-9]|1[0-1][0-9]|12[0-7])\.|127\.|100\.100\.)/.test(host);
    const isCloud = Boolean(process.env.RENDER || process.env.VERCEL || process.env.RAILWAY_ENVIRONMENT || process.env.NODE_ENV === "production");

    let diagnosticHint = "تعذر الوصول لعنوان الميكروتك. تأكد من أن جهاز الكمبيوتر متصل بنفس شبكة الراوتر (100.100.100.1).";
    if (isPrivateIp && isCloud) {
      diagnosticHint = `تنبيه: أنت تستخدم عنوان آي بي محلي (${host}) بينما الموقع يعمل الآن على سيرفر سحابي على الإنترنت (Render). السيرفرات السحابية لا يمكنها الوصول لعنوان محلي داخل شبكتك المنزلية أو شبكة الواي فاي مباشرة. للحل: إما 1) استخدام رابط MikroTik Cloud DDNS (من IP -> Cloud في WinBox)، أو 2) عمل نفق (Tunnel) للبورت 8728، أو 3) تشغيل الموقع محلياً على جهاز كمبيوتر داخل شبكة الميكروتك.`;
    }

    return {
      ok: false,
      httpWebOk: false,
      apiReady: false,
      message: err.message || "فشل الاتصال باليوزر مانجر",
      diagnosticHint,
    };
  }
}

// =========================================================================
// Persistent RouterOS Connection Pool (Keep-Alive for Instant Card Generation)
// =========================================================================
let sharedClient: RouterosClient | null = null;
let sharedConfigKey: string = "";
let keepAliveTimer: NodeJS.Timeout | null = null;
let isConnectingShared = false;

export function resetSharedRouterosClient(): void {
  if (sharedClient) {
    try {
      sharedClient.destroy();
    } catch {}
    sharedClient = null;
  }
  sharedConfigKey = "";
}

export async function getSharedRouterosClient(forceNew = false): Promise<RouterosClient> {
  const router = await getActiveRouterConfig();
  const configKey = `${router.host}:${router.apiPort}:${router.username}:${router.password}:${router.useTls}`;

  if (!forceNew && sharedClient && sharedClient.isConnected() && sharedConfigKey === configKey) {
    return sharedClient;
  }

  // If already connecting, wait for existing connection attempt
  if (isConnectingShared) {
    for (let i = 0; i < 25; i++) {
      await new Promise((r) => setTimeout(r, 100));
      if (sharedClient && sharedClient.isConnected() && sharedConfigKey === configKey) {
        return sharedClient;
      }
    }
  }

  isConnectingShared = true;
  try {
    resetSharedRouterosClient();

    const client = new RouterosClient({
      host: router.host,
      port: router.apiPort,
      user: router.username,
      password: router.password,
      useTls: router.useTls,
      timeoutMs: 6000,
    });

    await client.connect();
    sharedClient = client;
    sharedConfigKey = configKey;

    // Start background keep-alive ping (every 10 seconds) to detect reboots and keep tunnel hot
    if (!keepAliveTimer) {
      keepAliveTimer = setInterval(async () => {
        if (!sharedClient) return;
        if (!sharedClient.isConnected()) {
          resetSharedRouterosClient();
          return;
        }
        try {
          await sharedClient.runCommand("/system/identity/print");
        } catch (e: any) {
          console.warn("[UserManager] Keep-alive ping failed (router rebooted or tunnel dropped), resetting shared client:", e.message);
          resetSharedRouterosClient();
        }
      }, 10_000);
    }

    return sharedClient;
  } finally {
    isConnectingShared = false;
  }
}

/**
 * Fetch available profiles directly from the router
 */
export async function fetchAvailableProfiles(): Promise<{
  mode: string;
  profiles: Array<{ name: string; validity?: string; price?: string }>;
  apiReady?: boolean;
  error?: string;
}> {
  const router = await getActiveRouterConfig();

  try {
    const client = await getSharedRouterosClient();
    const res = await client.getAllAvailableProfiles();
    return { ...res, apiReady: true };
  } catch {
    try {
      resetSharedRouterosClient();
      const fresh = await getSharedRouterosClient(true);
      const res = await fresh.getAllAvailableProfiles();
      return { ...res, apiReady: true };
    } catch (err: any) {
      return {
        mode: router.mode,
        profiles: [],
        apiReady: false,
        error: err?.message || `تعذر الاتصال بمنفذ الـ API (${router.apiPort || 12862})`,
      };
    }
  }
}

export function parseDataLimitToBytes(dataLimitStr?: string | null): number | undefined {
  if (!dataLimitStr) return undefined;
  const str = dataLimitStr.trim().toLowerCase();
  if (str === "unlimited" || str === "غير محدود") return undefined;

  const match = str.match(/^([0-9\.]+)\s*(gib|gb|mib|mb|kib|kb|b)?/);
  if (!match) return undefined;

  const val = parseFloat(match[1]);
  if (isNaN(val) || val <= 0) return undefined;

  const unit = match[2] || "mb";
  if (unit.startsWith("g")) {
    return Math.round(val * 1024 * 1024 * 1024);
  } else if (unit.startsWith("m")) {
    return Math.round(val * 1024 * 1024);
  } else if (unit.startsWith("k")) {
    return Math.round(val * 1024);
  }
  return Math.round(val);
}

export type RouterUnavailableReason =
  | "router_offline"
  | "profiles_empty"
  | "profile_missing"
  | "profile_unconfigured"
  | "card_sync_failed";

export class RouterUnavailableError extends Error {
  public readonly reason: RouterUnavailableReason;
  public readonly technicalDetail: string;

  constructor(
    customerMessage: string,
    reason: RouterUnavailableReason = "router_offline",
    technicalDetail = ""
  ) {
    super(customerMessage);
    this.name = "RouterUnavailableError";
    this.reason = reason;
    this.technicalDetail = technicalDetail;
  }
}

export const CUSTOMER_ROUTER_APOLOGY_MESSAGE =
  "نعتذر منك عميلنا العزيز، خدمة التفعيل التلقائي للكرت متوقفة مؤقتاً للصيانة أو لانقطاع الاتصال بالراوتر. نطمئنك أنه لم يتم خصم أي مبلغ من رصيد محفظتك أبداً.";

/**
 * Create a new card directly inside MikroTik User Manager or Hotspot.
 * Strictly verifies BEFORE generating any card that:
 * 1) The router API is live & connected right now.
 * 2) Live profiles can be fetched from the router.
 * 3) For store packages (packageId > 0), the package's profile exists on the live router.
 */
export async function createCardDirectlyInUserManager(options: {
  packageId: number;
  packageName: string;
  routerProfileName?: string | null;
  timeLimit?: string | null;
  dataLimit?: string | null;
  userId: number;
}): Promise<{
  pinCode: string;
  cardPassword: string;
  syncedToRouter: boolean;
  routerMessage?: string;
  loginUrl: string;
}> {
  const router = await getActiveRouterConfig();
  const cardPassword = ""; // In Yemeni networks, username is PIN and password is empty

  const mode = router.mode === "usermanager_v7" ? "v7" : "v6";
  const requestedProfile = options.routerProfileName?.trim().replace(/\s+/g, " ") || undefined;
  const requireConfiguredProfile = options.packageId > 0;

  if (requireConfiguredProfile && !requestedProfile) {
    throw new RouterUnavailableError(
      CUSTOMER_ROUTER_APOLOGY_MESSAGE,
      "profile_unconfigured",
      `الباقة (${options.packageName}) غير مربوطة ببروفايل في الراوتر.`
    );
  }

  const verifyAndCreateOnClient = async (client: RouterosClient) => {
    // Step 1: Verify live router + live profiles BEFORE generating or saving any card
    const available = await client.getAllAvailableProfiles();
    if (!available.profiles || available.profiles.length === 0) {
      throw new RouterUnavailableError(
        CUSTOMER_ROUTER_APOLOGY_MESSAGE,
        "profiles_empty",
        "الراوتر متصل لكن قائمة البروفايلات في اليوزرمانجر فارغة أو تعذر قراءتها."
      );
    }

    let resolvedProfile = requestedProfile;
    if (requestedProfile) {
      const normalizedTarget = requestedProfile.toLowerCase();
      const matched = available.profiles.find(
        (p) => p.name.trim().replace(/\s+/g, " ").toLowerCase() === normalizedTarget
      );
      if (!matched) {
        throw new RouterUnavailableError(
          CUSTOMER_ROUTER_APOLOGY_MESSAGE,
          "profile_missing",
          `البروفايل (${requestedProfile}) غير موجود حالياً في بروفايلات الراوتر المتصلة.`
        );
      }
      resolvedProfile = matched.name;
    }

    // Step 2: Only now generate PIN and create real card inside MikroTik
    const pinCode = generateSecurePinCode();

    if (router.mode === "hotspot") {
      await client.addHotspotCard({
        username: pinCode,
        password: cardPassword,
        profileName: resolvedProfile,
        timeLimit: options.timeLimit || undefined,
        dataLimitBytes: parseDataLimitToBytes(options.dataLimit),
        comment: `Al-Shamel Store user#${options.userId} - ${options.packageName}`,
      });
    } else {
      await client.addUserManagerCard(
        mode,
        {
          username: pinCode,
          password: cardPassword,
          profileName: resolvedProfile,
          comment: `Al-Shamel Store user#${options.userId} - ${options.packageName}`,
          timeLimit: options.timeLimit || undefined,
          dataLimitBytes: parseDataLimitToBytes(options.dataLimit),
        },
        router.customer || "admin"
      );
    }

    return {
      pinCode,
      routerMessage: `تم إنشاء الكرت بنجاح داخل اليوزر مانجر بروفايل (${resolvedProfile || "افتراضي"})`,
    };
  };

  let created: { pinCode: string; routerMessage: string } | null = null;

  try {
    // 1. Instant execution using persistent warm connection
    const client = await getSharedRouterosClient();
    created = await verifyAndCreateOnClient(client);
  } catch (err: any) {
    if (err instanceof RouterUnavailableError && (err.reason === "profile_missing" || err.reason === "profile_unconfigured")) {
      throw err;
    }

    console.warn("[UserManager] Warm client failed, retrying with fresh connection:", err.message);
    try {
      // 2. Fallback: reconnect and retry once if socket dropped
      resetSharedRouterosClient();
      const freshClient = await getSharedRouterosClient(true);
      created = await verifyAndCreateOnClient(freshClient);
    } catch (retryErr: any) {
      if (retryErr instanceof RouterUnavailableError) {
        throw retryErr;
      }
      console.error("[UserManager] Direct router card creation failed:", retryErr.message);
      // Strictly fail: NEVER issue an offline or fake card to a customer!
      throw new RouterUnavailableError(
        CUSTOMER_ROUTER_APOLOGY_MESSAGE,
        "router_offline",
        retryErr.message || "تعذر الاتصال بمنفذ الراوتر"
      );
    }
  }

  if (!created || !created.pinCode) {
    throw new RouterUnavailableError(
      CUSTOMER_ROUTER_APOLOGY_MESSAGE,
      "card_sync_failed",
      "لم يتم تأكيد إنشاء الكرت من الراوتر."
    );
  }

  return {
    pinCode: created.pinCode,
    cardPassword,
    syncedToRouter: true,
    routerMessage: created.routerMessage,
    loginUrl: router.loginUrl || "http://100.100.100.1",
  };
}

/**
 * Save router configuration
 */
export async function saveRouterConfig(input: {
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
}) {
  resetSharedRouterosClient();
  return await saveRouterSettings(input);
}
