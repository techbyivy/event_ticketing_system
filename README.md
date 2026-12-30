# Event Ticketing System

A web app where organisers publish events and attendees buy tickets with M-Pesa. Each ticket has a unique code (shown as a QR code) that the organiser verifies at the door.

Built for the Future Labs Africa Month 2 project.

- **Live app:** _(add link)_
- **Live API:** _(add link)_

## Team

| Member | Role | Contribution |
|---     |---   |---           |
| Ivy Nyambura Kabura | Backend | Database, REST API, auth, events, bookings, M-Pesa payments, tickets, check-in, dashboard, deployment |
|---|---|---|
| Ivy Nyambura Kabura | Backend | Database design, REST API, authentication, events, bookings with capacity locking, M-Pesa payments, tickets and emails, check-in, dashboard, API deployment |
| Gitonga Phylis | Frontend | React UI, event browsing, search & filters, event details, booking flow, ticket display, organiser dashboard UI, responsive styling |

## Features

- Sign up, log in and log out with two roles: **organiser** and **attendee**
- Organisers create, edit and delete their own events, with ticket types, prices and capacity
- Anyone can browse upcoming events and search or filter them
- Attendees book tickets; the system never sells more than the capacity
- Payment by M-Pesa (Daraja sandbox STK push); tickets are issued only after payment is confirmed
- Each ticket has a unique code with a QR image, shown in the attendee's account and emailed to them
- Organiser check-in: a ticket can be used only once
- Organiser dashboard: tickets sold, remaining capacity, revenue and check-ins per event
- Organiser dashboard: tickets sold, remaining capacity, revenue and check-ins per event _(coming soon)_

## Tech stack

- **Frontend:** React
- **Backend:** Node.js, Express 5
- **Database:** PostgreSQL
- **Auth:** bcrypt password hashing, JWT tokens
- **Payments:** Safaricom Daraja (M-Pesa Express / STK push)
- **Email:** Brevo transactional email API
- **QR codes:** `qrcode` package

## Project structure

```
event_ticketing_system/
├── frontend/
│   ├── public/ (favicon.svg, icon.svg)
│   ├── src/
│   │   ├── pages/ (AttendeeDashboard.jsx, TempLogin.jsx, TempSignup.jsx)
│   │   ├── services/ (api.js - backend connection)
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── backend/
│   ├── controllers/
│   ├── db/            (db.js, schema.sql)
│   ├── middleware/
│   ├── routes/
│   ├── services/      (Daraja and email)
│   └── index.js
├── docs/
│   └── screenshots/
└── README.md
```

## Setup

### Requirements
Node.js 18+, PostgreSQL, Git. For payments: a Safaricom Daraja sandbox app and ngrok. For email: a Brevo account.

### 1. Clone
```bash
git clone https://github.com/techbyivy/event_ticketing_system.git
cd event_ticketing_system
```

### 2. Backend
```bash
cd backend
npm install
```

Create a PostgreSQL database (for example `event_ticketing_system`), then run `backend/db/schema.sql` in it (pgAdmin Query Tool or `psql`).

Copy `.env.example` to `.env` and fill it in:

| Variable | Meaning |
|---|---|
| `PORT` | API port (5000) |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | PostgreSQL connection (`DB_NAME` is the database you created) |
| `DATABASE_URL` | Optional. A full connection URL, used instead of the five `DB_` values when set (for example on a hosting platform) |
| `JWT_SECRET` | Long random string for signing tokens |
| `DARAJA_CONSUMER_KEY`, `DARAJA_CONSUMER_SECRET` | From your Daraja app |
| `DARAJA_SHORTCODE` | `174379` (sandbox) |
| `DARAJA_PASSKEY` | Sandbox passkey from Daraja |
| `CALLBACK_URL` | Public HTTPS URL of `/api/payments/mpesa/callback` |
| `BREVO_API_KEY` | API key from Brevo (SMTP & API) |
| `EMAIL_FROM` | Sender address verified in Brevo |
| `EMAIL_FROM_NAME` | Sender display name |

Generate a `JWT_SECRET` with:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```


Generate a `JWT_SECRET` with:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Run the API (always from inside the `backend` folder):
```bash
npm run dev
```
Check it at `http://localhost:5000/api/health`.

