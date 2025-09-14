import express from "express";
import cors from "cors";
import morgan from "morgan";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import axios from "axios";
import { z } from "zod";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());
app.use(morgan("dev"));

const DATA_DIR = path.join(__dirname, "data");
const APPROVALS_FILE = path.join(DATA_DIR, "approvals.json");
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(APPROVALS_FILE)) fs.writeFileSync(APPROVALS_FILE, JSON.stringify({ approved: {} }, null, 2));
const readApprovals = () => JSON.parse(fs.readFileSync(APPROVALS_FILE, "utf-8"));
const writeApprovals = (state) => fs.writeFileSync(APPROVALS_FILE, JSON.stringify(state, null, 2));

// Hostaway schema and normalization
const hostawaySchema = z.object({
  status: z.string().optional(),
  result: z.array(z.object({
    id: z.number(),
    type: z.string().optional(),
    status: z.string().nullable().optional(),
    rating: z.number().nullable().optional(),
    publicReview: z.string().nullable().optional(),
    reviewCategory: z.array(z.object({
      category: z.string(),
      rating: z.number().nullable().optional()
    })).nullable().optional(),
    submittedAt: z.string().nullable().optional(),
    guestName: z.string().nullable().optional(),
    listingName: z.string().nullable().optional(),
    listingId: z.number().optional()
  }))
});

function normalizeHostaway(raw) {
  const parsed = hostawaySchema.safeParse(raw);
  if (!parsed.success) throw new Error("Invalid Hostaway payload");
  const data = parsed.data;

  const normalized = data.result.map(r => {
    const categories = {};
    const cats = Array.isArray(r.reviewCategory) ? r.reviewCategory : [];
    let total = 0, count = 0;
    for (const c of cats) {
      categories[c.category] = c.rating ?? null;
      if (typeof c.rating === "number") { total += c.rating; count += 1; }
    }
    const overallRating = count > 0 ? Number((total / count).toFixed(2)) : (typeof r.rating === "number" ? r.rating : null);

    return {
      id: r.id,
      source: "Hostaway",
      type: r.type || "guest-to-host",
      status: r.status ?? "unknown",
      overallRating,
      categories,
      text: r.publicReview ?? "",
      submittedAt: r.submittedAt ? new Date(r.submittedAt).toISOString() : null,
      guestName: r.guestName ?? null,
      listingName: r.listingName ?? "Unknown Listing",
      listingId: r.listingId ?? null,
      approved: false
    };
  });
  return normalized;
}

// GET /api/reviews/hostaway (with optional passthrough)
app.get("/api/reviews/hostaway", async (req, res) => {
  try {
    const { HOSTAWAY_URL, HOSTAWAY_API_KEY, HOSTAWAY_ACCOUNT_ID, HOSTAWAY_AUTH_STYLE } = process.env;
    let raw;

    if (HOSTAWAY_URL) {
      const style = (HOSTAWAY_AUTH_STYLE || "auto").toLowerCase();
      const u = new URL(HOSTAWAY_URL);

      if (HOSTAWAY_ACCOUNT_ID && !u.searchParams.has("accountId")) {
        u.searchParams.set("accountId", HOSTAWAY_ACCOUNT_ID);
      }

      const headers = {};
      if (style === "bearer" || style === "auto") {
        if (HOSTAWAY_API_KEY) headers["Authorization"] = `Bearer ${HOSTAWAY_API_KEY}`;
      }
      if (style === "x-api-key" || style === "auto") {
        if (HOSTAWAY_API_KEY) headers["X-API-KEY"] = HOSTAWAY_API_KEY;
        if (HOSTAWAY_ACCOUNT_ID) headers["X-ACCOUNT-ID"] = HOSTAWAY_ACCOUNT_ID;
      }
      if (style === "basic") {
        const basic = Buffer.from(`${HOSTAWAY_ACCOUNT_ID || ""}:${HOSTAWAY_API_KEY || ""}`).toString("base64");
        headers["Authorization"] = `Basic ${basic}`;
      }
      if (style === "query") {
        if (HOSTAWAY_API_KEY && !u.searchParams.has("apiKey")) {
          u.searchParams.set("apiKey", HOSTAWAY_API_KEY);
        }
      }

      try {
        const resp = await axios.get(u.toString(), { headers, timeout: 10000 });
        raw = resp.data;
      } catch (e) {
        console.warn("[Hostaway passthrough failed]", e?.response?.status, e?.message);
        const mock = JSON.parse(fs.readFileSync(path.join(__dirname, "mock", "hostaway.json"), "utf-8"));
        raw = mock;
      }
    } else {
      const mock = JSON.parse(fs.readFileSync(path.join(__dirname, "mock", "hostaway.json"), "utf-8"));
      raw = mock;
    }

    const normalized = normalizeHostaway(raw);
    const approvals = readApprovals().approved || {};
    const withApprovals = normalized.map(r => ({ ...r, approved: Boolean(approvals[r.id]) }));

    const listings = {};
    withApprovals.forEach(r => {
      const key = r.listingName || "Unknown Listing";
      if (!listings[key]) listings[key] = { listingName: key, totalReviews: 0, avgRating: null, approvedCount: 0 };
      const l = listings[key];
      l.totalReviews += 1;
      if (typeof r.overallRating === "number") {
        const prevSum = (l.avgRating ?? 0) * (l._ratedCount ?? 0);
        const nextCount = (l._ratedCount ?? 0) + 1;
        l._ratedCount = nextCount;
        l.avgRating = Number(((prevSum + r.overallRating) / nextCount).toFixed(2));
      }
      if (r.approved) l.approvedCount += 1;
    });
    Object.values(listings).forEach(l => delete l._ratedCount);

    res.json({ status: "ok", source: "Hostaway", count: withApprovals.length, listings: Object.values(listings), reviews: withApprovals });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: "error", message: err.message });
  }
});

