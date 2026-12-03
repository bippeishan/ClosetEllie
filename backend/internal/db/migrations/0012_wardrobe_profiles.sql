ALTER TABLE babies ADD COLUMN IF NOT EXISTS profile_type TEXT NOT NULL DEFAULT 'child';
ALTER TABLE babies DROP CONSTRAINT IF EXISTS babies_profile_type_check;
ALTER TABLE babies ADD CONSTRAINT babies_profile_type_check CHECK (profile_type IN ('adult', 'child'));

ALTER TABLE babies DROP CONSTRAINT IF EXISTS babies_gender_check;
ALTER TABLE babies ADD CONSTRAINT babies_gender_check CHECK (gender IN ('girl', 'boy', 'female', 'male', 'other'));
