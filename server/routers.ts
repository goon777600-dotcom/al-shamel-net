import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, publicProcedure, router, protectedProcedure } from "./_core/trpc";
import { sdk } from "./_core/sdk";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { nanoid } from "nanoid";
import { storagePut } from "./storage";
import { eq } from "drizzle-orm";
import { users } from "../drizzle/schema";
import {
  getDb,
  getUserByIdentifier,
  findUserWithDuplicateName,
  createUserWithPassword,
  normalizeIdentifier,
  getUserByOpenId,
  getActivePackages,
  getPackagesByCategory,
  getOrCreateWallet,
  getUserPurchases,
  getUserTransactions,
  createPurchase,
  createTransaction,
  updateWalletBalance,
  getAdminOverview,
  getAllPackagesForAdmin,
  updatePackageFromAdmin,
  createPackageFromAdmin,
  clonePackageFromAdmin,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
  getActiveAnnouncements,
  getAllAnnouncements,
  setAnnouncementActive,
  createNotification,
  getAdminNotifications,
  getUserNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  markUserNotificationAsRead,
  markAllUserNotificationsAsRead,
  sendPackageOfferBroadcast,
  createTopUpRequest,
  getTopUpRequests,
  getUserTopUpRequests,
  getTodayUserTopUpCount,
  approveTopUpRequest,
  rejectTopUpRequest,
  getAllUsersForAdmin,
  deleteUserFromAdmin,
  toggleUserBlockStatus,
  createCustomerDirectDeposit,
  createCustomerFreeGiftDeposit,
  createCustomerPreviousDebt,
  createCustomerReceiptVoucher,
  getCustomerBalanceOwed,
  getCustomerDebtBreakdown,
  getCustomerFinancialStatement,
  changeUserPassword,
  adminResetUserPassword,
  sendDebtReminderToCustomer,
  sendBulkDebtReminders,
  createCustomerAccountFromAdmin,
  getAllActivePaymentMethods,
  getAllPaymentMethodsForAdmin,
  createPaymentMethod,
  updatePaymentMethod,
  deletePaymentMethod,
} from "./db";
import {
  createCardDirectlyInUserManager,
  getActiveRouterConfig,
  saveRouterConfig,
  testUserManagerConnection,
  fetchAvailableProfiles,
  RouterUnavailableError,
  CUSTOMER_ROUTER_APOLOGY_MESSAGE,
} from "./userManager";

const packageAdminInput = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(2).max(280),
  price: z.coerce.number().positive().finite().max(1_000_000),
  originalPrice: z.coerce.number().positive().finite().max(1_000_000).optional().nullable(),
  promoLabel: z.string().trim().max(80).optional().nullable(),
  category: z.enum(["card", "subscription"]),
  size: z.enum(["small", "medium", "large", "huge"]),
  color: z.enum(["green", "blue", "purple", "gold"]),
  routerProfileName: z.string().trim().max(160).optional().nullable(),
  timeLimit: z.string().trim().max(60).optional().nullable(),
  dataLimit: z.string().trim().max(60).optional().nullable(),
  isActive: z.boolean(),
});

