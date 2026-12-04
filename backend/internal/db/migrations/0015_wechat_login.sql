ALTER TABLE users ADD COLUMN IF NOT EXISTS wechat_openid TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS users_wechat_openid_unique_idx ON users (wechat_openid) WHERE wechat_openid IS NOT NULL;
