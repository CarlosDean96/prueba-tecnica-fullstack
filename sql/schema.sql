CREATE TABLE IF NOT EXISTS customers (
  subscription_id TEXT PRIMARY KEY,
  document        TEXT NOT NULL,
  name            TEXT NOT NULL,
  plan            TEXT NOT NULL,
  amount_cents    BIGINT NOT NULL CHECK (amount_cents > 0),
  start_date      DATE NOT NULL,
  billing_day     INT NOT NULL CHECK (billing_day BETWEEN 1 AND 31)
);

CREATE TABLE IF NOT EXISTS events (
  id          TEXT PRIMARY KEY,
  type        TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL,
  payload     JSONB NOT NULL,
  result      TEXT NOT NULL DEFAULT 'aplicado'
              CHECK (result IN ('aplicado','repetido','conflicto','tipo_desconocido','invalido')),
  detail      TEXT,
  deliveries  INT NOT NULL DEFAULT 1,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS payments (
  payment_id      TEXT PRIMARY KEY,
  subscription_id TEXT NOT NULL,
  document        TEXT NOT NULL,
  approved        BOOLEAN NOT NULL,
  amount_cents    BIGINT NOT NULL CHECK (amount_cents > 0),
  billing_period  TEXT NOT NULL CHECK (billing_period ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  period_inferred BOOLEAN NOT NULL,
  occurred_at     TIMESTAMPTZ NOT NULL,
  failure_code    TEXT
);

CREATE TABLE IF NOT EXISTS refunds (
  refund_id    TEXT PRIMARY KEY,
  payment_id   TEXT NOT NULL,
  amount_cents BIGINT NOT NULL CHECK (amount_cents > 0),
  reason       TEXT NOT NULL,
  occurred_at  TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS cancellations (
  subscription_id TEXT PRIMARY KEY,
  effective_at    TIMESTAMPTZ NOT NULL,
  reason          TEXT NOT NULL
);