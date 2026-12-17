-- Nova Infinity X: Gumroad licence activation and request rate limiting.
-- Idempotent: safe to run more than once. Run after 001_accounts_and_entitlements.sql.

ALTER TABLE customer_entitlements ADD COLUMN IF NOT EXISTS gumroad_product_id TEXT;
ALTER TABLE customer_entitlements ADD COLUMN IF NOT EXISTS licence_key_encrypted TEXT;
ALTER TABLE customer_entitlements ADD COLUMN IF NOT EXISTS last_verified_at TIMESTAMPTZ;
ALTER TABLE customer_entitlements ADD COLUMN IF NOT EXISTS status_reason TEXT;

-- One licence key can be linked to exactly one account.
CREATE UNIQUE INDEX IF NOT EXISTS customer_entitlements_licence_key_hash_uidx
  ON customer_entitlements (licence_key_hash) WHERE licence_key_hash IS NOT NULL;

CREATE INDEX IF NOT EXISTS customer_entitlements_reverify_idx
  ON customer_entitlements (last_verified_at) WHERE status IN ('active', 'expired');

-- Fixed-window rate limiting for sign-in, registration and licence activation.
CREATE TABLE IF NOT EXISTS rate_limits (
  bucket TEXT PRIMARY KEY,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  hits INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS rate_limits_window_idx ON rate_limits (window_started_at);

-- Housekeeping you may run on a schedule (not run automatically):
--   DELETE FROM rate_limits WHERE window_started_at < NOW() - INTERVAL '1 day';
--   DELETE FROM account_sessions WHERE expires_at < NOW();