The Daraja and Brevo values are only needed to test payments and emails. Accounts, events and bookings work without them.

### 3. M-Pesa callback (local testing)
Safaricom cannot reach `localhost`, so run `ngrok http 5000` in its own terminal and leave it open. Put the HTTPS address plus `/api/payments/mpesa/callback` in `CALLBACK_URL`, and restart the server. The free ngrok address changes every time ngrok restarts, so update `CALLBACK_URL` each time.
Safaricom cannot reach `localhost`, so run `ngrok http 5000`, put the HTTPS address plus `/api/payments/mpesa/callback` in `CALLBACK_URL`, and restart the server. The free ngrok address changes every time ngrok restarts, so update `CALLBACK_URL` each time.

### 4. Frontend
```bash
cd frontend
npm install
npm run dev
```

## API reference

Base URL: `http://localhost:5000/api`

### Conventions
- All requests and responses are JSON.
- Protected routes need the header `Authorization: Bearer <token>`. The token comes from signup or login. To log out, the frontend deletes the token.
- Dates are **UTC ISO strings**. The frontend converts them to `Africa/Nairobi` for display.
- **Event dates must include a time and the Kenya offset**, for example `2026-12-30T18:00:00+03:00`. A date alone (`2026-12-30`) is saved as midnight.
- Money is whole KES numbers.
- Phone numbers use the format `2547XXXXXXXX`.
- Errors always look like `{ "error": "message" }` with the right status: 400 invalid input, 401 not logged in, 403 not allowed, 404 not found, 409 conflict (for example sold out).

### Auth

| Method | URL | Access | Body | Returns |
|---|---|---|---|---|
| POST | `/auth/signup` | public | `{ name, email, password, role }` (role: `organiser` or `attendee`; password at least 8 characters) | `{ token, user }` |
| POST | `/auth/login` | public | `{ email, password }` | `{ token, user }` |
| GET | `/auth/me` | logged in | | `{ loggedInAs: { id, role } }` |
| DELETE | `/auth/me` | logged in | `{ password }` | `{ message }` (blocked with 409 if the account has paid bookings) |

`user` is `{ id, name, email, role }`.

### Events

| Method | URL | Access | Notes |
|---|---|---|---|
| GET | `/events` | public | Query: `?search=&venue=&date=YYYY-MM-DD`. Returns `[ { id, title, date, venue, minPrice, remaining } ]` (upcoming events only) |
| GET | `/events/mine` | organiser | The organiser's own events: `[ { id, title, date, venue } ]` |
| GET | `/events/:id` | public | `{ id, organiserId, title, description, date, venue, ticketTypes: [ { id, name, price, capacity, remaining } ] }` |
| POST | `/events` | organiser | `{ title, description, date, venue, ticketTypes: [ { name, price, capacity } ] }`. Price and capacity must be whole numbers. Date must be in the future |
| PUT | `/events/:id` | owner only | Any of `title`, `description`, `date`, `venue` |
| DELETE | `/events/:id` | owner only | Blocked with 409 if the event has paid bookings |
| GET | `/events/:id/dashboard` | owner only | See "Dashboard" below |

### Bookings

| Method | URL | Access | Notes |
|---|---|---|---|
| POST | `/bookings` | attendee | `{ ticketTypeId, quantity, phone }` (quantity 1 to 10). Reserves the seats for 10 minutes. Returns `{ bookingId, status, totalAmount, expiresAt }`. 409 if sold out |
| GET | `/bookings` | attendee | The attendee's own bookings: `[ { bookingId, status, quantity, totalAmount, expiresAt, eventId, eventTitle, date, ticketType } ]` |
| GET | `/bookings/:id` | attendee (owner) | `{ bookingId, status, quantity, totalAmount, expiresAt }` |

Booking status is one of `pending`, `paid`, `failed`, `expired`.

### Payments

| Method | URL | Access | Notes |
|---|---|---|---|
| POST | `/payments/mpesa/pay` | attendee (owner of the booking) | `{ bookingId }`. Sends the STK push PIN prompt to the booking's phone |
| POST | `/payments/mpesa/callback` | Safaricom only | Receives the payment result, issues the tickets and emails them. The frontend never calls this |

### Tickets

