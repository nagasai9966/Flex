# Flex Living — Reviews Dashboard (v3.4, Render-ready)

- Dashboard with filters (rating, category, channel, date), sorting, trends, approvals.
- Property Page (`/property`) shows approved-only reviews.
- Hostaway passthrough + mock fallback; Google Reviews exploration with `?mock=1`.
- Server also serves built client (single-origin).

## Run locally
### Server
cd server && npm install && npm run dev
### Client
cd client && npm install && npm run dev

## Deploy (Render)
Build command:
npm --prefix server ci && npm --prefix client ci && npm --prefix client run build
Start command:
node server/server.js
