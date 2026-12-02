-- Platform virtual currency accounts and immutable balance ledger.
CREATE TABLE IF NOT EXISTS yuanbao_accounts (
    user_id     UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    balance     BIGINT NOT NULL DEFAULT 0 CHECK (balance >= 0),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS yuanbao_ledger (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount         BIGINT NOT NULL CHECK (amount > 0),
    direction      TEXT NOT NULL CHECK (direction IN ('earn', 'spend')),
    source         TEXT NOT NULL CHECK (source IN ('recharge', 'video', 'activity', 'admin', 'wardrobe_capacity', 'platform_item', 'adjustment')),
    reference_id   TEXT NOT NULL DEFAULT '',
    balance_after  BIGINT NOT NULL CHECK (balance_after >= 0),
    description    TEXT NOT NULL DEFAULT '',
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS yuanbao_ledger_user_created_idx
    ON yuanbao_ledger (user_id, created_at DESC);

-- Every registered user starts with an account at zero balance.
CREATE OR REPLACE FUNCTION ensure_yuanbao_account() RETURNS trigger AS $$
BEGIN
    INSERT INTO yuanbao_accounts (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS users_yuanbao_account_trigger ON users;
CREATE TRIGGER users_yuanbao_account_trigger
    AFTER INSERT ON users
    FOR EACH ROW EXECUTE FUNCTION ensure_yuanbao_account();

INSERT INTO yuanbao_accounts (user_id)
SELECT id FROM users
ON CONFLICT (user_id) DO NOTHING;
