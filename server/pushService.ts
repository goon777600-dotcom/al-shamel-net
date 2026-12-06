import "dotenv/config";
import { setVapidDetails, sendNotification, WebPushError } from "web-push";
import {
  getUserPushSubscriptions,
  getAdminPushSubscriptions,
  getAllBroadcastPushSubscriptions,
  removePushSubscription,
} from "./db";

const DEFAULT_VAPID_PUBLIC_KEY =
  "BOlR7HJrJegTq7jrLmQZe9W652F14MlD9oH4R644X-h5IBdIB7YZ6vIuzTDd3fDNX5O5U8O4UAOPch4eYfjDxbc";
const DEFAULT_VAPID_PRIVATE_KEY =
  "AzBPvqAwXfruS8hFYDGzWBup6764XhhhStceAlHjk2U";
const DEFAULT_VAPID_SUBJECT = "mailto:admin@al-shamel.com";

let vapidConfigured = false;

function ensureVapidConfig(): boolean {
  if (vapidConfigured) return true;
  const publicKey = process.env.VAPID_PUBLIC_KEY || DEFAULT_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY || DEFAULT_VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || DEFAULT_VAPID_SUBJECT;

  if (publicKey && privateKey) {
    try {
      setVapidDetails(subject, publicKey, privateKey);
      vapidConfigured = true;
      return true;
    } catch (err) {
      console.error("[PushService] Failed to set VAPID details:", err);
      return false;
    }
  }
  return false;
}

export interface PushPayload {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  url?: string;
  tag?: string;
  data?: Record<string, any>;
}

export function getVapidPublicKey(): string {
  return process.env.VAPID_PUBLIC_KEY || DEFAULT_VAPID_PUBLIC_KEY;
}

export async function sendPushToSubscription(
  sub: { endpoint: string; p256dh: string; auth: string },
  payload: PushPayload
): Promise<boolean> {
  if (!ensureVapidConfig()) {
    console.warn("[PushService] VAPID keys not configured, cannot send push");
    return false;
  }

  const pushSubscription = {
    endpoint: sub.endpoint,
    keys: {
      p256dh: sub.p256dh,
      auth: sub.auth,
    },
  };

  const payloadString = JSON.stringify({
    title: payload.title,
    body: payload.body,
    icon: payload.icon || "/icon-192.png",
    badge: payload.badge || "/icon-192.png",
    url: payload.url || "/",
    tag: payload.tag || "general",
    data: payload.data || {},
  });

  try {
    await sendNotification(pushSubscription, payloadString, {
      TTL: 86400, // 24 hours
    });
    return true;
  } catch (error: any) {
    if (error instanceof WebPushError || error?.statusCode === 404 || error?.statusCode === 410) {
      console.info(`[PushService] Dead subscription detected (${error?.statusCode}), removing:`, sub.endpoint);
      await removePushSubscription(sub.endpoint).catch(() => {});
    } else {
      console.warn("[PushService] Push delivery error:", error?.message || error);
    }
    return false;
  }
}

export async function notifyUserPush(userId: number, payload: PushPayload): Promise<number> {
  try {
    const subs = await getUserPushSubscriptions(userId);
    if (!subs || subs.length === 0) return 0;
    const results = await Promise.all(
      subs.map((sub) => sendPushToSubscription(sub, payload))
    );
    return results.filter(Boolean).length;
  } catch (err) {
    console.error(`[PushService] Error sending push to user ${userId}:`, err);
    return 0;
  }
}

export async function notifyAdminsPush(payload: PushPayload): Promise<number> {
  try {
    const subs = await getAdminPushSubscriptions();
    if (!subs || subs.length === 0) return 0;
    const results = await Promise.all(
      subs.map((sub) => sendPushToSubscription(sub, payload))
    );
    return results.filter(Boolean).length;
  } catch (err) {
    console.error("[PushService] Error sending push to admins:", err);
    return 0;
  }
}

export async function broadcastPushToAllUsers(
  payload: PushPayload,
  includeAdmins = true
): Promise<{ totalDevices: number; deliveredCount: number }> {
  try {
    const subs = await getAllBroadcastPushSubscriptions(includeAdmins);
    if (!subs || subs.length === 0) {
      return { totalDevices: 0, deliveredCount: 0 };
    }
    const results = await Promise.all(
      subs.map((sub) => sendPushToSubscription(sub, payload))
    );
    const deliveredCount = results.filter(Boolean).length;
    return { totalDevices: subs.length, deliveredCount };
  } catch (err) {
    console.error("[PushService] Error broadcasting push to all users:", err);
    return { totalDevices: 0, deliveredCount: 0 };
  }
}
