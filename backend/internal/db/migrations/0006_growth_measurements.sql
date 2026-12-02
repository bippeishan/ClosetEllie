-- Growth measurements for size recommendations and trend history.
CREATE TABLE IF NOT EXISTS baby_growth_measurements (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    family_id   UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
    baby_id     UUID NOT NULL REFERENCES babies(id) ON DELETE CASCADE,
    measured_on DATE NOT NULL,
    height_cm   NUMERIC(5, 1) NOT NULL CHECK (height_cm > 0 AND height_cm <= 200),
    weight_kg   NUMERIC(5, 2) CHECK (weight_kg IS NULL OR (weight_kg > 0 AND weight_kg <= 100)),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (baby_id, measured_on)
);

CREATE INDEX IF NOT EXISTS baby_growth_baby_date_idx
    ON baby_growth_measurements (baby_id, measured_on DESC);
