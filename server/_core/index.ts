import "dotenv/config";
import express from "express";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerStorageProxy } from "./storageProxy";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { pingDatabase } from "../db";
import { startFridayDuaScheduler } from "../fridayScheduler";
import { startDebtReminderScheduler } from "../debtReminderScheduler";
import path from "path";
import fs from "fs";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const app = express();
  const server = createServer(app);
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  registerStorageProxy(app);
  registerOAuthRoutes(app);

  // Serve uploaded images statically
  const uploadsDir = path.resolve(process.cwd(), "uploads");
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  app.use("/uploads", express.static(uploadsDir));

  // Fast health & keep-alive endpoint (supports 24/7 uptime monitors like UptimeRobot / cron-job.org)
  app.get("/api/health", async (req, res) => {
    const checkDb = req.query.db !== "0";
    const dbOk = checkDb ? await pingDatabase() : true;
    res.status(200).json({
      ok: true,
      db: dbOk ? "warm" : "warming",
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);

    // Warm up database connection pool immediately on startup
    void pingDatabase();

    // Start weekly automatic Friday dua notification scheduler (Yemen time UTC+3)
    startFridayDuaScheduler();
    // Start bi-monthly automatic deferred-debt payment reminder scheduler (1st & 15th Yemen time)
    startDebtReminderScheduler();

    // Keep MySQL pool & TiDB Cloud Serverless warm 24/7 (every 4 minutes)
    const dbWarmTimer = setInterval(() => {
      void pingDatabase();
    }, 4 * 60 * 1000);
    dbWarmTimer.unref?.();

    // Self keep-alive ping on Render / cloud hosts (every 9 minutes)
    const externalUrl = (
      process.env.RENDER_EXTERNAL_URL ||
      process.env.KEEP_ALIVE_URL ||
      (process.env.RENDER ? "https://al-shamel-net.onrender.com" : "")
    ).replace(/\/$/, "");

    if (externalUrl) {
      const keepAliveTimer = setInterval(() => {
        fetch(`${externalUrl}/api/health`)
          .then((r) => {
            if (!r.ok) console.warn(`[KeepAlive] Health ping returned ${r.status}`);
          })
          .catch((err) => {
            console.warn("[KeepAlive] Self-ping warning:", err?.message || err);
          });
      }, 9 * 60 * 1000);
      keepAliveTimer.unref?.();
    }
  });
}

startServer().catch(console.error);