const inFlightPurchases = new Set<number>();

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    login: publicProcedure
      .input(
        z.object({
          identifier: z.string().trim().min(1, "البريد أو رقم الهاتف مطلوب"),
          password: z.string().min(1, "كلمة المرور مطلوبة"),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const raw = input.identifier.trim();
        const normalized = normalizeIdentifier(raw);
        const isAdminIdentifier =
          raw.toLowerCase() === "nabel7720079495@gmail.com" ||
          normalized === "7720079495" ||
          raw === "7720079495";

        let user = (await getUserByIdentifier(raw)) || (await getUserByIdentifier(normalized));

        // Auto-provision or update requested admin if matched
        if (isAdminIdentifier && input.password === "777600kh") {
          if (!user) {
            user = await createUserWithPassword({
              name: "المدير نبيل",
              phoneOrEmail: "nabel7720079495@gmail.com",
              password: "777600kh",
              role: "admin",
            });
          } else if (user.role !== "admin" || user.password !== "777600kh") {
            const dbInstance = await getDb();
            if (dbInstance) {
              await dbInstance
                .update(users)
                .set({ role: "admin", password: "777600kh" })
                .where(eq(users.id, user.id));
              user.role = "admin";
              user.password = "777600kh";
            }
          }
        }

        if (!user) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "بيانات الدخول غير صحيحة، يرجى التأكد من البريد أو الهاتف وكلمة المرور.",
          });
        }

        // Check if user is blocked
        if ((user as any).status === "blocked") {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "تم حظر هذا الحساب من قِبل إدارة الشبكة. يرجى التواصل مع الإدارة.",
          });
        }

        // Verify password
        const expectedPassword = user.password;
        if (expectedPassword && expectedPassword !== input.password) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "كلمة المرور غير صحيحة.",
          });
        }

        const sessionToken = await sdk.createSessionToken(user.openId, {
          name: user.name || "مستخدم",
          expiresInMs: ONE_YEAR_MS,
        });

        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(COOKIE_NAME, sessionToken, {
          ...cookieOptions,
          maxAge: ONE_YEAR_MS,
        });

        await getOrCreateWallet(user.id);

        return {
          success: true,
          user,
          sessionToken,
        };
      }),

    register: publicProcedure
      .input(
        z.object({
          name: z.string().trim().min(3, "يرجى كتابة الاسم كاملاً"),
          phone: z.string().trim().min(6, "رقم الهاتف أو البريد مطلوب"),
          password: z.string().min(4, "كلمة المرور يجب أن لا تقل عن 4 خانات"),
          referredByUserId: z.number().int().positive().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const raw = input.phone.trim();
        const normalized = normalizeIdentifier(raw);

        if (!normalized || normalized.length < 6) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "يرجى إدخال رقم هاتف صحيح أو بريد إلكتروني صالح.",
          });
        }

        const isAdminTarget =
          raw.toLowerCase() === "nabel7720079495@gmail.com" ||
          normalized === "7720079495" ||
          raw === "7720079495";

        let user = (await getUserByIdentifier(raw)) || (await getUserByIdentifier(normalized));

        if (isAdminTarget) {
          // If the admin registers, auto-promote to admin and update password
          const dbInstance = await getDb();
          if (user && dbInstance) {
            await dbInstance
              .update(users)
              .set({
                role: "admin",
                password: input.password,
                name: input.name || "المدير نبيل",
                email: "nabel7720079495@gmail.com",
              })
              .where(eq(users.id, user.id));
            user.role = "admin";
            user.password = input.password;
          } else {
            user = await createUserWithPassword({
              name: input.name || "المدير نبيل",
              phoneOrEmail: "nabel7720079495@gmail.com",
              password: input.password,
              role: "admin",
            });
          }
        } else if (user) {
          throw new TRPCError({
            code: "CONFLICT",
            message: `عذراً، رقم الهاتف أو البريد (${raw}) مسجل مسبقاً في النظام باسم (${user.name || "عميل مسجل"}). لا يمكن تسجيل نفس الرقم لحسابين مختلفين. يرجى تسجيل الدخول مباشرة أو إدخال رقم هاتف آخر.`,
          });
        } else {
          // Check for duplicate customer name (using Arabic normalization)
          const existingUserWithName = await findUserWithDuplicateName(input.name);
          if (existingUserWithName) {
            throw new TRPCError({
              code: "CONFLICT",
              message: `عذراً، الاسم (${input.name.trim()}) مسجل مسبقاً في النظام لعميل آخر. لمنع تشابه الأسماء والخلط بين الحسابات، يرجى كتابة اسمك الرباعي الكامل والمميز (مثال: الاسم واللقب الرباعي الكامل).`,
            });
          }

          user = await createUserWithPassword({
            name: input.name.trim(),
            phoneOrEmail: normalized,
            password: input.password,
            role: "user",
          });

          // Record referral if customer joined via a WhatsApp invite link
          let referralInfo: { recorded: boolean; referrerName?: string } = { recorded: false };
          if (user && input.referredByUserId) {
            const { recordUserReferral } = await import("./db");
            referralInfo = await recordUserReferral(input.referredByUserId, user.id);
          }

          // Send admin notification
          try {
            const referralNote = referralInfo.recorded
              ? ` (🤝 بدعوة من العميل: ${referralInfo.referrerName})`
              : "";
            await createNotification({
              type: "new_user",
              title: "👤 عميل جديد انضم للمتجر",
              content: `قام العميل (${input.name.trim()}) بإنشاء حساب جديد برقم هاتف: ${normalized}${referralNote}`,
              data: JSON.stringify({
                userId: user?.id,
                name: input.name.trim(),
                phone: normalized,
                referredByUserId: referralInfo.recorded ? input.referredByUserId : undefined,
                referrerName: referralInfo.referrerName,
              }),
            });

            // Push notify admin lockscreen on new registration
            const { notifyAdminsPush } = await import("./pushService");
            notifyAdminsPush({
              title: "👤 عميل جديد انضم لتطبيق الشامل",
              body: `سجّل العميل (${input.name.trim()}) حساباً جديداً${referralNote}`,
              url: "/admin",
              tag: `new-user-${user?.id || Date.now()}`,
            }).catch(() => {});
          } catch (e) {
            console.warn("Could not create notification for new user:", e);
          }
        }

        if (!user) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "تعذر إنشاء الحساب.",
          });
        }

        await getOrCreateWallet(user.id);

        const sessionToken = await sdk.createSessionToken(user.openId, {
          name: user.name || input.name,
          expiresInMs: ONE_YEAR_MS,
        });

        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(COOKIE_NAME, sessionToken, {
          ...cookieOptions,
          maxAge: ONE_YEAR_MS,
        });

        return {
          success: true,
          user,
          sessionToken,
        };
      }),

    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
    changePassword: protectedProcedure
      .input(
        z.object({
          currentPassword: z.string().min(1, "يرجى إدخال كلمة المرور الحالية"),
          newPassword: z.string().trim().min(4, "كلمة المرور الجديدة يجب أن لا تقل عن 4 خانات").max(100),
        })
      )
      .mutation(async ({ ctx, input }) => {
        try {
          return await changeUserPassword({
            userId: ctx.user.id,
            currentPassword: input.currentPassword,
            newPassword: input.newPassword,
          });
        } catch (err: any) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: err?.message || "تعذر تغيير كلمة المرور",
          });
        }
      }),
  }),

  packages: router({
    getAll: publicProcedure.query(async () => {
      return await getActivePackages();
    }),
    getByCategory: publicProcedure
      .input(z.enum(["card", "subscription"]))
      .query(async ({ input }) => {
        return await getPackagesByCategory(input);
      }),
    listAdmin: adminProcedure.query(async () => {
      return await getAllPackagesForAdmin();
    }),
    update: adminProcedure
      .input(packageAdminInput.extend({
        id: z.number().int().positive(),
        notifyCustomers: z.boolean().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const { notifyCustomers, ...pkgFields } = input;
        const updated = await updatePackageFromAdmin({
          ...pkgFields,
          adminUserId: ctx.user.id,
          price: input.price.toFixed(2),
          originalPrice: input.originalPrice ? input.originalPrice.toFixed(2) : null,
          promoLabel: input.promoLabel || null,
        });

        let offerNotified: { deliveredPushCount: number; totalDevices: number } | null = null;
        if (
          notifyCustomers &&
          updated &&
          updated.isActive === 1 &&
          updated.originalPrice &&
          Number(updated.originalPrice) > Number(updated.price)
        ) {
          const label = updated.promoLabel || "عرض خاص";
          const newPriceTxt = Number(updated.price).toLocaleString("ar-YE");
          const oldPriceTxt = Number(updated.originalPrice).toLocaleString("ar-YE");
          offerNotified = await sendPackageOfferBroadcast({
            adminId: ctx.user.id,
            packageId: updated.id,
            title: `${label} على ${updated.name}!`,
            body: `لا تفوّت العرض: احصل على ${updated.name} الآن بسعر ${newPriceTxt} ر.ي فقط بدلاً من ${oldPriceTxt} ر.ي! ادخل التطبيق الآن 🚀`,
          }).catch(() => null);
        }

        return { success: true, package: updated, offerNotified } as const;
      }),
    create: adminProcedure
      .input(packageAdminInput.extend({
        notifyCustomers: z.boolean().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const { notifyCustomers, ...pkgFields } = input;
        const created = await createPackageFromAdmin({
          ...pkgFields,
          adminUserId: ctx.user.id,
          price: input.price.toFixed(2),
          originalPrice: input.originalPrice ? input.originalPrice.toFixed(2) : null,
          promoLabel: input.promoLabel || null,
        });

        let offerNotified: { deliveredPushCount: number; totalDevices: number } | null = null;
        if (
          notifyCustomers &&
          created &&
          created.isActive === 1 &&
          created.originalPrice &&
          Number(created.originalPrice) > Number(created.price)
        ) {
          const label = created.promoLabel || "عرض خاص";
          const newPriceTxt = Number(created.price).toLocaleString("ar-YE");
          const oldPriceTxt = Number(created.originalPrice).toLocaleString("ar-YE");
          offerNotified = await sendPackageOfferBroadcast({
            adminId: ctx.user.id,
            packageId: created.id,
            title: `${label} على ${created.name}!`,
            body: `لا تفوّت العرض: احصل على ${created.name} الآن بسعر ${newPriceTxt} ر.ي فقط بدلاً من ${oldPriceTxt} ر.ي! ادخل التطبيق الآن 🚀`,
          }).catch(() => null);
        }

        return { success: true, package: created, offerNotified } as const;
      }),
    clone: adminProcedure
      .input(z.object({ sourceId: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        const cloned = await clonePackageFromAdmin(input.sourceId, ctx.user.id);
        return { success: true, package: cloned } as const;
      }),
    endOffer: adminProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        const { endPackageOfferFromAdmin } = await import("./db");
        const updated = await endPackageOfferFromAdmin(input.id, ctx.user.id);
        return { success: true, package: updated } as const;
      }),
    broadcastOfferNotification: adminProcedure
      .input(
        z.object({
          packageId: z.number().int().positive(),
          title: z.string().trim().min(2).max(140),
          body: z.string().trim().min(4).max(400),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const stats = await sendPackageOfferBroadcast({
          adminId: ctx.user.id,
          packageId: input.packageId,
          title: input.title,
          body: input.body,
        });
        return {
          success: true,
          deliveredPushCount: stats.deliveredPushCount,
          totalDevices: stats.totalDevices,
        };
      }),
  }),

  announcements: router({
    active: publicProcedure.query(async () => {
      return await getActiveAnnouncements();
    }),
    list: adminProcedure.query(async () => {
      return await getAllAnnouncements();
    }),
    create: adminProcedure
      .input(z.object({
        label: z.string().trim().min(2).max(60),
        title: z.string().trim().min(3).max(140),
        description: z.string().trim().min(3).max(280),
        ctaText: z.string().trim().min(2).max(50),
        tone: z.enum(["gold", "azure", "emerald"]),
        imageUrl: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        await createAnnouncement({ ...input, isActive: 1, sortOrder: 0 });
        return { success: true } as const;
      }),
    update: adminProcedure
      .input(z.object({
        id: z.number().int().positive(),
        label: z.string().trim().min(2).max(60),
        title: z.string().trim().min(3).max(140),
        description: z.string().trim().min(3).max(280),
        ctaText: z.string().trim().min(2).max(50),
        tone: z.enum(["gold", "azure", "emerald"]),
        imageUrl: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        const { id, ...data } = input;
        await updateAnnouncement(id, data);
        return { success: true } as const;
      }),
    delete: adminProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ input }) => {
        await deleteAnnouncement(input.id);
        return { success: true } as const;
      }),
    uploadImage: adminProcedure
      .input(z.object({
        fileName: z.string().trim().min(1).max(160),
        dataUrl: z.string().max(8_000_000),
      }))
      .mutation(async ({ input }) => {
        const match = input.dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([\s\S]+)$/);
        if (!match) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "يُسمح بصور PNG أو JPEG أو WebP فقط." });
        }
        // Return dataUrl directly so it is stored permanently in the cloud database!
        return { url: input.dataUrl };
      }),
    setActive: adminProcedure
      .input(z.object({ id: z.number().int().positive(), isActive: z.boolean() }))
      .mutation(async ({ input }) => {
        await setAnnouncementActive(input.id, input.isActive);
        return { success: true } as const;
      }),
  }),

  wallet: router({
    getBalance: protectedProcedure.query(async ({ ctx }) => {
      const [wallet, debt] = await Promise.all([
        getOrCreateWallet(ctx.user.id),
        getCustomerDebtBreakdown(ctx.user.id),
      ]);
      const base = wallet || { balance: "0", totalSpent: "0", totalTopUp: "0" };
      return {
        ...base,
        balanceOwed: debt.balanceOwed.toFixed(2),
        previousDebtTotal: debt.previousDebtTotal.toFixed(2),
        appDeferredTotal: debt.appDeferredTotal.toFixed(2),
      };
    }),
    getMyStatement: protectedProcedure.query(async ({ ctx }) => {
      return await getCustomerFinancialStatement(ctx.user.id);
    }),
    addBalance: adminProcedure
      .input(
        z.object({
          amount: z.coerce.number().positive().finite().max(1_000_000),
          description: z.string().trim().max(200).optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const wallet = await getOrCreateWallet(ctx.user.id);
        if (!wallet) throw new Error("Failed to create wallet");

        const currentBalance = parseFloat(wallet.balance);
        const addAmount = input.amount;
        const formattedAmount = addAmount.toFixed(2);
        const newBalance = (currentBalance + addAmount).toFixed(2);
        const newTotalTopUp = (parseFloat(wallet.totalTopUp) + addAmount).toFixed(2);

        await updateWalletBalance(ctx.user.id, newBalance);

        await createTransaction({
          userId: ctx.user.id,
          type: "topup",
          amount: formattedAmount,
          description: input.description || "شحن المحفظة",
          balanceBefore: wallet.balance,
          balanceAfter: newBalance,
        });

        return { success: true, newBalance, newTotalTopUp };
      }),
  }),

  purchases: router({
    buyPackage: protectedProcedure
      .input(
        z.object({
          packageId: z.number().int().positive(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        if (inFlightPurchases.has(ctx.user.id)) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "طلبك قيد المعالجة والتفعيل الآن في المايكروتك... يرجى الانتظار بضع ثوانٍ.",
          });
        }
        inFlightPurchases.add(ctx.user.id);

        try {
          const wallet = await getOrCreateWallet(ctx.user.id);
          if (!wallet) throw new Error("Failed to get wallet");

          const allPackages = await getActivePackages();
          const pkg = allPackages.find((p) => p.id === input.packageId);
          if (!pkg) throw new Error("Package not found");

          // Anti-duplicate protection: check if same package was purchased in last 8 seconds
          const recentPurchases = await getUserPurchases(ctx.user.id);
          const duplicated = recentPurchases.find(
            (p) =>
              p.packageId === input.packageId &&
              Date.now() - new Date(p.createdAt).getTime() < 8000
          );
          if (duplicated) {
            return {
              success: true,
              pinCode: duplicated.pinCode,
              cardPassword: duplicated.cardPassword,
              packageName: pkg.name,
              syncedToRouter: true,
              routerMessage: duplicated.routerResponse || "تم إنشاء الكرت وتفعيله بنجاح",
              loginUrl: "http://100.100.100.1",
              newBalance: wallet.balance,
              newTotalSpent: wallet.totalSpent,
            };
          }

          const currentBalance = parseFloat(wallet.balance);
          const packagePrice = parseFloat(pkg.price);

          if (currentBalance < packagePrice) {
            throw new Error("رصيدك الحالي غير كافٍ لإتمام عملية الشراء. يرجى شحن المحفظة أولاً.");
          }

          // Create card directly in MikroTik User Manager / Hotspot (strictly requires live router & live profile)
          let cardResult: Awaited<ReturnType<typeof createCardDirectlyInUserManager>>;
          try {
            cardResult = await createCardDirectlyInUserManager({
              packageId: pkg.id,
              packageName: pkg.name,
              routerProfileName: pkg.routerProfileName,
              timeLimit: pkg.timeLimit,
              dataLimit: pkg.dataLimit,
              userId: ctx.user.id,
            });
          } catch (err: any) {
            const detail =
              err instanceof RouterUnavailableError
                ? err.technicalDetail || err.message
                : err?.message || "الراوتر غير متصل";

            // Alert admin immediately so they know a customer tried buying while router/profiles were unreachable
            try {
              await createNotification({
                type: "system",
                title: "⚠️ محاولة شراء والراوتر/البروفايل غير متصل",
                content: `حاول العميل (${ctx.user.name || "عميل"}) شراء باقة (${pkg.name}) ولكن لم يتم توليد الكرت بسبب: ${detail}`,
                data: JSON.stringify({
                  userId: ctx.user.id,
                  userName: ctx.user.name,
                  packageId: pkg.id,
                  packageName: pkg.name,
                  reason: err instanceof RouterUnavailableError ? err.reason : "router_offline",
                  detail,
                }),
              });

              const { notifyAdminsPush } = await import("./pushService");
              notifyAdminsPush({
                title: "⚠️ تنبيه: الراوتر أو البروفايلات غير متصلة!",
                body: `حاول العميل (${ctx.user.name || "عميل"}) شراء باقة (${pkg.name}) وتم إظهار رسالة اعتذار له دون خصم الرصيد.`,
                url: "/admin",
                tag: `router-down-${ctx.user.id}`,
              }).catch(() => {});
            } catch (notifErr) {
              console.warn("Could not alert admin about router offline purchase attempt:", notifErr);
            }

            throw new TRPCError({
              code: "SERVICE_UNAVAILABLE",
              message: CUSTOMER_ROUTER_APOLOGY_MESSAGE,
            });
          }

          if (!cardResult || !cardResult.syncedToRouter) {
            throw new TRPCError({
              code: "SERVICE_UNAVAILABLE",
              message: CUSTOMER_ROUTER_APOLOGY_MESSAGE,
            });
          }

          const newBalance = (currentBalance - packagePrice).toFixed(2);
          const newTotalSpent = (parseFloat(wallet.totalSpent) + packagePrice).toFixed(2);

          await createPurchase({
            userId: ctx.user.id,
            packageId: input.packageId,
            pinCode: cardResult.pinCode,
            cardPassword: cardResult.cardPassword,
            amount: pkg.price,
            status: "completed",
            routerResponse: cardResult.routerMessage,
          });

          await updateWalletBalance(ctx.user.id, newBalance);

          await createTransaction({
            userId: ctx.user.id,
            type: "purchase",
            amount: pkg.price,
            description: `شراء ${pkg.name}`,
            balanceBefore: wallet.balance,
            balanceAfter: newBalance,
          });

          // Notify admin of purchase
          try {
            await createNotification({
              type: "purchase",
              title: "🛒 عملية شراء باقة كرت",
              content: `اشترى العميل (${ctx.user.name || "عميل"}) باقة (${pkg.name}) بمبلغ ${pkg.price} ر.ي - كرت رقم: ${cardResult.pinCode}`,
              data: JSON.stringify({
                userId: ctx.user.id,
                userName: ctx.user.name,
                packageName: pkg.name,
                amount: pkg.price,
                pinCode: cardResult.pinCode,
              }),
            });
          } catch (e) {
            console.warn("Could not create notification for purchase:", e);
          }

          return {
            success: true,
            pinCode: cardResult.pinCode,
            cardPassword: cardResult.cardPassword,
            packageName: pkg.name,
            syncedToRouter: cardResult.syncedToRouter,
            routerMessage: cardResult.routerMessage,
            loginUrl: cardResult.loginUrl,
            newBalance,
            newTotalSpent,
          };
        } finally {
          inFlightPurchases.delete(ctx.user.id);
        }
      }),
    getUserPurchases: protectedProcedure.query(async ({ ctx }) => {
      return await getUserPurchases(ctx.user.id);
    }),
  }),

  transactions: router({
    getHistory: protectedProcedure
      .input(
        z.object({
          limit: z.number().int().min(1).max(100).default(50),
        })
      )
      .query(async ({ ctx, input }) => {
        return await getUserTransactions(ctx.user.id, input.limit);
      }),
  }),

  admin: router({
    overview: adminProcedure
      .input(z.enum(["today", "week", "month", "all"]).default("today"))
      .query(async ({ input }) => {
        return await getAdminOverview(input);
      }),
  }),

  userManager: router({
    getConfig: adminProcedure.query(async () => {
      return await getActiveRouterConfig();
    }),
    saveConfig: adminProcedure
      .input(
        z.object({
          name: z.string().trim().max(120).optional(),
          host: z.string().trim().min(3).max(255),
          apiPort: z.preprocess((val) => {
            if (typeof val === "number" && !isNaN(val)) return val;
            if (typeof val === "string") {
              const normalized = val.replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d).toString());
              const n = parseInt(normalized, 10);
              if (!isNaN(n) && n > 0 && n <= 65535) return n;
            }
            return 8728;
          }, z.number().int().min(1).max(65535)).default(8728),
          username: z.string().trim().min(1).max(100),
          password: z.string().max(255).optional(),
          customerPassword: z.string().max(255).optional(),
          useTls: z.boolean().default(false),
          mode: z.enum(["usermanager_v6", "usermanager_v7", "hotspot", "web_api"]).default("usermanager_v6"),
          customer: z.string().trim().max(100).default("admin"),
          loginUrl: z.string().trim().max(255).default("http://100.100.100.1"),
        })
      )
      .mutation(async ({ input }) => {
        const saved = await saveRouterConfig(input);
        return { success: true, router: saved };
      }),
    testConnection: adminProcedure
      .input(
        z.object({
          host: z.string().trim().optional(),
          apiPort: z.preprocess((val) => {
            if (typeof val === "number" && !isNaN(val)) return val;
            if (typeof val === "string") {
              const normalized = val.replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d).toString());
              const n = parseInt(normalized, 10);
              if (!isNaN(n) && n > 0 && n <= 65535) return n;
            }
            return undefined;
          }, z.number().int().optional()).optional(),
          username: z.string().trim().optional(),
          password: z.string().optional(),
          useTls: z.boolean().optional(),
        }).optional()
      )
      .mutation(async ({ input }) => {
        return await testUserManagerConnection(input);
      }),
    getProfiles: adminProcedure.query(async () => {
      return await fetchAvailableProfiles();
    }),
    generateTestCard: adminProcedure
      .input(
        z.object({
          profileName: z.string().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        try {
          const result = await createCardDirectlyInUserManager({
            packageId: 0,
            packageName: "كرت فحص تجريبي من لوحة المدير",
            routerProfileName: input.profileName,
            userId: ctx.user.id,
          });
          return result;
        } catch (err: any) {
          if (err instanceof RouterUnavailableError) {
            throw new Error(err.technicalDetail || err.message);
          }
          throw err;
        }
      }),
  }),

  notifications: router({
    getMyNotifications: protectedProcedure
      .input(z.object({ limit: z.number().default(20) }).optional())
      .query(async ({ ctx, input }) => {
        return await getUserNotifications(ctx.user.id, input?.limit || 20);
      }),

    getAdminList: adminProcedure
      .input(z.object({ limit: z.number().default(40) }).optional())
      .query(async ({ input }) => {
        return await getAdminNotifications(input?.limit || 40);
      }),
    markAsRead: adminProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await markNotificationAsRead(input.id);
        return { success: true };
      }),
    markAllAsRead: adminProcedure.mutation(async () => {
      await markAllNotificationsAsRead();
      return { success: true };
    }),
    markMyAsRead: protectedProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        await markUserNotificationAsRead(input.id, ctx.user.id);
        return { success: true };
      }),
    markAllMyAsRead: protectedProcedure.mutation(async ({ ctx }) => {
      await markAllUserNotificationsAsRead(ctx.user.id);
      return { success: true };
    }),
  }),

  topUp: router({
    getDailyLimitStatus: protectedProcedure.query(async ({ ctx }) => {
      const MAX_DAILY_REQUESTS = 2;
      const usedToday = await getTodayUserTopUpCount(ctx.user.id);
      const remainingToday = Math.max(0, MAX_DAILY_REQUESTS - usedToday);
      return {
        maxDailyRequests: MAX_DAILY_REQUESTS,
        usedToday,
        remainingToday,
        canSubmit: usedToday < MAX_DAILY_REQUESTS,
      };
    }),

    submitRequest: protectedProcedure
      .input(
        z.object({
          amount: z.coerce.number().positive().finite().max(1_000_000),
          method: z.string().min(2),
          referenceNumber: z.string().optional(),
          senderName: z.string().optional(),
          notes: z.string().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const MAX_DAILY_REQUESTS = 2;
        const usedToday = await getTodayUserTopUpCount(ctx.user.id);
        if (usedToday >= MAX_DAILY_REQUESTS) {
          throw new TRPCError({
            code: "TOO_MANY_REQUESTS",
            message: `عذراً، لقد استهلكت الحد الأقصى المسموح به لطلبات الشحن اليوم (${MAX_DAILY_REQUESTS} طلبات يومياً). يرجى الانتظار حتى الغد أو متابعة طلباتك السابقة عبر التواصل مع الإدارة.`,
          });
        }

        const result = await createTopUpRequest({
          userId: ctx.user.id,
          amount: input.amount.toFixed(2),
          method: input.method,
          referenceNumber: input.referenceNumber || null,
          senderName: input.senderName || null,
          notes: input.notes || null,
          status: "pending",
        });

        // Notify admin
        try {
          await createNotification({
            type: "topup_request",
            title: "💰 طلب شحن محفظة جديد",
            content: `طلب العميل (${ctx.user.name || "عميل"}) شحن محفظته بمبلغ ${input.amount} ر.ي عبر (${input.method}) - رقم السند/الحوالة: ${input.referenceNumber || "غير محدد"}`,
            data: JSON.stringify({
              userId: ctx.user.id,
              userName: ctx.user.name,
              amount: input.amount,
              method: input.method,
              referenceNumber: input.referenceNumber,
            }),
          });

          // Send push notification to admin lockscreen
          const reqId = (result as any)?.[0]?.insertId || (result as any)?.insertId || Date.now();
          const { notifyAdminsPush } = await import("./pushService");
          notifyAdminsPush({
            title: "💰 طلب شحن محفظة جديد",
            body: `العميل (${ctx.user.name || "عميل"}) يطلب شحن ${input.amount} ر.ي عبر ${input.method}`,
            url: "/admin",
            tag: `topup-req-${reqId}`,
            data: {
              requestId: reqId,
              userId: ctx.user.id,
              amount: input.amount,
              method: input.method,
            },
          }).catch((err) => console.warn("[Push] Error notifying admins:", err));
        } catch (e) {
          console.warn("Could not create notification for top-up request:", e);
        }

        return {
          success: true,
          message: "تم إرسال طلب الشحن بنجاح! سيتم مراجعة الطلب وإضافة الرصيد إلى محفظتك فوراً.",
        };
      }),

    getMyRequests: protectedProcedure.query(async ({ ctx }) => {
      return await getUserTopUpRequests(ctx.user.id);
    }),

    getAdminRequests: adminProcedure
      .input(z.object({ status: z.enum(["pending", "approved", "rejected"]).optional() }).optional())
      .query(async ({ input }) => {
        return await getTopUpRequests(input?.status);
      }),

    approve: adminProcedure
      .input(
        z.object({
          requestId: z.number(),
          adminNotes: z.string().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        return await approveTopUpRequest(input.requestId, ctx.user.id, input.adminNotes);
      }),

    reject: adminProcedure
      .input(
        z.object({
          requestId: z.number(),
          reason: z.string().min(2, "يرجى كتابة سبب الرفض"),
        })
      )
      .mutation(async ({ ctx, input }) => {
        return await rejectTopUpRequest(input.requestId, ctx.user.id, input.reason);
      }),
  }),

  usersAdmin: router({
    list: adminProcedure.query(async () => {
      return await getAllUsersForAdmin();
    }),
    delete: adminProcedure
      .input(z.object({ userId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        return await deleteUserFromAdmin(input.userId, ctx.user.id);
      }),
    setBlockStatus: adminProcedure
      .input(
        z.object({
          userId: z.number(),
          status: z.enum(["active", "blocked"]),
        })
      )
      .mutation(async ({ ctx, input }) => {
        return await toggleUserBlockStatus(input.userId, input.status, ctx.user.id);
      }),
    directDeposit: adminProcedure
      .input(
        z.object({
          userId: z.number().int().positive(),
          amount: z.number().positive(),
          paymentMethod: z.string().optional(),
          notes: z.string().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        return await createCustomerDirectDeposit({
          ...input,
          adminId: ctx.user.id,
        });
      }),
    freeGiftDeposit: adminProcedure
      .input(
        z.object({
          userId: z.number().int().positive(),
          amount: z.number().positive("يرجى إدخال مبلغ هدية صحيح أكبر من صفر"),
          notes: z.string().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        return await createCustomerFreeGiftDeposit({
          ...input,
          adminId: ctx.user.id,
        });
      }),
    addPreviousDebt: adminProcedure
      .input(
        z.object({
          userId: z.number().int().positive(),
          amount: z.number().positive("يرجى إدخال مبلغ حساب آجل صحيح أكبر من صفر"),
          notes: z.string().optional(),
          notifyCustomer: z.boolean().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        return await createCustomerPreviousDebt({
          ...input,
          adminId: ctx.user.id,
        });
      }),
    sendDebtReminder: adminProcedure
      .input(z.object({ userId: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        return await sendDebtReminderToCustomer({
          userId: input.userId,
          adminId: ctx.user.id,
        });
      }),
    sendBulkDebtReminders: adminProcedure.mutation(async ({ ctx }) => {
      return await sendBulkDebtReminders({
        adminId: ctx.user.id,
      });
    }),
    getDebtReminderSchedule: adminProcedure.query(async () => {
      const { getDebtReminderSchedule } = await import("./debtReminderScheduler");
      return await getDebtReminderSchedule();
    }),
    updateDebtReminderSchedule: adminProcedure
      .input(
        z.object({
          isEnabled: z.boolean(),
          yemenHour: z.number().int().min(0).max(23).optional(),
          yemenMinute: z.number().int().min(0).max(59).optional(),
        })
      )
      .mutation(async ({ input }) => {
        const { updateDebtReminderSchedule } = await import("./debtReminderScheduler");
        return await updateDebtReminderSchedule(input);
      }),
    receiptVoucher: adminProcedure
      .input(
        z.object({
          userId: z.number().int().positive(),
          amount: z.number().positive(),
          paymentMethod: z.string().optional(),
          referenceNumber: z.string().optional(),
          notes: z.string().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        return await createCustomerReceiptVoucher({
          ...input,
          adminId: ctx.user.id,
        });
      }),
    getStatement: adminProcedure
      .input(z.object({ userId: z.number().int().positive() }))
      .query(async ({ input }) => {
        return await getCustomerFinancialStatement(input.userId);
      }),
    resetPassword: adminProcedure
      .input(
        z.object({
          userId: z.number().int().positive(),
          newPassword: z.string().trim().min(4, "كلمة المرور يجب أن لا تقل عن 4 خانات").max(100),
        })
      )
      .mutation(async ({ ctx, input }) => {
        return await adminResetUserPassword({
          userId: input.userId,
          newPassword: input.newPassword,
          adminId: ctx.user.id,
        });
      }),
    createAccount: adminProcedure
      .input(
        z.object({
          name: z.string().min(3, "الاسم مطلوب (3 أحرف على الأقل)"),
          phone: z.string().min(6, "رقم الهاتف مطلوب"),
          password: z.string().optional(),
          initialDeposit: z.number().nonnegative().optional(),
          paymentMethod: z.string().optional(),
          notes: z.string().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        return await createCustomerAccountFromAdmin({
          ...input,
          adminId: ctx.user.id,
        });
      }),
  }),

  paymentMethods: router({
    getAllActive: publicProcedure.query(async () => {
      return await getAllActivePaymentMethods();
    }),
    getAllForAdmin: adminProcedure.query(async () => {
      return await getAllPaymentMethodsForAdmin();
    }),
    create: adminProcedure
      .input(
        z.object({
          name: z.string().min(2, "يرجى كتابة اسم البنك أو طريقة الدفع"),
          type: z.enum(["bank", "transfer", "wallet", "cash", "other"]).default("bank"),
          accountNumber: z.string().min(1, "يرجى كتابة رقم الحساب أو الآيبان"),
          accountHolder: z.string().optional(),
          instructions: z.string().optional(),
          icon: z.string().default("🏦"),
          isActive: z.boolean().default(true),
          sortOrder: z.number().int().default(0),
        })
      )
      .mutation(async ({ input }) => {
        return await createPaymentMethod(input);
      }),
    update: adminProcedure
      .input(
        z.object({
          id: z.number().int().positive(),
          name: z.string().min(2).optional(),
          type: z.enum(["bank", "transfer", "wallet", "cash", "other"]).optional(),
          accountNumber: z.string().min(1).optional(),
          accountHolder: z.string().optional(),
          instructions: z.string().optional(),
          icon: z.string().optional(),
          isActive: z.boolean().optional(),
          sortOrder: z.number().int().optional(),
        })
      )
      .mutation(async ({ input }) => {
        const { id, ...data } = input;
        return await updatePaymentMethod(id, data);
      }),
    delete: adminProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ input }) => {
        return await deletePaymentMethod(input.id);
      }),
  }),

  pushNotifications: router({
    getPublicKey: publicProcedure.query(async () => {
      const { getVapidPublicKey } = await import("./pushService");
      return { publicKey: getVapidPublicKey() };
    }),
    subscribe: protectedProcedure
      .input(
        z.object({
          endpoint: z.string().min(1),
          p256dh: z.string().min(1),
          auth: z.string().min(1),
          userAgent: z.string().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const { savePushSubscription } = await import("./db");
        await savePushSubscription({
          userId: ctx.user.id,
          endpoint: input.endpoint,
          p256dh: input.p256dh,
          auth: input.auth,
          userAgent: input.userAgent,
        });
        return { success: true };
      }),
    unsubscribe: protectedProcedure
      .input(z.object({ endpoint: z.string().min(1) }))
      .mutation(async ({ input }) => {
        const { removePushSubscription } = await import("./db");
        await removePushSubscription(input.endpoint);
        return { success: true };
      }),
    sendTest: protectedProcedure.mutation(async ({ ctx }) => {
      const { notifyUserPush } = await import("./pushService");
      const sentCount = await notifyUserPush(ctx.user.id, {
        title: "🔔 إشعار تجريبي من الشامل",
        body: `مرحباً بك يا ${ctx.user.name || "عزيزنا"}! إشعارات شاشة الجوال تعمل على جهازك بنجاح تام وسرعة فائقة.`,
        url: ctx.user.role === "admin" ? "/admin" : "/wallet",
        tag: `test-push-${Date.now()}`,
      });
      return { success: true, sentCount };
    }),
    getBroadcastStats: adminProcedure.query(async () => {
      const { getBroadcastOverviewStats } = await import("./db");
      return await getBroadcastOverviewStats();
    }),
    sendBroadcast: adminProcedure
      .input(
        z.object({
          title: z.string().trim().min(2, "يرجى كتابة عنوان الإشعار").max(120, "العنوان طويل جداً"),
          body: z.string().trim().min(4, "يرجى كتابة نص الإشعار").max(500, "نص الإشعار طويل جداً"),
          url: z.string().optional(),
          includeAdminCopy: z.boolean().default(true),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const { broadcastPushToAllUsers } = await import("./pushService");
        const { recordBroadcastCampaign } = await import("./db");

        const pushResult = await broadcastPushToAllUsers(
          {
            title: input.title,
            body: input.body,
            url: input.url || "/",
            tag: `promo-broadcast-${Date.now()}`,
            data: { type: "broadcast_promotion" },
          },
          input.includeAdminCopy
        );

        const campaignRecord = await recordBroadcastCampaign({
          adminId: ctx.user.id,
          title: input.title,
          body: input.body,
          url: input.url || "/",
          deliveredPushCount: pushResult.deliveredCount,
          totalDevices: pushResult.totalDevices,
        });

        return {
          success: true,
          deliveredPushCount: pushResult.deliveredCount,
          totalDevices: pushResult.totalDevices,
          totalCustomersNotified: campaignRecord.totalCustomersNotified,
        };
      }),
    getFridaySchedule: adminProcedure.query(async () => {
      const { getFridayDuaSchedule } = await import("./fridayScheduler");
      return await getFridayDuaSchedule();
    }),
    updateFridaySchedule: adminProcedure
      .input(
        z.object({
          isEnabled: z.boolean(),
          yemenHour: z.number().int().min(0).max(23),
          yemenMinute: z.number().int().min(0).max(59),
          customTitle: z.string().max(160).nullable().optional(),
          customBody: z.string().max(500).nullable().optional(),
        })
      )
      .mutation(async ({ input }) => {
        const { updateFridayDuaSchedule } = await import("./fridayScheduler");
        return await updateFridayDuaSchedule(input);
      }),
  }),

  referrals: router({
    getMyStats: protectedProcedure.query(async ({ ctx }) => {
      const { getUserReferralStats } = await import("./db");
      return await getUserReferralStats(ctx.user.id);
    }),
  }),
});

export type AppRouter = typeof appRouter;
