import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import helmet from "helmet";
import path from "node:path";
import { fileURLToPath } from "node:url";
import researchRoute from "./routes/research.js";
import chatRoute from "./routes/chat.js";
export { validateString } from "./utils/validation.js";

dotenv.config();

// Simple in-memory rate limiter (per IP)
function createRateLimit(maxRequests, windowMs) {
  const rateLimitMap = new Map();
  const timer = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [ip, times] of rateLimitMap.entries()) {
      const filtered = times.filter((t) => t > cutoff);
      if (filtered.length === 0) rateLimitMap.delete(ip);
      else rateLimitMap.set(ip, filtered);
    }
  }, Math.min(windowMs, 5 * 60 * 1000));
  timer.unref();

  return (req, res, next) => {
    const ip = req.ip || req.socket?.remoteAddress || "unknown";
    const now = Date.now();
    const windowStart = now - windowMs;
    const requests = (rateLimitMap.get(ip) || []).filter((t) => t > windowStart);
    if (requests.length >= maxRequests) {
      return res.status(429).json({ error: "Too many requests. Please wait a moment and try again." });
    }
    requests.push(now);
    rateLimitMap.set(ip, requests);
    next();
  };
}

export function createApp() {
  const app = express();
  const allowedOrigins = process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean)
    : ["http://localhost:5173", "http://localhost:3000"];

  // ── Middleware ────────────────────────────────────────────────────────────
  app.use(helmet());
  app.use(cors({ origin: allowedOrigins }));
  app.use(express.json({ limit: "50kb" }));

  // ── Routes ────────────────────────────────────────────────────────────────
  app.use("/api/research", createRateLimit(10, 60 * 60 * 1000), researchRoute);
  app.use("/api/chat", createRateLimit(60, 60 * 60 * 1000), chatRoute);

  // ── Health check ──────────────────────────────────────────────────────────
  app.get("/health", (req, res) => {
    res.json({
      status: "ok",
      timestamp: new Date().toISOString(),
      env: {
        gemini: !!process.env.GEMINI_API_KEY,
        openrouter: !!process.env.OPENROUTER_API_KEY,
        tavily: !!process.env.TAVILY_API_KEY,
      },
    });
  });

  app.get("/", (req, res) => res.send("🚀 MarketLens Backend Running"));

  // ── Global error handler ──────────────────────────────────────────────────
  app.use((err, req, res, _next) => {
    console.error("[ERROR]", err.message);
    res.status(err.status || 500).json({ error: "Internal server error" });
  });

  return app;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  const app = createApp();
  const PORT = process.env.PORT || 3001;
  const server = app.listen(PORT, () => {
    console.log(`✅ MarketLens backend running → http://localhost:${PORT}`);
    if (!process.env.GEMINI_API_KEY && !process.env.OPENROUTER_API_KEY) {
      console.warn("⚠️  Neither GEMINI_API_KEY nor OPENROUTER_API_KEY is set");
    }
    if (!process.env.TAVILY_API_KEY) console.warn("⚠️  TAVILY_API_KEY not set");
  });

  server.on("error", (e) => {
    if (e.code === "EADDRINUSE") {
      console.error(`\n❌ Error: Port ${PORT} is already in use.`);
      process.exit(1);
    } else {
      console.error(e);
    }
  });
}
