-- ---------------------------------------------------------------------------
-- Sweety - Blood Glucose Tracker schema (PostgreSQL)
-- Applied by `npm run db:init` and automatically before the test suite.
-- Safe to run repeatedly.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS users (
  id         SERIAL PRIMARY KEY,
  name       VARCHAR(100)  NOT NULL,
  email      VARCHAR(255)  NOT NULL UNIQUE,
  password   VARCHAR(255)  NOT NULL,
  created_at TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS readings (
  id           SERIAL PRIMARY KEY,
  user_id      INTEGER     NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  reading_date DATE        NOT NULL,
  slot         VARCHAR(30) NOT NULL,
  value        INTEGER     NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Four fixed reading slots per day
  CONSTRAINT readings_slot_check
    CHECK (slot IN ('before_breakfast', 'after_breakfast', 'before_dinner', 'after_dinner')),

  -- Glucose value must be a whole number between 40 and 600 mg/dL
  CONSTRAINT readings_value_check
    CHECK (value BETWEEN 40 AND 600),

  -- One reading per slot per day per user (also caps a day at 4 readings)
  CONSTRAINT readings_user_date_slot_unique
    UNIQUE (user_id, reading_date, slot)
);

-- Speeds up dashboard listings and report range queries
CREATE INDEX IF NOT EXISTS idx_readings_user_date
  ON readings (user_id, reading_date);
