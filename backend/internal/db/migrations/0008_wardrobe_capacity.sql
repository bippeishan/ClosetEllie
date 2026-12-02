-- Per-user wardrobe capacity purchased with yuanbao.
CREATE TABLE IF NOT EXISTS wardrobe_capacities (
    user_id        UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    purchased_slots INT NOT NULL DEFAULT 0 CHECK (purchased_slots >= 0),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION ensure_wardrobe_capacity() RETURNS trigger AS $$
BEGIN
    INSERT INTO wardrobe_capacities (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS users_wardrobe_capacity_trigger ON users;
CREATE TRIGGER users_wardrobe_capacity_trigger
    AFTER INSERT ON users
    FOR EACH ROW EXECUTE FUNCTION ensure_wardrobe_capacity();

INSERT INTO wardrobe_capacities (user_id)
SELECT id FROM users
ON CONFLICT (user_id) DO NOTHING;
