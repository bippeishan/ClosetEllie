-- Family, members, auth, and strict baby ownership.
-- Every garment and outfit belongs to exactly one baby; shared garments are removed.

CREATE TABLE IF NOT EXISTS users (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email         TEXT NOT NULL,
    name          TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    avatar        TEXT NOT NULL DEFAULT '🐘',
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_idx ON users (lower(email));

CREATE TABLE IF NOT EXISTS families (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name       TEXT NOT NULL,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS family_members (
    family_id    UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
    user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role         TEXT NOT NULL DEFAULT 'editor' CHECK (role IN ('owner', 'editor', 'viewer')),
    last_baby_id UUID,
    joined_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (family_id, user_id)
);
-- One family per user for now. Drop this index when multi-family switching is added.
CREATE UNIQUE INDEX IF NOT EXISTS family_members_user_unique_idx ON family_members (user_id);

CREATE TABLE IF NOT EXISTS family_invites (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    family_id  UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
    code       TEXT NOT NULL UNIQUE,
    role       TEXT NOT NULL DEFAULT 'editor' CHECK (role IN ('editor', 'viewer')),
    expires_at TIMESTAMPTZ NOT NULL,
    max_uses   INT NOT NULL DEFAULT 10,
    used_count INT NOT NULL DEFAULT 0,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);
CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions (expires_at);

-- Default family for the existing demo data. The first registered user claims it.
INSERT INTO families (id, name)
VALUES ('00000000-0000-0000-0000-000000000001', '我的家庭')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE babies ADD COLUMN IF NOT EXISTS family_id UUID;
ALTER TABLE babies ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
ALTER TABLE garments ADD COLUMN IF NOT EXISTS family_id UUID;
ALTER TABLE garments ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE outfits ADD COLUMN IF NOT EXISTS family_id UUID;
ALTER TABLE outfits ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE outfits ADD COLUMN IF NOT EXISTS caregiver_id UUID REFERENCES users(id) ON DELETE SET NULL;

UPDATE babies SET family_id = '00000000-0000-0000-0000-000000000001' WHERE family_id IS NULL;
UPDATE garments SET family_id = '00000000-0000-0000-0000-000000000001' WHERE family_id IS NULL;
UPDATE outfits SET family_id = '00000000-0000-0000-0000-000000000001' WHERE family_id IS NULL;

-- No shared garments: assign orphaned rows to the first baby, then drop them.
UPDATE garments SET baby_id = (SELECT id FROM babies ORDER BY created_at ASC LIMIT 1) WHERE baby_id IS NULL;
DELETE FROM garments WHERE baby_id IS NULL;
UPDATE outfits SET baby_id = (SELECT id FROM babies ORDER BY created_at ASC LIMIT 1) WHERE baby_id IS NULL;
DELETE FROM outfits WHERE baby_id IS NULL;

ALTER TABLE babies ALTER COLUMN family_id SET NOT NULL;
ALTER TABLE garments ALTER COLUMN family_id SET NOT NULL;
ALTER TABLE garments ALTER COLUMN baby_id SET NOT NULL;
ALTER TABLE outfits ALTER COLUMN family_id SET NOT NULL;
ALTER TABLE outfits ALTER COLUMN baby_id SET NOT NULL;

ALTER TABLE babies ADD CONSTRAINT babies_id_family_unique UNIQUE (id, family_id);
ALTER TABLE garments ADD CONSTRAINT garments_baby_family_fk
    FOREIGN KEY (baby_id, family_id) REFERENCES babies(id, family_id) ON DELETE RESTRICT;
ALTER TABLE outfits ADD CONSTRAINT outfits_baby_family_fk
    FOREIGN KEY (baby_id, family_id) REFERENCES babies(id, family_id) ON DELETE RESTRICT;
ALTER TABLE family_members ADD CONSTRAINT family_members_last_baby_fk
    FOREIGN KEY (last_baby_id) REFERENCES babies(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS babies_family_idx ON babies (family_id, created_at);
CREATE INDEX IF NOT EXISTS babies_archived_idx ON babies (family_id, archived_at);
CREATE INDEX IF NOT EXISTS garments_family_baby_idx ON garments (family_id, baby_id);
CREATE INDEX IF NOT EXISTS outfits_family_baby_idx ON outfits (family_id, baby_id, worn_on DESC);
