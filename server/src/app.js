import cors from "cors";
import express from "express";
import helmet from "helmet";
import { pool } from "./db/pool.js";

const app = express();

const allowedOrigins = (process.env.CLIENT_ORIGIN ?? "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    // Allow non-browser requests (such as curl and health checks) without an Origin header.
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
      return;
    }

    callback(new Error("Origin not allowed by CORS"));
  },
}));
app.use(express.json({ limit: "100kb" }));

app.get("/api/health", async (_request, response) => {
  if (!process.env.DATABASE_URL) {
    response.status(503).json({
      status: "error",
      services: { api: "ok", database: "unconfigured" },
    });
    return;
  }

  try {
    await pool.query("SELECT 1");
    response.status(200).json({
      status: "ok",
      services: { api: "ok", database: "ok" },
    });
  } catch {
    response.status(503).json({
      status: "error",
      services: { api: "ok", database: "unavailable" },
    });
  }
});

app.use((_request, response) => {
  response.status(404).json({ error: "Route not found" });
});

app.use((error, _request, response, _next) => {
  if (error.message === "Origin not allowed by CORS") {
    response.status(403).json({ error: "Origin not allowed" });
    return;
  }

  if (error instanceof SyntaxError && "body" in error) {
    response.status(400).json({ error: "Invalid JSON request body" });
    return;
  }

  console.error("Unhandled API error.", error.message);
  response.status(500).json({ error: "Internal server error" });
});

export default app;
