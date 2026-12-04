-- Video reward idempotency: one reward reference can only be credited once.
CREATE UNIQUE INDEX IF NOT EXISTS yuanbao_video_reference_idx
    ON yuanbao_ledger (user_id, source, reference_id)
    WHERE source = 'video' AND reference_id <> '';