| Method | URL | Access | Notes |
|---|---|---|---|
| GET | `/tickets/mine` | attendee | `[ { id, code, used, bookingId, eventTitle, date, venue, ticketTypeName, qr } ]`. `qr` is a ready-to-use image (data URL), so show it with `<img src={ticket.qr} />` |

### Check-in

| Method | URL | Access | Notes |
|---|---|---|---|
| POST | `/checkin` | organiser (owner of the event) | `{ code }`. Success: `{ valid: true, id, checkedInAt, attendeeName, ticketType, eventTitle }`. Failures return `{ valid: false, error }`: 404 not found, 403 not one of your events, 409 already used (includes `usedAt`) |

The QR code contains only the ticket code string. A scanner returns that text, which is sent as `{ code }`. Typing or pasting the code also works.

### Dashboard

`GET /events/:id/dashboard` (organiser, owner of the event only) returns:

```json
{
  "eventId": 1,
  "title": "Nyeri Tech Meetup",
  "ticketsSold": 3,
  "remaining": 117,
  "revenue": 1500,
  "checkedIn": 1,
  "ticketTypes": [
    { "id": 1, "name": "Regular", "price": 500, "capacity": 100,
      "sold": 3, "remaining": 97, "revenue": 1500, "checkedIn": 1 }
  ]
}
```

- **Tickets sold** and **revenue** count paid bookings only.
- **Remaining** is capacity minus sold minus seats held by unexpired pending bookings, matching the `remaining` on the public event list.
- **Checked in** is the number of tickets that have been scanned.
### Dashboard _(coming soon)_

| Method | URL | Access | Notes |
|---|---|---|---|
| GET | `/events/:id/dashboard` | owner only | Tickets sold, remaining capacity, revenue and check-ins _(to be built)_ |

## Booking and payment flow

1. The attendee creates a booking (`POST /bookings`), which reserves the seats.
2. The frontend calls `POST /payments/mpesa/pay` with the `bookingId`.
3. The attendee enters their M-Pesa PIN on their phone.
4. Safaricom calls our callback. On success the booking becomes `paid`, and the tickets are created and emailed.
5. Meanwhile the frontend polls `GET /bookings/:id` every few seconds until the status is no longer `pending`, then shows the result.
6. The attendee sees their tickets with QR codes under `GET /tickets/mine`.

Tickets are created only by the callback, never by the frontend. Unpaid bookings expire after 10 minutes and their seats become available again.

## How overselling is prevented

Booking runs inside a database transaction that locks the ticket type's row (`SELECT ... FOR UPDATE`) while it counts paid and still-reserved seats. Two people booking the last ticket at once cannot both succeed.

The same idea protects the payment callback (a repeated callback cannot create tickets twice) and check-in (a ticket is checked and marked used in a single statement, so it can be used only once).

## Test accounts

| Role | Email | Password |
|---|---|---|
| Organiser | organiser@gmail.com | password123 |
| Attendee | Ivy@gmail.com | nyambura |

## Screenshots

### Backend (API testing)

**Create a booking**

![Create booking](docs/screenshots/backend-01-create-booking.png)

**Start the M-Pesa payment (STK push)**

![STK push](docs/screenshots/backend-02-stk-push.png)

**M-Pesa callback**

![M-Pesa callback](docs/screenshots/backend-03-mpesa-callback.png)

**Payment recorded as successful**

![Payment success](docs/screenshots/backend-04-payment-success-row.png)

**Database tables**

![Database tables](docs/screenshots/backend-05-database-tables.png)

**Check-in: valid ticket**

![Valid check-in](docs/screenshots/backend-06-checkin-valid.png)

**Check-in: ticket already used**

![Already used](docs/screenshots/backend-07-checkin-already-used.png)

**Organiser dashboard response**

![Dashboard](docs/screenshots/backend-08-dashboard.png)

### Frontend

_(Phylis add: event list, event details, checkout, my tickets, organiser dashboard, check-in, mobile view)_

## Known limitations

- The M-Pesa callback URL is public. Callbacks are only acted on for a known, still-pending payment, but they are not verified with an IP allow-list.
- Ticket types cannot be edited after an event is created.
- Payments use the Daraja sandbox only.
- Ticket emails are sent from a free Gmail sender through Brevo, so they may land in spam.