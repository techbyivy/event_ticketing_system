# Event Ticketing System

A web app where organisers publish events and attendees buy tickets with M-Pesa. Each ticket has a unique code that the organiser verifies at the door.

Built for the Future Labs Africa Month 2 project.

- **Live app:** _(add link)_
- **Live API:** _(add link)_

## Team

| Member | Role | Contribution |
|---     |---   |---           |
| Ivy Nyambura Kabura | Backend | Database, REST API, auth, events, bookings, M-Pesa payments, tickets, check-in, dashboard, deployment |
| Gitonga Phylis | Frontend | _(fill in)_ |

## Features

- Sign up, log in and log out with two roles: **organiser** and **attendee**
- Organisers create, edit and delete their own events, with ticket types, prices and capacity
- Anyone can browse upcoming events and search or filter them
- Attendees book tickets; the system never sells more than the capacity
- Payment by M-Pesa (Daraja sandbox STK push); tickets are issued only after payment is confirmed
- Unique ticket codes (QR) shown in the attendee's account and emailed _(coming soon)_
- Organiser check-in: a ticket can be used only once _(coming soon)_
- Organiser dashboard: tickets sold, remaining capacity, revenue and check-ins per event _(coming soon)_

## Tech stack

- **Frontend:** React 
- **Backend:** Node.js, Express
- **Database:** PostgreSQL
- **Auth:** bcrypt password hashing, JWT tokens
- **Payments:** Safaricom Daraja (M-Pesa Express / STK push)

## Project structure

```
event_ticketing_system/
├── frontend/
├── backend/
│   ├── controllers/
│   ├── db/            (db.js, schema.sql)
│   ├── middleware/
│   ├── routes/
│   ├── services/
│   └── index.js
└── README.md
```

## Setup

### Requirements
Node.js 18+, PostgreSQL, Git. For payments: a Safaricom Daraja sandbox app and ngrok.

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

Create a database called `ticketing`, then run `backend/db/schema.sql` in it (pgAdmin Query Tool or `psql`).

Copy `.env.example` to `.env` and fill it in:

| Variable | Meaning |
|---|---|
| `PORT` | API port (5000) |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | PostgreSQL connection |
| `JWT_SECRET` | Long random string for signing tokens |
| `DARAJA_CONSUMER_KEY`, `DARAJA_CONSUMER_SECRET` | From your Daraja app |
| `DARAJA_SHORTCODE` | `174379` (sandbox) |
| `DARAJA_PASSKEY` | Sandbox passkey from Daraja |
| `CALLBACK_URL` | Public HTTPS URL of `/api/payments/mpesa/callback` |

Run the API:
```bash
npm run dev
```
Check it at `http://localhost:5000/api/health`.

### 3. M-Pesa callback (local testing)
Safaricom cannot reach `localhost`, so run `ngrok http 5000`, put the HTTPS address plus `/api/payments/mpesa/callback` in `CALLBACK_URL`, and restart the server.

### 4. Frontend
```bash
cd frontend
npm install
npm run dev
```

## API reference

Base URL: `http://localhost:5000/api`

**Conventions**
- All requests and responses are JSON.
- Protected routes need the header `Authorization: Bearer <token>`.
- Dates are **UTC ISO strings**; the frontend converts to `Africa/Nairobi` for display.
- Money is whole KES numbers.
- Errors look like `{ "error": "message" }` with the right status: 400 invalid input, 401 not logged in, 403 not allowed, 404 not found, 409 conflict (e.g. sold out).

### Auth

| Method | URL | Access | Body | Returns |
|---|---|---|---|---|
| POST | `/auth/signup` | public | `{ name, email, password, role }` (role: `organiser` or `attendee`, password 8+ chars) | `{ token, user }` |
| POST | `/auth/login` | public | `{ email, password }` | `{ token, user }` |
| GET | `/auth/me` | logged in | | `{ loggedInAs: { id, role } }` |
| DELETE | `/auth/me` | logged in | `{ password }` | `{ message }` |

### Events

| Method | URL | Access | Notes |
|---|---|---|---|
| GET | `/events` | public | Query: `?search=&venue=&date=YYYY-MM-DD`. Returns `[ { id, title, date, venue, minPrice, remaining } ]` (upcoming only) |
| GET | `/events/mine` | organiser | The organiser's own events |
| GET | `/events/:id` | public | Event with `ticketTypes: [ { id, name, price, capacity, remaining } ]` |
| POST | `/events` | organiser | `{ title, description, date, venue, ticketTypes: [ { name, price, capacity } ] }` |
| PUT | `/events/:id` | owner only | Any of `title, description, date, venue` |
| DELETE | `/events/:id` | owner only | Blocked (409) if the event has paid bookings |

### Bookings

| Method | URL | Access | Notes |
|---|---|---|---|
| POST | `/bookings` | attendee | `{ ticketTypeId, quantity, phone }` (phone like `2547XXXXXXXX`, quantity 1 to 10). Reserves seats for 10 minutes. Returns `{ bookingId, status, totalAmount, expiresAt }`. 409 if sold out |
| GET | `/bookings` | attendee | The logged-in attendee's own bookings |
| GET | `/bookings/:id` | attendee (owner) | `{ bookingId, status, quantity, totalAmount, expiresAt }`. Status: `pending`, `paid`, `failed`, `expired` |

### Payments

| Method | URL | Access | Notes |
|---|---|---|---|
| POST | `/payments/mpesa/pay` | attendee (owner of booking) | `{ bookingId }`. Sends the STK push to the booking's phone |
| POST | `/payments/mpesa/callback` | Safaricom only | Receives the payment result and issues tickets |

### Tickets, check-in and dashboard _(coming soon)_

| Method | URL | Access | Notes |
|---|---|---|---|
| GET | `/tickets/mine` | attendee | _(to be built)_ |
| POST | `/checkin` | organiser (event owner) | `{ code }` _(to be built)_ |
| GET | `/events/:id/dashboard` | owner only | _(to be built)_ |

## Booking and payment flow

1. The attendee creates a booking (`POST /bookings`), which reserves the seats.
2. The frontend calls `POST /payments/mpesa/pay` with the `bookingId`.
3. The attendee enters their M-Pesa PIN on their phone.
4. Safaricom calls our callback; on success the booking becomes `paid` and the tickets are created.
5. Meanwhile the frontend polls `GET /bookings/:id` every few seconds until the status is no longer `pending`.

Tickets are created only by the callback, never by the frontend. Unpaid bookings expire after 10 minutes and their seats become available again.

## How overselling is prevented

Booking runs inside a database transaction that locks the ticket type's row (`SELECT ... FOR UPDATE`) while it counts paid and still-reserved seats. Two people booking the last ticket at once cannot both succeed.

## Test accounts

| Role      | Email     | Password |
|---        |---        |---          |
| Organiser | organiser@gmail.com | password123 |
| Attendee  | Ivy@gmail.com       | nyambura    |

## Screenshots



## Known limitations

- The M-Pesa callback URL is public. Callbacks are only acted on for a known, still-pending payment, but they are not verified with an IP allow-list.
- Ticket types cannot be edited after an event is created.
- Payments use the Daraja sandbox only.