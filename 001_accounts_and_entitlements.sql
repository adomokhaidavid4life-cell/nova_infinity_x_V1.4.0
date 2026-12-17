-- Nova Infinity X account and entitlement foundation (PostgreSQL)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS account_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  display_name TEXT,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS account_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES account_users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS account_sessions_user_id_idx ON account_sessions(user_id);
CREATE INDEX IF NOT EXISTS account_sessions_expires_at_idx ON account_sessions(expires_at);

CREATE TABLE IF NOT EXISTS customer_entitlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES account_users(id) ON DELETE CASCADE,
  product_code TEXT NOT NULL CHECK (product_code IN ('hosted_monthly','hosted_annual','hosted_lifetime','source_code','complete_bundle')),
  status TEXT NOT NULL CHECK (status IN ('pending','active','expired','revoked','refunded')) DEFAULT 'pending',
  source TEXT NOT NULL DEFAULT 'gumroad',
  gumroad_sale_id TEXT UNIQUE,
  licence_key_hash TEXT,
  starts_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS customer_entitlements_user_id_idx ON customer_entitlements(user_id);
CREATE INDEX IF NOT EXISTS customer_entitlements_status_idx ON customer_entitlements(status);

CREATE TABLE IF NOT EXISTS licence_activations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entitlement_id UUID NOT NULL REFERENCES customer_entitlements(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES account_users(id) ON DELETE CASCADE,
  activated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deactivated_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS licence_activations_user_id_idx ON licence_activations(user_id);


-- Fixed catalogue: no free-trial product or trial entitlement exists.
CREATE TABLE IF NOT EXISTS product_catalog (
  product_code TEXT PRIMARY KEY CHECK (product_code IN ('hosted_monthly','hosted_annual','hosted_lifetime','source_code','complete_bundle')),
  product_name TEXT NOT NULL,
  price_usd NUMERIC(8,2) NOT NULL CHECK (price_usd >= 0),
  delivery_type TEXT NOT NULL CHECK (delivery_type IN ('hosted','download','bundle')),
  active BOOLEAN NOT NULL DEFAULT TRUE
);
INSERT INTO product_catalog (product_code, product_name, price_usd, delivery_type) VALUES
  ('hosted_monthly', 'Hosted Monthly', 6.99, 'hosted'),
  ('hosted_annual', 'Hosted Annual', 39.99, 'hosted'),
  ('hosted_lifetime', 'Hosted Lifetime', 79.00, 'hosted'),
  ('source_code', 'Source Code', 49.00, 'download'),
  ('complete_bundle', 'Complete Bundle', 99.00, 'bundle')
ON CONFLICT (product_code) DO UPDATE SET product_name = EXCLUDED.product_name, price_usd = EXCLUDED.price_usd, delivery_type = EXCLUDED.delivery_type;
