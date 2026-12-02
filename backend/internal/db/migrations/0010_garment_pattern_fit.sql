-- Garment visual attributes used for cataloging and future recommendations.
ALTER TABLE garments ADD COLUMN IF NOT EXISTS pattern TEXT NOT NULL DEFAULT '';
ALTER TABLE garments ADD COLUMN IF NOT EXISTS fit TEXT NOT NULL DEFAULT '';
