-- Baby profile measurements and preference signals.
ALTER TABLE babies ADD COLUMN IF NOT EXISTS head_circumference_cm NUMERIC(5,1);
ALTER TABLE babies ADD COLUMN IF NOT EXISTS shoe_size TEXT NOT NULL DEFAULT '';
ALTER TABLE babies ADD COLUMN IF NOT EXISTS clothing_size TEXT NOT NULL DEFAULT '';
ALTER TABLE babies ADD COLUMN IF NOT EXISTS temperature_preference TEXT NOT NULL DEFAULT '';
ALTER TABLE babies ADD COLUMN IF NOT EXISTS style_preference TEXT NOT NULL DEFAULT '';
ALTER TABLE babies ADD COLUMN IF NOT EXISTS material_sensitivity TEXT NOT NULL DEFAULT '';