// Approvals
app.post("/api/reviews/approve", (req, res) => {
  try {
    const { id, approved } = req.body || {};
    if (typeof id !== "number" || typeof approved !== "boolean") {
      return res.status(400).json({ status: "error", message: "Invalid body" });
    }
    const state = readApprovals();
    state.approved[id] = approved;
    writeApprovals(state);
    res.json({ status: "ok" });
  } catch (e) {
    res.status(500).json({ status: "error", message: e.message });
  }
});

// Approved-only
app.get("/api/reviews/approved", (req, res) => {
  try {
    const mock = JSON.parse(fs.readFileSync(path.join(__dirname, "mock", "hostaway.json"), "utf-8"));
    const normalized = normalizeHostaway(mock);
    const approvals = readApprovals().approved || {};
    const approvedReviews = normalized.map(r => ({ ...r, approved: Boolean(approvals[r.id]) })).filter(r => r.approved);
    res.json({ status: "ok", reviews: approvedReviews });
  } catch (e) {
    res.status(500).json({ status: "error", message: e.message });
  }
});

// Google Reviews exploration (optional)
app.get("/api/reviews/google", async (req, res) => {
  const { GOOGLE_PLACES_API_KEY, GOOGLE_PLACE_ID } = process.env;
  try {
    let details;
    if (!GOOGLE_PLACES_API_KEY || !GOOGLE_PLACE_ID || req.query.mock === "1") {
      const mock = {
        result: {
          rating: 4.6,
          user_ratings_total: 237,
          reviews: [
            { time: 1726204800, rating: 5, text: "Amazing stay — spotless, great location!", author_name: "Alex Chen" },
            { time: 1723680000, rating: 4, text: "Comfortable and well-located.", author_name: "Priya S" }
          ]
        }
      };
      details = mock.result;
    } else {
      const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${GOOGLE_PLACE_ID}&fields=rating,reviews,user_ratings_total&key=${GOOGLE_PLACES_API_KEY}`;
      const resp = await axios.get(url, { timeout: 10000 });
      details = resp.data?.result;
    }
    const reviews = (details?.reviews || []).map((r, idx) => ({
      id: r.time || idx,
      source: "Google",
      type: "guest-to-host",
      status: "published",
      overallRating: r.rating ?? null,
      categories: {},
      text: r.text ?? "",
      submittedAt: r.time ? new Date(r.time * 1000).toISOString() : null,
      guestName: r.author_name ?? "Anonymous",
      listingName: "Google Place",
      listingId: null,
      approved: false
    }));
    res.json({ status: "ok", source: "Google", rating: details?.rating ?? null, count: reviews.length, reviews });
  } catch (err) {
    res.status(500).json({ status: "error", message: err.message });
  }
});

// ---- Serve built React app (Render-ready single origin too) ----
const clientDist = path.join(__dirname, "..", "client", "dist");
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get("*", (req, res) => {
    if (req.path.startsWith("/api")) return res.status(404).end();
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Server listening at http://localhost:${PORT}`);
});
