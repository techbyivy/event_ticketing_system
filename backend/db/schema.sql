CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          VARCHAR(20) NOT NULL CHECK (role IN ('organiser', 'attendee')),
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

SELECT * FROM users;

CREATE TABLE events (
  id           SERIAL PRIMARY KEY,
  organiser_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title        VARCHAR(200) NOT NULL,
  description  TEXT,
  event_date   TIMESTAMPTZ NOT NULL,
  venue        VARCHAR(200) NOT NULL,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

SELECT * FROM events;

CREATE TABLE ticket_types (
  id       SERIAL PRIMARY KEY,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name     VARCHAR(100) NOT NULL,
  price    INTEGER NOT NULL CHECK (price >= 0),
  capacity INTEGER NOT NULL CHECK (capacity > 0)
);

SELECT * FROM ticket_types;

CREATE TABLE bookings (
  id             SERIAL PRIMARY KEY,
  user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ticket_type_id INTEGER NOT NULL REFERENCES ticket_types(id) ON DELETE CASCADE,
  quantity       INTEGER NOT NULL CHECK (quantity > 0),
  total_amount   INTEGER NOT NULL,
  phone          VARCHAR(15) NOT NULL,
  status         VARCHAR(20) NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending', 'paid', 'failed', 'expired')),
  expires_at     TIMESTAMPTZ NOT NULL,
  created_at     TIMESTAMPTZ DEFAULT NOW()
);

SELECT * FROM bookings;

CREATE TABLE payments (
  id                  SERIAL PRIMARY KEY,
  booking_id          INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  checkout_request_id VARCHAR(100) UNIQUE,
  mpesa_receipt       VARCHAR(50) UNIQUE,
  amount              INTEGER NOT NULL,
  status              VARCHAR(20) NOT NULL DEFAULT 'pending',
  result_desc         TEXT,
  created_at          TIMESTAMPTZ DEFAULT NOW()
);

SELECT * FROM payments;

CREATE TABLE tickets (
  id             SERIAL PRIMARY KEY,
  booking_id     INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  ticket_type_id INTEGER NOT NULL REFERENCES ticket_types(id) ON DELETE CASCADE,
  code           VARCHAR(64) NOT NULL UNIQUE,
  used           BOOLEAN NOT NULL DEFAULT FALSE,
  used_at        TIMESTAMPTZ,
  created_at     TIMESTAMPTZ DEFAULT NOW()
);

SELECT * FROM tickets;

INSERT INTO users (name, email, password_hash, role)
VALUES ('Test User', 'test@example.com', 'abc123', 'attendee');


UPDATE bookings SET expires_at = NOW() - INTERVAL '1 minute' WHERE id = 1;

