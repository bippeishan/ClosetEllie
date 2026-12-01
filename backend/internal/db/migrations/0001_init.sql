-- ClosetEllie initial schema
CREATE TABLE IF NOT EXISTS babies (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        TEXT NOT NULL,
    birthday    DATE,
    gender      TEXT NOT NULL DEFAULT 'girl' CHECK (gender IN ('girl', 'boy', 'other')),
    avatar      TEXT NOT NULL DEFAULT '🐘',
    height_cm   NUMERIC(5, 1),
    weight_kg   NUMERIC(5, 2),
    notes       TEXT NOT NULL DEFAULT '',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS garments (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    baby_id     UUID REFERENCES babies(id) ON DELETE SET NULL,
    name        TEXT NOT NULL,
    category    TEXT NOT NULL CHECK (category IN ('上装', '下装', '连衣裙', '连体衣', '外套', '睡衣', '鞋袜', '配饰')),
    color       TEXT NOT NULL DEFAULT '',
    brand       TEXT NOT NULL DEFAULT '',
    size        TEXT NOT NULL DEFAULT '',
    season      TEXT NOT NULL DEFAULT '四季' CHECK (season IN ('春', '夏', '秋', '冬', '四季')),
    material    TEXT NOT NULL DEFAULT '',
    warmth      SMALLINT NOT NULL DEFAULT 2 CHECK (warmth BETWEEN 1 AND 5),
    status      TEXT NOT NULL DEFAULT 'in_closet' CHECK (status IN ('in_closet', 'laundry', 'retired')),
    image_url   TEXT NOT NULL DEFAULT '',
    notes       TEXT NOT NULL DEFAULT '',
    favorite    BOOLEAN NOT NULL DEFAULT false,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS garments_baby_idx     ON garments (baby_id);
CREATE INDEX IF NOT EXISTS garments_status_idx   ON garments (status);
CREATE INDEX IF NOT EXISTS garments_category_idx ON garments (category);

CREATE TABLE IF NOT EXISTS outfits (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    baby_id     UUID REFERENCES babies(id) ON DELETE SET NULL,
    worn_on     DATE NOT NULL DEFAULT current_date,
    title       TEXT NOT NULL DEFAULT '',
    occasion    TEXT NOT NULL DEFAULT '外出' CHECK (occasion IN ('居家', '外出', '睡觉', '运动', '聚会')),
    weather     TEXT NOT NULL DEFAULT '晴' CHECK (weather IN ('晴', '多云', '雨', '雪')),
    temperature SMALLINT NOT NULL DEFAULT 22,
    notes       TEXT NOT NULL DEFAULT '',
    source      TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'recommended')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS outfits_baby_idx ON outfits (baby_id);
CREATE INDEX IF NOT EXISTS outfits_worn_idx ON outfits (worn_on DESC);

CREATE TABLE IF NOT EXISTS outfit_items (
    outfit_id  UUID NOT NULL REFERENCES outfits(id) ON DELETE CASCADE,
    garment_id UUID NOT NULL REFERENCES garments(id) ON DELETE CASCADE,
    position   SMALLINT NOT NULL DEFAULT 0,
    PRIMARY KEY (outfit_id, garment_id)
);

CREATE INDEX IF NOT EXISTS outfit_items_garment_idx ON outfit_items (garment_id);
