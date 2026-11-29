import "dotenv/config";
import { describe, expect, it } from "vitest";
import { getVapidPublicKey, sendPushToSubscription } from "./pushService";
import {
  savePushSubscription,
  removePushSubscription,
  getUserPushSubscriptions,
} from "./db";

describe("Web Push Notifications Service", () => {
  it("provides a valid VAPID public key", () => {
    const key = getVapidPublicKey();
    expect(key).toBeDefined();
    expect(key.length).toBeGreaterThan(20);
  });

  it("can save, retrieve, and remove a push subscription record", async () => {
    const testEndpoint = "https://fcm.googleapis.com/fcm/send/test-endpoint-" + Date.now();
    const testSub = {
      userId: 1,
      endpoint: testEndpoint,
      p256dh: "BM1234567890abcdefghijklmnopqrstuvwxyz",
      auth: "testauthsecretkey123",
      userAgent: "Vitest-Test-Runner",
    };

    // 1. Save
    const saved = await savePushSubscription(testSub);
    expect(saved).toBeDefined();

    // 2. Retrieve
    const userSubs = await getUserPushSubscriptions(1);
    const found = userSubs.find((s) => s.endpoint === testEndpoint);
    expect(found).toBeDefined();
    expect(found?.p256dh).toBe(testSub.p256dh);
    expect(found?.auth).toBe(testSub.auth);

    // 3. Remove
    const removed = await removePushSubscription(testEndpoint);
    expect(removed).toBe(true);

    const userSubsAfter = await getUserPushSubscriptions(1);
    const notFound = userSubsAfter.find((s) => s.endpoint === testEndpoint);
    expect(notFound).toBeUndefined();
  }, 15000);

  it("handles push delivery gracefully and catches invalid endpoints without throwing", async () => {
    // Calling sendPushToSubscription with a dummy endpoint will result in false (unreachable endpoint), but never crash the process.
    const deadSub = {
      endpoint: "https://fcm.googleapis.com/fcm/send/dead-device-token-12345",
      p256dh: "BDdummyP256dhKeyForVitestTestingPurposesOnly1234567890",
      auth: "dummyAuthKey123",
    };

    const result = await sendPushToSubscription(deadSub, {
      title: "Test Notification",
      body: "Test notification body",
      url: "/admin",
    });

    expect(result).toBe(false);
  });
});
