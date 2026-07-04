# Last-Mile Delivery Tracker

A full-stack MERN platform for delivery management with auto-calculated charges,
geospatial agent auto-assignment, an immutable order tracking timeline, and
automated email notifications.

## Structure

```
/server   Node + Express + Mongoose REST API
/client   Vite + React frontend
```

## 1. Backend setup

```bash
cd server
npm install
cp .env.example .env   # then edit MONGO_URI, JWT_SECRET, EMAIL_USER/EMAIL_PASS
npm run seed            # seeds zones, rate cards and demo accounts
npm run dev              # starts the API on http://localhost:5000
```

Demo accounts created by the seed script (password for all: `Passw0rd!`):

| Role            | Email                  |
|-----------------|------------------------|
| Admin           | admin@lastmile.com     |
| Delivery Agent  | agent1@lastmile.com    |
| Delivery Agent  | agent2@lastmile.com    |
| Customer        | customer@lastmile.com  |

### Email (Nodemailer)
Set `EMAIL_USER` / `EMAIL_PASS` in `server/.env` to a Gmail address and an
[App Password](https://myaccount.google.com/apppasswords) (not your normal
password - Google blocks plain password SMTP login). If these are left blank,
emails are simulated and logged to the console instead of failing the request.

## 2. Frontend setup

```bash
cd client
npm install
cp .env.example .env   # VITE_API_URL defaults to http://localhost:5000/api
npm run dev              # starts the app on http://localhost:5173
```

## Key features implemented

- **Rate Calculation Engine** (`server/utils/rateEngine.js`): volumetric weight
  `(L*B*H)/5000`, bills on the higher of actual vs volumetric weight, resolves
  zone-based `RateCard` documents, applies COD surcharges.
- **Auto-Assignment Engine** (`server/utils/assignmentEngine.js`): uses a MongoDB
  `$nearSphere` query against a `2dsphere` index on `User.currentLocation` to
  find the nearest available `delivery_agent`.
- **Immutable Tracking History**: `Order.trackingHistory` is an append-only
  array (`{ status, timestamp, actor }`) - entries are only ever pushed, never
  edited or removed.
- **Failed Delivery Flow**: marking an order `Failed` automatically flags it for
  reschedule, computes a new delivery date, re-runs the geospatial assignment
  (excluding the agent who just failed), and emails the customer via Nodemailer.
- **Role-Based JWT Auth** (`server/middleware/auth.js`): `protect` + `authorize(...roles)`
  guard every order/admin route for `admin`, `customer`, and `delivery_agent`.

## API quick reference

- `POST /api/auth/register` / `POST /api/auth/login` / `GET /api/auth/me`
- `POST /api/orders/quote` - preview charges
- `POST /api/orders` - create an order (auto-assigns nearest agent)
- `GET /api/orders` - role-scoped order list
- `PATCH /api/orders/:id/status` - lifecycle transitions (agent/admin)
- `GET /api/orders/:id/timeline` - immutable tracking history
- `GET /api/admin/zones|rate-cards|agents` - admin configuration data
